import { expect, test } from "vitest";
import { keyAbility, STANDARD_SCORES } from "./abilities.ts";
import { arrangeOrder, arrangeScores, CLASS_ORDERS, packClassAbilities } from "./arrange.ts";
import type { Ability, Sheet } from "./sheet.ts";
import { ABILITIES } from "./sheet-text.ts";

/** A sheet with only what the rules read: the first class, its spellcasting ability and the saving throws. */
function sheetOf(key: string, name: string, { casts, saves = [] }: { casts?: Ability; saves?: Ability[] } = {}): Sheet {
  return {
    classes: [{ key, name, level: 1, hitDie: 8, subclass: null }],
    spellcasting: casts ? { casters: [{ name, ability: casts }] } : null,
    abilities: ABILITIES.map((ability) => ({ ability, saveProficient: saves.includes(ability) })),
  } as unknown as Sheet;
}

/** The standard scores arranged for the SRD class with the key, as "wis 15, con 14, …". */
const arranged = (key: string) => {
  const { order } = arrangeOrder(sheetOf(key, key))!;
  const scores = arrangeScores(STANDARD_SCORES, order);
  return order.map((a) => `${a} ${scores[a]}`).join(", ");
};

test("each SRD class orders each ability once, with its key ability first", () => {
  for (const [key, order] of Object.entries(CLASS_ORDERS)) {
    expect([...order].sort(), key).toEqual([...ABILITIES].sort());
  }
});

test("Barbarian: Strength, then Constitution", () => expect(arranged("barbarian")).toBe("str 15, con 14, dex 13, wis 12, cha 10, int 8"));
test("Bard: Charisma, then Dexterity", () => expect(arranged("bard")).toBe("cha 15, dex 14, con 13, wis 12, int 10, str 8"));
test("Cleric: Wisdom, then Constitution and Strength for armor", () => expect(arranged("cleric")).toBe("wis 15, con 14, str 13, dex 12, cha 10, int 8"));
test("Druid: Wisdom, then Constitution", () => expect(arranged("druid")).toBe("wis 15, con 14, dex 13, int 12, cha 10, str 8"));
test("Fighter: Strength, then Constitution", () => expect(arranged("fighter")).toBe("str 15, con 14, dex 13, wis 12, cha 10, int 8"));
test("Monk: Dexterity, then Wisdom", () => expect(arranged("monk")).toBe("dex 15, wis 14, con 13, str 12, int 10, cha 8"));
test("Paladin: Strength, then Charisma", () => expect(arranged("paladin")).toBe("str 15, cha 14, con 13, wis 12, dex 10, int 8"));
test("Ranger: Dexterity, then Wisdom", () => expect(arranged("ranger")).toBe("dex 15, wis 14, con 13, str 12, int 10, cha 8"));
test("Rogue: Dexterity, then Constitution", () => expect(arranged("rogue")).toBe("dex 15, con 14, wis 13, int 12, cha 10, str 8"));
test("Sorcerer: Charisma, then Constitution", () => expect(arranged("sorcerer")).toBe("cha 15, con 14, dex 13, wis 12, int 10, str 8"));
test("Warlock: Charisma, then Constitution", () => expect(arranged("warlock")).toBe("cha 15, con 14, dex 13, wis 12, int 10, str 8"));
test("Wizard: Intelligence, then Constitution", () => expect(arranged("wizard")).toBe("int 15, con 14, dex 13, wis 12, cha 10, str 8"));

test("a rolled set keeps its scores and only changes their places", () => {
  const rolled = { str: 9, dex: 17, con: 11, int: 14, wis: 6, cha: 12 };
  const scores = arrangeScores(rolled, CLASS_ORDERS.wizard);
  expect(scores).toEqual({ int: 17, con: 14, dex: 12, wis: 11, cha: 9, str: 6 });
  expect(Object.values(scores).sort()).toEqual(Object.values(rolled).sort());
});

test("a pack class: its spellcasting ability first, then Constitution and Dexterity", () => {
  const sheet = sheetOf("witch", "Witch", { casts: "int", saves: ["int", "wis"] });
  expect(arrangeOrder(sheet)).toEqual({ order: ["int", "con", "dex", "wis", "str", "cha"], className: "Witch", classKey: "witch" });
});

test("a pack class that casts from a later level: the spellcasting ability of its record", () => {
  const sheet = sheetOf("warden", "Warden", { saves: ["str", "con"] });
  expect(arrangeOrder(sheet, { spellcasting: "wis", saves: ["str", "con"] })?.order).toEqual(["wis", "con", "dex", "str", "int", "cha"]);
});

test("a pack class with no spellcasting: its first saving throw that is not Constitution", () => {
  const sheet = sheetOf("brute", "Brute", { saves: ["str", "con"] });
  expect(arrangeOrder(sheet)?.order).toEqual(["str", "con", "dex", "int", "wis", "cha"]);
  // With no saving throw to read, Constitution and then Dexterity come first.
  expect(arrangeOrder(sheetOf("odd", "Odd"))?.order).toEqual(["con", "dex", "str", "int", "wis", "cha"]);
});

test("no class gives no order", () => {
  expect(arrangeOrder(null)).toBeNull();
  expect(arrangeOrder({ classes: [] } as unknown as Sheet)).toBeNull();
});

test("a pack class: the saving throws of its record, not the saving throws of the race or a feat on the sheet", () => {
  // The sheet has Dexterity from a feat; the record gives Constitution and Charisma.
  const sheet = sheetOf("brute", "Brute", { saves: ["dex", "con", "cha"] });
  expect(arrangeOrder(sheet, { spellcasting: null, saves: ["con", "cha"] })?.order).toEqual(["cha", "con", "dex", "str", "int", "wis"]);
});

test("packClassAbilities reads the spellcasting ability and the saving throws of the record, in its order", () => {
  const record = { spellcasting: { ability: "orcpub.dnd.e5.character/wis" }, profs: { save: { con: true, "orcpub.dnd.e5.character/int": true, str: false } } };
  expect(packClassAbilities(record)).toEqual({ spellcasting: "wis", saves: ["con", "int"] });
  expect(packClassAbilities(undefined)).toEqual({ spellcasting: null, saves: [] });
});

test("the key ability tag is the first of the order, so a Paladin 2 that casts with Charisma has Strength", () => {
  expect(keyAbility(sheetOf("paladin", "Paladin", { casts: "cha" }))?.ability).toBe("str");
  expect(keyAbility(sheetOf("ranger", "Ranger", { casts: "wis" }))?.ability).toBe("dex");
  expect(keyAbility(sheetOf("witch", "Witch", { casts: "int" }))?.ability).toBe("int");
  expect(keyAbility(sheetOf("brute", "Brute"))).toBeNull();
});
