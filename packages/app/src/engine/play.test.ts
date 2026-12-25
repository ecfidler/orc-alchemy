import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, expect, test } from "vitest";
import { engine, loadEngine, type StrictEntity } from "./engine.ts";
import { characterFile, exportBundle, readCharacterFile } from "./import.ts";
import {
  acPick,
  setAcPick,
  setConcentration,
  setConditions,
  setCurrentHitPoints,
  setDeathSaves,
  setExhaustion,
  setHitDiceSpent,
  setInspiration,
  setTempHitPoints,
} from "./play.ts";
import { sheetOf } from "./sheet.ts";
import { setSpentCounts } from "./spent.ts";
import { playOf, withOldSpent } from "./test-play.ts";

beforeAll(() => loadEngine());

const charactersDir = join(import.meta.dirname, "../../../../fixtures/characters");
const readJson = (file: string) => JSON.parse(readFileSync(join(charactersDir, file), "utf8"));
const VALUES = "~:orcpub.entity.strict/values";
const valuesOf = (entity: StrictEntity) => (JSON.parse(JSON.stringify(entity))[VALUES] ?? {}) as Record<string, unknown>;
const storedAt = (entity: StrictEntity, key: string) => valuesOf(entity)[`~:${key}`];
/** The entity with these raw values set, as a record from another source could have them. */
const withRaw = (entity: StrictEntity, raw: Record<string, unknown>) => {
  const copy = JSON.parse(JSON.stringify(entity));
  copy[VALUES] = Object.assign(copy[VALUES] ?? {}, Object.fromEntries(Object.entries(raw).map(([key, value]) => [`~:${key}`, value])));
  return copy;
};

const LONG_REST = "orcpub.dnd.e5.units/long-rest";

/** The play state and the old AC pick, to compare after each step. */
const playState = (entity: StrictEntity) => ({ ...playOf(entity), acPick: acPick(entity) });

test("setValue takes the key with its full namespace and without ~:", () => {
  const e = engine();
  const warlock = readJson("warlock-10-drow.strict.json");
  expect(valuesOf(e.setValue(warlock, "orc-alchemy.play/temp-hit-points", 5))["~:orc-alchemy.play/temp-hit-points"]).toBe(5);
  // With ~: the engine makes a second tag: the key is lost to the readers.
  expect(Object.keys(valuesOf(e.setValue(warlock, "~:orc-alchemy.play/temp-hit-points", 5)))).toContain("~:~:orc-alchemy.play/temp-hit-points");
});

test("each key goes through setValue, evaluate, addLevel, removeLevel, export and import", () => {
  const e = engine();
  const warlock: StrictEntity = readJson("warlock-10-drow.strict.json");
  const builtBefore = JSON.stringify(e.evaluate(warlock).built);
  let entity: StrictEntity = warlock;
  entity = setCurrentHitPoints(e, entity, 31);
  entity = setTempHitPoints(e, entity, 8);
  entity = setDeathSaves(e, entity, { successes: 2, failures: 1 });
  entity = setHitDiceSpent(e, entity, new Map([[8, 3]]));
  entity = setSpentCounts(e, entity, new Map([["class/warlock/invocation/mire-the-mind", 1]])) as StrictEntity;
  entity = setConcentration(e, entity, "hex");
  entity = setConditions(e, entity, ["poisoned", "prone"]);
  entity = setExhaustion(e, entity, 2);
  entity = setInspiration(e, entity, true);
  entity = setAcPick(e, entity, { armor: "leather", shield: null });

  const expected = {
    ...playState(warlock),
    currentHp: 31,
    tempHp: 8,
    deathSaves: { successes: 2, failures: 1 },
    hitDiceSpent: { d8: 3 },
    spent: { "class/warlock/invocation/mire-the-mind": 1 },
    concentration: "hex",
    conditions: ["poisoned", "prone"],
    exhaustion: 2,
    inspiration: true,
    acPick: { armor: "leather", shield: null },
  };
  expect(playState(entity)).toEqual(expected);
  const record = valuesOf(entity);
  // The stored form is the table of the spec.
  expect(storedAt(entity, "orc-alchemy.play/death-saves")).toEqual({ "~:successes": 2, "~:failures": 1 });
  expect(storedAt(entity, "orc-alchemy.play/hit-dice-spent")).toEqual({ "~i8": 3 });
  expect(storedAt(entity, "orc-alchemy.play/conditions")).toEqual({ "~#set": ["~:poisoned", "~:prone"] });
  expect(storedAt(entity, "orc-alchemy.play/ac-pick")).toEqual({ "~:armor": "~:leather", "~:shield": null });
  expect(storedAt(entity, "orc-alchemy.play/concentration")).toBe("~:hex");

  // evaluate: built changes only by the current hit points.
  const built = e.evaluate(entity).built;
  expect(built["current-hit-points"]).toBe(31);
  expect(JSON.stringify({ ...built, "current-hit-points": null })).toBe(JSON.stringify({ ...JSON.parse(builtBefore), "current-hit-points": null }));

  // addLevel and removeLevel keep the values.
  entity = e.addLevel(entity, "warlock");
  expect(playState(entity)).toEqual(expected);
  entity = e.removeLevel(entity, "warlock");
  expect(playState(entity)).toEqual(expected);
  expect(valuesOf(entity)).toEqual(record);

  // Export and import, as one file and as a bundle.
  const one = readCharacterFile(JSON.stringify(characterFile({ entity }))).characters[0].entity;
  expect(valuesOf(one)).toEqual(record);
  expect(playState(one)).toEqual(expected);
  const bundle = readCharacterFile(JSON.stringify(exportBundle([{ entity }], "test"))).characters[0].entity;
  expect(valuesOf(bundle)).toEqual(record);
  expect(playState(bundle)).toEqual(expected);
});

test("each writer writes the empty state as no key", () => {
  const e = engine();
  const warlock: StrictEntity = readJson("warlock-10-drow.strict.json");
  let entity: StrictEntity = warlock;
  entity = setCurrentHitPoints(e, entity, 12);
  entity = setTempHitPoints(e, entity, 4);
  entity = setDeathSaves(e, entity, { successes: 1, failures: 0 });
  entity = setHitDiceSpent(e, entity, new Map([[8, 1]]));
  entity = setSpentCounts(e, entity, new Map([["class/barbarian/rage", 1]])) as StrictEntity;
  entity = setConcentration(e, entity, "bless");
  entity = setConditions(e, entity, ["prone"]);
  entity = setExhaustion(e, entity, 1);
  entity = setInspiration(e, entity, true);
  entity = setAcPick(e, entity, { armor: null, shield: null });

  entity = setCurrentHitPoints(e, entity, null);
  entity = setTempHitPoints(e, entity, 0);
  entity = setDeathSaves(e, entity, { successes: 0, failures: 0 });
  entity = setHitDiceSpent(e, entity, new Map([[8, 0]]));
  entity = setSpentCounts(e, entity, new Map()) as StrictEntity;
  entity = setConcentration(e, entity, null);
  entity = setConditions(e, entity, []);
  entity = setExhaustion(e, entity, 0);
  entity = setInspiration(e, entity, false);
  entity = setAcPick(e, entity, null);
  expect(valuesOf(entity)).toEqual(valuesOf(warlock));
});

test("the writers keep the counts in their limits", () => {
  const e = engine();
  const warlock: StrictEntity = readJson("warlock-10-drow.strict.json");
  expect(storedAt(setCurrentHitPoints(e, warlock, -4), "orcpub.dnd.e5.character/current-hit-points")).toBe(0);
  expect(storedAt(setTempHitPoints(e, warlock, -3), "orc-alchemy.play/temp-hit-points")).toBeUndefined();
  expect(storedAt(setTempHitPoints(e, warlock, 4.7), "orc-alchemy.play/temp-hit-points")).toBe(4);
  expect(storedAt(setDeathSaves(e, warlock, { successes: 5, failures: -1 }), "orc-alchemy.play/death-saves")).toEqual({ "~:successes": 3, "~:failures": 0 });
  expect(storedAt(setExhaustion(e, warlock, 9), "orc-alchemy.play/exhaustion")).toBe(6);
  expect(
    storedAt(
      setHitDiceSpent(
        e,
        warlock,
        new Map([
          [6, 1],
          [10, 2],
          [8, -1],
        ]),
      ),
      "orc-alchemy.play/hit-dice-spent",
    ),
  ).toEqual({ "~i10": 2, "~i6": 1 });
});

test("a value that is not valid reads as the empty state, and a count above its limit reads as the limit", () => {
  const warlock: StrictEntity = readJson("warlock-10-drow.strict.json");
  const empty = playState(warlock);
  expect(empty).toMatchObject({ tempHp: 0, hitDiceSpent: {}, spent: {}, concentration: null, conditions: [], exhaustion: 0, inspiration: false, acPick: null });
  const junk = withRaw(warlock, {
    "orcpub.dnd.e5.character/current-hit-points": "12",
    "orc-alchemy.play/temp-hit-points": 2.5,
    "orc-alchemy.play/death-saves": [2, 1],
    "orc-alchemy.play/hit-dice-spent": "~i10",
    "orc-alchemy.play/uses-spent": { "~:x": [1] },
    "orc-alchemy.play/concentration": "bless",
    "orc-alchemy.play/conditions": { "~#set": "~:prone" },
    "orc-alchemy.play/exhaustion": -2,
    "orc-alchemy.play/inspiration": "true",
    "orc-alchemy.play/ac-pick": { "~:armor": 3 },
  });
  expect(playState(junk)).toEqual(empty);

  const partly = withRaw(warlock, {
    "orcpub.dnd.e5.character/current-hit-points": 500,
    "orc-alchemy.play/death-saves": { "~:successes": 7, "~:failures": "x" },
    "orc-alchemy.play/hit-dice-spent": { "~i8": 4, "~i6": 0, "8": 2, "~i10": "2" },
    "orc-alchemy.play/conditions": { "~#set": ["~:prone", "~:bleeding", "poisoned"] },
    "orc-alchemy.play/exhaustion": 8,
    "orc-alchemy.play/ac-pick": { "~:armor": "~:leather" },
  });
  expect(playState(partly)).toEqual({
    ...empty,
    // The hit points stay as stored; the sheet shows no more than the maximum.
    currentHp: 500,
    deathSaves: { successes: 3, failures: 0 },
    hitDiceSpent: { d8: 4 },
    conditions: ["prone"],
    exhaustion: 6,
    acPick: { armor: "leather", shield: null },
  });
  expect(sheetOf(partly).currentHitPoints).toBeNull();
});

// ORC-316: feature uses. The fixture is a cleric 6 / paladin 3 / rogue 1 / wizard 1: two Channel Divinity features
// (2 uses and 1 use, both "rest"), Lay on Hands (a pool of 15), Divine Sense (3), Sneak Attack (each turn) and
// Arcane Recovery (day).
const MULTICLASS = join(import.meta.dirname, "../../e2e/cleric-6-paladin-3-rogue-1-wizard-1.strict.json");
const REST = "orcpub.dnd.e5.units/rest";
const FEATURES_USED = "orcpub.dnd.e5.character/features-used";
const multiclass = (): StrictEntity => JSON.parse(readFileSync(MULTICLASS, "utf8"));
test("an import makes the counts by id from the old record once: only with the old key and no counts of the app", () => {
  const e = engine();
  const old = {
    [FEATURES_USED]: {
      // Fewer than 5 uses: one string for each spent circle, and a circle past the amount does not count.
      [`~:${REST}`]: { "~#set": ["Channel Divinity-0", "Channel Divinity-7"] },
      // 5 or more: the string holds the uses left.
      [`~:${LONG_REST}`]: { "~#set": ["Lay on Hands-12", "Divine Sense-0", "Divine Sense-2"] },
      "~:orcpub.dnd.e5.units/turn": { "~#set": ["Sneak Attack-0"] },
    },
  };
  /** The entity as an import gives it, without the step that reads the old record. */
  const importedAs = (input: StrictEntity) => e.importCharacter(JSON.parse(JSON.stringify(input))).entity;
  const read = (input: StrictEntity) => readCharacterFile(JSON.stringify(input)).characters[0].entity;
  // The counts are written, the turn gets none, and the old key stays as it was.
  const expected = new Map([
    ["shared/channel-divinity", 1],
    ["class/paladin/divine-sense", 2],
    ["class/paladin/lay-on-hands", 3],
  ]);
  expect(read(withRaw(multiclass(), old))).toEqual(setSpentCounts(e, importedAs(withRaw(multiclass(), old)), expected));
  // A record that has the uses-spent key keeps its counts.
  const kept = withOldSpent(withRaw(multiclass(), old), LONG_REST, "Divine Sense", 3);
  expect(read(kept)).toEqual(importedAs(kept));
  // With no old key, or no string of a feature that the character has, nothing is written.
  expect(read(multiclass())).toEqual(importedAs(multiclass()));
  const none = withRaw(multiclass(), { [FEATURES_USED]: { [`~:${REST}`]: { "~#set": ["Other-0"] } } });
  expect(read(none)).toEqual(importedAs(none));
  // A record that has the spent counts by id (spent.ts) keeps its counts, also with the old key.
  const byId = setSpentCounts(e, withRaw(multiclass(), old), new Map([["class/paladin/divine-sense", 1]]));
  expect(read(byId)).toEqual(importedAs(byId));
});
