// Tests of the spent counts by id (ORC-467, docs/design/features-and-traits.md, "The record" and "Spent uses move to
// the id"): the reader, the read of a record saved before ORC-467, the move at the first write, and two counts for two
// features of the same name.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, expect, test } from "vitest";
import { engine, loadEngine, type StrictEntity } from "./engine.ts";
import { readCharacterFile } from "./import.ts";
import { setFeatureUsesSpent } from "./play.ts";
import { toSheet } from "./sheet.ts";
import { featureUses } from "./sheet-features.ts";
import { featureSpent, resourceSpent, setFeatureSpent, setSpentCounts, spentCounts, spentToWrite } from "./spent.ts";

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
 * Cleric 6 / paladin 3 / rogue 1 / wizard 1: Channel Divinity of the cleric (2 uses) and of the paladin (1 use), both
 * with the unit "rest"; Divine Sense (3), Lay on Hands (15), Arcane Recovery (1) and Sneak Attack (each turn).
 */
const multiclass = (): StrictEntity => JSON.parse(readFileSync(join(import.meta.dirname, "../../e2e/cleric-6-paladin-3-rogue-1-wizard-1.strict.json"), "utf8"));
const REST = "orcpub.dnd.e5.units/rest";
const LONG_REST = "orcpub.dnd.e5.units/long-rest";
const CLERIC = "class/cleric/Channel Divinity";
const PALADIN = "class/paladin/Channel Divinity";

const sheetOf = (entity: StrictEntity) => toSheet(engine().evaluate(entity).built, entity);
/** The spent count of each feature with uses of the sheet, by id. */
const shown = (entity: StrictEntity) => Object.fromEntries(featureUses(sheetOf(entity)).map((u) => [u.id, u.spent]));
/** The write of a circle of the use bubble, as routes.tsx makes it. */
const click = (entity: StrictEntity, id: string, spent: number) => setFeatureSpent(engine(), entity, featureUses(sheetOf(entity)), id, spent);

/** A record saved before ORC-467: the old key only. */
function oldRecord() {
  const e = engine();
  let entity = setFeatureUsesSpent(e, multiclass(), REST, "Channel Divinity", 1);
  entity = setFeatureUsesSpent(e, entity, LONG_REST, "Divine Sense", 2);
  entity = setFeatureUsesSpent(e, entity, LONG_REST, "Lay on Hands", 6);
  // A feature that the character does not have now.
  return setFeatureUsesSpent(e, entity, LONG_REST, "Rage", 2);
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
  const mixed = withRaw(multiclass(), { [SPENT]: { [CLERIC]: 1, [PALADIN]: -1, "other/A": "2", "other/B": 0.5, "class/barbarian/Rage": 3 } });
  expect([...spentCounts(mixed)]).toEqual([
    [CLERIC, 1],
    ["class/barbarian/Rage", 3],
  ]);
  // A count above the amount reads as the amount; the stored count stays.
  const above = withRaw(multiclass(), { [SPENT]: { [PALADIN]: 4 } });
  expect(featureSpent(above, { id: PALADIN, units: REST, name: "Channel Divinity" }, 1)).toBe(1);
  expect(shown(above)[PALADIN]).toBe(1);
  // A key with a value that is not valid is a key: the old key is not read.
  const both = withRaw(oldRecord(), { [SPENT]: "~:x" });
  expect(featureSpent(both, { id: PALADIN, units: REST, name: "Channel Divinity" })).toBe(0);
  // The write keeps the id that no feature has.
  expect([...spentCounts(click(mixed, PALADIN, 1))]).toEqual([
    [CLERIC, 1],
    ["class/barbarian/Rage", 3],
    [PALADIN, 1],
  ]);
});

test("a character saved before ORC-467 shows the same spent counts, and opening the sheet writes nothing", () => {
  const old = oldRecord();
  const before = JSON.stringify(old);
  expect(shown(old)).toEqual({
    "class/paladin/Divine Sense": 2,
    "class/paladin/Lay on Hands": 6,
    "class/wizard/Arcane Recovery": 0,
    // The two features read the one old count, each against its own amount.
    [CLERIC]: 1,
    [PALADIN]: 1,
    "class/rogue/Sneak Attack": 0,
  });
  expect(JSON.stringify(old)).toBe(before);
  expect(valuesOf(old)[SPENT]).toBeUndefined();
});

test("the first click on a circle writes the counts by id with the count of each feature, and removes the old key", () => {
  const old = oldRecord();
  const counts = shown(old);
  const moved = click(old, "class/paladin/Divine Sense", 3);
  const values = valuesOf(moved);
  expect(values[OLD]).toBeUndefined();
  expect(values[SPENT]).toEqual({
    [CLERIC]: 1,
    [PALADIN]: 1,
    "class/paladin/Divine Sense": 3,
    "class/paladin/Lay on Hands": 6,
  });
  // The count of the old key for Rage, which the character does not have, does not move.
  expect(shown(moved)).toEqual({ ...counts, "class/paladin/Divine Sense": 3 });
  // spentToWrite of a record without the counts by id is the move; with them, their counts.
  expect([...spentToWrite(old, featureUses(sheetOf(old)))].sort()).toEqual(
    [
      [CLERIC, 1],
      [PALADIN, 1],
      ["class/paladin/Divine Sense", 2],
      ["class/paladin/Lay on Hands", 6],
    ].sort(),
  );
  expect([...spentToWrite(moved, [])]).toEqual([...spentCounts(moved)]);
});

test("a resource reads its count by its id, or the larger old count of the features that it replaces (ORC-469)", () => {
  const SHARED = "shared/channel-divinity";
  const replaced = [
    { id: SHARED, units: REST, name: "Channel Divinity" },
    { id: SHARED, units: LONG_REST, name: "Divine Sense" },
  ];
  const old = oldRecord();
  expect(resourceSpent(old, SHARED, replaced)).toBe(2);
  expect(resourceSpent(old, SHARED, replaced, 1)).toBe(1);
  expect(resourceSpent(old, SHARED, [])).toBe(0);
  // The move writes the larger old count once, under the id of the count.
  expect(spentToWrite(old, replaced)).toEqual(new Map([[SHARED, 2]]));
  // With the counts by id, the old key is not read.
  const moved = setSpentCounts(engine(), old, new Map([[SHARED, 1]]));
  expect(resourceSpent(moved, SHARED, replaced)).toBe(1);
  expect(resourceSpent(moved, "resource/monk/ki", [])).toBe(0);
});

test("two features with the same name in two classes have two counts: Channel Divinity of a cleric and of a paladin", () => {
  let entity = click(multiclass(), CLERIC, 2);
  expect([shown(entity)[CLERIC], shown(entity)[PALADIN]]).toEqual([2, 0]);
  entity = click(entity, PALADIN, 1);
  expect([shown(entity)[CLERIC], shown(entity)[PALADIN]]).toEqual([2, 1]);
  entity = click(entity, CLERIC, 0);
  expect([shown(entity)[CLERIC], shown(entity)[PALADIN]]).toEqual([0, 1]);
  expect(valuesOf(entity)[SPENT]).toEqual({ [PALADIN]: 1 });
});
