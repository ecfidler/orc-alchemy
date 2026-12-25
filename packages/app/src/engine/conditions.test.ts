import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, test } from "vitest";
import {
  type ConditionAction,
  concentrationNoteText,
  conditionsChange,
  disadvantageName,
  exhaustionEffects,
  exhaustionValueText,
  isIncapacitating,
  maxCaption,
  statusOf,
  statusTokens,
} from "./conditions.ts";
import { engine, loadEngine, type StrictEntity } from "./engine.ts";
import { type ConditionKey, engine2014, type PlayState } from "./engine-2014.ts";
import { setConcentration, setConditions, setCurrentHitPoints, setDeathSaves, setExhaustion } from "./play.ts";
import { applyPlay } from "./play-change.ts";
import { sheetOf } from "./sheet.ts";
import { testCharacter } from "./test-play.ts";

beforeAll(() => loadEngine());

/** The status part of the sheet of a character with this play state. */
const status = (play: Partial<PlayState> = {}) => {
  const character = testCharacter(play);
  return statusOf(character.play, character);
};

test("the tokens: the concentration mark, the conditions in the order of the menu, Unconscious at 0 hit points, then Exhaustion", () => {
  expect(statusTokens(status({ conditions: ["prone", "blinded"], currentHp: 0, concentration: "bless", exhaustion: 3 }))).toEqual([
    { kind: "concentration", spell: "bless" },
    { kind: "condition", condition: "blinded", automatic: false },
    { kind: "condition", condition: "prone", automatic: false },
    { kind: "condition", condition: "unconscious", automatic: true },
    { kind: "exhaustion", level: 3 },
  ]);
  expect(statusTokens(status())).toEqual([]);
});

test("the conditions that incapacitate have the heavy token border (ORC-486)", () => {
  expect(engine2014().CONDITION_KEYS.filter(isIncapacitating)).toEqual(["incapacitated", "paralyzed", "petrified", "stunned", "unconscious"]);
});

test("the cause of the speed is the name of the condition, Exhaustion or Dead (ORC-486)", () => {
  expect(status().speedCause).toBeNull();
  expect(status({ conditions: ["stunned", "grappled"] }).speedCause).toBe("Grappled");
  expect(status({ currentHp: 0 }).speedCause).toBe("Unconscious");
  expect(status({ exhaustion: 2 }).speedCause).toBe("Exhaustion");
  expect(status({ currentHp: 0, conditions: ["grappled"], deathSaves: { successes: 0, failures: 3 } }).speedCause).toBe("Dead");
});

test("the disadvantage of each roll has the names of its causes, in the order of the tokens", () => {
  const all = (names: string[]) => ({ str: names, dex: names, con: names, int: names, wis: names, cha: names });
  expect(status({ conditions: ["charmed", "paralyzed", "stunned"] }).disadvantage).toEqual({ checks: [], attacks: [], saves: all([]) });
  expect(status({ conditions: ["blinded", "poisoned", "restrained"], exhaustion: 3 }).disadvantage).toEqual({
    checks: ["Poisoned", "Exhaustion"],
    attacks: ["Blinded", "Poisoned", "Restrained", "Exhaustion"],
    saves: { ...all(["Exhaustion"]), dex: ["Restrained", "Exhaustion"] },
  });
  expect(disadvantageName(["Poisoned", "Exhaustion"])).toBe("Disadvantage: Poisoned, Exhaustion");
});

test("the caption of a halved maximum", () => {
  expect(maxCaption({ maxHitPoints: 45, baseMaxHitPoints: 45 })).toBeNull();
  expect(maxCaption({ maxHitPoints: 22, baseMaxHitPoints: 45 })).toBe("Maximum halved\u00a0· Exhaustion");
});

test("the text of the concentration note", () => {
  expect(concentrationNoteText("Bless", 10)).toBe("Concentration on Bless: Constitution save, DC 10.");
});

test("the popup of the token: the six levels, the levels that apply in bold", () => {
  const effects = exhaustionEffects(2);
  expect(effects.map((effect) => effect.text)).toEqual([
    "Disadvantage on ability checks",
    "Speed halved",
    "Disadvantage on attack rolls and saving throws",
    "Hit point maximum halved",
    "Speed reduced to 0",
    "Death",
  ]);
  expect(effects.filter((effect) => effect.applies).map((effect) => effect.level)).toEqual([1, 2]);
  expect(exhaustionEffects(0).some((effect) => effect.applies)).toBe(false);
  expect(exhaustionValueText(2, 6)).toBe("level 2 of 6");
});

const warlock = (): StrictEntity => JSON.parse(readFileSync(join(import.meta.dirname, "../../../../fixtures/characters/warlock-10-drow.strict.json"), "utf8"));
const apply = (entity: StrictEntity, action: ConditionAction) => applyPlay(engine(), entity, undefined, conditionsChange(action));

describe("the conditions", () => {
  test("add and remove write the whole set of conditions in the order of the list, and the rest of the record stays", () => {
    const e = engine();
    const added = apply(setConditions(e, warlock(), ["prone"]), { kind: "add", condition: "blinded" });
    expect(added).toEqual({ entity: setConditions(e, warlock(), ["blinded", "prone"]), status: "Blinded added." });
    const removed = apply(added.entity, { kind: "remove", condition: "prone" });
    expect(removed).toEqual({ entity: setConditions(e, warlock(), ["blinded"]), status: "Prone removed." });
    // The last condition takes the key away: the record is as it was.
    expect(apply(removed.entity, { kind: "remove", condition: "blinded" })).toEqual({ entity: warlock(), status: "Blinded removed." });
  });

  test("an action that changes nothing keeps the record and gives no status", () => {
    const e = engine();
    const entity = setConditions(e, warlock(), ["prone"]) as StrictEntity;
    expect(apply(entity, { kind: "add", condition: "prone" })).toEqual({ entity, status: "" });
    expect(apply(entity, { kind: "remove", condition: "poisoned" })).toEqual({ entity, status: "" });
    expect(apply(entity, { kind: "end-concentration", name: "Bless" })).toEqual({ entity, status: "" });
  });

  test("the X of the concentration mark removes the mark and nothing else", () => {
    const e = engine();
    const entity = setConcentration(e, setConditions(e, warlock(), ["prone"]), "hold-person");
    expect(apply(entity, { kind: "end-concentration", name: "Hold Person" })).toEqual({
      entity: setConditions(e, warlock(), ["prone"]),
      status: "Concentration on Hold Person ended.",
    });
  });

  test("a condition that incapacitates ends the concentration, and the status says so", () => {
    const e = engine();
    const entity = setConcentration(e, warlock(), "bless");
    expect(apply(entity, { kind: "add", condition: "stunned" })).toEqual({
      entity: setConditions(e, warlock(), ["stunned"]),
      status: "Stunned added. Concentration on Bless ended.",
    });
    expect(apply(entity, { kind: "add", condition: "prone" }).status).toBe("Prone added.");
  });

  test("the sheet shows the conditions and speed 0 with its cause; Unconscious at 0 hit points is not in the record", () => {
    const e = engine();
    const plain = sheetOf(warlock());
    expect(plain).toMatchObject({ conditions: [], speedCause: null });
    expect(plain.speeds[0]?.feet).toBeGreaterThan(0);
    const stored = (condition: ConditionKey) => ({ condition, automatic: false });
    const restrained = sheetOf(setConditions(e, warlock(), ["restrained", "poisoned"]));
    expect(restrained.conditions).toEqual([stored("poisoned"), stored("restrained")]);
    expect(restrained.speedCause).toBe("Restrained");
    expect(restrained.speeds.map((speed) => speed.feet)).toEqual(plain.speeds.map(() => 0));
    expect(restrained.speeds.map((speed) => speed.label)).toEqual(plain.speeds.map((speed) => speed.label));
    const down = sheetOf(setCurrentHitPoints(e, warlock(), 0));
    expect(down).toMatchObject({ conditions: [{ condition: "unconscious", automatic: true }], speedCause: "Unconscious" });
  });
});

/** The hit point maximum of the engine for the warlock, and its half. */
const full = () => sheetOf(warlock()).baseMaxHitPoints;
const half = () => Math.floor(full() / 2);

describe("exhaustion (ORC-323)", () => {
  const exhaust = (entity: StrictEntity, level: number) => apply(entity, { kind: "exhaustion", level });

  test("the menu adds exhaustion at level 1; the circles change it; level 0 takes the key away", () => {
    const e = engine();
    expect(exhaust(warlock(), 1)).toEqual({ entity: setExhaustion(e, warlock(), 1), status: "Exhaustion added." });
    expect(exhaust(setExhaustion(e, warlock(), 1), 2)).toEqual({ entity: setExhaustion(e, warlock(), 2), status: "Exhaustion 1 → 2." });
    expect(exhaust(setExhaustion(e, warlock(), 2), 0)).toEqual({ entity: warlock(), status: "Exhaustion removed." });
    // The same level, or a level past 6, changes nothing past the limit.
    const two = setExhaustion(e, warlock(), 2);
    expect(exhaust(two, 2)).toEqual({ entity: two, status: "" });
    expect(exhaust(setExhaustion(e, warlock(), 6), 7)).toEqual({ entity: setExhaustion(e, warlock(), 6), status: "" });
  });

  test("level 4 writes the current hit points down to the halved maximum; they do not come back below level 4", () => {
    const e = engine();
    const four = exhaust(setExhaustion(e, warlock(), 3), 4);
    expect(four).toEqual({
      entity: setCurrentHitPoints(e, setExhaustion(e, warlock(), 4), half()),
      status: `Exhaustion 3 → 4, hit points ${full()} → ${half()}.`,
    });
    expect(sheetOf(four.entity)).toMatchObject({ currentHitPoints: null, maxHitPoints: half(), baseMaxHitPoints: full() });
    const three = exhaust(four.entity, 3);
    expect(three.entity).toEqual(setCurrentHitPoints(e, setExhaustion(e, warlock(), 3), half()));
    expect(sheetOf(three.entity)).toMatchObject({ currentHitPoints: half(), maxHitPoints: full() });
    // Hit points at the halved maximum or below stay.
    const low = setCurrentHitPoints(e, setExhaustion(e, warlock(), 3), 10);
    expect(exhaust(low, 4)).toEqual({ entity: setCurrentHitPoints(e, setExhaustion(e, warlock(), 4), 10), status: "Exhaustion 3 → 4." });
  });

  test("level 6 shows Dead and changes no hit points and no death saves; it ends the concentration", () => {
    const e = engine();
    const at = (level: number) => setDeathSaves(e, setCurrentHitPoints(e, setExhaustion(e, warlock(), level), 7), { successes: 1, failures: 1 });
    const six = exhaust(at(5), 6);
    expect(six.entity).toEqual(at(6));
    expect(sheetOf(six.entity)).toMatchObject({ exhaustion: 6, currentHitPoints: 7, deathSaves: { successes: 1, failures: 1 } });
    expect(sheetOf(six.entity).speeds.every((speed) => speed.feet === 0)).toBe(true);
    expect(exhaust(setConcentration(e, at(5), "bless"), 6)).toEqual({ entity: at(6), status: "Exhaustion 5 → 6. Concentration on Bless ended." });
  });

  test("the sheet at each level from 0 to 6: the speed halves from 2 and is 0 from 5, the maximum halves from 4", () => {
    const e = engine();
    const speed = sheetOf(warlock()).speeds[0]?.feet ?? 0;
    const rows = [0, 1, 2, 3, 4, 5, 6].map((level) => {
      const sheet = sheetOf(setExhaustion(e, warlock(), level));
      return [sheet.speeds[0]?.feet, sheet.speedCause, sheet.maxHitPoints];
    });
    const h = Math.floor(speed / 2);
    expect(rows).toEqual([
      [speed, null, full()],
      [speed, null, full()],
      [h, "Exhaustion", full()],
      [h, "Exhaustion", full()],
      [h, "Exhaustion", half()],
      [0, "Exhaustion", half()],
      [0, "Dead", half()],
    ]);
  });
});
