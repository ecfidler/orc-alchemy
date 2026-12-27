import { beforeAll, expect, test } from "vitest";
import { type BuilderOption, builderSteps } from "./builder.ts";
import { evaluationOf, optionsOf } from "./character-2014.ts";
import {
  averageHitPoints,
  changeableLevels,
  classHitPoints,
  hitDieText,
  keptLevels,
  rollHitPoints,
  rollLevels,
  setHitPointsMethod,
  storedHitPoints,
  typeHitPoints,
  withAverageHitPoints,
  writeHitPoints,
} from "./classes.ts";
import { loadEngine } from "./engine.ts";
import { type Entity2014, engine2014 } from "./engine-2014.ts";
import { buildCharacter, strictCharacter, withClasses, withPicks } from "./test-characters.ts";

const fighterWizard = (): Entity2014 => strictCharacter("fighter-3-wizard-2").entity;

beforeAll(() => loadEngine());

test("fighter-3-wizard-2 by the calls of the builder builds as the fixture, and removing the wizard leaves the fighter 3", () => {
  const options = optionsOf();
  const { setValue, removeClass } = engine2014();
  const at = (path: string[], ...keys: string[]) => keys.map((key): [string[], string] => [path, key]);
  const fighter = ["class", "fighter"];
  const wizard = ["class", "wizard"];
  const fixture = fighterWizard();
  let { entity } = buildCharacter(
    [["fighter", 3]],
    [
      ...at(["race"], "half-elf"),
      ...at(["race", "half-elf", "asi"], "str", "int"),
      ...at(["race", "half-elf", "skill-proficiency"], "deception", "persuasion"),
      ...at(["background"], "acolyte"),
      ...at(["background", "acolyte", "starting-equipment-holy-symbol"], "amulet"),
      ...at(["background", "acolyte", "starting-equipment-prayer-book-wheel"], "prayer-book"),
      ...at(["alignment"], "chaotic-neutral"),
      ...at([...fighter, "fighting-style"], "defense"),
      ...at([...fighter, "starting-equipment-armor"], "chain-mail"),
      ...at([...fighter, "starting-equipment-weapons"], "martial-weapon-and-shield"),
      ...at([...fighter, "starting-equipment-weapons", "martial-weapon-and-shield", "starting-equipment-martial-weapon"], "longsword"),
      ...at([...fighter, "starting-equipment-additional-weapons"], "two-handaxes"),
      ...at([...fighter, "starting-equipment-equipment-pack"], "dungeoneers-pack"),
      ...at([...fighter, "skill-proficiency"], "athletics", "perception"),
      ...at([...fighter, "levels", "level-3", "martial-archetype"], "champion"),
      // The fixture also picks Common and Elvish here, which the engine refuses: a half-elf knows them.
      ...at(["languages"], "dwarvish", "orc"),
    ],
    { str: 15, dex: 13, con: 14, int: 14, wis: 10, cha: 8 },
  );
  entity = withAverageHitPoints(entity, "fighter", options);
  for (const [key, value] of Object.entries(fixture.values ?? {})) entity = setValue(entity, key as "name", value as string);
  const fighter3 = entity;

  entity = withPicks(withClasses({ entity }, [["wizard", 2]]), [
    ...at([...wizard, "wizard-cantrips-known"], "acid-splash", "chill-touch", "dancing-lights"),
    ...at([...wizard, "levels", "level-2", "arcane-tradition"], "school-of-evocation"),
    ...at(
      [...wizard, "wizard-spells-known"],
      ...["alarm", "burning-hands", "charm-person", "color-spray", "comprehend-languages", "detect-magic", "disguise-self", "expeditious-retreat"],
    ),
  ]).entity;
  entity = withAverageHitPoints(entity, "wizard", options);

  // The lists follow the order of the picks, which is not the same in the fixture.
  const sorted = (value: unknown): unknown =>
    Array.isArray(value)
      ? value.map(sorted).sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)))
      : value !== null && typeof value === "object"
        ? Object.fromEntries(
            Object.entries(value)
              .sort(([a], [b]) => a.localeCompare(b))
              .map(([key, item]) => [key, sorted(item)]),
          )
        : value;
  expect(sorted(evaluationOf(entity).built)).toEqual(sorted(evaluationOf(fixture).built));
  expect(removeClass(entity, "wizard", options)).toEqual(fighter3);
});

test("storedHitPoints reads the method and value at a hit-points path", () => {
  const entity = fighterWizard();
  expect(storedHitPoints(entity, ["class", "wizard", "levels", "level-1", "hit-points"])).toEqual({ method: "average", value: 4 });
  expect(storedHitPoints(entity, ["class", "fighter", "levels", "level-3", "hit-points"])).toEqual({ method: "average", value: 6 });
  // The first class's level 1 has none, and nor does a class not taken.
  expect(storedHitPoints(entity, ["class", "fighter", "levels", "level-1", "hit-points"])).toBeNull();
  expect(storedHitPoints(entity, ["class", "rogue", "levels", "level-2", "hit-points"])).toBeNull();
  const rolled = writeHitPoints(entity, ["class", "wizard", "levels", "level-2", "hit-points"], "roll", 3);
  expect(storedHitPoints(rolled, ["class", "wizard", "levels", "level-2", "hit-points"])).toEqual({ method: "roll", value: 3 });
});

test("the average is half the hit die plus 1, and a roll is from 1 to the die", () => {
  expect([6, 8, 10, 12].map((die) => averageHitPoints(die))).toEqual([4, 5, 6, 7]);
  expect(rollHitPoints(10, () => 0)).toBe(1);
  expect(rollHitPoints(10, () => 0.999)).toBe(10);
});

// The section Hit points of a class block (ORC-351, docs/design/character-builder.md "Hit points").

/** The Hit points section of each class of the entity, and the engine's hit point maximum. */
function sections(entity: Entity2014) {
  const { built, selections } = evaluationOf(entity);
  const classSelection = builderSteps(selections)
    .find((s) => s.name === "Class")!
    .selections.find((s) => s.key === "class")!;
  const options = classSelection.selected.map((key) => classSelection.options.find((o) => o.key === key)!) as BuilderOption[];
  return { hp: classHitPoints(entity, built, options), max: built.maxHitPoints };
}

/** A new character with the class at the level; the engine gives the new levels no hit points. */
const classAt = (classKey: string, level: number): Entity2014 => buildCharacter([[classKey, level]]).entity;

test("Average: each level has the average, level 1 of the first class the die; the totals are the sheet's maximum", () => {
  const { hp, max } = sections(fighterWizard());
  const [fighter, wizard] = hp;
  expect(fighter.method).toBe("average");
  // Level 1 of the first class cannot change: it has the maximum of the die.
  expect(fighter.levels).toEqual([
    { level: 1, path: null, value: 10, stored: null },
    { level: 2, path: ["class", "fighter", "levels", "level-2", "hit-points"], value: 6, stored: "average" },
    { level: 3, path: ["class", "fighter", "levels", "level-3", "hit-points"], value: 6, stored: "average" },
  ]);
  // Con 14 is +2 at each level: 10 + 6 + 6 + 3 × 2 = 28, and 4 + 4 + 2 × 2 = 12.
  expect([fighter.total, wizard.total]).toEqual([28, 12]);
  expect(fighter.total + wizard.total).toBe(max);
  expect(wizard.levels.map((l) => l.path === null)).toEqual([false, false]);
  expect(hitDieText(fighter)).toBe("Hit die d10, and +2 from Constitution at each level");
  expect(changeableLevels(fighter)).toEqual([2, 3]);
});

test("By level: the averages become typed numbers, a typed number and a roll count, and Average writes the averages again", () => {
  let entity: Entity2014 = fighterWizard();
  const wizard = () => sections(entity).hp[1];
  entity = setHitPointsMethod(entity, wizard(), "by-level");
  expect(wizard().method).toBe("by-level");
  expect(wizard().levels.map((l) => [l.stored, l.value])).toEqual([
    ["manual-entry", 4],
    ["manual-entry", 4],
  ]);
  // The total does not change with the method.
  expect(wizard().total).toBe(12);

  entity = typeHitPoints(entity, wizard().levels[0].path!, 6);
  // A roll with a given random number is exact: 0.5 of a d6 is 4, and 0 is 1.
  entity = rollLevels(entity, wizard(), [2], () => 0);
  expect(wizard().levels.map((l) => [l.stored, l.value])).toEqual([
    ["manual-entry", 6],
    ["roll", 1],
  ]);
  let { hp, max } = sections(entity);
  expect(hp[1].total).toBe(6 + 1 + 2 * 2);
  expect(hp[0].total + hp[1].total).toBe(max);
  // Roll all rolls each level that can change.
  entity = rollLevels(entity, wizard(), changeableLevels(wizard()), () => 0.5);
  expect(wizard().levels.map((l) => l.value)).toEqual([4, 4]);

  entity = setHitPointsMethod(entity, wizard(), "average");
  expect(wizard().method).toBe("average");
  expect(wizard().levels.map((l) => [l.stored, l.value])).toEqual([
    ["average", 4],
    ["average", 4],
  ]);
  ({ hp, max } = sections(entity));
  expect(hp[0].total + hp[1].total).toBe(max);
});

test("the rolled numbers come back after Average and then By level; Average with kept levels still writes the averages (ORC-352)", () => {
  let entity: Entity2014 = fighterWizard();
  const wizard = () => sections(entity).hp[1];
  entity = setHitPointsMethod(entity, wizard(), "by-level");
  entity = rollLevels(entity, wizard(), [1, 2], () => 0);
  // By level to Average keeps the levels of now; another change keeps what was kept.
  let kept = keptLevels(undefined, wizard(), "by-level", "average");
  expect(kept).toEqual(wizard().levels);
  entity = setHitPointsMethod(entity, wizard(), "average", kept);
  expect(wizard().levels.map((l) => [l.stored, l.value])).toEqual([
    ["average", 4],
    ["average", 4],
  ]);
  kept = keptLevels(kept, wizard(), "average", "by-level");
  entity = setHitPointsMethod(entity, wizard(), "by-level", kept);
  expect(wizard().levels.map((l) => [l.stored, l.value])).toEqual([
    ["roll", 1],
    ["roll", 1],
  ]);
  expect(keptLevels(undefined, wizard(), "average", "average")).toBeUndefined();
});

test("a new level has no hit points: it is left, the class is By level, and the average fills it", () => {
  let entity = classAt("fighter", 3);
  let [fighter] = sections(entity).hp;
  expect(fighter.method).toBe("by-level");
  expect(fighter.left).toBe(2);
  expect(fighter.levels.map((l) => l.value)).toEqual([10, null, null]);
  entity = withAverageHitPoints(entity, "fighter", optionsOf());
  const after = sections(entity);
  [fighter] = after.hp;
  expect([fighter.method, fighter.left, fighter.levels.map((l) => l.value)]).toEqual(["average", 0, [10, 6, 6]]);
  expect(fighter.total).toBe(10 + 6 + 6 + 3 * fighter.constitution);
  expect(fighter.total).toBe(after.max);
  // A first class at level 1 has no level that can change: it has no method.
  expect(sections(classAt("wizard", 1)).hp[0]).toMatchObject({ method: null, left: 0, levels: [{ level: 1, path: null, value: 6, stored: null }] });
});

test("a bonus of each level other than Constitution counts in the class, and the text names it", () => {
  // A hill dwarf has 1 more hit point at each level.
  const dwarf = withPicks({ entity: classAt("fighter", 2) }, [
    [["race"], "dwarf"],
    [["race", "dwarf", "subrace"], "hill-dwarf"],
  ]);
  const entity = withAverageHitPoints(dwarf.entity, "fighter", optionsOf());
  const { hp, max } = sections(entity);
  expect(hp[0].otherPerLevel).toBe(1);
  expect(hp[0].total).toBe(max);
  expect(hitDieText(hp[0])).toMatch(/^Hit die d10, [+−]\d from Constitution and \+1 from other bonuses at each level$/);
});
