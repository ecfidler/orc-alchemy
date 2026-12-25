// Tests of the spent counts by id (ORC-467, docs/design/features-and-traits.md, "The record" and "Spent uses move to
// the id"): the reader, the read of a record with older ids or with the old key, and the move at the first write.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, expect, test } from "vitest";
import { engine, loadEngine, type StrictEntity } from "./engine.ts";
import { readCharacterFile } from "./import.ts";
import { sheetOf } from "./sheet.ts";
import { allFeatures } from "./sheet-features.ts";
import { setSpentCounts, spentCounts } from "./spent.ts";
import { playOf, withOldSpent, withSpent } from "./test-play.ts";

beforeAll(() => loadEngine());

const VALUES = "~:orcpub.entity.strict/values";
const valuesOf = (entity: StrictEntity) => (JSON.parse(JSON.stringify(entity))[VALUES] ?? {}) as Record<string, unknown>;
const SPENT = "~:orc-alchemy.play/spent";
const OLD = "~:orc-alchemy.play/uses-spent";
/** The entity with these raw values set, as a record from another source could have them. */
const withRaw = (entity: StrictEntity, raw: Record<string, unknown>) => {
  const copy = JSON.parse(JSON.stringify(entity));
  copy[VALUES] = Object.assign(copy[VALUES] ?? {}, raw);
  return copy;
};

/**
 * Cleric 6 / paladin 3 / rogue 1 / wizard 1: one shared count of Channel Divinity (2 uses); Divine Sense (3), Lay on
 * Hands (15) and Arcane Recovery (1).
 */
const multiclass = (): StrictEntity => JSON.parse(readFileSync(join(import.meta.dirname, "../../e2e/cleric-6-paladin-3-rogue-1-wizard-1.strict.json"), "utf8"));
const REST = "orcpub.dnd.e5.units/rest";
const LONG_REST = "orcpub.dnd.e5.units/long-rest";
const CLERIC = "class/cleric/Channel Divinity";
const PALADIN = "class/paladin/Channel Divinity";
const SHARED = "shared/channel-divinity";
const SENSE = "class/paladin/divine-sense";
const HANDS = "class/paladin/lay-on-hands";
const NONE = { [SHARED]: 0, [SENSE]: 0, [HANDS]: 0, "class/wizard/arcane-recovery": 0 };

/** The spent count of each count of the sheet, by id. A use for each turn has no count (ORC-543). */
function shown(entity: StrictEntity) {
  const sheet = sheetOf(entity);
  return {
    ...Object.fromEntries(allFeatures(sheet.features).flatMap(({ id, uses }) => (uses && uses.units !== "turn" ? [[id, uses.spent]] : []))),
    ...sheet.resources?.spent,
  };
}
/** The write of a circle of the use bubble, as the sheet page makes it. */
const click = (entity: StrictEntity, id: string, spent: number) => withSpent(entity, id, spent);

/** A record saved before ORC-467: the old key only. */
function oldRecord() {
  let entity = withOldSpent(multiclass(), REST, "Channel Divinity", 1);
  entity = withOldSpent(entity, LONG_REST, "Divine Sense", 2);
  entity = withOldSpent(entity, LONG_REST, "Lay on Hands", 6);
  // A feature that the character does not have now.
  return withOldSpent(entity, LONG_REST, "Rage", 2);
}

test("the record keeps a map of id to count; no entry for an id with 0 spent, and no key with no count", () => {
  const e = engine();
  const entity = setSpentCounts(
    e,
    multiclass(),
    new Map([
      [CLERIC, 2],
      [PALADIN, 0],
      ["other/~Tilde", 1],
      ["other/Half", 1.5],
    ]),
  );
  expect(valuesOf(entity)[SPENT]).toEqual({ [CLERIC]: 2, "other/~Tilde": 1, "other/Half": 1 });
  expect([...spentCounts(entity)]).toEqual([
    [CLERIC, 2],
    ["other/~Tilde", 1],
    ["other/Half", 1],
  ]);
  // Through an export and an import.
  const imported = readCharacterFile(JSON.stringify(entity)).characters[0].entity;
  expect([...spentCounts(imported)]).toEqual([...spentCounts(entity)]);
  expect(valuesOf(setSpentCounts(e, entity, new Map([[CLERIC, 0]])))).toEqual(valuesOf(multiclass()));
});

test("the reader gives the empty state for a value that is not valid, and keeps an id that no feature has", () => {
  for (const value of ["~:x", 3, null, ["~#set", []]]) expect([...spentCounts(withRaw(multiclass(), { [SPENT]: value }))]).toEqual([]);
  const mixed = withRaw(multiclass(), { [SPENT]: { [SENSE]: 1, [HANDS]: -1, "other/A": "2", "other/B": 0.5, "class/barbarian/rage": 3 } });
  expect([...spentCounts(mixed)]).toEqual([
    [SENSE, 1],
    ["class/barbarian/rage", 3],
  ]);
  // A count above the amount reads as the amount; the stored count stays.
  const above = withRaw(multiclass(), { [SPENT]: { [SENSE]: 7 } });
  expect(shown(above)[SENSE]).toBe(3);
  expect(spentCounts(above).get(SENSE)).toBe(7);
  // A key with a value that is not valid is a key: the old key is not read.
  expect(shown(withRaw(oldRecord(), { [SPENT]: "~:x" }))).toEqual(NONE);
  // The write keeps the id that no feature has.
  expect([...spentCounts(click(mixed, HANDS, 1))]).toEqual([
    [SENSE, 1],
    ["class/barbarian/rage", 3],
    [HANDS, 1],
  ]);
});

test("a character saved before ORC-467 shows the same spent counts, and opening the sheet writes nothing", () => {
  const old = oldRecord();
  const before = JSON.stringify(old);
  expect(shown(old)).toEqual({ ...NONE, [SHARED]: 1, [SENSE]: 2, [HANDS]: 6 });
  expect(JSON.stringify(old)).toBe(before);
  expect(valuesOf(old)[SPENT]).toBeUndefined();
});

test("the first click on a circle writes the counts by id, and removes the old key", () => {
  const old = oldRecord();
  const counts = shown(old);
  const moved = click(old, SENSE, 3);
  const values = valuesOf(moved);
  expect(values[OLD]).toBeUndefined();
  expect(values[SPENT]).toMatchObject({ [SHARED]: 1, [SENSE]: 3, [HANDS]: 6 });
  expect(shown(moved)).toEqual({ ...counts, [SENSE]: 3 });
  expect(playOf(moved).spent).toEqual({ ...playOf(old).spent, [SENSE]: 3 });
});

test("a record with the ids of the old engine shows its counts, and the first click moves them to the ids of the engine", () => {
  const old = setSpentCounts(
    engine(),
    multiclass(),
    new Map([
      ["class/paladin/Divine Sense", 2],
      ["class/barbarian/Rage", 1],
    ]),
  ) as StrictEntity;
  expect(shown(old)).toEqual({ ...NONE, [SENSE]: 2 });
  const moved = click(old, HANDS, 5);
  expect(shown(moved)).toEqual({ ...NONE, [SENSE]: 2, [HANDS]: 5 });
  // The id of a feature that the character does not have stays.
  expect(Object.keys(valuesOf(moved)[SPENT] as object).sort()).toEqual(["class/barbarian/Rage", HANDS, SENSE].sort());
  expect(shown(click(moved, SENSE, 0))).toEqual({ ...NONE, [HANDS]: 5 });
});

test("a cleric and paladin has one count of Channel Divinity; two old counts read as the larger one", () => {
  const old = setSpentCounts(
    engine(),
    multiclass(),
    new Map([
      [CLERIC, 2],
      [PALADIN, 1],
    ]),
  ) as StrictEntity;
  expect(shown(old)[SHARED]).toBe(2);
  expect(valuesOf(click(old, SHARED, 1))[SPENT]).toEqual({ [SHARED]: 1 });
});
