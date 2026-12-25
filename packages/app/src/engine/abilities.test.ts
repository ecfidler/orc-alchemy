import { beforeAll, expect, test } from "vitest";
import {
  abilityIncreases,
  baseScores,
  canDecrease,
  canIncrease,
  foldIncreases,
  increaseSectionName,
  type Method,
  nextPointCost,
  pointsLeft,
  rollScores,
  type Scores,
  STANDARD_SCORES,
  setBaseScores,
  swapAbilities,
} from "./abilities.ts";
import { evaluationOf } from "./character-2014.ts";
import { loadEngine } from "./engine.ts";
import { type Entity2014, engine2014 } from "./engine-2014.ts";
import { strictCharacter } from "./test-characters.ts";

const builtOf = (entity: Entity2014) => evaluationOf(entity).built;
const increasesOf = (name: string) => abilityIncreases(builtOf(strictCharacter(name).entity));
const all = (n: number): Scores => ({ str: n, dex: n, con: n, int: n, wis: n, cha: n });

beforeAll(() => loadEngine());

test("point buy costs 27 points for 15 15 15 8 8 8, and counts too many as negative", () => {
  expect(pointsLeft(all(8))).toBe(27);
  expect(pointsLeft({ ...all(8), str: 15, dex: 15, con: 15 })).toBe(0);
  expect(pointsLeft({ ...all(8), str: 14, dex: 13, con: 12 })).toBe(27 - 7 - 5 - 4);
  // wizard-5 was bought at 29 points.
  expect(pointsLeft({ str: 8, dex: 14, con: 14, int: 15, wis: 12, cha: 10 })).toBe(-2);
  // A score outside 8 to 15 has no cost.
  expect(pointsLeft({ ...all(8), str: 16 })).toBeNull();
  expect(pointsLeft({ ...all(8), str: 7 })).toBeNull();
});

test("point buy increases stop at 15, at a total of 20, and when the next step costs more than is left", () => {
  expect(canIncrease(all(8), "str", 8)).toBe(true);
  expect(canIncrease({ ...all(8), str: 15 }, "str", 15)).toBe(false);
  expect(canIncrease(all(8), "str", 20)).toBe(false);
  // 15 15 13 11 8 8 leaves 1 point: 13 to 14 costs 2, 8 to 9 costs 1.
  const scores = { ...all(8), str: 15, dex: 15, con: 13, int: 11 };
  expect(pointsLeft(scores)).toBe(1);
  expect(canIncrease(scores, "con", 13)).toBe(false);
  expect(canIncrease(scores, "wis", 8)).toBe(true);
  expect(canIncrease({ ...all(8), str: 15, dex: 15, con: 15 }, "int", 8)).toBe(false);
  // Out of range: no increase, but a decrease above 8.
  expect(canIncrease({ ...all(8), str: 16 }, "dex", 8)).toBe(false);
  expect(canDecrease({ ...all(8), str: 16 }, "str")).toBe(true);
  expect(canDecrease(all(8), "str")).toBe(false);
});

test("a roll is 4d6 dropping the lowest die, for each ability", () => {
  // Dice 1 2 3 4 for str, then 6 6 6 1, then 1 1 1 1, and so on round.
  const dice = [1, 2, 3, 4, 6, 6, 6, 1, 1, 1, 1, 1];
  let i = 0;
  const random = () => (dice[i++ % dice.length] - 1) / 6;
  expect(rollScores(random)).toEqual({ str: 9, dex: 18, con: 3, int: 9, wis: 18, cha: 3 });
  for (const score of Object.values(rollScores())) {
    expect(score).toBeGreaterThanOrEqual(3);
    expect(score).toBeLessThanOrEqual(18);
  }
});

test("a swap gives two abilities each other's scores", () => {
  expect(swapAbilities(STANDARD_SCORES, "str", "dex")).toEqual({ str: 14, dex: 15, con: 13, int: 12, wis: 10, cha: 8 });
  expect(swapAbilities(STANDARD_SCORES, "cha", "str")).toEqual({ str: 8, dex: 14, con: 13, int: 12, wis: 10, cha: 15 });
  // Two equal scores, or an ability with itself: nothing changes.
  expect(swapAbilities(all(10), "str", "wis")).toEqual(all(10));
  expect(swapAbilities(STANDARD_SCORES, "con", "con")).toEqual(STANDARD_SCORES);
});

test("the cost of the next point: 1 to 13, 2 from 13 to 15, none at 15 or outside 8 to 15", () => {
  const scores = { str: 8, dex: 12, con: 13, int: 14, wis: 15, cha: 16 };
  expect([nextPointCost(scores, "str"), nextPointCost(scores, "dex"), nextPointCost(scores, "con"), nextPointCost(scores, "int")]).toEqual([1, 1, 2, 2]);
  expect(nextPointCost(scores, "wis")).toBeNull();
  expect(nextPointCost(scores, "cha")).toBeNull();
  expect(nextPointCost({ ...all(8), str: 7 }, "str")).toBeNull();
});

test("the base scores read back as they were set, for each method", () => {
  expect(baseScores(strictCharacter("fighter-5").entity)).toEqual({
    method: "standard-roll",
    scores: { str: 16, dex: 12, con: 15, int: 10, wis: 13, cha: 8 },
  });
  const scores = { str: 9, dex: 10, con: 11, int: 12, wis: 13, cha: 14 };
  for (const method of ["manual-entry", "point-buy", "standard-roll", "standard-scores"] as Method[]) {
    const entity = setBaseScores(engine2014().emptyCharacter(), method, scores);
    expect(baseScores(entity)).toEqual({ method, scores });
    expect(baseScores(JSON.parse(JSON.stringify(entity)))).toEqual({ method, scores });
  }
});

test.each(["manual-entry", "point-buy", "standard-roll", "standard-scores"] as Method[])("%s builds the base scores plus the race's increases", (method) => {
  // A dwarf has Con +2.
  const dwarf = engine2014().select(engine2014().emptyCharacter(), ["race"], "dwarf");
  const scores = { str: 15, dex: 8, con: 14, int: 10, wis: 12, cha: 9 };
  expect(builtOf(setBaseScores(dwarf, method, scores)).abilities).toEqual({ ...scores, con: 16 });
});

test("without scores, each score is the one that the engine builds", () => {
  const empty = engine2014().emptyCharacter();
  expect(baseScores(empty)).toEqual({ method: null, scores: all(10) });
  const bought = engine2014().setChosenOption(empty, ["ability-scores"], { key: "point-buy" });
  expect(baseScores(bought)).toEqual({ method: "point-buy", scores: builtOf(bought).baseAbilities });
});

test("fighter-1's scores are reproduced by hand: a standard human with the standard scores", () => {
  let entity = engine2014().select(engine2014().emptyCharacter(), ["race"], "human");
  entity = engine2014().select(entity, ["race", "human", "subrace"], "damaran");
  entity = engine2014().select(entity, ["race", "human", "variant"], "standard-human");
  entity = setBaseScores(entity, "standard-scores", { str: 15, dex: 14, con: 13, int: 12, wis: 10, cha: 8 });
  expect(builtOf(entity).abilities).toEqual(builtOf(strictCharacter("fighter-1").entity).abilities);
  expect(builtOf(entity).abilities).toEqual({ str: 16, dex: 15, con: 14, int: 13, wis: 11, cha: 9 });
});

test("fighter-5's increases by source: Race, Subrace and Improvement, which add up to the total", () => {
  expect(increasesOf("fighter-5")).toEqual({
    str: [{ label: "Improvement", amount: 2 }],
    dex: [],
    con: [{ label: "Race", amount: 2 }],
    int: [],
    wis: [{ label: "Subrace", amount: 1 }],
    cha: [],
  });
});

test("the half-elf's two points are Race increases, with its fixed Cha +2", () => {
  const increases = increasesOf("fighter-3-wizard-2");
  expect([increases.str, increases.int, increases.cha, increases.dex]).toEqual([
    [{ label: "Race", amount: 1 }],
    [{ label: "Race", amount: 1 }],
    [{ label: "Race", amount: 2 }],
    [],
  ]);
});

test("fighter-20's improvements add up per ability, with the human's +1, and its Amulet of Health is Item", () => {
  const increases = increasesOf("fighter-20");
  expect(increases.str).toEqual([
    { label: "Race", amount: 1 },
    { label: "Improvement", amount: 4 },
  ]);
  // Con 13 + 1 + 3 is 17, and the amulet makes it 19.
  expect(increases.con).toEqual([
    { label: "Race", amount: 1 },
    { label: "Improvement", amount: 3 },
    { label: "Item", amount: 2 },
  ]);
});

test("an increase counts up to its maximum, and a class feature is Class", () => {
  const { built } = evaluationOf(engine2014().setClassLevel(engine2014().addClass(engine2014().emptyCharacter(), "barbarian", {}), "barbarian", 20, {}));
  const high = { ...built, baseAbilities: all(19), abilities: { ...built.abilities } };
  const race = { ability: "dex", amount: 2, max: 20, source: "elf", grant: { recordType: "races" } } as (typeof built.abilityIncreases)[number];
  const { str, dex } = abilityIncreases({ ...high, abilityIncreases: [...built.abilityIncreases, race], abilities: { ...high.abilities, str: 23, dex: 20 } });
  expect(str).toEqual([{ label: "Class", amount: 4 }]);
  expect(dex).toEqual([{ label: "Race", amount: 1 }]);
});

test("a box holds two tokens; more fold into one token with the sum of the rest", () => {
  const three = [
    { label: "Race", amount: 2 },
    { label: "Improvement", amount: 2 },
    { label: "Item", amount: 1 },
  ] as const;
  expect(foldIncreases([...three].slice(0, 2))).toEqual(three.slice(0, 2));
  expect(foldIncreases([...three])).toEqual([
    { label: "Race", amount: 2 },
    { label: "more", amount: 3 },
  ]);
  expect(foldIncreases([])).toEqual([]);
});

test("the heading of a choice of increases names the kind of choice and its source", () => {
  const asi = (actualPath: string[], sources: string[]) => increaseSectionName({ name: "Ability Score Improvement", sources, actualPath });
  expect(asi(["race", "half-elf", "asi"], ["Half-Elf"])).toBe("Ability Score Increase: Half-Elf");
  expect(asi(["class", "fighter", "levels", "level-4", "asi-or-feat", "ability-score-improvement", "asi"], ["Fighter"])).toBe(
    "Ability Score Improvement: Fighter 4",
  );
  expect(asi(["class", "fighter", "levels", "level-4", "asi-or-feat", "feat", "feats", "resilient", "asi"], ["Resilient"])).toBe(
    "Ability Score Increase: Resilient",
  );
  expect(asi(["asi"], [])).toBe("Ability Score Improvement");
});
