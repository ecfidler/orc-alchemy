import { beforeAll, expect, test } from "vitest";
import { loadEngine } from "./engine.ts";
import { type Entity2014, engine2014 } from "./engine-2014.ts";
import { prepareToLimit, spellsToPrepare } from "./random-prepare.ts";
import type { Spellcasting } from "./sheet.ts";
import { sheetOf } from "./sheet.ts";

// The Random character prepares spells up to the limit of each class (ORC-504). The tests check counts, not which
// spells, so that a change of the autofill does not break them.

beforeAll(() => loadEngine());

const countsOf = (entity: Entity2014) => sheetOf({ entity }).spellcasting?.prepareCounts ?? [];

test("the spells to prepare of each class: up to the limit, from the spells that are not prepared, and none with no limit", () => {
  const spell = (key: string, source: string, prepared = false) => ({
    key,
    name: key,
    source,
    ability: "int" as const,
    prepareKind: "can-change" as const,
    ways: [],
    prepared,
    castNote: null,
  });
  const spellcasting: Pick<Spellcasting, "prepareCounts" | "byLevel"> = {
    prepareCounts: [
      { className: "Wizard", prepared: 1, limit: 2, state: "under", remove: 0, left: 1 },
      { className: "Cleric", prepared: 0, limit: null, state: "no-limit", remove: 0, left: null },
    ],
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
    const autofilled = engine2014().autofill(engine2014().emptyCharacter(), { seed, rules: "2014", packs: [] });
    const entity = prepareToLimit(autofilled);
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
  const entity = engine2014().emptyCharacter();
  expect(prepareToLimit(entity)).toBe(entity);
});
