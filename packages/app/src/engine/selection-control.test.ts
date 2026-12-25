// The control rule of a builder selection and the options that are not available (ORC-343,
// docs/design/character-builder.md "The control for each kind of selection", "A pick that the character cannot take").
import { beforeAll, expect, test } from "vitest";
import { type BuilderSelection, type BuilderStep, builderSteps, treeNodes } from "./builder.ts";
import { evaluationOf } from "./character-2014.ts";
import { loadEngine } from "./engine.ts";
import { type Entity2014, engine2014, type PrereqFailure } from "./engine-2014.ts";
import { fixedProficiencies } from "./proficiencies.ts";
import {
  controlKind,
  featSectionNames,
  fixedSources,
  fromText,
  hasSearch,
  notAvailableText,
  pickSources,
  reasonText,
  sectionNames,
  topSources,
  unavailableOptions,
} from "./selection-control.ts";
import { ALL_15, buildCharacter, withPicks } from "./test-characters.ts";

beforeAll(() => loadEngine());

/** A selection with `count` options and at most `max` picks. */
function selection(count: number, max: number | null, extra: Partial<BuilderSelection> = {}): BuilderSelection {
  return {
    key: "s",
    name: "S",
    kind: "choice",
    actualPath: ["s"],
    min: max ?? 0,
    max,
    remaining: max ?? 0,
    selected: [],
    multiselect: max === null || max > 1,
    sequential: false,
    tags: [],
    sources: [],
    options: Array.from({ length: count }, (_, i) => ({ key: `o${i}`, name: `O${i}`, selected: false, unmet: [], selections: [] })),
    moved: [],
    ...extra,
  };
}

test("6 options are option cards, also with more than one pick", () => {
  expect(controlKind(selection(6, 1))).toBe("cards");
  expect(controlKind(selection(6, 2))).toBe("cards");
});

test("7 options with one pick are a list behind a Choose button, also in a multiselect", () => {
  expect(controlKind(selection(7, 1))).toBe("list");
  expect(controlKind(selection(7, 1, { multiselect: true }))).toBe("list");
});

test("7 options with two picks, or with no limit, are a picker", () => {
  expect(controlKind(selection(7, 2))).toBe("picker");
  expect(controlKind(selection(7, null))).toBe("picker");
});

test("a picker or a list has a search field above 20 options", () => {
  expect([hasSearch(20), hasSearch(21)]).toEqual([false, true]);
});

/** The reason of the prerequisites in a selection. */
const reason = (unmet: PrereqFailure[], extra: Partial<BuilderSelection> = {}) => reasonText(unmet, selection(1, 1, extra));

test("the reason texts", () => {
  expect(reason([{ code: "ability-minimum", ability: "str", minimum: 13, label: "Strength 13 or higher" }])).toBe("It needs STR 13 or higher.");
  expect(reason([{ code: "proficiency", names: ["medium armor"], label: "Proficiency with Medium armor" }])).toBe("It needs proficiency with medium armor.");
  expect(reason([{ code: "already-taken", label: "Grappler" }], { tags: ["feats"] })).toBe("You already have this feat.");
  expect(reason([{ code: "already-proficient", label: "Insight" }], { tags: ["skill-profs"] })).toBe("You already have this skill.");
  expect(reason([{ code: "already-known", label: "Sleep" }], { tags: ["spells"] })).toBe("You already know this spell.");
  expect(reason([{ code: "class-level", minimum: 5, names: ["Warlock"], label: "Warlock level 5" }])).toBe("You must have at least 5 warlock levels.");
  expect(reason([{ code: "already-expert", names: ["Stealth"], label: "" }])).toBe("You already have expertise in Stealth.");
  expect(reason([{ code: "expertise-proficiency", names: ["Thieves' Tools"], label: "" }])).toBe("It needs proficiency in Thieves' Tools.");
  expect(reason([{ code: "spellcaster", label: "" }])).toBe("It needs the ability to cast at least one spell.");
  expect(reason([{ code: "level", minimum: 4, label: "" }])).toBe("It needs character level 4.");
  expect(reason([{ code: "class", names: ["Bard", "Paladin"], label: "" }])).toBe("It needs the class Bard or Paladin.");
  expect(reason([{ code: "subclass", names: ["Champion"], label: "" }])).toBe("It needs the subclass Champion.");
  expect(reason([{ code: "pact-boon", names: ["Pact of the Blade"], label: "" }])).toBe("You must have Pact Boon: Pact of the Blade.");
  expect(reason([{ code: "spell-known", names: ["Eldritch Blast"], label: "" }])).toBe("You must know the eldritch blast cantrip.");
  expect(fromText(["Acolyte"])).toBe("From Acolyte");
  expect(fromText(["Acolyte", "Half-Elf"])).toBe("From Acolyte and Half-Elf");
  expect(notAvailableText("It needs Strength 13.")).toBe("Not available. It needs Strength 13.");
});

test("the reasons of more than one prerequisite: what it needs first, and then each sentence (ORC-352)", () => {
  expect(
    reason([
      { code: "ability-minimum", ability: "str", minimum: 13, label: "Strength 13 or higher" },
      { code: "ability-minimum", ability: "dex", minimum: 13, label: "Dexterity 13 or higher" },
      { code: "race", names: ["Elf"], label: "Race: Elf" },
    ]),
  ).toBe("It needs STR 13 or higher and DEX 13 or higher. Elf Only.");
});

/** The steps of the entity, what it is built to, and where its proficiencies come from. */
function build(entity: Entity2014) {
  const { built, selections, contributions } = evaluationOf(entity);
  const steps = builderSteps(selections);
  return { steps, built, sources: { fixed: fixedSources(contributions, steps), picks: pickSources(steps) }, tops: topSources(steps) };
}

/** A new character with the class at level 1, and then the picks. */
const newWith = (classKey: string, ...picks: [path: string[], key: string][]) => buildCharacter([[classKey, 1]], picks).entity;

const VARIANT_HUMAN: [path: string[], key: string][] = [
  [["race"], "human"],
  [["race", "human", "variant"], "variant-human"],
];

/** The selection of the step whose sources and name match. */
function find(steps: BuilderStep[], step: string, name: string, source?: string) {
  return steps.find((s) => s.name === step)!.selections.find((s) => s.name === name && (source === undefined || s.sources.includes(source)))!;
}

test("a skill, a language or a tool that the character has is not available, and the reason names its source", () => {
  const { steps, sources } = build(
    newWith("barbarian", [["race"], "half-elf"], [["background"], "acolyte"], [["class", "barbarian", "skill-proficiency"], "athletics"]),
  );

  // Acolyte gives Insight and Religion; the barbarian picked Athletics.
  const halfElf = unavailableOptions(find(steps, "Proficiencies", "Skill Proficiency", "Half-Elf"), sources);
  expect(Object.fromEntries(halfElf)).toEqual({ athletics: "From Barbarian", insight: "From Acolyte", religion: "From Acolyte" });
  // The barbarian's own pick is available to it: it can take it out.
  const barbarian = unavailableOptions(find(steps, "Proficiencies", "Skill Proficiency", "Barbarian"), sources);
  expect(barbarian.has("athletics")).toBe(false);

  // The half-elf speaks Common and Elvish.
  const languages = unavailableOptions(find(steps, "Proficiencies", "Languages"), sources);
  expect(Object.fromEntries(languages)).toEqual({ common: "From Half-Elf", elvish: "From Half-Elf" });
});

test("a picked skill that a fixed source gives too is in Already has, with the fixed source; a pick alone is not", () => {
  const fixed = (entity: Entity2014) => {
    const { built, sources } = build(entity);
    return fixedProficiencies(built, sources);
  };
  const rogue = { entity: newWith("rogue", [["class", "rogue", "skill-proficiency"], "perception"]) };
  // The rogue picked Perception, and has it from no other source.
  expect(fixed(rogue.entity)).toEqual([{ kind: "tool", key: "thieves-tools", sources: ["Rogue"] }]);
  // Then the rogue becomes an elf, who has Perception too.
  expect(fixed(withPicks(rogue, [[["race"], "elf"]]).entity)).toEqual(
    expect.arrayContaining([
      { kind: "skill", key: "perception", sources: ["Elf"] },
      { kind: "tool", key: "thieves-tools", sources: ["Rogue"] },
    ]),
  );
});

test("an option with a prerequisite that the character does not meet is not available, with what it needs", () => {
  // A variant human with Str 8 and Dex 8 takes a feat; Grappler needs Str 13.
  const entity = newWith("barbarian", ...VARIANT_HUMAN);
  const weak = build(engine2014().setAbilityScores(entity, { ...ALL_15, str: 8, dex: 8 }, "manual-entry"));
  const feats = find(weak.steps, "Feats", "Feats");
  expect(feats.options.find((o) => o.key === "grappler")!.conditional).toBe(true);
  expect(unavailableOptions(feats, weak.sources).get("grappler")).toBe("It needs STR 13 or higher.");
  // With Str 15, Grappler is available.
  const strong = build(entity);
  expect(unavailableOptions(find(strong.steps, "Feats", "Feats"), strong.sources).has("grappler")).toBe(false);
});

test("a full selection still shows the prerequisite, not the count, as the reason", () => {
  const skills = ["race", "half-elf", "skill-proficiency"];
  const { steps, sources } = build(newWith("barbarian", [["race"], "half-elf"], [["background"], "acolyte"], [skills, "arcana"], [skills, "history"]));
  const halfElf = find(steps, "Proficiencies", "Skill Proficiency", "Half-Elf");
  expect(halfElf.remaining).toBe(0);
  expect(unavailableOptions(halfElf, sources).get("insight")).toBe("From Acolyte");
  expect(unavailableOptions(halfElf, sources).has("nature")).toBe(false);
});

test("the spells of a list that are not available are those that the engine refuses to select", () => {
  // A Bard and Wizard of the high elves: each spell list has spells that the character knows from another list.
  const { entity } = buildCharacter(
    [
      ["wizard", 3],
      ["bard", 1],
    ],
    [
      [["class", "wizard", "wizard-cantrips-known"], "light"],
      [["class", "wizard", "wizard-spells-known"], "sleep"],
      [["class", "wizard", "wizard-spells-known"], "identify"],
      [["race"], "elf"],
      [["race", "elf", "subrace"], "high-elf"],
      [["class", "bard", "bard-cantrips-known"], "mage-hand"],
      [["class", "bard", "bard-spells-known"], "charm-person"],
    ],
  );
  const { steps, sources } = build(entity);
  const lists = treeNodes(
    steps.flatMap((step) => step.selections),
    { picked: true },
  ).filter((selection) => selection.options.some((option) => option.spellLevel !== undefined));
  const refused = (selection: BuilderSelection) =>
    selection.options
      .filter((option) => {
        if (option.selected) return false;
        try {
          engine2014().select(entity, selection.actualPath, option.key, evaluationOf(entity).options);
          return false;
        } catch (error) {
          return / needs: /.test(String(error));
        }
      })
      .map(({ key }) => key);
  expect(lists.map((selection) => selection.key)).toEqual(expect.arrayContaining(["bard-spells-known", "wizard-spells-known", "high-elf-cantrips-known"]));
  for (const selection of lists) expect([...unavailableOptions(selection, sources).keys()].sort(), selection.key).toEqual(refused(selection).sort());
  const reasons = Object.fromEntries(lists.map((selection) => [selection.key, Object.fromEntries(unavailableOptions(selection, sources))]));
  expect(reasons["bard-spells-known"]).toEqual({ identify: "You already know this spell.", sleep: "You already know this spell." });
});

test("two sections of a step with the same name name their sources in the heading", () => {
  const { steps } = build(newWith("barbarian", [["race"], "half-elf"]));
  const names = [...sectionNames(steps.find((s) => s.name === "Proficiencies")!.selections).values()];
  expect(names).toEqual(expect.arrayContaining(["Skill Proficiency: Half-Elf", "Skill Proficiency: Barbarian", "Languages"]));
  // A name that is there one time stays as it is.
  expect([...sectionNames(steps.find((s) => s.name === "Race")!.selections).values()]).toEqual(["Race"]);
});

test("each feat section names its sources, also when no other section has its name (ORC-352)", () => {
  const feats = (level: number, ...picks: [path: string[], key: string][]) =>
    build(buildCharacter([["barbarian", level]], [...VARIANT_HUMAN, ...picks]).entity).steps.find((s) => s.name === "Feats")!.selections;
  expect([...featSectionNames(feats(1)).values()]).toEqual(["Feats: Variant Human"]);
  // The feat of a Barbarian 4 is a section of its own, the class first.
  const improvement: [path: string[], key: string] = [["class", "barbarian", "levels", "level-4", "asi-or-feat"], "feat"];
  expect([...featSectionNames(feats(4, improvement)).values()]).toEqual(["Feats: Barbarian", "Feats: Variant Human"]);
  // On another step, a name that is there one time stays as it is.
  expect([...sectionNames(feats(1)).values()]).toEqual(["Feats"]);
});
