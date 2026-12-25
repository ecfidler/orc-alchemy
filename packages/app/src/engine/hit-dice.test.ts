import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, expect, test } from "vitest";
import { engine, loadEngine, type StrictEntity } from "./engine.ts";
import { type HitDiceAction, hitDiceChange, rollDie, spendStatus, validRoll } from "./hit-dice.ts";
import { setCurrentHitPoints, setDeathSaves, setHitDiceSpent, setTempHitPoints } from "./play.ts";
import { applyPlay } from "./play-change.ts";
import { sheetOf } from "./sheet.ts";

beforeAll(() => loadEngine());

const strict = (path: string): StrictEntity => JSON.parse(readFileSync(join(import.meta.dirname, path), "utf8"));
const e2e = (name: string) => strict(`../../e2e/${name}.strict.json`);

test("a multiclass character has one entry for each die size, the largest first; two classes with one die size share it", () => {
  // Cleric 6 (d8), paladin 3 (d10), rogue 1 (d8), wizard 1 (d6).
  const sheet = sheetOf(e2e("cleric-6-paladin-3-rogue-1-wizard-1"));
  expect(sheet.hitDice).toEqual([
    { die: 10, total: 3, left: 3 },
    { die: 8, total: 7, left: 7 },
    { die: 6, total: 1, left: 1 },
  ]);
});

test("a multiclass character with two die sizes: wizard 3 (d6) and warlock 2 (d8)", () => {
  expect(sheetOf(e2e("wizard-3-warlock-2")).hitDice).toEqual([
    { die: 8, total: 2, left: 2 },
    { die: 6, total: 3, left: 3 },
  ]);
});

test("two classes with the same die size are one pair: cleric 5 and warlock 3 are 8 d8", () => {
  expect(sheetOf(e2e("cleric-5-warlock-3")).hitDice).toEqual([{ die: 8, total: 8, left: 8 }]);
});

test("the sheet reads the spent dice of the record, and a count above the dice of a size reads as all spent", () => {
  const e = engine();
  const entity = setHitDiceSpent(
    e,
    e2e("cleric-6-paladin-3-rogue-1-wizard-1"),
    new Map([
      [8, 2],
      [6, 4],
      [12, 1],
    ]),
  );
  expect(sheetOf(entity).hitDice).toEqual([
    { die: 10, total: 3, left: 3 },
    { die: 8, total: 7, left: 5 },
    { die: 6, total: 1, left: 0 },
  ]);
});

test("a roll is a whole number from 1 to the die size", () => {
  expect(validRoll(1, 10)).toBe(1);
  expect(validRoll(10, 10)).toBe(10);
  for (const roll of [0, 11, -1, 2.5, null, undefined, Number.NaN]) expect(validRoll(roll, 10)).toBeNull();
});

test("Roll for me gives each face of the die from the random source", () => {
  expect(rollDie(10, () => 0)).toBe(1);
  expect(rollDie(10, () => 0.65)).toBe(7);
  expect(rollDie(10, () => 0.9999)).toBe(10);
  expect(rollDie(6, () => 1)).toBe(6);
});

test("the status texts", () => {
  expect(spendStatus(10, 7, 2, 9)).toBe("Hit die d10: 7 + 2 = 9 healed.");
  expect(spendStatus(8, 5, 0, 5)).toBe("Hit die d8: 5 + 0 = 5 healed.");
  expect(spendStatus(6, 4, -1, 3)).toBe("Hit die d6: 4 − 1 = 3 healed.");
  expect(spendStatus(6, 1, -3, 0)).toBe("Hit die d6: 1 − 3 = −2, 0 healed.");
});

/** Cleric 6 / paladin 3 / rogue 1 / wizard 1: 3 d10, 7 d8 and 1 d6, Constitution +1, 91 hit points. */
const multiclass = () => e2e("cleric-6-paladin-3-rogue-1-wizard-1");
const spent = (entity: StrictEntity, ...dice: [die: number, n: number][]) => setHitDiceSpent(engine(), entity, new Map(dice));
const apply = (entity: StrictEntity, action: HitDiceAction) => applyPlay(engine(), entity, undefined, hitDiceChange(action));

test("Spend heals by the Heal rule, clears the death saves and spends one die of that size", () => {
  const e = engine();
  const tired = setTempHitPoints(e, setCurrentHitPoints(e, multiclass(), 10), 4);
  expect(apply(setDeathSaves(e, tired, { successes: 1, failures: 1 }), { kind: "spend", die: 8, roll: 5 })).toEqual({
    entity: spent(setCurrentHitPoints(e, tired, 16), [8, 1]),
    status: "Hit die d8: 5 + 1 = 6 healed.",
  });
});

test("Spend stops at the maximum and writes no value there; at full hit points it spends the die too", () => {
  expect(apply(setCurrentHitPoints(engine(), multiclass(), 88), { kind: "spend", die: 6, roll: 6 }).entity).toEqual(spent(multiclass(), [6, 1]));
  expect(apply(multiclass(), { kind: "spend", die: 10, roll: 10 })).toEqual({
    entity: spent(multiclass(), [10, 1]),
    status: "Hit die d10: 10 + 1 = 11 healed.",
  });
});

test("Regain gives one die back and does not change the hit points or the death saves; the last die back takes the key away", () => {
  const e = engine();
  const down = setDeathSaves(e, setCurrentHitPoints(e, multiclass(), 0), { successes: 0, failures: 2 });
  const once = apply(spent(down, [10, 2]), { kind: "regain", die: 10 });
  expect(once).toEqual({ entity: spent(down, [10, 1]), status: "Hit die d10 regained." });
  expect(apply(once.entity, { kind: "regain", die: 10 }).entity).toEqual(down);
});

test("an action that cannot be done changes nothing: Spend with no die left or a wrong roll, Regain with none spent", () => {
  const entity = spent(multiclass(), [6, 1]) as StrictEntity;
  const nothing = { entity, status: "" };
  expect(apply(entity, { kind: "spend", die: 6, roll: 3 })).toEqual(nothing);
  expect(apply(entity, { kind: "spend", die: 8, roll: 9 })).toEqual(nothing);
  expect(apply(entity, { kind: "spend", die: 12, roll: 3 })).toEqual(nothing);
  expect(apply(entity, { kind: "regain", die: 8 })).toEqual(nothing);
});

test("a stored count above the dice of a size counts as all spent; Regain writes one less than the dice", () => {
  expect(apply(spent(multiclass(), [10, 9]), { kind: "regain", die: 10 }).entity).toEqual(spent(multiclass(), [10, 2]));
});
