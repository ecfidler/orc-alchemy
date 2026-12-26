// The parts of the .orcbrew pipeline that are not in the compiled 2014
// engine: the place of a parse error, the packs of a file, the reference
// check, and the forms that we treat in another way.
// Spec: docs/design/2014-engine.md ("`.orcbrew` pipeline, conflict
// settlement, and static validation").

import { describe, expect, it } from "vitest";
import { ednKeyword, ednList, ednMap, ednSet, ednVector, parseEdn, printEdn } from "../edn/index.ts";
import { checkHomebrew, knownSrd51, parseOrcbrew } from "./index.ts";
import { ednToStored, storedToEdn } from "./stored-edn.ts";
import { disabledInFile, optionKeyOf, withItem, withoutItem } from "./stored-helpers.ts";

const E5 = ":orcpub.dnd.e5/";
const known = knownSrd51();
const item = (name: string, more = "") => `{:option-pack "P" :name "${name}" ${more}}`;

describe("the stored form", () => {
  it("keeps each EDN value and the order of the entries", () => {
    const text = `{:a/b [1 -2.5 (3) () #{:x "y"}] 3 :three 1 :one 1.5 "d" nil nil true false false x/y "~t" "^u" "\`v" \\a \\b #inst "2020-01-02T03:04:05.000Z" 123456789012345678901N {[1 (2)] {}}}`;
    const stored = ednToStored(parseEdn(text));
    expect(printEdn(storedToEdn(stored))).toBe(printEdn(parseEdn(text)));
    const keys = ["~:a/b", "~i3", "~i1", "~d1.5", "~_", "~?t", "~?f", "~~t", "~`v", "~cb", "~i123456789012345678901"];
    expect(Object.keys(stored as object)).toEqual(keys);
    expect(stored).toMatchObject({ "~cb": "~t2020-01-02T03:04:05.000Z" });
  });

  it("writes sets, lists, tags and composite keys as Transit does", () => {
    const value = ednMap([
      [ednKeyword("s"), ednSet([ednKeyword("a")])],
      [ednKeyword("l"), ednList([1])],
      [ednKeyword("m"), ednMap([[ednVector([1]), "~#set"]])],
    ]);
    expect(ednToStored(value)).toEqual({ "~:s": { "~#set": ["~:a"] }, "~:l": { "~#list": [1] }, "~:m": { "~#cmap": [[1], "~~#set"] } });
  });
});

describe("a file that does not load", () => {
  it("gives the line and the column in the file, before the cleaner removed text", () => {
    // The trailing comma and its line break are gone after the cleaner.
    const { success, data, packs, log } = parseOrcbrew(`\uFEFF{:a [1,\n],\n nil nil, :b\n   {:c 2]}`);
    expect({ success, data, packs }).toEqual({ success: false, data: null, packs: [] });
    expect(log).toMatchObject({ "parse-error": true, line: 4, column: 9, hint: "Check for missing or extra brackets/braces/parentheses" });
    expect(log.message).toContain("Line: 4, column: 9");
  });

  it("gives the place of a map that is not closed, and of an odd map", () => {
    expect(parseOrcbrew(`${"\n".repeat(13)}      {:a 1`).log).toMatchObject({ line: 14, column: 7, hint: "File appears to be incomplete or corrupted" });
    expect(parseOrcbrew(`{:a 1${"\n".repeat(8)}:b}`).log).toMatchObject({ "parse-error": true, line: 9 });
  });

  it.each(["[1 2 3]", "nil", '"text"', "#{1}", "(1)", "{[1] 2}"])("refuses the top level %s", (text) => {
    for (const strict of [false, true]) {
      const { success, data, log } = parseOrcbrew(text, { strict });
      expect({ success, data }).toEqual({ success: false, data: null });
      expect(log.errors).toEqual([expect.stringContaining("its top level must be a map")]);
    }
  });

  it("loads a monster whose skill bonus is ##NaN, without the bonus (ORC-623)", () => {
    const { success, data } = parseOrcbrew(`{"A" {${E5}monsters {:m {:name "M" :skills {:stealth ##NaN}}}}}`);
    expect(success).toBe(true);
    expect(data).toEqual({ A: { "~:orcpub.dnd.e5/monsters": { "~:m": { "~:name": "M", "~:skills": { "~:stealth": null } } } } });
  });

  // The compiled engine puts all of the packs into one pack, "Imported Content", where nothing finds them.
  it("keeps the packs of a file apart when an item has no option pack", () => {
    const { data, packs } = parseOrcbrew(`{"A" {${E5}feats {:f {:name "F"}}} "B" {}}`);
    expect(packs).toEqual(["A", "B"]);
    expect(data).toEqual({ A: { "~:orcpub.dnd.e5/feats": { "~:f": { "~:name": "F" } } }, B: {} });
  });
});

describe("the packs and the keys of a file", () => {
  it("names only the packs of the file, and warns for each background of the data with another key", () => {
    const stray = `{${E5}backgrounds {:spy-custom ${item("Spy (Custom)")} :sage ${item("Sage")}}}`;
    const first = parseOrcbrew(stray, { name: "First" });
    const second = parseOrcbrew("{}", { name: "Second", existing: first.data ?? {} });
    expect(first.packs).toEqual(["First"]);
    expect(second.packs).toEqual(["Second"]);
    expect(Object.keys(second.data ?? {})).toEqual(["First", "Second"]);
    const warning = { pack: "First", name: "Spy (Custom)", key: "spy-custom", nameKey: "spy-custom-" };
    expect([first.backgroundKeyWarnings, second.backgroundKeyWarnings]).toEqual([[warning], [warning]]);
  });

  it("gives a subrace the key of its name, and a race its stored key", () => {
    const stored = { "~:name": "Sea Elf (UA)", "~:key": "~:sea-elf" };
    expect(optionKeyOf("orcpub.dnd.e5/subraces", stored, "~:sea-elf")).toBe("sea-elf-ua-");
    expect(optionKeyOf("orcpub.dnd.e5/races", stored, "~:other")).toBe("sea-elf");
    expect(optionKeyOf("orcpub.dnd.e5/races", {}, "~:elf")).toBe("elf");
  });

  it("keeps a disabled pack and a disabled item", () => {
    const { data } = parseOrcbrew(`{:disabled? true ${E5}feats {:f ${item("F", ":disabled? true")}}}`, { name: "P" });
    expect(disabledInFile(data?.P)).toBe(true);
    expect(data?.P?.["~:orcpub.dnd.e5/feats"]).toMatchObject({ "~:f": { "~:disabled?": true } });
  });

  it("replaces and removes one item of a pack", () => {
    const pack = withItem({}, "~:orcpub.dnd.e5/feats", "~:f", { "~:name": "F" });
    expect(pack).toEqual({ "~:orcpub.dnd.e5/feats": { "~:f": { "~:name": "F" } } });
    expect(withoutItem(pack, "~:orcpub.dnd.e5/feats", "~:f")).toEqual({ "~:orcpub.dnd.e5/feats": {} });
    expect(withoutItem(pack, "~:orcpub.dnd.e5/feats", "~:g")).toBe(pack);
  });
});

describe("the reference check", () => {
  const issuesOf = (text: string) =>
    (parseOrcbrew(text, { name: "P", known }).issues ?? []).map(({ key, kind, path, reference }) => `${key} ${kind} ${reference} ${path.join(".")}`);

  it("reports a subclass with an unknown weapon and loads the rest", () => {
    const text = `{${E5}subclasses {:laser-knight ${item("Laser Knight", ":class :fighter :level-modifiers [{:type :weapon-prof :value :laser-rifle} {:type :weapon-prof :value :longsword}]")}}}`;
    const { success, data, issues } = parseOrcbrew(text, { name: "P", known });
    expect(success).toBe(true);
    expect(issues).toEqual([
      {
        pack: "P",
        contentType: "orcpub.dnd.e5/subclasses",
        key: "laser-knight",
        name: "Laser Knight",
        path: ["level-modifiers", 0, "value"],
        reference: "laser-rifle",
        kind: "unknown-weapon",
        message: 'The subclass "Laser Knight" of P uses the weapon "laser-rifle", which is not loaded',
      },
    ]);
    expect(JSON.stringify(data)).toContain("~:laser-rifle");
    expect(parseOrcbrew(text).issues).toEqual([]);
  });

  it("knows the SRD weapons, the magic weapons by their base, and the weapon groups", () => {
    const race = (options: string) => `{${E5}races {:r ${item("R", `:profs {:weapon-proficiency-options {:choose 1 :options {${options}}}}`)}}}`;
    expect(issuesOf(race(":longsword true :defender-longsword true :simple true :cloak-of-protection true"))).toEqual([
      "r unknown-weapon cloak-of-protection profs.weapon-proficiency-options.options.cloak-of-protection",
    ]);
    expect(issuesOf(race(":any true :laser-rifle true"))).toEqual([]);
    const profs = ":profs {:weapon {:martial true :ray-gun false}} :props {:weapon-prof {:club true :phaser true :blaster false}}";
    expect(issuesOf(`{${E5}classes {:c ${item("C", profs)}}}`)).toEqual([
      "c unknown-weapon ray-gun profs.weapon.ray-gun",
      "c unknown-weapon phaser props.weapon-prof.phaser",
    ]);
  });

  it("reports a class, a race, a selection and a spell that no content has", () => {
    const text = `{
      ${E5}subclasses {:a ${item("A", ":class :nope :level-selections [{:type :s1} {:type :s2} {}] :spellcasting {:spell-list-kw :wizard}")}
                       :b ${item("B", ":class :cleric :cleric-spells {1 {0 :bless 1 :no-spell}} :paladin-spells {1 {0 :not-read}}")}}
      ${E5}subraces {:c ${item("C", ":race :dwarf :spells [{:level 1 :value {:key :no-cantrip}}]")} :d ${item("D", ":race :own")} :e ${item("E", ":race :gone")}}
      ${E5}races {:own ${item("Own")} :gone ${item("Gone", ":disabled? true")}}
      ${E5}classes {:f ${item("F", ":spellcasting {:spell-list {0 #{:light :no-light}}} :level-modifiers [{:type :spell :value {:key :s3}}]")}}
      ${E5}feats {:g ${item("G", ":path-prereqs {:race {:elf true :kender true :orc false}}")}}
      ${E5}selections {:s1 ${item("S1")}}
      ${E5}spells {:s3 ${item("S3")}}}`;
    expect(issuesOf(text).sort()).toEqual([
      "a unknown-class nope class",
      "a unknown-selection s2 level-selections.1.type",
      "b unknown-spell no-spell cleric-spells.1.1",
      "c unknown-spell no-cantrip spells.0.value.key",
      "e unknown-race gone race",
      "f unknown-spell no-light spellcasting.spell-list.0",
      "g unknown-race kender path-prereqs.race.kender",
    ]);
  });

  it("reads a spell only from a level modifier that gives a spell", () => {
    const modifiers = ":level-modifiers [{:type :custom :value {:key :zzz}} {:type :spell :value {:key :yyy}}]";
    expect(issuesOf(`{${E5}classes {:c ${item("C", modifiers)}}}`)).toEqual(["c unknown-spell yyy level-modifiers.1.value.key"]);
  });

  it("finds a record of another pack, and does not examine a disabled pack", () => {
    const homebrew = {
      A: { "~:orcpub.dnd.e5/classes": { "~:warden": { "~:name": "Warden" } } },
      B: { "~:orcpub.dnd.e5/subclasses": { "~:x": { "~:name": "X", "~:class": "~:warden" } } },
      C: { "~:disabled?": true, "~:orcpub.dnd.e5/subclasses": { "~:y": { "~:name": "Y", "~:class": "~:nope" } } },
    };
    expect(checkHomebrew(homebrew, known)).toEqual([]);
  });
});
