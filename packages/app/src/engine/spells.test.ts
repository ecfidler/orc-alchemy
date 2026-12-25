import { beforeAll, expect, test } from "vitest";
import { evaluationOf, type PlayedEntity } from "./character-2014.ts";
import { loadEngine2014 } from "./engine-2014.ts";
import { characterFile, readCharacterFile } from "./import.ts";
import { sheetOf } from "./sheet.ts";
import { packSpellRecord, setPrepared, splitLevelPrefix } from "./spells.ts";
import { buildCharacter, fromStrict, strictCharacter, strictEntity, withOldValues } from "./test-characters.ts";
import { spendSlots, withPlay } from "./test-play.ts";

beforeAll(() => loadEngine2014());

test("a wizard 3 and cleric 2 has the slots of a level 5 caster", () => {
  const character = buildCharacter(
    [
      ["wizard", 3],
      ["cleric", 2],
    ],
    [],
    { str: 8, dex: 14, con: 13, int: 15, wis: 13, cha: 10 },
  );
  const spellcasting = sheetOf(character).spellcasting!;
  expect(spellcasting.slots).toEqual([
    { level: 1, count: 4, spent: 0 },
    { level: 2, count: 3, spent: 0 },
    { level: 3, count: 2, spent: 0 },
  ]);
  expect(spellcasting.knownModes).toMatchObject({ Cleric: "all" });
});

test("setPrepared adds and removes a spell, by the key of the class, for each class", () => {
  const start = buildCharacter([
    ["wizard", 3],
    ["cleric", 2],
  ]).entity;
  const prepare = (entity: typeof start, className: string, key: string, prepared: boolean) => setPrepared(evaluationOf(entity), className, key, prepared);
  const wizard = prepare(prepare(start, "Wizard", "alarm", true), "Wizard", "charm-person", true);
  const both = prepare(wizard, "Cleric", "bless", true);
  expect(both.values?.preparedSpells).toEqual({ wizard: ["alarm", "charm-person"], cleric: ["bless"] });
  // A spell that is prepared does not get in the list twice.
  expect(prepare(both, "Cleric", "bless", true).values?.preparedSpells).toEqual(both.values?.preparedSpells);
  expect(prepare(both, "Wizard", "alarm", false).values?.preparedSpells).toEqual({ wizard: ["charm-person"], cleric: ["bless"] });
  // A class that the character does not have changes nothing.
  expect(prepare(both, "Druid", "entangle", true)).toBe(both);
});

test("splitLevelPrefix reads the level before a name", () => {
  expect(splitLevelPrefix("3 - My Spell")).toEqual({ level: 3, name: "My Spell" });
  expect(splitLevelPrefix("My Cantrip")).toEqual({ level: null, name: "My Cantrip" });
});

// Spent spell slots (ORC-282, docs/design/spells-panel.md "The record").

/** The slot groups of the sheet. */
const layoutOf = (character: PlayedEntity) => sheetOf(character).spellcasting!;
/** The spent slots of each level, as the sheet gives them. */
const spentOf = (character: PlayedEntity) => layoutOf(character).slots.map(({ level, count, spent }) => [level, spent, count]);
const wizard5 = () => strictCharacter("wizard-5");

test("wizard-5: a spent slot is a count for each level, read back, and no spent slot has no entry", () => {
  const wizard = wizard5();
  expect(wizard.play.slotsSpent).toEqual({ regular: {}, pact: 0 });
  expect(spentOf(wizard)).toEqual([
    [1, 0, 4],
    [2, 0, 3],
    [3, 0, 2],
  ]);
  const spent = spendSlots(wizard, [1, 2], [3, 1]);
  // The whole character: the write changes only the spent slots.
  expect(spent).toEqual(withPlay(wizard, { slotsSpent: { regular: { 1: 2, 3: 1 }, pact: 0 } }));
  expect(spentOf(spent)).toEqual([
    [1, 2, 4],
    [2, 0, 3],
    [3, 1, 2],
  ]);
  expect(spendSlots(spent, [1, 1], [3, 0]).play.slotsSpent.regular).toEqual({ 1: 1 });
  expect(spendSlots(spent, [1, 0], [3, 0])).toEqual(wizard);
  // The number stays between 0 and the total.
  expect(spendSlots(wizard, [2, 7]).play.slotsSpent.regular).toEqual({ 2: 3 });
  expect(spendSlots(wizard, [2, -1])).toEqual(wizard);
});

test("a stored count past the slot total does not show, and stays until its own level changes", () => {
  // wizard-5 has 4, 3 and 2 slots, and no 9th-level slot.
  const wizard = withPlay(wizard5(), { slotsSpent: { regular: { 1: 2, 3: 5, 9: 1 }, pact: 0 } });
  expect(spentOf(wizard)).toEqual([
    [1, 2, 4],
    [2, 0, 3],
    [3, 2, 2],
  ]);
  expect(spendSlots(wizard, [2, 1]).play.slotsSpent.regular).toEqual({ 1: 2, 2: 1, 3: 5, 9: 1 });
  expect(spendSlots(wizard, [3, 1]).play.slotsSpent.regular).toEqual({ 1: 2, 3: 1, 9: 1 });
});

test("the slots of an old record are positions: a gap counts, and the old vectors read too", () => {
  const slots = (level: number, positions: number[]) => ({ [`~:orcpub.dnd.e5.spells/slots-${level}`]: { "~#set": positions } });
  const old = withOldValues(strictEntity("wizard-5"), { "orcpub.dnd.e5.spells/slots-used": { ...slots(1, [0, 2]), ...slots(3, [1]) } });
  expect(fromStrict(old).play.slotsSpent.regular).toEqual({ 1: 2, 3: 1 });
  // The fixture stores { "~i1": [1, 3], "~i2": [2] }: vectors, with integer level keys.
  const r3 = strictCharacter("r3-slots-used-vectors");
  expect(spentOf(r3)).toEqual([
    [1, 2, 4],
    [2, 1, 3],
    [3, 0, 2],
  ]);
  expect(spentOf(spendSlots(r3, [1, 3]))).toEqual([
    [1, 3, 4],
    [2, 1, 3],
    [3, 0, 2],
  ]);
});

test("an export and an import keep the spent slots", () => {
  const wizard = spendSlots(wizard5(), [1, 3], [2, 1]);
  const [character] = readCharacterFile(JSON.stringify(characterFile(wizard))).characters;
  expect(character).toMatchObject(wizard);
  expect(spentOf(character!)).toEqual([
    [1, 3, 4],
    [2, 1, 3],
    [3, 0, 2],
  ]);
});

// Pact Magic slots (ORC-283, docs/design/spells-panel.md "Pact Magic slots").

const warlockSorcerer = () => strictCharacter("warlock-10-sorcerer-9");

test("a warlock 10 with sorcerer 9 has one other 5th-level slot and two pact slots", () => {
  const { slots, pact } = layoutOf(warlockSorcerer());
  expect(slots).toEqual([
    { level: 1, count: 4, spent: 0 },
    { level: 2, count: 3, spent: 0 },
    { level: 3, count: 3, spent: 0 },
    { level: 4, count: 3, spent: 0 },
    { level: 5, count: 1, spent: 0 },
  ]);
  expect(pact).toEqual({ slotLevel: 5, count: 2, spent: 0 });
});

test("a spent pact slot and a spent other slot of the same level are written apart, and read back apart", () => {
  const start = warlockSorcerer();
  expect(spendSlots(start, ["pact", 1]).play.slotsSpent).toEqual({ regular: {}, pact: 1 });
  const spent = spendSlots(start, ["pact", 1], [5, 1], [2, 2]);
  // The whole character: the writes change only the spent slots.
  expect(spent).toEqual(withPlay(start, { slotsSpent: { regular: { 2: 2, 5: 1 }, pact: 1 } }));
  const { slots, pact } = layoutOf(spent);
  expect(slots.find((slot) => slot.level === 5)).toEqual({ level: 5, count: 1, spent: 1 });
  expect(pact).toEqual({ slotLevel: 5, count: 2, spent: 1 });

  expect(spendSlots(spent, [5, 0]).play.slotsSpent).toEqual({ regular: { 2: 2 }, pact: 1 });
  expect(spendSlots(spent, ["pact", 9]).play.slotsSpent).toEqual({ regular: { 2: 2, 5: 1 }, pact: 2 });
  expect(spendSlots(spent, ["pact", 0], [5, 0], [2, 0])).toEqual(start);
});

test("an old record has the pact slots after the other slots of their level; a position past them does not count", () => {
  const fifth = (positions: number[]) => {
    const slots = { "orcpub.dnd.e5.spells/slots-used": { "~:orcpub.dnd.e5.spells/slots-5": { "~#set": positions } } };
    const layout = layoutOf(fromStrict(withOldValues(strictEntity("warlock-10-sorcerer-9"), slots)));
    return [layout.slots.find((slot) => slot.level === 5)!.spent, layout.pact!.spent];
  };
  // One other 5th-level slot (position 0) and two pact slots (positions 1 and 2).
  expect(fifth([2, 5])).toEqual([0, 1]);
  // A record from before the pact slots were apart has positions 0 to k - 1: the other slot first, then the pact slots.
  expect(fifth([0])).toEqual([1, 0]);
  expect(fifth([0, 1, 2])).toEqual([1, 2]);
});

test("warlock-10-drow has pact slots only, and a write of another group has none here", () => {
  const warlock = strictCharacter("warlock-10-drow");
  expect(layoutOf(warlock).slots).toEqual([]);
  expect(layoutOf(warlock).pact).toEqual({ slotLevel: 5, count: 2, spent: 0 });
  const spent = spendSlots(warlock, ["pact", 1]);
  expect(spent).toEqual(withPlay(warlock, { slotsSpent: { regular: {}, pact: 1 } }));
  expect(layoutOf(spent).pact).toEqual({ slotLevel: 5, count: 2, spent: 1 });
  expect(spendSlots(spent, [5, 1])).toEqual(spent);
});

test("a pack spell keeps only the texts of its text fields, without their Transit escape", () => {
  const spell = { "~:name": "~~Zap", "~:level": 1, "~:school": "evocation", "~:casting-time": "~^1 action", "~:range": "~`5", "~:duration": "1 hour" };
  expect(packSpellRecord("zap", spell)).toMatchObject({ name: "~Zap", castingTime: "^1 action", range: "`5", duration: "1 hour" });
  for (const odd of [5, true, null, {}, ["x"]]) {
    const record = packSpellRecord("zap", { "~:name": "Zap", "~:casting-time": odd, "~:range": odd, "~:duration": odd, "~:description": odd });
    expect([record?.castingTime, record?.range, record?.duration, record?.description]).toEqual([undefined, undefined, undefined, undefined]);
  }
});
