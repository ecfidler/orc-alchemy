// The picks that a change removes, and the question before it (ORC-344, docs/design/character-builder.md "A change
// that removes picks"): the five changes of the spec's table, a change in two rows, and a change that removes no pick.
import type { AvailableSelection } from "@pubdoor/dmv";
import { beforeAll, expect, test } from "vitest";
import { engine, type Homebrew, loadEngine, type StrictEntity } from "./engine.ts";
import { addFirstClass, newCharacter } from "./new-character.ts";
import { withoutOption } from "./reconcile.ts";
import { type PickChange, planChange } from "./removed-picks.ts";
import { SAGE_PACKS } from "./test-backgrounds.ts";
import { FEAT_PACK, SKILL_EXPERT } from "./test-feats.ts";
import { WOOD_KIN_PACKS } from "./test-races.ts";

beforeAll(() => loadEngine());

const content = { homebrew: undefined };
const plan = (entity: StrictEntity, change: PickChange) => planChange({ engine: engine(), entity, content }, change);
const selections = (entity: StrictEntity) => engine().evaluate(entity, content).selections;
const at = (entity: StrictEntity, path: string) => selections(entity).filter((s) => s.path.join("/") === path);
const one = (entity: StrictEntity, path: string): AvailableSelection => {
  const found = at(entity, path);
  expect(found).toHaveLength(1);
  return found[0];
};

/** The new character with the first class, then each pick: [path, key] selects, [path, key, "+"] increases an ability. */
function character(classKey: string, picks: [path: string[], key: string, how?: "+"][]): StrictEntity {
  const e = engine();
  let entity = addFirstClass(e, newCharacter(e), classKey, content);
  for (const [path, key, how] of picks)
    entity = (how === "+" ? e.increaseAbility(entity, path, key, content) : e.select(entity, path, key, content)) as StrictEntity;
  return entity;
}

const CLERIC_SKILLS = ["class", "cleric", "skill-proficiency"];
const clericWithInsightAndReligion = () =>
  character("cleric", [
    [CLERIC_SKILLS, "insight"],
    [CLERIC_SKILLS, "religion"],
  ]);

test("before: a Cleric with Insight and Religion that takes Acolyte is in a dead end", () => {
  const taken = engine().select(clericWithInsightAndReligion(), ["background"], "acolyte", content) as StrictEntity;
  // Two selections with one path, which no pick can fill (the ORC-329 research).
  expect(at(taken, "background/acolyte/skill-proficiency")).toHaveLength(2);
  expect(() => engine().select(taken, ["background", "acolyte", "skill-proficiency"], "arcana", content)).toThrow(/More than one selection/);
});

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

  const changed = apply();
  const cleric = one(changed, "class/cleric/skill-proficiency");
  expect(cleric.selected).toEqual([]);
  expect(cleric.remaining).toBe(2);
  // The engine reports no error: Acolyte opens no skill selection to fill, and gives the two skills.
  expect(selections(changed).filter((s) => s.key === "skill-proficiency" && s.path[0] === "background")).toEqual([]);
  expect(Object.keys(engine().evaluate(changed, content).built["skill-profs"] ?? {}).sort()).toEqual(["insight", "religion"]);
  // A pick of the Cleric now works.
  expect(() => engine().select(changed, CLERIC_SKILLS, "medicine", content)).not.toThrow();
});

/** A half-elf fighter with each half-elf pick made: two +1s, two skills, and its language with the two of Acolyte. */
const halfElf = () =>
  character("fighter", [
    [["race"], "half-elf"],
    [["race", "half-elf", "asi"], "str", "+"],
    [["race", "half-elf", "asi"], "con", "+"],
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

  const changed = apply();
  expect(one(changed, "race").selected).toEqual(["dwarf"]);
  expect(one(changed, "background/acolyte/languages")).toMatchObject({ selected: ["giant", "gnomish"], remaining: 0 });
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
  expect(one(apply(), "background/acolyte/languages").selected).toEqual([]);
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
  const changed = apply();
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
  expect(one(apply(), "class").selected).toEqual(["rogue"]);
});

/** A fighter 5 with the hit points of each level, and an improvement at level 4. */
function fighter5(): StrictEntity {
  const e = engine();
  let entity = character("fighter", []);
  for (let level = 2; level <= 5; level++) {
    entity = e.addLevel(entity, "fighter", content) as StrictEntity;
    entity = e.setField(entity, ["class", "fighter", "levels", `level-${level}`, "hit-points", "average"], 6, content) as StrictEntity;
  }
  return e.select(entity, ["class", "fighter", "levels", "level-4", "asi-or-feat"], "ability-score-improvement", content) as StrictEntity;
}

test("a lower level: the picks of the levels that go, by level; the hit-point method of a level is not a pick", () => {
  const entity = fighter5();
  const { question, removed, apply } = plan(entity, { kind: "lower-level", classKey: "fighter", level: 3 });
  expect(question?.title).toBe("Lower Fighter to level 3?");
  expect(question?.action).toBe("Remove");
  expect(question?.rows).toEqual([{ place: "Level 4", selection: "Ability Score Improvement or Feat", picks: ["Ability Score Improvement"] }]);
  expect(removed.filter((path) => path.includes("hit-points"))).toEqual([]);
  const changed = apply();
  expect(one(changed, "class/fighter/levels").selected).toEqual(["level-1", "level-2", "level-3"]);
  // A level with only its hit points asks nothing.
  expect(plan(entity, { kind: "lower-level", classKey: "fighter", level: 4 }).question).toBeNull();
});

test("a removed class: each pick of the class goes", () => {
  const e = engine();
  let entity = e.addClass(character("fighter", []), "rogue", content) as StrictEntity;
  entity = e.select(entity, ["class", "rogue", "multiclass-skill-proficiency"], "stealth", content) as StrictEntity;
  const { question, apply } = plan(entity, { kind: "remove-class", classKey: "rogue" });
  expect(question).toMatchObject({ title: "Remove Rogue?", action: "Remove" });
  expect(question?.rows.find((row) => row.picks.includes("Stealth"))?.place).toBe("Proficiencies");
  expect(question?.rows.some((row) => row.selection.startsWith("Hit Points"))).toBe(false);
  expect(one(apply(), "class").selected).toEqual(["fighter"]);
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
    expect(one(apply(), change.path.join("/")).selected).toEqual([change.to]);
  }
  // A race in the place of a race with no pick, and a class at level 1 with no pick.
  const dwarf = engine().select(entity, ["race"], "dwarf", content) as StrictEntity;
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
  const e = engine();
  let monk = character("monk", [[["class", "monk", "tool-selection"], "artisans-tools"]]);
  const tool = selections(monk).find((s) => s.key.startsWith("tool-selection--"))!;
  monk = e.select(monk, tool.actualPath, "smiths-tools", content) as StrictEntity;
  // The tool choice and the tool that it opens have one name and one source: one row.
  expect(plan(monk, { kind: "replace-class", from: "monk", to: "fighter" }).question?.rows).toEqual([
    { place: "Proficiencies", selection: "Tools", picks: ["Artisans Tools", "Smith's Tools"] },
    { place: "Equipment", selection: "Starting equipment", picks: ["Dart ×10"] },
  ]);
  const rogue = character("rogue", [[["class", "rogue", "expertise"], "two-skills"]]);
  expect(plan(rogue, { kind: "replace-class", from: "rogue", to: "fighter" }).question?.rows).toEqual([
    { place: "Proficiencies", selection: "Expertise", picks: ["Two Skills"] },
    { place: "Equipment", selection: "Starting equipment", picks: ["Dagger ×2", "Leather", "Thieves Tools"] },
  ]);
});

const SUBRACE_CONTENT = { homebrew: WOOD_KIN_PACKS };

test("a different subrace: each pick of the old subrace goes, and the title names the two subraces", () => {
  const e = engine();
  const subrace = ["race", "elf", "subrace"];
  let entity = addFirstClass(e, newCharacter(e), "wizard", SUBRACE_CONTENT);
  entity = e.select(entity, ["race"], "elf", SUBRACE_CONTENT) as StrictEntity;
  entity = e.select(entity, subrace, "high-elf", SUBRACE_CONTENT) as StrictEntity;
  const cantrip = e.evaluate(entity, SUBRACE_CONTENT).selections.find((s) => s.key === "high-elf-cantrips-known")!;
  entity = e.select(entity, cantrip.actualPath, "fire-bolt", SUBRACE_CONTENT) as StrictEntity;
  const { question, apply } = planChange({ engine: e, entity, content: SUBRACE_CONTENT }, { kind: "pick", path: subrace, to: "wood-kin" });
  expect(question).toEqual({
    title: "Replace High Elf with Wood Kin?",
    action: "Replace",
    rows: [{ place: "Spells", selection: "High Elf Cantrips Known", picks: ["Fire Bolt"] }],
  });
  const changed = e.evaluate(apply(), SUBRACE_CONTENT).selections;
  expect(changed.find((s) => s.path.join("/") === subrace.join("/"))?.selected).toEqual(["wood-kin"]);
});

// ORC-354: a pick in a top-level selection, such as ["languages"] or ["skill-expertise"], stays in the entity when the
// option that opened the selection goes. The plan finds the picks that the old option accounts for.

/** A wizard High Elf with its extra language (Halfling) picked, with the Wood Kin subrace in the content. */
function highElf(more: [path: string[], key: string][] = []): StrictEntity {
  const e = engine();
  let entity = addFirstClass(e, newCharacter(e), "wizard", SUBRACE_CONTENT);
  for (const [path, key] of [[["race"], "elf"], [["race", "elf", "subrace"], "high-elf"], [["languages"], "halfling"], ...more] satisfies [string[], string][])
    entity = e.select(entity, path, key, SUBRACE_CONTENT) as StrictEntity;
  return entity;
}
const subracePlan = (entity: StrictEntity, change: PickChange) => planChange({ engine: engine(), entity, content: SUBRACE_CONTENT }, change);
const languagesOf = (entity: StrictEntity) => engine().evaluate(entity, SUBRACE_CONTENT).built.languages ?? [];

test("a High Elf with its extra language that takes a different subrace: the language goes", () => {
  const { question, removed, apply } = subracePlan(highElf(), { kind: "pick", path: ["race", "elf", "subrace"], to: "wood-kin" });
  expect(question).toEqual({
    title: "Replace High Elf with Wood Kin?",
    action: "Replace",
    rows: [{ place: "Proficiencies", selection: "Languages", picks: ["Halfling"] }],
  });
  expect(removed).toEqual([["languages", "halfling"]]);
  const changed = apply();
  expect(languagesOf(changed)).not.toContain("halfling");
  expect(JSON.stringify(changed)).not.toContain("~:halfling");
});

test("a High Elf with its extra language that takes a different race: the language goes with the race's other picks", () => {
  const { question, apply } = subracePlan(highElf(), { kind: "pick", path: ["race"], to: "dwarf" });
  expect(question?.title).toBe("Replace Elf with Dwarf?");
  expect(question?.rows).toContainEqual({ place: "Proficiencies", selection: "Languages", picks: ["Halfling"] });
  expect(JSON.stringify(apply())).not.toContain("~:halfling");
});

test("a selection that the old option shares with another source: only the picks over the new max go", () => {
  // High Elf gives one language pick and Acolyte two: three in one selection. Without High Elf, two stay.
  const two = highElf([
    [["background"], "acolyte"],
    [["languages"], "giant"],
  ]);
  expect(subracePlan(two, { kind: "pick", path: ["race", "elf", "subrace"], to: "wood-kin" }).question).toBeNull();
  const three = engine().select(two, ["languages"], "goblin", SUBRACE_CONTENT) as StrictEntity;
  const { question, apply } = subracePlan(three, { kind: "pick", path: ["race", "elf", "subrace"], to: "wood-kin" });
  expect(question?.rows).toEqual([{ place: "Proficiencies", selection: "Languages", picks: ["Goblin"] }]);
  expect(languagesOf(apply())).toEqual(expect.arrayContaining(["halfling", "giant"]));
});

test("a different background with fewer language picks: the last picks over its max go", () => {
  const content = { homebrew: SAGE_PACKS };
  const e = engine();
  let entity = addFirstClass(e, newCharacter(e), "fighter", content);
  for (const [path, key] of [
    [["background"], "acolyte"],
    [["languages"], "giant"],
    [["languages"], "goblin"],
  ] satisfies [string[], string][])
    entity = e.select(entity, path, key, content) as StrictEntity;
  const { question } = planChange({ engine: e, entity, content }, { kind: "pick", path: ["background"], to: "sage" });
  expect(question).toEqual({
    title: "Replace Acolyte with Sage?",
    action: "Replace",
    rows: [
      { place: "Proficiencies", selection: "Languages", picks: ["Goblin"] },
      // The fixed starting items of the Acolyte (ORC-565); the names are from the keys, as no content list is loaded.
      { place: "Equipment", selection: "Starting equipment", picks: ["Clothes Common", "Pouch", "Incense ×5", "Vestements"] },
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
    { place: "Equipment", selection: "Starting equipment", picks: ["Dagger ×2", "Leather", "Thieves Tools"] },
  ]);
  expect(removed).toEqual(
    expect.arrayContaining([
      ["class", "rogue", "expertise", "two-skills"],
      ["skill-expertise", "stealth"],
      ["skill-expertise", "perception"],
    ]),
  );
  const changed = apply();
  expect(JSON.stringify(changed)).not.toContain("~:skill-expertise");
  expect(engine().evaluate(changed, content).built["skill-expertise"] ?? {}).toEqual({});
});

test("a Rogue 6 lowered to level 5: the Expertise picks of level 6 go, by the new max", () => {
  const e = engine();
  let entity = rogueWithExpertise();
  for (const skill of ["acrobatics", "deception"]) entity = e.select(entity, ["class", "rogue", "skill-proficiency"], skill, content) as StrictEntity;
  for (let level = 2; level <= 6; level++) entity = e.addLevel(entity, "rogue", content) as StrictEntity;
  entity = e.select(entity, ["class", "rogue", "levels", "level-6", "expertise"], "two-skills", content) as StrictEntity;
  for (const skill of ["acrobatics", "deception"]) entity = e.select(entity, ["skill-expertise"], skill, content) as StrictEntity;
  const { question, apply } = plan(entity, { kind: "lower-level", classKey: "rogue", level: 5 });
  expect(question?.rows).toEqual([{ place: "Proficiencies", selection: "Expertise", picks: ["Acrobatics", "Deception"] }]);
  const expertise = selections(apply()).filter((s) => s.actualPath.join("/") === "skill-expertise");
  expect(expertise.map(({ selected, max }) => [selected, max])).toEqual([[["stealth", "perception"], 2]]);
});

test("a removed Rogue with Expertise: the Expertise picks go", () => {
  const e = engine();
  let entity = e.addClass(character("fighter", [[["class", "fighter", "skill-proficiency"], "athletics"]]), "rogue", content) as StrictEntity;
  entity = e.select(entity, ["class", "rogue", "multiclass-skill-proficiency"], "stealth", content) as StrictEntity;
  entity = e.select(entity, ["class", "rogue", "expertise"], "two-skills", content) as StrictEntity;
  for (const skill of ["athletics", "stealth"]) entity = e.select(entity, ["skill-expertise"], skill, content) as StrictEntity;
  const { question, apply } = plan(entity, { kind: "remove-class", classKey: "rogue" });
  expect(question?.rows).toContainEqual({ place: "Proficiencies", selection: "Expertise", picks: ["Athletics", "Stealth"] });
  expect(JSON.stringify(apply())).not.toContain("~:skill-expertise");
});

test("a removed Rogue of a Bard: the Expertise option of the Rogue does not make the row name its sources", () => {
  // The Bard 3 and the Rogue 1 share the selection ["skill-expertise"], with the sources Bard and Rogue. The Expertise
  // option of the Rogue, "Two Skills", has the source Rogue only, but it is not a row: the row names the skills.
  const e = engine();
  let entity = character("bard", [
    [["class", "bard", "skill-proficiency"], "athletics"],
    [["class", "bard", "skill-proficiency"], "history"],
    [["class", "bard", "skill-proficiency"], "insight"],
  ]);
  for (let level = 2; level <= 3; level++) entity = e.addLevel(entity, "bard", content) as StrictEntity;
  entity = e.addClass(entity, "rogue", content) as StrictEntity;
  entity = e.select(entity, ["class", "rogue", "multiclass-skill-proficiency"], "stealth", content) as StrictEntity;
  entity = e.select(entity, ["class", "rogue", "expertise"], "two-skills", content) as StrictEntity;
  for (const skill of ["athletics", "history", "insight", "stealth"]) entity = e.select(entity, ["skill-expertise"], skill, content) as StrictEntity;
  const { question } = plan(entity, { kind: "remove-class", classKey: "rogue" });
  expect(question?.rows).toEqual([
    { place: "Proficiencies", selection: "Skills", picks: ["Stealth"] },
    { place: "Proficiencies", selection: "Expertise", picks: ["Insight", "Stealth"] },
  ]);
});

test("a selection that the change closes loses each of its picks, also when it had more picks than its max before", () => {
  // High Elf gives one language pick and Acolyte two: three picks. Without the background the max is 1, and the three
  // picks stay in the entity at ["languages"]. Wood Kin then closes the selection: each of the three picks goes.
  const e = engine();
  const three = e.select(
    highElf([
      [["background"], "acolyte"],
      [["languages"], "giant"],
    ]),
    ["languages"],
    "goblin",
    SUBRACE_CONTENT,
  ) as StrictEntity;
  const over = withoutOption(three, ["background", "acolyte"]);
  const languages = e.evaluate(over, SUBRACE_CONTENT).selections.find((s) => s.actualPath.join("/") === "languages")!;
  expect([languages.selected.length, languages.max]).toEqual([3, 1]);
  const { question, apply } = subracePlan(over, { kind: "pick", path: ["race", "elf", "subrace"], to: "wood-kin" });
  expect(question?.rows).toEqual([{ place: "Proficiencies", selection: "Languages", picks: ["Halfling", "Giant", "Goblin"] }]);
  const changed = apply();
  for (const key of ["halfling", "giant", "goblin"]) expect(JSON.stringify(changed)).not.toContain(`~:${key}`);
});

test("a selection whose max goes to 0 is closed: each of its picks goes, also when it had more picks than its max before", () => {
  // The top-level ["feats"] selection stays in the steps with a max of 0 when no source of it stays. A Variant Human
  // wizard 4 with the feat of level 4 has two feat picks. Without the feat of level 4 the max is 1, and the two picks
  // stay in the entity. Standard Human then closes the selection: the two feats go.
  const content = { homebrew: { [FEAT_PACK]: { "~:orcpub.dnd.e5/feats": { "~:skill-expert": SKILL_EXPERT } } } as Homebrew };
  const e = engine();
  const level4 = ["class", "wizard", "levels", "level-4", "asi-or-feat"];
  let entity = addFirstClass(e, newCharacter(e), "wizard", content);
  for (let level = 2; level <= 4; level++) entity = e.addLevel(entity, "wizard", content) as StrictEntity;
  for (const [path, key] of [
    [level4, "feat"],
    [["race"], "human"],
    [["race", "human", "variant"], "variant-human"],
    [["feats"], "grappler"],
    [["feats"], "skill-expert"],
  ] satisfies [string[], string][])
    entity = e.select(entity, path, key, content) as StrictEntity;
  entity = withoutOption(entity, [...level4, "feat"]);
  const feats = () => {
    const found = e.evaluate(entity, content).selections.filter((s) => s.actualPath.join("/") === "feats");
    // The engine gives the selection once for each source, each with all the picks.
    return [[...new Set(found.flatMap((s) => s.selected))], found.reduce((max, s) => max + (s.max ?? 0), 0)];
  };
  expect(feats()).toEqual([["grappler", "skill-expert"], 1]);
  const { question, apply } = planChange({ engine: e, entity, content }, { kind: "pick", path: ["race", "human", "variant"], to: "standard-human" });
  expect(question?.rows).toContainEqual({ place: "Feats", selection: "Feats", picks: ["Grappler", "Skill Expert"] });
  entity = apply();
  expect(feats()).toEqual([[], 0]);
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
  const languages = selections(apply()).filter((s) => s.actualPath.join("/") === "languages");
  expect(languages.map(({ selected, max }) => [selected, max])).toEqual([[["halfling"], 1]]);
});
