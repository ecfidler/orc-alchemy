import { beforeAll, expect, test } from "vitest";
import { type BuilderSelection, builderSteps, openingStep, remainingByStep, withSpellsToPrepare } from "./builder.ts";
import { evaluationOf } from "./character-2014.ts";
import { loadEngine2014 } from "./engine-2014.ts";
import type { Spellcasting } from "./sheet.ts";
import { buildCharacter } from "./test-characters.ts";

// A spell to prepare is a pick left of the Spells step (ORC-504, docs/design/character-builder.md "The step rail").
// Apart from builder.test.ts, which is near the limit of lines of a file.

beforeAll(() => loadEngine2014());

test("with the sheet, the Spells step counts the spells to prepare and the spells to remove; the step that opens does not (ORC-504)", () => {
  // No pick is left on any step, and the Spells step has nothing to pick.
  const steps = builderSteps(evaluationOf(buildCharacter([["barbarian", 1]]).entity).selections).map((s) => ({
    ...s,
    selections: [] as BuilderSelection[],
  }));
  const spells = steps.findIndex((s) => s.name === "Spells");
  /** A sheet with these spells to prepare of each class: null with no known limit, and below 0 for the spells to remove. */
  const sheet = (...left: (number | null)[]) => ({ spellcasting: { prepareCounts: left.map((n) => ({ left: n })) } as unknown as Spellcasting });
  // One class with 1 spell to prepare; a class with no known limit adds nothing.
  const under = sheet(1, null);
  expect(remainingByStep(steps, under)[spells]).toEqual({ toDo: 1, tooMany: 0 });
  // A class over its limit adds to the picks to remove.
  const over = sheet(-1);
  expect(remainingByStep(steps, over)[spells]).toEqual({ toDo: 0, tooMany: 1 });
  // Without the sheet, and for the step that opens, the spells to prepare do not count.
  expect(remainingByStep(steps)[spells]).toEqual({ toDo: 0, tooMany: 0 });
  expect(openingStep(withSpellsToPrepare(steps, under))).toBe("Class");
});
