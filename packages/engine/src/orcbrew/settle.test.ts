// New keys and conflict settlement of the .orcbrew pipeline: renameKey
// against the compiled 2014 engine, and the choices of the user.
// Spec: docs/design/2014-engine.md ("`.orcbrew` pipeline, conflict
// settlement, and static validation").

import { renameKey as oracleRename } from "@pubdoor/dmv";
import { describe, expect, it } from "vitest";
import {
  applyResolutions,
  conflictSources,
  conflictsToChoose,
  internalCopies,
  type KeyConflict,
  type KeyRename,
  orcbrewToEdn,
  type ParsedOrcbrew,
  parseOrcbrew,
  type Resolution,
  renameKey,
  settledBy,
} from "./index.ts";
import { type Homebrew, itemAt, withoutItem } from "./stored-helpers.ts";
import { HAS_PRIVATE, PRIVATE, read, sorted } from "./testing.ts";

const E5 = "orcpub.dnd.e5/";

function load(text: string, options: Parameters<typeof parseOrcbrew>[1] = {}): { homebrew: Homebrew; conflicts: KeyConflict[] } {
  const { data, conflicts }: ParsedOrcbrew = parseOrcbrew(text, options);
  if (data === null) throw new Error("The text does not load");
  return { homebrew: data, conflicts };
}

const item = (homebrew: Homebrew, pack: string, type: string, key: string) => itemAt(homebrew[pack] ?? {}, `~:${E5}${type}`, `~:${key}`);
const rename = (contentType: string, from: string, to: string, pack = "P"): KeyRename => ({ pack, contentType: E5 + contentType, from, to });
const all = (conflicts: KeyConflict[], choice: Resolution) => Object.fromEntries(conflicts.map(({ id }) => [id, choice]));
const conflictsAgain = (homebrew: Homebrew) => load(orcbrewToEdn(homebrew)).conflicts;
const lines = (renames: KeyRename[]) => renames.map(({ pack, from, to }) => `${pack}: ${from} -> ${to}`);

const LINKED = `{"P" {
  :${E5}classes {:c {:option-pack "P" :key :c :name "C" :spellcasting {:spell-list-kw :c} :level-selections [{:type :s :level 1} {:type :t} {}]}
                 :d {:option-pack "P" :key :d :name "D" :spellcasting {:spell-list-kw :wizard}}}
  :${E5}subclasses {:sc {:option-pack "P" :name "SC" :class :c :spellcasting {:spell-list :c :spell-list-kw :d} :level-selections [{:type :s}]}}
  :${E5}races {:r {:option-pack "P" :name "R"} :q {:option-pack "P" :name "Q"}}
  :${E5}subraces {:sr {:option-pack "P" :name "SR" :race :r}}
  :${E5}feats {:f {:option-pack "P" :name "F" :path-prereqs {:race {:r true :elf false}}}}
  :${E5}selections {:s {:option-pack "P" :name "S" :options [{:name "A"}]}}
  :${E5}spells {:z {:option-pack "P" :name "Z" :level 1 :school "x" :spell-lists {:c true :d false :wizard true}}}}
 "Other" {:${E5}subraces {:o {:option-pack "Other" :name "O" :race :r}}}}`;

describe("renameKey", () => {
  const { homebrew } = load(LINKED);

  it.each<[string, KeyRename | KeyRename[]]>([
    ["a class", rename("classes", "c", "c-2")],
    ["a race", rename("races", "r", "r-2")],
    ["a selection", rename("selections", "s", "s-2")],
    ["an item that nothing names", rename("feats", "f", "f-2")],
    ["the same key", rename("subclasses", "sc", "sc")],
    ["a batch", [rename("classes", "c", "c-2"), rename("races", "r", "r-2"), rename("selections", "s", "s-2"), rename("subraces", "o", "o-2", "Other")]],
    ["two keys that change places", [rename("classes", "c", "x"), rename("classes", "d", "c"), rename("classes", "x", "d")]],
    ["a key that changes two times and returns", [rename("races", "r", "a"), rename("races", "a", "b"), rename("races", "b", "r")]],
    // A key of the spell list that is not a class of the pack: the renamed class takes its place.
    ["a new key that a reference has", [rename("classes", "c", "wizard"), rename("classes", "d", "e")]],
    ["a new key that a reference has, with a second change", [rename("classes", "c", "wizard"), rename("classes", "wizard", "e")]],
  ])("gives the result of the compiled engine for %s", (_name, renames) => {
    const before = JSON.stringify(homebrew);
    const theirs = oracleRename(homebrew, renames as Parameters<typeof oracleRename>[1]);
    expect(sorted(renameKey(homebrew, renames))).toEqual(sorted(theirs));
    expect(JSON.stringify(homebrew)).toBe(before);
  });

  it.each<[string, KeyRename[]]>([
    ["a pack that is not loaded", [rename("classes", "c", "x", "Q")]],
    ["a key that the pack does not have", [rename("classes", "nope", "x")]],
    ["a key that a rename moved", [rename("classes", "c", "x"), rename("classes", "c", "y")]],
    ["a new key that is taken", [rename("classes", "c", "d")]],
    ["an empty key", [rename("classes", "c", " ")]],
  ])("refuses %s with the message of the compiled engine", (_name, renames) => {
    const messageOf = (run: () => unknown) => {
      try {
        run();
      } catch (error) {
        return (error as Error).message;
      }
      throw new Error("Nothing is refused");
    };
    const theirs = messageOf(() => oracleRename(homebrew, renames as Parameters<typeof oracleRename>[1]));
    expect(messageOf(() => renameKey(homebrew, renames))).toBe(theirs);
  });

  // The compiled engine leaves this reference on the old key.
  it("changes the keyword of a spell list in another class, and not a list of spells", () => {
    const pack = (key: string) => `{"P" {:${E5}classes {
      :${key} {:option-pack "P" :key :${key} :name "C"}
      :d {:option-pack "P" :key :d :name "D" :spellcasting {:level-factor 1 :spell-list :${key}}}
      :e {:option-pack "P" :key :e :name "E" :spellcasting {:level-factor 1 :spell-list {1 #{:c :bless}}}}}}}`;
    expect(renameKey(load(pack("c")).homebrew, rename("classes", "c", "c-2"))).toEqual(load(pack("c-2")).homebrew);
  });

  it("keeps the order of the items and of the references", () => {
    const pack = renameKey(homebrew, rename("classes", "c", "c-2")).P;
    expect(Object.keys(pack?.[`~:${E5}classes`] ?? {})).toEqual(["~:c-2", "~:d"]);
    expect(Object.keys((itemAt(pack ?? {}, `~:${E5}spells`, "~:z") as Homebrew)["~:spell-lists"] ?? {})).toEqual(["~:c-2", "~:d", "~:wizard"]);
  });
});

describe("two packs that define the same spell key", () => {
  // The compiled engine leaves these references on the spell of the other pack.
  const pack = (name: string, zap = "zap", fog = "fog") => `"${name}" {
    :${E5}spells {:${zap} {:option-pack "${name}" :key :${zap} :name "Zap" :level 1 :school "evocation"}
                  :${fog} {:option-pack "${name}" :key :${fog} :name "Fog" :level 1 :school "x"}}
    :${E5}classes {:c-${name} {:option-pack "${name}" :name "C ${name}" :spellcasting {:spell-list {1 #{:${zap} :light}}} :level-modifiers [{:type :spell :value {:key :${zap}}} {:type :ac}]}}
    :${E5}subclasses {:s-${name} {:option-pack "${name}" :name "S ${name}" :class :cleric :cleric-spells {1 {0 :${zap} 1 :bless}}}}
    :${E5}races {:r-${name} {:option-pack "${name}" :name "R ${name}" :spells [{:level 1 :value {:key :${fog} :ability :orcpub.dnd.e5.character/int}}]}}}`;

  it("renames in one batch and updates the references inside the pack", () => {
    const { homebrew, conflicts } = load(`{${pack("a")} ${pack("b")}}`);
    const { homebrew: resolved, renames } = applyResolutions(homebrew, conflicts, all(conflicts, "rename"));
    expect(lines(renames)).toEqual(["a: zap -> zap-a", "a: fog -> fog-a"]);
    expect(resolved.b).toBe(homebrew.b);
    expect(resolved).toEqual(load(`{${pack("a", "zap-a", "fog-a")} ${pack("b")}}`).homebrew);
    expect(conflictsAgain(resolved)).toEqual([]);
  });
});

const A = "duplicate-external-a";
const B = "duplicate-external-b";

describe("a file with keys of a loaded pack", () => {
  const loaded = load(read(`${A}.orcbrew`), { name: A }).homebrew;
  const { homebrew, conflicts } = load(read(`${B}.orcbrew`), { name: B, existing: loaded });
  const TYPES = { artificer: "classes", "monster-hunter": "classes", artillerist: "subclasses", "custom-lineage": "races" };

  /** A pack without some of the items in conflict. */
  const without = (pack: string, keys: (keyof typeof TYPES)[]) =>
    keys.reduce((plugin, key) => withoutItem(plugin, `~:${E5}${TYPES[key]}`, `~:${key}`), homebrew[pack] ?? {});

  it("has four external conflicts", () => {
    expect(conflicts.map((c) => [c.type, c["content-type-name"], c.key])).toEqual(Object.entries(TYPES).map(([key, type]) => ["external", type, key]));
  });

  it("keeps both items on rename, and points the subclass at the new key of its class", () => {
    const { homebrew: resolved, renames } = applyResolutions(homebrew, conflicts, all(conflicts, "rename"));
    expect(lines(renames)).toEqual(Object.keys(TYPES).map((key) => `${B}: ${key} -> ${key}-${B}`));
    expect(resolved[A]).toBe(homebrew[A]);
    const renamed = read(`${B}.orcbrew`).replace(/:(artificer|monster-hunter|artillerist|custom-lineage)(?![\w-])/g, `:$1-${B}`);
    expect(resolved[B]).toEqual(load(renamed, { name: B }).homebrew[B]);
    expect(item(resolved, B, "subclasses", `artillerist-${B}`)).toMatchObject({ "~:class": `~:artificer-${B}` });
    expect(conflictsAgain(resolved)).toEqual([]);
  });

  it("drops the imported items on skip", () => {
    const { homebrew: resolved, renames } = applyResolutions(homebrew, conflicts, all(conflicts, "skip"));
    expect(renames).toEqual([]);
    expect(resolved[A]).toBe(homebrew[A]);
    expect(resolved[B]).toEqual(without(B, ["artificer", "monster-hunter", "artillerist", "custom-lineage"]));
    expect(conflictsAgain(resolved)).toEqual([]);
  });

  it("drops the loaded item on replace", () => {
    const lineage = conflicts.find(({ key }) => key === "custom-lineage")?.id ?? "";
    const { homebrew: resolved } = applyResolutions(homebrew, conflicts, { ...all(conflicts, "skip"), [lineage]: "replace" });
    expect(resolved).toEqual({ [A]: without(A, ["custom-lineage"]), [B]: without(B, ["artificer", "monster-hunter", "artillerist"]) });
    expect(item(resolved, B, "races", "custom-lineage")).toMatchObject({ "~:name": "Custom Lineage (Variant)" });
    expect(conflictsAgain(resolved)).toEqual([]);
  });

  it("refuses a conflict with no choice, or with a choice that its type does not offer", () => {
    expect(() => applyResolutions(homebrew, conflicts, {})).toThrow("The conflict on artificer has no valid choice");
    const place = { key: "x", "content-type": `${E5}spells`, "content-type-name": "spells" };
    const internal: KeyConflict = { id: "i", type: "internal", ...place, sources: [], "suggested-renames": [] };
    expect(() => applyResolutions(homebrew, [internal], { i: "replace" })).toThrow("The conflict on x has no valid choice");
  });

  it("settles an external conflict with the internal one on the same key", () => {
    const pack = loaded[A] ?? {};
    const twice = load(orcbrewToEdn({ x: pack, y: pack }), { existing: loaded });
    const external = twice.conflicts.filter((c) => c.type === "external");
    expect(external.length).toBeGreaterThan(0);
    for (const c of external) {
      expect(settledBy(c, twice.conflicts, twice.homebrew)?.type).toBe(c["import-source"] === "x" ? "internal" : undefined);
    }
    const open = conflictsToChoose(twice.conflicts, twice.homebrew);
    expect(open.length).toBeLessThan(twice.conflicts.length);
    expect(conflictsAgain(applyResolutions(twice.homebrew, twice.conflicts, all(open, "rename")).homebrew)).toEqual([]);
  });
});

/** A pack with the feat keen and the spell zap. `featOff` is the value of :disabled? on the feat. */
const packEdn = (name: string, { off = false, featOff = "" } = {}) =>
  `"${name}" {${off ? ":disabled? true " : ""}` +
  `:${E5}feats {:keen {:key :keen :name "Keen" :option-pack "${name}" ${featOff && `:disabled? ${featOff}`}}} ` +
  `:${E5}spells {:zap {:key :zap :name "Zap" :level 1 :school "evocation" :option-pack "${name}"}}}`;

describe("an internal conflict where a copy is off (ORC-131)", () => {
  const OFF = { off: true };
  const kept = ({ homebrew, conflicts }: ReturnType<typeof load>) =>
    Object.fromEntries(conflicts.flatMap((c) => (c.type === "internal" ? [[c.key, internalCopies(c, homebrew).kept]] : [])));

  it.each([
    ["a pack that is off", [packEdn("A"), packEdn("B", OFF)], { keen: "A", zap: "A" }],
    ["an item that is off", [packEdn("A"), packEdn("B", { featOff: "true" })], { keen: "A", zap: "B" }],
    ["an item with a text as its flag", [packEdn("A"), packEdn("B", { featOff: '"yes"' })], { keen: "A", zap: "B" }],
    ["each copy off", [packEdn("A", OFF), packEdn("B", OFF)], { keen: "B", zap: "B" }],
    ["three packs, the last one off", [packEdn("A"), packEdn("B"), packEdn("C", OFF)], { keen: "B", zap: "B" }],
  ])("keeps the key on the last copy that is on: %s", (_name, packs, expected) => {
    const loaded = load(`{${packs.join(" ")}}`);
    expect(kept(loaded)).toEqual(expected);
    for (const choice of ["rename", "skip"] as const) {
      const { homebrew: resolved, renames } = applyResolutions(loaded.homebrew, loaded.conflicts, all(loaded.conflicts, choice));
      expect(item(resolved, expected.keen, "feats", "keen")).toBeDefined();
      expect(renames).toHaveLength(choice === "rename" ? (packs.length - 1) * 2 : 0);
      expect(conflictsAgain(resolved)).toEqual([]);
    }
  });

  it.each(["rename", "skip"] as const)("gives the external choice to the copy that is on: %s", (choice) => {
    const stored = load(`{${packEdn("S")}}`).homebrew;
    const { homebrew, conflicts } = load(`{${packEdn("A")} ${packEdn("B", OFF)}}`, { existing: stored });
    const about = (c: KeyConflict) =>
      `${c.type} ${c.key} ${
        c.type === "external"
          ? c["import-source"]
          : conflictSources(c)
              .map(({ source }) => source)
              .join()
      }`;
    expect(conflicts).toHaveLength(6);
    const open = conflictsToChoose(conflicts, homebrew);
    expect(open.map(about).sort()).toEqual(["external keen A", "external zap A", "internal keen A,B", "internal zap A,B"]);
    const { homebrew: resolved, renames } = applyResolutions(homebrew, conflicts, all(open, choice));
    expect(lines(renames).sort()).toEqual(choice === "rename" ? ["A: keen -> keen-a", "A: zap -> zap-a", "B: keen -> keen-b", "B: zap -> zap-b"] : []);
    expect(item(resolved, "S", "feats", "keen")).toBeDefined();
    expect(conflictsAgain(resolved)).toEqual([]);
  });
});

it("settles a pack whose name starts with a Transit escape", () => {
  const { homebrew, conflicts } = load(`{${packEdn("~A")} ${packEdn("^B")}}`);
  const { homebrew: resolved, renames } = applyResolutions(homebrew, conflicts, all(conflicts, "rename"));
  expect(renames.map(({ pack }) => pack)).toEqual(["~A", "~A"]);
  expect(conflictsAgain(resolved)).toEqual([]);
});

// Only counts and booleans can appear in a failure.
it.skipIf(!HAS_PRIVATE)("settles each conflict of a private export by rename, and the file reads back the same", { timeout: 60_000 }, () => {
  const { homebrew, conflicts } = load(read(PRIVATE));
  expect(conflicts.length).toBe(86);
  const { homebrew: resolved, renames } = applyResolutions(homebrew, conflicts, all(conflicts, "rename"));
  expect(renames.length).toBe(conflicts.reduce((n, c) => n + conflictSources(c).length - 1, 0));
  const again = parseOrcbrew(orcbrewToEdn(resolved));
  // The log also lists each nil that the import keeps.
  const fixes = again.log.changes.filter(({ type }) => type !== "preserved-nil");
  expect([again.conflicts.length, again.skipped.length, fixes.length]).toEqual([0, 0, 0]);
  expect(JSON.stringify(again.data) === JSON.stringify(resolved)).toBe(true);
});
