// The rules of a class block (ORC-351, docs/design/character-builder.md "The class block" and "A second class"): a
// second class that the character cannot take and what it needs, the highest character level, the left mark of a
// closed block, Remove of a class with picks, and the class that Level up raises.
import { beforeAll, expect, test } from "vitest";
import { type BuilderOption, builderSteps, remainingByStep } from "./builder.ts";
import { evaluationOf, optionsOf } from "./character-2014.ts";
import {
  addAClass,
  blockMark,
  canAddClass,
  characterLevel,
  classLevel,
  classNeeds,
  classStepLines,
  defaultClass,
  levelRefusal,
  levelUpRefusal,
  needsReason,
  needsText,
  raiseLevel,
  replaceClass,
  unavailableClasses,
} from "./class-block.ts";
import { classHitPoints, storedHitPoints, withAverageHitPoints } from "./classes.ts";
import { loadEngine } from "./engine.ts";
import { type Entity2014, engine2014, type PrereqFailure } from "./engine-2014.ts";
import { storedItems } from "./equipment.ts";
import { planChange } from "./removed-picks.ts";
import { sheetOf } from "./sheet.ts";
import { buildCharacter, strictCharacter, withClasses } from "./test-characters.ts";

beforeAll(() => loadEngine());

const content = { homebrew: undefined };
const fixture = (): Entity2014 => strictCharacter("fighter-3-wizard-2").entity;
/** A new fighter at the level, with the hit points of level 1 only. */
const fighter = (level: number, ...picks: [path: string[], key: string][]) => buildCharacter([["fighter", level]], picks).entity;

/** The steps of the entity, its class selection and its class options by key. */
function build(entity: Entity2014) {
  const { built, selections } = evaluationOf(entity, content);
  const steps = builderSteps(selections);
  const selection = steps.find((s) => s.name === "Class")!.selections.find((s) => s.key === "class")!;
  const option = (key: string) => selection.options.find((o) => o.key === key)! as BuilderOption;
  return { built, steps, selection, option };
}

test("a second class that the character cannot take: the engine's prerequisite, in short, on the card and in the modal", () => {
  // fighter-3-wizard-2 has STR 16, DEX 13, INT 15, WIS 10 and CHA 10.
  const entity = fixture();
  const { selection } = build(entity);
  const free = selection.options.filter((o) => !o.selected);
  const needs = unavailableClasses(free);
  expect(Object.fromEntries([...needs].map(([key, need]) => [key, needsText(need)]))).toEqual({
    bard: "Needs Cha 13",
    cleric: "Needs Wis 13",
    druid: "Needs Wis 13",
    monk: "Needs Dex 13 and Wis 13",
    paladin: "Needs Str 13 and Cha 13",
    ranger: "Needs Dex 13 and Wis 13",
    sorcerer: "Needs Cha 13",
    warlock: "Needs Cha 13",
  });
  // Barbarian and Rogue are open to the character.
  expect(free.map((o) => o.key).filter((key) => !needs.has(key))).toEqual(["barbarian", "rogue"]);
  expect(needsText(needs.get("monk")!)).toBe("Needs Dex 13 and Wis 13");
  expect(needsReason(needs.get("sorcerer")!)).toBe("It needs Cha 13.");
});

/** The prerequisite of a minimum score, with the label that the engine gives it. */
const score = (label: string): PrereqFailure => ({ code: "ability-minimum", label });

test("what a class needs, from the prerequisites of the engine", () => {
  const texts = (...unmet: PrereqFailure[]) => [needsText(classNeeds(unmet)), needsReason(classNeeds(unmet))];
  expect(texts(score("Charisma 13 or higher"))).toEqual(["Needs Cha 13", "It needs Cha 13."]);
  expect(texts(score("Strength 13 or higher"), score("Charisma 13 or higher"))).toEqual(["Needs Str 13 and Cha 13", "It needs Str 13 and Cha 13."]);
  // Each other prerequisite comes after what the class needs, as a sentence.
  expect(texts(score("Wisdom 13 or higher"), { code: "class", label: "You must have a level in Druid." })).toEqual([
    "Needs Wis 13. You must have a level in Druid",
    "It needs Wis 13. You must have a level in Druid.",
  ]);
});

test("a class that the character has and that does not allow a second class: the text names it", () => {
  const { entity } = buildCharacter([["fighter", 1]], [], { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 13 });
  const free = build(entity).selection.options.filter((o) => !o.selected);
  const need = unavailableClasses(free).get("bard")!;
  expect(needsText(need)).toBe("Fighter needs Str 13 or Dex 13");
  expect(needsReason(need)).toBe("Fighter needs Str 13 or Dex 13.");
});

test("a new class: the first one has the maximum at level 1, and a class after it the average", () => {
  const { emptyCharacter } = engine2014();
  const first = addAClass(emptyCharacter(), "fighter", optionsOf(content));
  expect(storedHitPoints(first, ["class", "fighter", "levels", "level-1", "hit-points"])).toBeNull();
  const second = addAClass(fixture(), "rogue", optionsOf(content));
  expect(storedHitPoints(second, ["class", "rogue", "levels", "level-1", "hit-points"])).toEqual({ method: "average", value: 5 });
});

const LISTS = ["armor", "equipment", "magic-armor", "magic-weapons", "other-magic-items", "treasure", "weapons"] as const;
const items = (entity: Entity2014) => LISTS.flatMap((list) => storedItems(entity, list).map((item) => `${list}/${item.key}`));

test("a new character has no class and no items, and 1 class to pick; its sheet has no error", () => {
  const entity = engine2014().emptyCharacter();
  expect(items(entity)).toEqual([]);
  const { steps, selection } = build(entity);
  expect(selection).toMatchObject({ selected: [], remaining: 1, max: null });
  expect(remainingByStep(steps)[steps.findIndex((s) => s.name === "Class")].toDo).toBe(1);
  const sheet = sheetOf({ entity });
  expect(sheet).toMatchObject({ name: null, classes: [], totalLevel: 0, background: null, race: null, hitDice: [], weaponAttacks: [] });
  // With no class the maximum is 0; the sheet shows no hit points (CharacterSheet).
  expect([sheet.maxHitPoints, sheet.currentHitPoints]).toEqual([0, null]);
});

test("the first class comes with its starting equipment, and needs no score of a second class", () => {
  // An empty character has Int 10, and a second class Wizard needs Int 13.
  const add = (entity: Entity2014, key: string) => addAClass(entity, key, optionsOf(content));
  const wizard = add(engine2014().emptyCharacter(), "wizard");
  expect(sheetOf({ entity: wizard }).classes.map((c) => [c.key, c.level])).toEqual([["wizard", 1]]);
  expect(items(wizard)).toEqual(["equipment/spellbook"]);
  const barbarian = add(engine2014().emptyCharacter(), "barbarian");
  expect(items(barbarian)).toEqual(expect.arrayContaining(["weapons/javelin", "equipment/explorers-pack"]));
  expect(() => add(barbarian, "wizard")).toThrow(/Intelligence 13/);
});

test("no class can be added at character level 20", () => {
  expect(canAddClass(19)).toBe(true);
  expect(canAddClass(20)).toBe(false);
});

test("a level change: a class level is from 1 to 20, and a higher level cannot make the character level more than 20", () => {
  // Fighter 18 and Wizard 2: character level 20.
  const { entity } = withClasses({ entity: fixture() }, [["fighter", 18]]);
  const { selection } = build(entity);
  const picked = selection.selected.map((key) => selection.options.find((o) => o.key === key)!);
  expect(picked.map(classLevel)).toEqual([18, 2]);
  expect(characterLevel(picked)).toBe(20);
  expect(levelRefusal(picked, "fighter", 19)).toBe("A character has 20 levels at most.");
  expect(levelRefusal(picked, "wizard", 3)).toBe("A character has 20 levels at most.");
  // A lower level is always possible.
  expect(levelRefusal(picked, "fighter", 17)).toBeNull();
  expect(levelRefusal(picked, "wizard", 1)).toBeNull();
  for (const level of [0, 21, 2.5]) expect(levelRefusal(picked, "wizard", level)).toBe("A class level is from 1 to 20.");
  // At character level 19, one more level is possible.
  const lower = build(withClasses({ entity }, [["fighter", 17]]).entity).selection;
  const lowerPicked = lower.selected.map((key) => lower.options.find((o) => o.key === key)!);
  expect(levelRefusal(lowerPicked, "wizard", 3)).toBeNull();
  expect(levelRefusal(lowerPicked, "wizard", 4)).toBe("A character has 20 levels at most.");
});

test("a higher level: the new levels get the average with the method Average, and no hit points with By level", () => {
  const entity = fighter(1);
  const path = (level: number) => ["class", "fighter", "levels", `level-${level}`, "hit-points"];
  const average = raiseLevel(entity, "fighter", 3, "average", optionsOf(content));
  expect(build(average).built.classLevels.fighter).toBe(3);
  expect([2, 3].map((level) => storedHitPoints(average, path(level)))).toEqual([
    { method: "average", value: 6 },
    { method: "average", value: 6 },
  ]);
  const byLevel = raiseLevel(entity, "fighter", 3, "by-level", optionsOf(content));
  expect([2, 3].map((level) => storedHitPoints(byLevel, path(level)))).toEqual([null, null]);
});

test("a class that is not the first, replaced, gets the average hit points in the same change (ORC-352)", () => {
  const options = optionsOf(content);
  const entity = replaceClass(fixture(), "wizard", "rogue", options);
  expect(build(entity).selection.selected).toEqual(["fighter", "rogue"]);
  // The new class is at level 1. A d8: the average is 5.
  expect(storedHitPoints(entity, ["class", "rogue", "levels", "level-1", "hit-points"])).toEqual({ method: "average", value: 5 });
  // The first class, replaced, has the maximum at level 1, and gets no hit points written.
  const first = replaceClass(fixture(), "fighter", "rogue", options);
  expect(build(first).built.classLevels).toEqual({ rogue: 1, wizard: 2 });
  expect(engine2014().optionsAt(first, ["class", "rogue", "levels", "level-1", "hit-points"])).toEqual([]);
  // The planned change of the question writes the same entity.
  expect(planChange({ entity: fixture(), content }, { kind: "replace-class", from: "wizard", to: "rogue" }).apply().entity).toEqual(entity);
});

test("the left mark of a block counts its Choices and its hit points left", () => {
  let entity = fighter(3);
  // Fighting Style, Martial Archetype, and the hit points of levels 2 and 3.
  expect(blockMark(build(entity).option("fighter"))).toBe(4);
  entity = withAverageHitPoints(entity, "fighter", optionsOf(content));
  expect(blockMark(build(entity).option("fighter"))).toBe(2);
  const { select } = engine2014();
  entity = select(entity, ["class", "fighter", "fighting-style"], "defense", optionsOf(content));
  entity = select(entity, ["class", "fighter", "levels", "level-3", "martial-archetype"], "champion", optionsOf(content));
  expect(blockMark(build(entity).option("fighter"))).toBe(0);
});

test("the lines of the other-steps list of each class: only the selections under that class", () => {
  const { steps, selection } = build(fixture());
  const kinds = (key: string) => classStepLines(selection, steps, key).map((line) => `${line.kind}: ${line.picks.join(", ")} (${line.step})`);
  expect(kinds("fighter")).toEqual([
    "Skills: Athletics, Perception (Proficiencies)",
    "Starting equipment: Chain Mail, Martial Weapon and Shield, Longsword, Two Handaxes, Dungeoneer's Pack (Equipment)",
  ]);
  // The engine names a spell of a list with its level first; the line has the name of the spell.
  expect(kinds("wizard")).toEqual([
    "Cantrip: Acid Splash, Chill Touch, Dancing Lights (Spells)",
    "Spells: Alarm, Burning Hands, Charm Person, Color Spray, Comprehend Languages, Detect Magic, Disguise Self, Expeditious Retreat (Spells)",
  ]);
});

test("the points or the feat of an improvement row are not a line: the row has its own line", () => {
  const entity = fighter(4, [["class", "fighter", "levels", "level-4", "asi-or-feat"], "ability-score-improvement"]);
  const { steps, selection } = build(entity);
  expect(classStepLines(selection, steps, "fighter").map((line) => line.kind)).toEqual(["Skills", "Starting equipment"]);
});

test("Remove of the first class with picks: the question lists its picks; the next class is first, with the die at level 1", () => {
  const { question, apply } = planChange({ entity: fixture(), content }, { kind: "remove-class", classKey: "fighter" });
  expect(question?.title).toBe("Remove Fighter?");
  expect(question?.action).toBe("Remove");
  const rows = question!.rows.map((row) => `${row.place}: ${row.selection}: ${row.picks.join(", ")}`);
  expect(rows).toContain("Class: Fighting Style: Defense");
  expect(rows).toContain("Level 3: Martial Archetype: Champion");
  expect(rows).toContain("Proficiencies: Skills: Athletics, Perception");
  // The wizard keeps its level and its picks.
  expect(rows.some((row) => row.startsWith("Wizard"))).toBe(false);
  // No row is a hit point value: they are not picks.
  expect(rows.some((row) => row.includes("Hit Points"))).toBe(false);

  // The wizard is the first class now: its level 1 has the maximum of the die, and its level 2 keeps its hit points.
  const { entity: after } = apply();
  const { built, option } = build(after);
  const [wizard] = classHitPoints(after, built, [option("wizard")]);
  expect(wizard.levels.map(({ level, path, value }) => [level, path === null, value])).toEqual([
    [1, true, 6],
    [2, false, 4],
  ]);
  expect(wizard.total).toBe(built.maxHitPoints);
});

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
