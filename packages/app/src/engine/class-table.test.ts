// The proficiencies and the level table of a pack class (docs/design/compendium.md "The level table").
import { beforeAll, expect, test } from "vitest";
import { ODD_ITEMS, oddCopies } from "../components/test-odd-values.ts";
import { packClassParts } from "./class-table.ts";
import { loadEngine2014, type StoredMap } from "./engine-2014.ts";

beforeAll(() => loadEngine2014());

type Rec = StoredMap;
const pack = (...classes: Rec[]) => ({ "~:orcpub.dnd.e5/classes": Object.fromEntries(classes.map((record) => [record["~:key"], record])) });
const packClass = (key: string, name: string, more: Rec = {}): Rec => ({ "~:key": `~:${key}`, "~:name": name, "~:option-pack": "x", ...more });
const trait = (name: string, level: number, more: Rec = {}): Rec => ({ "~:name": name, "~:level": level, "~:description": "x", ...more });
/** The names of the headings, and the cells of one column. */
const headings = (parts: ReturnType<typeof packClassParts>) => parts.table.columns.map((column) => (typeof column === "string" ? column : column.heading));
const column = (parts: ReturnType<typeof packClassParts>, name: string) => parts.table.rows.map((row) => row[headings(parts)!.indexOf(name)]);

test("a class with no spells: 20 rows, with a column for a feature whose uses change between the levels", () => {
  const uses = { "~:units": "~:orcpub.dnd.e5.units/long-rest", "~:amount": { "~:prof-bonus": true } };
  const tinker = packClass("tinker", "Tinker", {
    "~:profs": { "~:save": { "~:int": true, "~:con": true } },
    "~:traits": [trait("Tool Sense", 3, { "~:frequency": uses }), trait("Overclock", 5)],
  });
  const parts = packClassParts({ Forge: pack(tinker) }, "Forge", tinker);
  expect(parts.proficiencies).toContainEqual({ label: "Saving throws", value: "Constitution, Intelligence" });
  expect(headings(parts)).toEqual(["Level", "Proficiency bonus", "Features", "Tool Sense"]);
  expect(column(parts, "Level").slice(0, 4)).toEqual(["1st", "2nd", "3rd", "4th"]);
  expect(column(parts, "Proficiency bonus").join(" ")).toBe("+2 +2 +2 +2 +3 +3 +3 +3 +4 +4 +4 +4 +5 +5 +5 +5 +6 +6 +6 +6");
  expect(column(parts, "Features")[4]).toBe("Overclock");
  expect(column(parts, "Tool Sense").join(" ")).toBe("— — 2 2 3 3 3 3 4 4 4 4 5 5 5 5 6 6 6 6");
});

test("a half caster: the slots of each spell level under one heading", () => {
  const spellcasting = { "~:level-factor": 2, "~:ability": "~:int", "~:spell-list-kw": "~:wizard" };
  const tinker = packClass("tinker", "Tinker", { "~:spellcasting": spellcasting });
  const parts = packClassParts({ Forge: pack(tinker) }, "Forge", tinker);
  expect(parts.table.columns.slice(-5)).toEqual(["1st", "2nd", "3rd", "4th", "5th"].map((heading) => ({ heading, group: "Spell slots per spell level" })));
  expect(parts.table.rows[0].slice(-5)).toEqual(["—", "—", "—", "—", "—"]);
  expect(parts.table.rows[19].slice(-5)).toEqual(["4", "3", "3", "3", "2"]);
});

/** A class with one feature at level 1. */
const withTrait = (key: string, name: string) => packClass(key, "Fighter", { "~:traits": [trait(name, 1)] });

test("each of two packs with one key gives its own table, also an earlier pack and a class with an SRD key", () => {
  const [hammer, wave] = [withTrait("fighter", "Hammer"), withTrait("fighter", "Wave")];
  const homebrew = { Forge: pack(hammer), Reef: pack(wave) };
  // Only its own feature: not those of the SRD Fighter, and not that of the other pack.
  expect(column(packClassParts(homebrew, "Forge", hammer), "Features")[0]).toBe("Fighter (Forge) Archetype, Hammer");
  expect(column(packClassParts(homebrew, "Reef", wave), "Features")[0]).toBe("Fighter (Reef) Archetype, Wave");
});

test("a pack whose name is a number, which an object has first, gives its own table", () => {
  const [hammer, wave] = [withTrait("sage", "Hammer"), withTrait("sage", "Wave")];
  const homebrew = { Reef: pack(wave), 2014: pack(hammer) };
  expect(Object.keys(homebrew)[0]).toBe("2014");
  expect(column(packClassParts(homebrew, "2014", hammer), "Features")[0]).toContain("Hammer");
});

test.each(["rune/knight", "rune knight", "rune:knight", ""])("a class with the key %j, which the engine refuses or shortens, gives its table", (key) => {
  const knight = withTrait(key, "Hammer");
  expect(column(packClassParts({ Forge: pack(knight) }, "Forge", knight), "Features")[0]).toContain("Hammer");
});

test("a class with a selection of another pack has the column of the selection", () => {
  const sage = packClass("sage", "Sage", { "~:level-selections": [{ "~:type": "~:tricks", "~:level": 2, "~:num": 2 }] });
  const tricks = { "~:key": "~:tricks", "~:name": "Tricks", "~:options": [{ "~:name": "Flip" }, { "~:name": "Roll" }] };
  const parts = packClassParts({ Forge: pack(sage), Reef: { "~:orcpub.dnd.e5/selections": { "~:tricks": tricks } } }, "Forge", sage);
  expect(column(parts, "Tricks").slice(0, 3)).toEqual(["—", "2", "2"]);
});

test("a class with a value of another kind in each field gives a table", () => {
  const { item } = ODD_ITEMS.class;
  for (const odd of oddCopies(item)) expect(packClassParts({ Odd: pack(odd) }, "Odd", odd).table.rows).toHaveLength(20);
});
