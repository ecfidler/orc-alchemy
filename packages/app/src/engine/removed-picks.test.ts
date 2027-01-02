// The picks that a change removes, and the question before it (ORC-344, docs/design/character-builder.md "A change
// that removes picks"): the six changes of the spec's table, a change in two rows, and a change that removes no pick.
import { flattenOptions } from "@orc-alchemy/engine/2014";
import { beforeAll, expect, test } from "vitest";
import { evaluationOf, optionsOf } from "./character-2014.ts";
import { withAverageHitPoints } from "./classes.ts";
import { type AvailableSelection, type Content, type Entity2014, engine2014, type Homebrew, loadEngine2014 } from "./engine-2014.ts";
import { type PickChange, planChange } from "./removed-picks.ts";
import { SAGE_PACKS } from "./test-backgrounds.ts";
import { buildCharacter, strictCharacter, withClasses, withPicks } from "./test-characters.ts";
import { FEAT_PACK, SKILL_EXPERT } from "./test-feats.ts";
import { WOOD_KIN_PACKS } from "./test-races.ts";

beforeAll(() => loadEngine2014());

const content = { homebrew: undefined };
const plan = (entity: Entity2014, change: PickChange) => planChange({ entity, content }, change);
const selections = (entity: Entity2014) => evaluationOf(entity, content).selections;
const at = (entity: Entity2014, path: string) => selections(entity).filter((s) => s.actualPath.join("/") === path);
/** The entity with one more pick. */
const select = (entity: Entity2014, path: string[], key: string, content?: Content) => withPicks({ entity }, [[path, key]], content).entity;
const levelTo = (entity: Entity2014, classKey: string, level: number) => withClasses({ entity }, [[classKey, level]]).entity;
const one = (entity: Entity2014, path: string): AvailableSelection => {
  const found = at(entity, path);
  expect(found).toHaveLength(1);
  return found[0];
};

/** The new character with the first class, then each pick. */
const character = (classKey: string, picks: [path: string[], key: string][], content?: Content): Entity2014 =>
  buildCharacter([[classKey, 1]], picks, undefined, content).entity;

const CLERIC_SKILLS = ["class", "cleric", "skill-proficiency"];
const clericWithInsightAndReligion = () =>
  character("cleric", [
    [CLERIC_SKILLS, "insight"],
    [CLERIC_SKILLS, "religion"],
  ]);

test("a Cleric with Insight and Religion that takes Acolyte: the question lists the two skills, and after Change the Cleric picks 2 again", () => {
  const entity = clericWithInsightAndReligion();
  const { question, removed, apply } = plan(entity, { kind: "pick", path: ["background"], to: "acolyte" });
  expect(question).toEqual({
    title: "Change to Acolyte?",
    action: "Change",
    rows: [{ place: "Proficiencies", selection: "Skills", picks: ["Insight", "Religion"] }],
  });
  expect(removed).toEqual([
    [...CLERIC_SKILLS, "insight"],
    [...CLERIC_SKILLS, "religion"],
  ]);

  const changed = apply().entity;
  const cleric = one(changed, "class/cleric/skill-proficiency");
  expect(cleric.selected).toEqual([]);
  expect(cleric.remaining).toBe(2);
  // The engine reports no error: Acolyte opens no skill selection to fill, and gives the two skills.
  expect(selections(changed).filter((s) => s.key === "skill-proficiency" && s.actualPath[0] === "background")).toEqual([]);
  expect([...evaluationOf(changed, content).built.skillProficiencies].sort()).toEqual(["insight", "religion"]);
  // A pick of the Cleric now works.
  expect(() => select(changed, CLERIC_SKILLS, "medicine")).not.toThrow();
});

/** A half-elf fighter with each half-elf pick made: two +1s, two skills, and its language with the two of Acolyte. */
const halfElf = () =>
  character("fighter", [
    [["race"], "half-elf"],
    [["race", "half-elf", "asi"], "str"],
    [["race", "half-elf", "asi"], "con"],
    [["race", "half-elf", "skill-proficiency"], "perception"],
    [["race", "half-elf", "skill-proficiency"], "stealth"],
    [["background"], "acolyte"],
    [["languages"], "giant"],
    [["languages"], "gnomish"],
    [["languages"], "goblin"],
  ]);

test("a different race for a Half-Elf with its picks made: each Half-Elf pick goes, on each step, and the language over the max", () => {
  const entity = halfElf();
  const { question, apply } = plan(entity, { kind: "pick", path: ["race"], to: "dwarf" });
  expect(question).toEqual({
    title: "Replace Half-Elf with Dwarf?",
    action: "Replace",
    rows: [
      { place: "Ability scores", selection: "Ability Score Improvement", picks: ["Strength", "Constitution"] },
      { place: "Proficiencies", selection: "Skills", picks: ["Perception", "Stealth"] },
      // The languages of the race and the background are one selection: Acolyte keeps two, and the last pick goes.
      { place: "Proficiencies", selection: "Languages", picks: ["Goblin"] },
    ],
  });

  const changed = apply().entity;
  expect(one(changed, "race").selected).toEqual(["dwarf"]);
  expect(one(changed, "languages")).toMatchObject({ selected: ["giant", "gnomish"], remaining: 0 });
  expect(selections(changed).filter((s) => s.remaining < 0)).toEqual([]);
});

test("a different race that gives a language that the player picked for the background: that pick goes too", () => {
  const entity = character("fighter", [
    [["race"], "human"],
    [["background"], "acolyte"],
    [["languages"], "dwarvish"],
  ]);
  const { question, apply } = plan(entity, { kind: "pick", path: ["race"], to: "dwarf" });
  // Human has a language pick of its own with no pick made, so the only pick that goes is Dwarvish, which Dwarf gives.
  expect(question).toEqual({ title: "Change to Dwarf?", action: "Change", rows: [{ place: "Proficiencies", selection: "Languages", picks: ["Dwarvish"] }] });
  expect(one(apply().entity, "languages").selected).toEqual([]);
});

test("a change in two rows lists the picks of both, and its action is Replace", () => {
  // A Half-Orc gives Intimidation, which this Fighter picked.
  const entity = character("fighter", [
    [["class", "fighter", "skill-proficiency"], "intimidation"],
    [["race"], "half-elf"],
    [["race", "half-elf", "skill-proficiency"], "perception"],
  ]);
  const { question, apply } = plan(entity, { kind: "pick", path: ["race"], to: "half-orc" });
  expect(question).toEqual({
    title: "Replace Half-Elf with Half-Orc?",
    action: "Replace",
    rows: [
      { place: "Proficiencies", selection: "Skills (Half-Elf)", picks: ["Perception"] },
      { place: "Proficiencies", selection: "Skills (Fighter)", picks: ["Intimidation"] },
    ],
  });
  const changed = apply().entity;
  expect(one(changed, "class/fighter/skill-proficiency")).toMatchObject({ selected: [], remaining: 2 });
});

test("a different class in the place of a class: each pick of the class on each step goes", () => {
  const fighter = ["class", "fighter"];
  const entity = character("fighter", [
    [[...fighter, "fighting-style"], "archery"],
    [[...fighter, "skill-proficiency"], "athletics"],
    [[...fighter, "starting-equipment-armor"], "chain-mail"],
  ]);
  const { question, apply } = plan(entity, { kind: "replace-class", from: "fighter", to: "rogue" });
  expect(question?.title).toBe("Replace Fighter with Rogue?");
  expect(question?.action).toBe("Replace");
  expect(question?.rows.map(({ place, selection, picks }) => [place, selection, picks.length])).toEqual([
    ["Class", "Fighting Style", 1],
    ["Proficiencies", "Skills", 1],
    ["Equipment", expect.stringMatching(/Armor/), 1],
  ]);
  expect(one(apply().entity, "class").selected).toEqual(["rogue"]);
});

/** A fighter 5 with the hit points of each level, and an improvement at level 4. */
const fighter5 = (): Entity2014 =>
  select(
    withAverageHitPoints(levelTo(character("fighter", []), "fighter", 5), "fighter", optionsOf()),
    ["class", "fighter", "levels", "level-4", "asi-or-feat"],
    "ability-score-improvement",
  );

test("a lower level: the picks of the levels that go, by level; the hit-point method of a level is not a pick", () => {
  const entity = fighter5();
  const { question, removed, apply } = plan(entity, { kind: "lower-level", classKey: "fighter", level: 3 });
  expect(question?.title).toBe("Lower Fighter to level 3?");
  expect(question?.action).toBe("Remove");
  expect(question?.rows).toEqual([{ place: "Level 4", selection: "Ability Score Improvement or Feat", picks: ["Ability Score Improvement"] }]);
  expect(removed.filter((path) => path.includes("hit-points"))).toEqual([]);
  const changed = apply().entity;
  expect(one(changed, "class/fighter/levels").selected).toEqual(["level-1", "level-2", "level-3"]);
  // A level with only its hit points asks nothing.
  expect(plan(entity, { kind: "lower-level", classKey: "fighter", level: 4 }).question).toBeNull();
});

test("a removed class: each pick of the class goes", () => {
  let entity = levelTo(character("fighter", []), "rogue", 1);
  entity = select(entity, ["class", "rogue", "multiclass-skill-proficiency"], "stealth");
  const { question, apply } = plan(entity, { kind: "remove-class", classKey: "rogue" });
  expect(question).toMatchObject({ title: "Remove Rogue?", action: "Remove" });
  expect(question?.rows.find((row) => row.picks.includes("Stealth"))?.place).toBe("Proficiencies");
  expect(question?.rows.some((row) => row.selection.startsWith("Hit Points"))).toBe(false);
  expect(one(apply().entity, "class").selected).toEqual(["fighter"]);
});

test("a change that removes no pick asks nothing, and apply makes the change", () => {
  const entity = character("fighter", []);
  for (const change of [
    { kind: "pick", path: ["background"], to: "acolyte" },
    { kind: "pick", path: ["race"], to: "dwarf" },
  ] satisfies PickChange[]) {
    const { question, removed, apply } = plan(entity, change);
    expect(question).toBeNull();
    expect(removed).toEqual([]);
    expect(one(apply().entity, change.path.join("/")).selected).toEqual([change.to]);
  }
  // A race in the place of a race with no pick, and a class at level 1 with no pick.
  const dwarf = select(entity, ["race"], "dwarf");
  expect(plan(dwarf, { kind: "pick", path: ["race"], to: "elf" }).question).toBeNull();
  expect(plan(entity, { kind: "replace-class", from: "fighter", to: "rogue" }).question).toBeNull();
});

test("the picks of a row are in the order of the selection's picks, from each group: a Half-Elf with Perception and Stealth takes Elf", () => {
  const entity = character("fighter", [
    [["race"], "half-elf"],
    [["race", "half-elf", "skill-proficiency"], "perception"],
    [["race", "half-elf", "skill-proficiency"], "stealth"],
  ]);
  const { question, removed } = plan(entity, { kind: "pick", path: ["race"], to: "elf" });
  // Elf gives Perception, so that pick goes before the change, and Stealth goes with Half-Elf: two groups, one row.
  expect(removed.map((path) => path.at(-1))).toEqual(["stealth", "perception"]);
  expect(question?.rows).toEqual([{ place: "Proficiencies", selection: "Skills", picks: ["Perception", "Stealth"] }]);
});

test("a tool and an expertise selection have the name of their kind in a row, and two rows of one name are one", () => {
  let monk = character("monk", [[["class", "monk", "tool-selection"], "artisans-tools"]]);
  const tool = selections(monk).find((s) => s.key.startsWith("tool-selection--"))!;
  monk = select(monk, tool.actualPath, "smiths-tools");
  // The tool choice and the tool that it opens have one name and one source: one row.
  expect(plan(monk, { kind: "replace-class", from: "monk", to: "fighter" }).question?.rows).toEqual([
    { place: "Proficiencies", selection: "Tools", picks: ["Artisans Tools", "Smith's Tools"] },
    { place: "Equipment", selection: "Starting equipment", picks: ["Dart ×10"] },
  ]);
  const rogue = character("rogue", [[["class", "rogue", "expertise"], "two-skills"]]);
  expect(plan(rogue, { kind: "replace-class", from: "rogue", to: "fighter" }).question?.rows).toEqual([
    { place: "Proficiencies", selection: "Expertise", picks: ["Two Skills"] },
    { place: "Equipment", selection: "Starting equipment", picks: ["Dagger ×2", "Leather", "Thieves' Tools"] },
  ]);
});

const SUBRACE_CONTENT = { homebrew: WOOD_KIN_PACKS };

test("a different subrace: each pick of the old subrace goes, and the title names the two subraces", () => {
  const subrace = ["race", "elf", "subrace"];
  let entity = character("wizard", [], SUBRACE_CONTENT);
  entity = select(entity, ["race"], "elf", SUBRACE_CONTENT);
  entity = select(entity, subrace, "high-elf", SUBRACE_CONTENT);
  const cantrip = evaluationOf(entity, SUBRACE_CONTENT).selections.find((s) => s.key === "high-elf-cantrips-known")!;
  entity = select(entity, cantrip.actualPath, "fire-bolt", SUBRACE_CONTENT);
  const { question, apply } = planChange({ entity, content: SUBRACE_CONTENT }, { kind: "pick", path: subrace, to: "wood-kin" });
  expect(question).toEqual({
    title: "Replace High Elf with Wood Kin?",
    action: "Replace",
    rows: [{ place: "Spells", selection: "High Elf Cantrips Known", picks: ["Fire Bolt"] }],
  });
  const changed = evaluationOf(apply().entity, SUBRACE_CONTENT).selections;
  expect(changed.find((s) => s.actualPath.join("/") === subrace.join("/"))?.selected).toEqual(["wood-kin"]);
});

// ORC-354: a pick in a top-level selection, such as ["languages"] or ["skill-expertise"], stays in the entity when the
// option that opened the selection goes. The plan finds the picks that the old option accounts for.

/** A wizard High Elf with its extra language (Halfling) picked, with the Wood Kin subrace in the content. */
function highElf(more: [path: string[], key: string][] = []): Entity2014 {
  let entity = character("wizard", [], SUBRACE_CONTENT);
  for (const [path, key] of [[["race"], "elf"], [["race", "elf", "subrace"], "high-elf"], [["languages"], "halfling"], ...more] satisfies [string[], string][])
    entity = select(entity, path, key, SUBRACE_CONTENT);
  return entity;
}
const subracePlan = (entity: Entity2014, change: PickChange) => planChange({ entity, content: SUBRACE_CONTENT }, change);
const languagesOf = (entity: Entity2014) => evaluationOf(entity, SUBRACE_CONTENT).built.languages;

test("a High Elf with its extra language that takes a different subrace: the language goes", () => {
  const { question, removed, apply } = subracePlan(highElf(), { kind: "pick", path: ["race", "elf", "subrace"], to: "wood-kin" });
  expect(question).toEqual({
    title: "Replace High Elf with Wood Kin?",
    action: "Replace",
    rows: [{ place: "Proficiencies", selection: "Languages", picks: ["Halfling"] }],
  });
  expect(removed).toEqual([["languages", "halfling"]]);
  const changed = apply().entity;
  expect(languagesOf(changed)).not.toContain("halfling");
  expect(JSON.stringify(changed)).not.toContain("halfling");
});

test("a High Elf with its extra language that takes a different race: the language goes with the race's other picks", () => {
  const { question, apply } = subracePlan(highElf(), { kind: "pick", path: ["race"], to: "dwarf" });
  expect(question?.title).toBe("Replace Elf with Dwarf?");
  expect(question?.rows).toContainEqual({ place: "Proficiencies", selection: "Languages", picks: ["Halfling"] });
  expect(JSON.stringify(apply().entity)).not.toContain("halfling");
});

test("a selection that the old option shares with another source: only the picks over the new max go", () => {
  // High Elf gives one language pick and Acolyte two: three in one selection. Without High Elf, two stay.
  const two = highElf([
    [["background"], "acolyte"],
    [["languages"], "giant"],
  ]);
  expect(subracePlan(two, { kind: "pick", path: ["race", "elf", "subrace"], to: "wood-kin" }).question).toBeNull();
  const three = select(two, ["languages"], "goblin", SUBRACE_CONTENT);
  const { question, apply } = subracePlan(three, { kind: "pick", path: ["race", "elf", "subrace"], to: "wood-kin" });
  expect(question?.rows).toEqual([{ place: "Proficiencies", selection: "Languages", picks: ["Goblin"] }]);
  expect(languagesOf(apply().entity)).toEqual(expect.arrayContaining(["halfling", "giant"]));
});

test("a different background with fewer language picks: the last picks over its max go", () => {
  const content = { homebrew: SAGE_PACKS };
  let entity = character("fighter", [], content);
  for (const [path, key] of [
    [["background"], "acolyte"],
    [["languages"], "giant"],
    [["languages"], "goblin"],
  ] satisfies [string[], string][])
    entity = select(entity, path, key);
  const { question } = planChange({ entity, content }, { kind: "pick", path: ["background"], to: "sage" });
  expect(question).toEqual({
    title: "Replace Acolyte with Sage?",
    action: "Replace",
    rows: [
      { place: "Proficiencies", selection: "Languages", picks: ["Goblin"] },
      // The fixed starting items of the Acolyte (ORC-565).
      { place: "Equipment", selection: "Starting equipment", picks: ["Clothes, common", "Pouch", "Incense ×5", "Vestments"] },
    ],
  });
});

/** A rogue with Stealth and Perception, and its Expertise in the two. */
const rogueWithExpertise = () =>
  character("rogue", [
    [["class", "rogue", "skill-proficiency"], "stealth"],
    [["class", "rogue", "skill-proficiency"], "perception"],
    [["class", "rogue", "expertise"], "two-skills"],
    [["skill-expertise"], "stealth"],
    [["skill-expertise"], "perception"],
  ]);

test("a Rogue with Expertise replaced with a Fighter: the Expertise row names the skills, and the picks go", () => {
  const { question, removed, apply } = plan(rogueWithExpertise(), { kind: "replace-class", from: "rogue", to: "fighter" });
  expect(question?.rows).toEqual([
    { place: "Proficiencies", selection: "Skills", picks: ["Stealth", "Perception"] },
    { place: "Proficiencies", selection: "Expertise", picks: ["Stealth", "Perception"] },
    { place: "Equipment", selection: "Starting equipment", picks: ["Dagger ×2", "Leather", "Thieves' Tools"] },
  ]);
  expect(removed).toEqual(
    expect.arrayContaining([
      ["class", "rogue", "expertise", "two-skills"],
      ["skill-expertise", "stealth"],
      ["skill-expertise", "perception"],
    ]),
  );
  const changed = apply().entity;
  expect(JSON.stringify(changed)).not.toContain("skill-expertise");
  expect(evaluationOf(changed, content).built.expertise).toEqual([]);
});

test("a Rogue 6 lowered to level 5: the Expertise picks of level 6 go, by the new max", () => {
  let entity = rogueWithExpertise();
  for (const skill of ["acrobatics", "deception"]) entity = select(entity, ["class", "rogue", "skill-proficiency"], skill);
  entity = levelTo(entity, "rogue", 6);
  entity = select(entity, ["class", "rogue", "levels", "level-6", "expertise"], "two-skills");
  for (const skill of ["acrobatics", "deception"]) entity = select(entity, ["skill-expertise"], skill);
  const { question, apply } = plan(entity, { kind: "lower-level", classKey: "rogue", level: 5 });
  expect(question?.rows).toEqual([{ place: "Proficiencies", selection: "Expertise", picks: ["Acrobatics", "Deception"] }]);
  const expertise = selections(apply().entity).filter((s) => s.actualPath.join("/") === "skill-expertise");
  expect(expertise.map(({ selected, max }) => [selected, max])).toEqual([[["stealth", "perception"], 2]]);
});

test("a removed Rogue with Expertise: the Expertise picks go", () => {
  let entity = levelTo(character("fighter", [[["class", "fighter", "skill-proficiency"], "athletics"]]), "rogue", 1);
  entity = select(entity, ["class", "rogue", "multiclass-skill-proficiency"], "stealth");
  entity = select(entity, ["class", "rogue", "expertise"], "two-skills");
  for (const skill of ["athletics", "stealth"]) entity = select(entity, ["skill-expertise"], skill);
  const { question, apply } = plan(entity, { kind: "remove-class", classKey: "rogue" });
  expect(question?.rows).toContainEqual({ place: "Proficiencies", selection: "Expertise", picks: ["Athletics", "Stealth"] });
  expect(JSON.stringify(apply().entity)).not.toContain("skill-expertise");
});

test("a removed Rogue of a Bard: the Expertise option of the Rogue does not make the row name its sources", () => {
  // The Bard 3 and the Rogue 1 share the selection ["skill-expertise"], with the sources Bard and Rogue. The Expertise
  // option of the Rogue, "Two Skills", has the source Rogue only, but it is not a row: the row names the skills.
  let entity = character("bard", [
    [["class", "bard", "skill-proficiency"], "athletics"],
    [["class", "bard", "skill-proficiency"], "history"],
    [["class", "bard", "skill-proficiency"], "insight"],
  ]);
  entity = levelTo(entity, "bard", 3);
  entity = levelTo(entity, "rogue", 1);
  entity = select(entity, ["class", "rogue", "multiclass-skill-proficiency"], "stealth");
  entity = select(entity, ["class", "rogue", "expertise"], "two-skills");
  for (const skill of ["athletics", "history", "insight", "stealth"]) entity = select(entity, ["skill-expertise"], skill);
  const { question } = plan(entity, { kind: "remove-class", classKey: "rogue" });
  expect(question?.rows).toEqual([
    { place: "Proficiencies", selection: "Skills", picks: ["Stealth"] },
    { place: "Proficiencies", selection: "Expertise", picks: ["Insight", "Stealth"] },
  ]);
});

test("a selection that the change closes loses each of its picks, also when it had more picks than its max before", () => {
  // High Elf gives one language pick and Acolyte two: three picks. Without the background the max is 1, and the three
  // picks stay in the entity at ["languages"]. Wood Kin then closes the selection: each of the three picks goes.
  const three = highElf([
    [["background"], "acolyte"],
    [["languages"], "giant"],
    [["languages"], "goblin"],
  ]);
  const over = engine2014().removeOption(three, ["background"], "acolyte");
  const languages = evaluationOf(over, SUBRACE_CONTENT).selections.find((s) => s.actualPath.join("/") === "languages")!;
  expect([languages.selected.length, languages.max]).toEqual([3, 1]);
  const { question, apply } = subracePlan(over, { kind: "pick", path: ["race", "elf", "subrace"], to: "wood-kin" });
  expect(question?.rows).toEqual([{ place: "Proficiencies", selection: "Languages", picks: ["Halfling", "Giant", "Goblin"] }]);
  const changed = apply().entity;
  for (const key of ["halfling", "giant", "goblin"]) expect(JSON.stringify(changed)).not.toContain(key);
});

test("the feat of a Variant Human goes with the variant, and the feat of a class level stays", () => {
  const content = { homebrew: { [FEAT_PACK]: { "~:orcpub.dnd.e5/feats": { "~:skill-expert": SKILL_EXPERT } } } as Homebrew };
  const level4 = ["class", "wizard", "levels", "level-4", "asi-or-feat"];
  const variant = ["race", "human", "variant"];
  const { entity } = buildCharacter(
    [["wizard", 4]],
    [
      [level4, "feat"],
      [[...level4, "feat", "feats"], "grappler"],
      [["race"], "human"],
      [variant, "variant-human"],
      [[...variant, "variant-human", "feats"], "skill-expert"],
    ],
    undefined,
    content,
  );
  const { question, apply } = planChange({ entity, content }, { kind: "pick", path: variant, to: "standard-human" });
  expect(question?.rows).toEqual([{ place: "Feats", selection: "Feats", picks: ["Skill Expert"] }]);
  const { optionsAt } = engine2014();
  expect(optionsAt(apply().entity, [...level4, "feat", "feats"]).map(({ key }) => key)).toEqual(["grappler"]);
});

test("a new option that opens the same top-level selection keeps the pick of the old option: High Elf to Human asks nothing about the language", () => {
  // The engine does not record the source of a pick at ["languages"]. The Human gives one language pick too, so the
  // pick of the High Elf stays, as the pick of the Human: max 1 and 1 pick.
  const { question, apply } = plan(
    character("wizard", [
      [["race"], "elf"],
      [["race", "elf", "subrace"], "high-elf"],
      [["languages"], "halfling"],
    ]),
    { kind: "pick", path: ["race"], to: "human" },
  );
  expect(question?.rows ?? []).not.toContainEqual(expect.objectContaining({ selection: "Languages" }));
  const languages = selections(apply().entity).filter((s) => s.actualPath.join("/") === "languages");
  expect(languages.map(({ selected, max }) => [selected, max])).toEqual([[["halfling"], 1]]);
});

test("a character whose pack is off: no question names a spell of the pack, and the change keeps each one", () => {
  const { entity } = strictCharacter("warlock-10-drow");
  const paths = (character: Entity2014) => flattenOptions(character).map(({ path }) => path.join("/"));
  const alignment = plan(entity, { kind: "pick", path: ["alignment"], to: "lawful-good" });
  expect([alignment.question, alignment.removed]).toEqual([null, []]);
  expect(paths(alignment.apply().entity)).toEqual(paths(entity).map((path) => path.replace("chaotic-neutral", "lawful-good")));

  // Level 9 has one cantrip less, so the last cantrip goes, and no spell of the pack.
  const lower = plan(entity, { kind: "lower-level", classKey: "warlock", level: 9 });
  expect(lower.question?.rows.flatMap(({ picks }) => picks)).toEqual(["Eldritch Blast"]);
  const kept = paths(lower.apply().entity);
  for (const spell of ["sleep", "dominate-person", "crown-of-madness", "faerie-fire"]) expect(kept).toContain(`class/warlock/warlock-spells-known/${spell}`);
});

test("a character with more languages than its max: a change that does not lower the max asks nothing", () => {
  const { setChosenOption } = engine2014();
  const human = character("fighter", [
    [["race"], "human"],
    [["alignment"], "lawful-good"],
  ]);
  const over = ["elvish", "orc", "giant"].reduce((entity, key) => setChosenOption(entity, ["languages"], { key }, true), human);
  const { question, apply } = plan(over, { kind: "pick", path: ["alignment"], to: "lawful-evil" });
  expect(question).toBeNull();
  expect(one(apply().entity, "languages").selected).toEqual(["elvish", "orc", "giant"]);
});

test("a removed invocation with picks of its own: its rituals go, and an invocation with none asks nothing (ORC-594)", () => {
  const warlock = strictCharacter("warlock-10-drow").entity;
  const path = ["class", "warlock", "eldritch-invocations"];
  const book = [...path, "book-of-ancient-secrets"];
  const { question, removed, apply } = plan(warlock, { kind: "remove-pick", path, option: "book-of-ancient-secrets", multiselect: true });
  const rituals = one(warlock, [...book, "book-of-ancient-secrets-rituals"].join("/"));
  expect(question).toMatchObject({
    title: "Remove Book of Ancient Secrets?",
    action: "Remove",
    rows: [{ place: "Spells", selection: "Book of Ancient Secrets Rituals" }],
  });
  expect(removed).toEqual(rituals.selected.map((key) => [...book, rituals.key, key]));
  const left = one(apply().entity, path.join("/")).selected;
  expect(left).toEqual(one(warlock, path.join("/")).selected.filter((key) => key !== "book-of-ancient-secrets"));
  expect(plan(warlock, { kind: "remove-pick", path, option: left[0], multiselect: true }).question).toBeNull();
});

test("a new invocation in the place of one with picks of its own: the question names the two and lists the rituals (ORC-594)", () => {
  const warlock = strictCharacter("warlock-10-drow").entity;
  const path = ["class", "warlock", "eldritch-invocations"];
  const change = { kind: "pick", path, to: "misty-visions", remove: ["book-of-ancient-secrets"] } as const;
  const { question, apply } = plan(warlock, change);
  expect(question).toMatchObject({ title: "Replace Book of Ancient Secrets with Misty Visions?", action: "Replace" });
  const { selected } = one(apply().entity, path.join("/"));
  expect(selected).toContain("misty-visions");
  expect(selected).not.toContain("book-of-ancient-secrets");
});
