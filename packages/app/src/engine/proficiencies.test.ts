// The Proficiencies step (ORC-346, docs/design/character-builder.md "The Proficiencies step"): the groups, the order
// of the sections, their heading names, the "Already has" line, and the step that counts these picks.
import { beforeAll, expect, test } from "vitest";
import { type BuilderSelection, type BuilderStep, builderSteps, remainingByStep, treeNodes } from "./builder.ts";
import { evaluationOf } from "./character-2014.ts";
import { type Homebrew, loadEngine } from "./engine.ts";
import type { Entity2014 } from "./engine-2014.ts";
import { fixedProficiencies, proficiencyGroups, proficiencySectionName, proficiencySectionNames } from "./proficiencies.ts";
import { fixedSources, pickSources, topSources, unavailableOptions } from "./selection-control.ts";
import { buildCharacter, strictCharacter, withPicks } from "./test-characters.ts";
import { FEAT_PACK, SKILL_EXPERT } from "./test-feats.ts";

beforeAll(() => loadEngine());

/** The steps of the entity, what gives its proficiencies, and the groups of its Proficiencies step. */
function build(entity: Entity2014, homebrew?: Homebrew) {
  const { built, selections, contributions, content } = evaluationOf(entity, { homebrew });
  const steps = builderSteps(selections);
  const tops = topSources(steps);
  const sources = { fixed: fixedSources(contributions, steps), picks: pickSources(steps) };
  const step = steps.find((s) => s.name === "Proficiencies")!;
  const groups = proficiencyGroups(step.selections, { fixed: fixedProficiencies(built, sources), tops, classes: [...built.classes], content });
  const names = proficiencySectionNames(step.selections);
  return { steps, step, sources, tops, content, groups, names };
}

/** Each group as its name, its "Already has" tokens and the heading names of its sections. */
const shown = ({ groups, names }: ReturnType<typeof build>) =>
  groups.map((group) => ({ group: group.name, alreadyHas: group.alreadyHas, sections: group.sections.map((s) => names.get(s)) }));

const select = (entity: Entity2014, path: string[], key: string, homebrew?: Homebrew) => withPicks({ entity }, [[path, key]], { homebrew }).entity;
const barbarian = () => buildCharacter([["barbarian", 1]]).entity;
const rogue = (level = 1) => buildCharacter([["rogue", level]]).entity;

test("a rogue has its skills and then its Expertise in the Skills group, and no Languages or Tools group", () => {
  expect(shown(build(rogue()))).toEqual([{ group: "Skills", alreadyHas: [], sections: ["Skills: Rogue", "Expertise: Rogue"] }]);
  // The Expertise of a class level has the level, as the Ability scores step names an improvement.
  expect(shown(build(rogue(6)))).toEqual([{ group: "Skills", alreadyHas: [], sections: ["Skills: Rogue", "Expertise: Rogue", "Expertise: Rogue 6"] }]);
});

test("the Expertise of a rogue opens its choice of skills as a section after it, with its own name and its source", () => {
  let entity = rogue();
  entity = select(entity, ["class", "rogue", "expertise"], "two-skills");
  const { step, names, content } = build(entity);
  const [skills, expertise] = proficiencyGroups(step.selections, { fixed: [], tops: [], classes: ["rogue"], content })[0].sections;
  expect([names.get(skills), names.get(expertise)]).toEqual(["Skills: Rogue", "Expertise: Rogue"]);
  const opened = expertise.options.find((o) => o.selected)!.selections;
  expect(opened.map((s) => names.get(s))).toEqual(["Skill Expertise: Rogue"]);
});

test("a half-elf acolyte has one merged Languages section that names each source, and what it already has", () => {
  let entity = select(barbarian(), ["race"], "half-elf");
  entity = select(entity, ["background"], "acolyte");
  expect(shown(build(entity))).toEqual([
    // The class first, then the race; the background gives no skill pick.
    { group: "Skills", alreadyHas: ["Insight (Acolyte)", "Religion (Acolyte)"], sections: ["Skills: Barbarian", "Skills: Half-Elf"] },
    // The engine gives no source of a language: the builder finds the race that gives it.
    { group: "Languages", alreadyHas: ["Common (Half-Elf)", "Elvish (Half-Elf)"], sections: ["Languages: Acolyte, Half-Elf"] },
  ]);
});

test("a character with no Tools selection has no Tools group; a dwarf rogue has one, with what the rogue gives", () => {
  expect(build(barbarian()).groups.map((g) => g.name)).toEqual(["Skills"]);
  const dwarf = shown(build(select(rogue(), ["race"], "dwarf")));
  expect(dwarf.map((g) => g.group)).toEqual(["Skills", "Tools"]);
  // The engine gives no source name for the thieves' tools of a rogue, so the builder finds it.
  expect(dwarf[1]).toEqual({ group: "Tools", alreadyHas: ["Thieves' Tools (Rogue)"], sections: ["Tools: Dwarf"] });
});

test("a fixed skill with no source name from the engine has its source in the token and in the reason", () => {
  // The engine gives an elf's Perception the source "nil".
  const elf = build(select(barbarian(), ["race"], "elf"));
  expect(elf.groups[0].alreadyHas).toEqual(["Perception (Elf)"]);
  const skills = elf.groups[0].sections[0];
  expect(unavailableOptions(skills, elf.sources).get("perception")).toBe("From Elf");
});

test("the sections are in the order class, background, race; two classes in the order of the character", () => {
  // The template has the half-elf's skills before the fighter's.
  const { groups, names } = build(strictCharacter("fighter-3-wizard-2").entity);
  expect(groups.map((g) => [g.name, g.sections.map((s) => names.get(s))])).toEqual([
    ["Skills", ["Skills: Fighter", "Skills: Half-Elf"]],
    ["Languages", ["Languages: Acolyte, Half-Elf"]],
  ]);
});

/** A pack feat with one language of the character's choice. */
const LINGUIST = { ...SKILL_EXPERT, "~:key": "~:linguist", "~:name": "Linguist", "~:props": { "~:language-choice": 1 } };

test("a feat is a source after the class, the background and the race, also for a feat of a class level", () => {
  // A rogue 4 half-elf acolyte who takes the pack feat Linguist at level 4.
  const homebrew = { [FEAT_PACK]: { "~:orcpub.dnd.e5/feats": { "~:linguist": LINGUIST } } } as Homebrew;
  let entity = select(select(rogue(4), ["race"], "half-elf"), ["background"], "acolyte");
  const level4 = ["class", "rogue", "levels", "level-4", "asi-or-feat"];
  entity = select(entity, level4, "feat", homebrew);
  entity = select(entity, [...level4, "feat", "feats"], "linguist", homebrew);
  const { step, groups, names, content } = build(entity, homebrew);
  expect(groups.map((g) => [g.name, g.sections.map((s) => names.get(s))])).toEqual([
    ["Skills", ["Skills: Rogue", "Skills: Half-Elf", "Expertise: Rogue"]],
    ["Languages", ["Languages: Acolyte, Half-Elf, Linguist"]],
  ]);
  // A skill section of a feat under the path of a class level: after the race's section, before the Expertise.
  const race = step.selections.find((s) => s.actualPath[0] === "race" && s.key === "skill-proficiency")!;
  const feat = {
    ...race,
    actualPath: ["class", "rogue", "levels", "level-4", "asi-or-feat", "feat", "feats", "linguist", "skill-proficiency"],
    sources: ["Linguist"],
  };
  const sections = proficiencyGroups([feat, ...step.selections], { fixed: [], tops: topSources([step]), classes: ["rogue"], content })[0].sections;
  expect(sections.map((s) => s.actualPath.slice(0, 2).join("/"))).toEqual(["class/rogue", "race/half-elf", "class/rogue", "class/rogue"]);
  expect(sections.map(proficiencySectionName)).toEqual(["Skills: Rogue", "Skills: Half-Elf", "Skills: Linguist", "Expertise: Rogue"]);
});

test("a selection deeper under a class level sorts by its level too, such as the bonus skills of a bard college", () => {
  const { entity } = buildCharacter([["bard", 3]], [[["class", "bard", "levels", "level-3", "bard-college"], "college-of-lore"]]);
  const { step, tops, content } = build(entity);
  // In the opposite order of the template: the level puts the college's skills after the skills of level 1.
  const [skills] = proficiencyGroups([...step.selections].reverse(), { fixed: [], tops, classes: ["bard"], content });
  expect(skills.sections.map(proficiencySectionName)).toEqual(["Skills: Bard", "Skills: College of Lore", "Expertise: Bard"]);
});

/** A selection of the step with no options picked. */
const node = (more: Partial<BuilderSelection>): BuilderSelection => ({ ...build(rogue()).step.selections[0], options: [], selected: [], ...more });

test("a selection that gives no single kind keeps its own name before its source", () => {
  const tools = node({ key: "tool-language-proficiencies", name: "Tool / Language Proficiencies", tags: [], sources: ["Sage"] });
  expect(proficiencySectionName(tools)).toBe("Tool / Language Proficiencies: Sage");
});

test("a section that a pick opens names its source after its own name, also when no other section has its name (ORC-366)", () => {
  const opens = (opened: BuilderSelection) =>
    node({ key: "gift", name: "Gift", options: [{ key: "words", name: "Words", selected: true, unmet: [], selections: [opened] }], selected: ["words"] });
  const opened = node({ key: "languages", name: "Languages", tags: ["language-profs"], sources: ["Sage"] });
  expect(proficiencySectionNames([opens(opened)]).get(opened)).toBe("Languages: Sage");
  // With no source, the name alone.
  const bare = { ...opened, name: "Extra Languages", sources: [] };
  expect(proficiencySectionNames([opens(bare)]).get(bare)).toBe("Extra Languages");
});

/** The selections that each step shows, also the ones that a pick opens, as their template tags. */
const tagsOn = (steps: BuilderStep[], name: string) => treeNodes(steps.find((s) => s.name === name)!.selections).flatMap((s) => s.tags);

test("the Class, Background and Race steps do not show these selections, and only the Proficiencies step counts them", () => {
  let entity = select(barbarian(), ["race"], "half-elf");
  entity = select(entity, ["background"], "acolyte");
  const { steps } = build(entity);
  for (const name of ["Class", "Background", "Race"]) expect(tagsOn(steps, name).filter((tag) => tag.endsWith("profs"))).toEqual([]);
  const counts = Object.fromEntries(steps.map((s, i) => [s.name, remainingByStep(steps)[i].toDo]));
  // 2 skills of the barbarian, 2 of the half-elf, and 3 languages.
  expect(counts).toMatchObject({ Class: 0, Background: 0, Race: 0, Proficiencies: 7 });
});
