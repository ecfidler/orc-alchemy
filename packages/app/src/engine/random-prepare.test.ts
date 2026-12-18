import { beforeAll, expect, test } from "vitest";
import { engine, loadEngine, type StrictEntity } from "./engine.ts";
import { prepareToLimit, spellsToPrepare } from "./random-prepare.ts";
import type { Spellcasting } from "./sheet.ts";
import { toSpellcasting } from "./sheet-spellcasting.ts";
import { prepareCounts } from "./spell-prepare.ts";

// The Random character prepares spells up to the limit of each class (ORC-504). The tests check counts, not which
// spells, so that a change of the autofill does not break them.

beforeAll(() => loadEngine());

const countsOf = (entity: StrictEntity) => {
  const spellcasting = toSpellcasting(engine().evaluate(entity).built, entity);
  return spellcasting ? prepareCounts(spellcasting) : [];
};

test("the spells to prepare of each class: up to the limit, from the spells that are not prepared, and none with no limit", () => {
  const spell = (key: string, source: string, prepared = false) => ({
    key,
    name: key,
    source,
    ability: "int" as const,
    alwaysPrepared: false,
    prepared,
    castNote: null,
  });
  const caster = (name: string, canPrepare: number | null) => ({ name, ability: "int" as const, saveDc: 12, attackBonus: 4, prepares: true, canPrepare });
  const spellcasting: Pick<Spellcasting, "casters" | "byLevel"> = {
    casters: [caster("Wizard", 2), caster("Cleric", null)],
    byLevel: [{ level: 1, spells: [spell("a", "Wizard", true), spell("b", "Wizard"), spell("c", "Wizard"), spell("d", "Cleric")] }],
  };
  const [wizard] = spellsToPrepare(spellcasting);
  expect(spellsToPrepare(spellcasting)).toHaveLength(1);
  expect(wizard).toMatchObject({ className: "Wizard" });
  expect(wizard!.keys).toHaveLength(1);
});

test("a random character has no spell to prepare and none to remove", () => {
  let classes = 0;
  for (let seed = 1; seed <= 8; seed++) {
    const autofilled = engine().autofill(engine().emptyCharacter(), { seed });
    const entity = prepareToLimit(engine(), autofilled);
    for (const count of countsOf(entity)) expect(count.left === null || count.left === 0).toBe(true);
    // A class with spells to prepare before has them prepared after.
    for (const count of countsOf(autofilled).filter((c) => (c.left ?? 0) > 0)) {
      classes++;
      expect(countsOf(entity).find((c) => c.className === count.className)!.prepared).toBe(count.prepared + count.left!);
    }
  }
  // At least one of the seeds is a class that prepares, so the test checks something (seed 2 is a druid today).
  expect(classes).toBeGreaterThan(0);
}, 30_000);

test("a character with no spells does not change", () => {
  const entity = engine().emptyCharacter();
  expect(prepareToLimit(engine(), entity)).toBe(entity);
});
