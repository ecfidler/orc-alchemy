import { beforeAll, expect, test } from "vitest";
import { optionsOf } from "./character-2014.ts";
import { engine2014, type Homebrew, loadEngine2014 } from "./engine-2014.ts";
import { packSpellRecord, type SpellRecord, spellLookup } from "./spells.ts";

beforeAll(() => loadEngine2014());

const SPELLS = "~:orcpub.dnd.e5/spells";
/** A pack spell as a stored pack has it, in Transit-JSON. */
const packSpell = (key: string, name: string, pack: string, extra: Record<string, unknown> = {}) => ({
  "~:key": `~:${key}`,
  "~:name": name,
  "~:option-pack": pack,
  "~:level": 1,
  "~:school": "evocation",
  "~:spell-lists": { "~:wizard": true },
  ...extra,
});
/** A plugin with these spells. */
const plugin = (...spells: ReturnType<typeof packSpell>[]) => ({ [SPELLS]: Object.fromEntries(spells.map((s) => [s["~:key"], s])) });

/** The old app's kw-to-name, which the sheet uses for a spell with no record. */
const keyToName = (key: string) =>
  key
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

test("an SRD key gives its SRD record, with the record name", () => {
  const lookup = spellLookup(undefined);
  expect(lookup("antipathy-sympathy")).toEqual({ record: expect.objectContaining({ name: "Antipathy/Sympathy", level: 8 }), from: "SRD" });
  expect(lookup("arcanists-magic-aura")?.record.name).toBe("Arcanist's Magic Aura");
  expect(lookup("cone-of-cold")?.record.name).toBe("Cone of Cold");
  // 48 SRD spells have a record name that is not the name from the key.
  const wrong = engine2014()
    .listRecords("spells")
    .map(({ key }) => key)
    .filter((key) => lookup(key)!.record.name !== keyToName(key));
  expect(wrong).toHaveLength(48);
  expect(wrong).toEqual(expect.arrayContaining(["antipathy-sympathy", "arcanists-magic-aura"]));
});

test("a key with no record gives no result", () => {
  expect(spellLookup(undefined)("tsunami")).toBeUndefined();
  expect(spellLookup({ Reef: plugin(packSpell("zap", "Zap", "Reef")) })("tsunami")).toBeUndefined();
});

test("a pack spell gives the pack record, from that pack, with its Transit tags taken off", () => {
  const zap = packSpell("zap", "Zap Cantrip of Doom's Day", "Reef", {
    "~:level": 0,
    "~:components": { "~:verbal": true, "~:somatic": false, "~:material-component": "~~a spark" },
    "~:description": "A small bolt.",
  });
  const result = spellLookup({ Reef: plugin(zap) })("zap");
  expect(result).toEqual({
    record: {
      key: "zap",
      name: "Zap Cantrip of Doom's Day",
      level: 0,
      school: "evocation",
      components: { verbal: true, somatic: false, material: false, materialComponent: "~a spark" },
      description: "A small bolt.",
    } satisfies SpellRecord,
    from: { pack: "Reef" },
  });
});

test("a pack spell with an SRD key gives the pack record", () => {
  const lookup = spellLookup({ Reef: plugin(packSpell("fireball", "Fireball (Reef)", "Reef", { "~:level": 3 })) });
  expect(lookup("fireball")).toEqual({ record: expect.objectContaining({ name: "Fireball (Reef)" }), from: { pack: "Reef" } });
  // The other SRD spells stay.
  expect(lookup("alarm")?.from).toBe("SRD");
});

test("of two enabled packs with the key, the last one in the engine's order wins, as in the engine", () => {
  for (const names of [
    ["Pack A", "Pack B", "Pack C"],
    ["Pack C", "Pack B", "Pack A"],
    // More than 8 packs: more keys than a small ClojureScript map holds in order.
    Array.from({ length: 12 }, (_, i) => `Pack ${String.fromCharCode(65 + i)}`),
  ]) {
    const homebrew = Object.fromEntries(names.map((pack) => [pack, plugin(packSpell("zap", `Zap ${pack}`, pack))]));
    const last = names.at(-1)!;
    expect(spellLookup(homebrew)("zap")).toEqual({ record: expect.objectContaining({ name: `Zap ${last}` }), from: { pack: last } });
    expect(engine2014().getRecord("spells", "zap", optionsOf({ homebrew: homebrew as Homebrew }))?.name).toBe(`Zap ${last}`);
  }
});

test("an item or a pack with the old app's off flag gives no record, as the engine leaves it out", () => {
  const off = { "~:disabled?": true };
  const later = plugin(packSpell("zap", "Zap Off", "Later", off), packSpell("fireball", "Fireball Off", "Later", off));
  const lookup = spellLookup({ Earlier: plugin(packSpell("zap", "Zap", "Earlier")), Later: later });
  expect(lookup("zap")).toEqual({ record: expect.objectContaining({ name: "Zap" }), from: { pack: "Earlier" } });
  expect(lookup("fireball")?.from).toBe("SRD");
  expect(spellLookup({ Off: { ...plugin(packSpell("zap", "Zap", "Off")), ...off } })("zap")).toBeUndefined();
});

test("a pack item with no name is not a spell record", () => {
  expect(packSpellRecord("zap", { "~:key": "~:zap", "~:level": 1 })).toBeNull();
  expect(spellLookup({ Reef: { [SPELLS]: { "~:fireball": { "~:key": "~:fireball" } } } })("fireball")?.from).toBe("SRD");
});
