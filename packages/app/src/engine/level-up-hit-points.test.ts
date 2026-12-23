// The hit points of one level up (ORC-596, docs/design/level-up.md "Hit points").
import { beforeAll, expect, test } from "vitest";
import { STANDARD_SCORES, setBaseScores } from "./abilities.ts";
import { storedHitPoints } from "./classes.ts";
import { engine, loadEngine, type StrictEntity } from "./engine.ts";
import { rollLevelUp, setLevelUpMethod, typeLevelUp } from "./level-up.ts";
import { character, levelUp, pick } from "./test-level-up.ts";

beforeAll(() => loadEngine());

const path = (classKey: string, level: number) => ["class", classKey, "levels", `level-${level}`, "hit-points"];
const withHitPoints = (entity: StrictEntity, classKey: string, level: number, method: string, value: number) =>
  engine().setField(entity, [...path(classKey, level), method], value) as StrictEntity;
const withCon = (entity: StrictEntity, con: number) => setBaseScores(entity, "standard-scores", { ...STANDARD_SCORES, con });

test("a Bard 1 gets level 2: Average is picked", () => {
  const { hitPoints, pages } = levelUp(character("bard", 1), "bard").show();
  // The standard scores have Constitution 13. The maximum is 8 + 1 at level 1.
  expect(hitPoints).toEqual({ path: path("bard", 2), die: 8, value: 5, stored: "average", bonus: 1, otherBonuses: false, from: 9, to: 15 });
  expect(pages[0]).toEqual({ id: "hit-points", name: "Hit points", left: 0 });
});

test("a Bard 2 whose level 2 has the average: Average is picked, 5 from the d8", () => {
  const { hitPoints } = levelUp(withHitPoints(character("bard", 2), "bard", 2, "average", 5), "bard").show();
  expect(hitPoints).toMatchObject({ path: path("bard", 3), die: 8, value: 5, stored: "average", from: 15, to: 21 });
});

test.each(["roll", "manual-entry"])("a Bard 2 whose level 2 has the method %s: nothing is picked, and Hit points has the mark 1", (method) => {
  const { hitPoints, marks } = levelUp(withHitPoints(character("bard", 2), "bard", 2, method, 5), "bard").show();
  expect(hitPoints).toMatchObject({ value: null, stored: null });
  expect(marks["Hit points"]).toBe(1);
});

test("Roll or type starts at the average; a typed 9 on a d8 changes nothing; a roll can be repeated", () => {
  const e = engine();
  const { start, show } = levelUp(character("bard", 1), "bard");
  const typed = setLevelUpMethod(e, start, show().hitPoints, "by-level");
  const { hitPoints } = show(typed);
  expect(hitPoints).toMatchObject({ value: 5, stored: "manual-entry" });
  for (const value of [9, 0, 2.5, Number.NaN]) expect(typeLevelUp(e, typed, hitPoints, value)).toBe(typed);
  expect(show(typeLevelUp(e, typed, hitPoints, 8)).hitPoints).toMatchObject({ value: 8, to: 18 });

  const rolled = rollLevelUp(
    e,
    rollLevelUp(e, typed, hitPoints, () => 0),
    hitPoints,
    () => 0.9,
  );
  const after = show(rolled).hitPoints;
  expect(after).toMatchObject({ value: 8, stored: "roll" });
  // A click on the method that is picked keeps the roll. Average replaces it.
  expect(setLevelUpMethod(e, rolled, after, "by-level")).toBe(rolled);
  expect(setLevelUpMethod(e, rolled, after, "average")).toEqual(start);
});

test("a Fighter 4 whose level 3 has no hit points: Average for level 5 leaves level 3 with none", () => {
  const e = engine();
  const four = [2, 4].reduce((entity, level) => withHitPoints(entity, "fighter", level, "average", 6), character("fighter", 4));
  const { start, show } = levelUp(four, "fighter");
  expect(show().hitPoints.stored).toBeNull();
  const draft = setLevelUpMethod(e, start, show().hitPoints, "average");
  expect(storedHitPoints(draft, path("fighter", 5))).toEqual({ method: "average", value: 6 });
  expect(storedHitPoints(draft, path("fighter", 3))).toBeNull();
});

test("a Bard 2 with Constitution 14 and no hit points set for level 3: the maximum rises by 2", () => {
  const bard = withHitPoints(withCon(character("bard", 2), 14), "bard", 2, "roll", 3);
  const { hitPoints } = levelUp(bard, "bard").show();
  expect(hitPoints).toMatchObject({ value: null, bonus: 2 });
  expect(hitPoints.to - hitPoints.from).toBe(2);
});

test("a Fighter 3 with Constitution 15 puts one point in Constitution at level 4: the maximum rises by 4 more", () => {
  const { start, show } = levelUp(withCon(character("fighter", 3), 15), "fighter");
  const row = "class/fighter/levels/level-4/asi-or-feat";
  const point = pick(start, { [row]: ["ability-score-improvement"], [`${row}/ability-score-improvement/asi`]: ["orcpub.dnd.e5.character/con"] });
  expect(show(point).hitPoints.to - show().hitPoints.to).toBe(4);
  expect(show(point).hitPoints.bonus).toBe(3);
});

test("Draconic Resilience adds 1 at each level: the row is Constitution and other bonuses", () => {
  const sorcerer = character("sorcerer", 1, { "class/sorcerer/levels/level-1/sorcerous-origin": ["draconic-bloodline"] });
  const { hitPoints } = levelUp(sorcerer, "sorcerer").show();
  expect(hitPoints).toMatchObject({ value: 4, bonus: 2, otherBonuses: true });
  expect(hitPoints.to - hitPoints.from).toBe(6);
});
