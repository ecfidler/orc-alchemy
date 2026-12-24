// The class that the Level up popup opens with, and the open step of the builder from before the level (ORC-600).
import { beforeAll, expect, test } from "vitest";
import type { BuilderStep } from "../engine/builder.ts";
import { loadEngine } from "../engine/engine.ts";
import { character, stateOf } from "../engine/test-level-up.ts";
import { defaultClass, firstOpenStep, levelUpRefusal } from "./run.ts";

beforeAll(() => loadEngine());

const classes = (...list: [key: string, level: number][]) => list.map(([key, level]) => ({ key, level }));

test("the class with the highest level is picked, and the first of equals", () => {
  expect(defaultClass(classes(["fighter", 3], ["rogue", 5]))).toBe("rogue");
  expect(defaultClass(classes(["fighter", 3], ["rogue", 3]))).toBe("fighter");
  // A class of a pack that is not loaded has the level 0.
  expect(defaultClass(classes(["rune-knight", 0], ["rogue", 1]))).toBe("rogue");
  expect(defaultClass(classes(["rune-knight", 0]))).toBeNull();
  expect(defaultClass([])).toBeNull();
});

test("a character at level 20 or more, or with no class to raise, cannot level up, and the text gives the reason", () => {
  expect(levelUpRefusal(19, "fighter")).toBeNull();
  for (const level of [20, 21]) expect(levelUpRefusal(level, "fighter")).toBe("You cannot level up: level 20 is the highest level.");
  expect(levelUpRefusal(20, null)).toBe("You cannot level up: level 20 is the highest level.");
  expect(levelUpRefusal(0, null)).toBe("You cannot level up: choose a class in the character builder first.");
});

test("the first step with an open choice; the steps Equipment and Description do not count", () => {
  const { steps } = stateOf(character("fighter", 1));
  expect(firstOpenStep(steps)).toBe("Class");
  const only = (...names: string[]) => steps.map((step): BuilderStep => (names.includes(step.name) ? step : { ...step, selections: [] }));
  expect(firstOpenStep(only("Proficiencies", "Equipment"))).toBe("Proficiencies");
  expect(firstOpenStep(only("Equipment", "Description"))).toBeNull();
});
