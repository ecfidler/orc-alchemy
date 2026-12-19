import { beforeAll, expect, test } from "vitest";
import { type BuilderSelection, builderSteps, openingStep, remainingByStep, withSpellsToPrepare } from "./builder.ts";
import { buildTemplate, engine, loadEngine } from "./engine.ts";
import type { Spellcaster, Spellcasting } from "./sheet.ts";

// A spell to prepare is a pick left of the Spells step (ORC-504, docs/design/character-builder.md "The step rail").
// Apart from builder.test.ts, which is near the limit of lines of a file.

beforeAll(() => loadEngine());

test("with the sheet, the Spells step counts the spells to prepare and the spells to remove; the step that opens does not (ORC-504)", () => {
  // No pick is left on any step, and the Spells step has nothing to pick.
  const steps = builderSteps(engine().evaluate(engine().emptyCharacter()).selections, buildTemplate(undefined).shape).map((s) => ({
    ...s,
    selections: [] as BuilderSelection[],
  }));
  const spells = steps.findIndex((s) => s.name === "Spells");
  const spell = (key: string, source: string, prepared: boolean) => ({
    key,
    name: key,
    source,
    ability: "int",
    alwaysPrepared: false,
    prepared,
    castNote: null,
  });
  const caster = (name: string, canPrepare: number | null) => ({ name, ability: "int", saveDc: 12, attackBonus: 4, prepares: true, canPrepare });
  const sheet = (casters: Spellcaster[], spells: ReturnType<typeof spell>[]) => ({
    spellcasting: { casters, byLevel: [{ level: 1, spells }] } as unknown as Spellcasting,
    classes: casters.map(({ name }) => ({ name })),
  });
  // A wizard with 1 spell in the spellbook and a limit of 3 has 1 to prepare; a class with no known limit adds nothing.
  const under = sheet([caster("Wizard", 3), caster("Cleric", null)] as Spellcaster[], [spell("sleep", "Wizard", false), spell("bless", "Cleric", false)]);
  expect(remainingByStep(steps, under)[spells]).toEqual({ toDo: 1, tooMany: 0 });
  // A class over its limit adds to the picks to remove.
  const over = sheet([caster("Wizard", 1)] as Spellcaster[], [spell("sleep", "Wizard", true), spell("shield", "Wizard", true)]);
  expect(remainingByStep(steps, over)[spells]).toEqual({ toDo: 0, tooMany: 1 });
  // Without the sheet, and for the step that opens, the spells to prepare do not count.
  expect(remainingByStep(steps)[spells]).toEqual({ toDo: 0, tooMany: 0 });
  expect(openingStep(withSpellsToPrepare(steps, under))).toBe("Class");
});
