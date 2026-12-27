import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, expect, test } from "vitest";
import { builderSteps, unfilled } from "./builder.ts";
import { evaluationOf, optionsOf } from "./character-2014.ts";
import { type Content, engine, loadEngine } from "./engine.ts";
import { engine2014 } from "./engine-2014.ts";

// These tests are apart from builder.test.ts because each one evaluates a
// whole character. vitest runs files in parallel, but the tests in one file
// in sequence, so in one file they set the time of the whole suite.

const fixturesDir = join(import.meta.dirname, "../../../../fixtures");

beforeAll(() => loadEngine());

/** The steps of a character of autofill with the seed. */
const filledSteps = (seed: number, content: Content = { homebrew: undefined }) =>
  builderSteps(evaluationOf(engine2014().autofill(engine2014().emptyCharacter(), { ...optionsOf(content), seed }), content).selections);

test.each(Array.from({ length: 20 }, (_, i) => i + 1))("autofill with seed %i leaves nothing unfilled", (seed) => {
  expect(unfilled(filledSteps(seed))).toEqual([]);
});

test.each([1, 2, 3, 4, 5])("autofill with a pack loaded, with seed %i, leaves nothing unfilled", (seed) => {
  // The app passes the stored packs to autofill, so a random character can take homebrew options.
  const text = readFileSync(join(fixturesDir, "orcbrew", "duplicate-external-b.orcbrew"), "utf8");
  const homebrew = engine().parseOrcbrew(text, { name: "duplicate-external-b" }).data!;
  expect(unfilled(filledSteps(seed, { homebrew }))).toEqual([]);
});
