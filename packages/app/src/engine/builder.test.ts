import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, expect, test } from "vitest";
import {
  type BuilderSelection,
  builderSteps,
  openingStep,
  pickName,
  remainingByStep,
  remainingOf,
  STEP_NAMES,
  stepFromUrl,
  stepHash,
  treeNodes,
  unfilled,
  withSpellsToPrepare,
} from "./builder.ts";
import { evaluationOf } from "./character-2014.ts";
import { type Content, type Entity2014, engine2014, type Homebrew, loadEngine2014 } from "./engine-2014.ts";
import type { Spellcasting } from "./sheet.ts";
import { buildCharacter, strictCharacter, withPicks } from "./test-characters.ts";

const fixturesDir = join(import.meta.dirname, "../../../../fixtures");
const charactersDir = join(fixturesDir, "characters");
const readFixture = (name: string): Entity2014 => strictCharacter(name).entity;
/** A new character with the class at level 1, and then the picks. */
const newWith = (classKey: string, ...picks: [path: string[], key: string][]): Entity2014 => buildCharacter([[classKey, 1]], picks).entity;

beforeAll(() => loadEngine2014());

const stepsOf = (entity: Entity2014, content?: Content) => builderSteps(evaluationOf(entity, content).selections);
const step = (entity: Entity2014, name: string) => stepsOf(entity).find((s) => s.name === name)!;
/** The selection keyed key under the selected option keyed option. */
const child = (selection: BuilderSelection, option: string, key: string) =>
  selection.options.find((o) => o.key === option)!.selections.find((s) => s.key === key)!;

const LISTS = ["armor", "equipment", "magic-armor", "magic-weapons", "other-magic-items", "treasure", "weapons"];

const STEP_ORDER = ["Name", "Class", "Background", "Race", "Ability scores", "Proficiencies", "Feats", "Spells", "Equipment", "Description"];
/** Each step's name and the actual paths of its selections, with their sources. */
const placed = (entity: Entity2014) =>
  Object.fromEntries(stepsOf(entity).map((s) => [s.name, s.selections.map((x) => `${x.actualPath.join("/")} [${x.sources.join(", ")}]`)]));

test("a new barbarian has the ten steps, and each selection is on its step with its source", () => {
  const steps = stepsOf(newWith("barbarian"));
  expect(steps.map((s) => s.name)).toEqual(STEP_ORDER);
  expect(placed(newWith("barbarian"))).toEqual({
    // Name and Description hold fields; Name has no selection.
    Name: [],
    Class: ["class []"],
    Background: ["background []"],
    Race: ["race []"],
    "Ability scores": ["ability-scores []"],
    // The barbarian's two skills.
    Proficiencies: ["class/barbarian/skill-proficiency [Barbarian]"],
    // No source gives a feat at level 1.
    Feats: [],
    Spells: [],
    // The lists of the items are in the Inventory, and are not selections of the step.
    Equipment: ["class/barbarian/starting-equipment-martial-weapon [Barbarian]", "class/barbarian/starting-equipment-simple-weapon [Barbarian]"],
    // Alignment moves here from the Background step.
    Description: ["alignment []"],
  });
});

test("a step with nothing to pick stays, flagged empty, and Name and Description never are", () => {
  // A barbarian 1 has no spell and no feat to pick.
  const empty = (entity: Entity2014) =>
    stepsOf(entity)
      .filter((s) => s.empty)
      .map((s) => s.name);
  expect(empty(newWith("barbarian"))).toEqual(["Feats", "Spells"]);
  expect(empty(readFixture("wizard-20"))).toEqual(["Feats"]);
  // warlock-10-drow has a feat to pick at level 4 or 8.
  expect(empty(readFixture("warlock-10-drow"))).toEqual([]);
  const name = step(newWith("barbarian"), "Name");
  expect(name).toEqual({ name: "Name", selections: [], empty: false });
});

test("the Spells step is not empty when a class of the character prepares spells", () => {
  // A barbarian 1 has no spell to pick, so its Spells step is empty.
  const steps = stepsOf(newWith("barbarian"));
  const spellsEmpty = (list: typeof steps) => list.find((s) => s.name === "Spells")!.empty;
  const sheet = (prepares: boolean) => ({ spellcasting: { prepareCounts: prepares ? [{ left: 2 }] : [] } as unknown as Spellcasting });
  expect(spellsEmpty(withSpellsToPrepare(steps, null))).toBe(true);
  expect(spellsEmpty(withSpellsToPrepare(steps, { spellcasting: null }))).toBe(true);
  expect(spellsEmpty(withSpellsToPrepare(steps, sheet(false)))).toBe(true);
  const prepared = withSpellsToPrepare(steps, sheet(true));
  expect(spellsEmpty(prepared)).toBe(false);
  // The other steps are the same, and the steps given do not change.
  expect(prepared.filter((s) => s.empty).map((s) => s.name)).toEqual(["Feats"]);
  expect(spellsEmpty(steps)).toBe(true);
});

test("wizard-20 has each selection on its step, with its source", () => {
  const steps = placed(readFixture("wizard-20"));
  expect(steps.Name).toEqual([]);
  expect(steps.Class).toEqual(["class []"]);
  expect(steps.Background).toEqual(["background []"]);
  expect(steps.Race).toEqual(["race []"]);
  // The points of the Ability Score Improvement at levels 4, 8, 12, 16 and 19.
  expect(steps["Ability scores"]).toEqual([
    "ability-scores []",
    ...[4, 8, 12, 16, 19].map((level) => `class/wizard/levels/level-${level}/asi-or-feat/ability-score-improvement/asi [Wizard]`),
  ]);
  // The human's language and the acolyte's two are one selection, with the sources in step order.
  expect(steps.Proficiencies).toEqual(["class/wizard/skill-proficiency [Wizard]", "languages [Acolyte, Human]"]);
  expect(steps.Feats).toEqual([]);
  expect(steps.Spells).toHaveLength(5);
  expect(steps.Description).toEqual(["alignment []"]);
  // The Ability Score Improvement or Feat choice stays at its level on the Class step.
  const [klass] = step(readFixture("wizard-20"), "Class").selections;
  const level4 = child(child(klass, "wizard", "levels"), "level-4", "asi-or-feat");
  expect(level4).toMatchObject({ selected: ["ability-score-improvement"], sources: ["Wizard"] });
  expect(child(level4, "ability-score-improvement", "asi")).toBeUndefined();
});

test("fighter-3-wizard-2 has each selection on its step, with its source", () => {
  expect(stepsOf(readFixture("fighter-3-wizard-2")).map((s) => s.name)).toEqual(STEP_ORDER);
  const steps = placed(readFixture("fighter-3-wizard-2"));
  expect(steps.Name).toEqual([]);
  expect(steps.Class).toEqual(["class []"]);
  expect(steps.Background).toEqual(["background []"]);
  expect(steps.Race).toEqual(["race []"]);
  // The half-elf's two +1.
  expect(steps["Ability scores"]).toEqual(["ability-scores []", "race/half-elf/asi [Half-Elf]"]);
  // A wizard taken second gives no skill.
  expect(steps.Proficiencies).toEqual([
    "class/fighter/skill-proficiency [Fighter]",
    "race/half-elf/skill-proficiency [Half-Elf]",
    "languages [Acolyte, Half-Elf]",
  ]);
  expect(steps.Feats).toEqual([]);
  expect(steps.Spells).toEqual(["class/wizard/wizard-cantrips-known [Wizard]", "class/wizard/wizard-spells-known [Wizard]"]);
  expect(steps.Description).toEqual(["alignment []"]);
  // Nothing of these stays under the race or the background.
  const under = (name: string) =>
    stepsOf(readFixture("fighter-3-wizard-2"))
      .find((s) => s.name === name)!
      .selections.flatMap((s) => s.options.flatMap((o) => o.selections.map((x) => x.key)));
  expect(under("Race")).toEqual([]);
  expect(under("Background")).toEqual([]);
});

test("a feat selection is on the Feats step with its source, and each pick counts there once", () => {
  // A variant human picks a feat, a skill and two +1.
  const steps = stepsOf(newWith("barbarian", [["race"], "human"], [["race", "human", "variant"], "variant-human"]));
  const feats = steps.find((s) => s.name === "Feats")!;
  expect(feats.selections).toEqual([
    expect.objectContaining({ actualPath: ["race", "human", "variant", "variant-human", "feats"], sources: ["Variant Human"], remaining: 1 }),
  ]);
  expect(feats.empty).toBe(false);
  expect(steps.find((s) => s.name === "Ability scores")!.selections.map((s) => [s.actualPath.join("/"), s.sources])).toContainEqual([
    "race/human/variant/variant-human/asi",
    ["Variant Human"],
  ]);
  expect(steps.find((s) => s.name === "Proficiencies")!.selections.map((s) => [s.actualPath.join("/"), s.sources])).toContainEqual([
    "race/human/variant/variant-human/skill-proficiency",
    ["Variant Human"],
  ]);
  const [race] = steps.find((s) => s.name === "Race")!.selections;
  const variant = child(race, "human", "variant");
  expect(variant.options.find((o) => o.key === "variant-human")!.selections).toEqual([]);
  // Feats 1, Ability scores 2, Proficiencies: the human's language, the variant's skill and the barbarian's two skills.
  const counts = Object.fromEntries(steps.map((s, i) => [s.name, remainingByStep(steps)[i].toDo]));
  expect(counts).toMatchObject({ Feats: 1, "Ability scores": 2, Proficiencies: 4, Race: 1 });
});

test("an expertise and a tool selection are on the Proficiencies step with their source", () => {
  // A rogue 1 picks expertise; a dwarf picks a tool.
  const proficiencies = step(newWith("rogue", [["race"], "dwarf"]), "Proficiencies").selections.map((s) => [s.actualPath.join("/"), s.sources]);
  expect(proficiencies).toEqual(
    expect.arrayContaining([
      ["class/rogue/expertise", ["Rogue"]],
      ["class/rogue/skill-proficiency", ["Rogue"]],
      ["race/dwarf/tool-proficiency", ["Dwarf"]],
    ]),
  );
  // The expertise's options open their skills under it, not as more sections.
  expect(proficiencies.filter(([path]) => (path as string).startsWith("skill-expertise"))).toEqual([]);
});

test("fighter-3-wizard-2's starting equipment is in the Equipment step, not under its class and background", () => {
  const steps = stepsOf(readFixture("fighter-3-wizard-2"));
  const equipment = steps.find((s) => s.name === "Equipment")!.selections;
  expect(equipment.map((s) => s.actualPath.join("/")).sort()).toEqual(
    [
      "background/acolyte/starting-equipment-holy-symbol",
      "background/acolyte/starting-equipment-prayer-book-wheel",
      "class/fighter/starting-equipment-additional-weapons",
      "class/fighter/starting-equipment-armor",
      "class/fighter/starting-equipment-equipment-pack",
      "class/fighter/starting-equipment-weapons",
    ].sort(),
  );
  const [klass] = steps.find((s) => s.name === "Class")!.selections;
  expect(klass.options.find((o) => o.key === "fighter")!.selections.some((s) => s.tags.includes("starting-equipment"))).toBe(false);
  const background = steps.find((s) => s.name === "Background")!.selections.find((s) => s.key === "background")!;
  expect(background.options.find((o) => o.key === "acolyte")!.selections.some((s) => s.tags.includes("starting-equipment"))).toBe(false);
});

test("a Druid's Druidic Focus shows one time, on the Equipment step only (ORC-436)", () => {
  const path = "class/druid/starting-equipment-druidic-focus";
  const steps = stepsOf(newWith("druid"));
  const at = steps.map((s) => ({ step: s.name, count: treeNodes(s.selections).filter((node) => node.actualPath.join("/") === path).length }));
  expect(at.filter(({ count }) => count > 0)).toEqual([{ step: "Equipment", count: 1 }]);
  const focus = steps.find((s) => s.name === "Equipment")!.selections.find((s) => s.actualPath.join("/") === path)!;
  expect(focus.options.map((o) => o.name)).toEqual(["Sprig of mistletoe", "Totem", "Wooden staff", "Yew wand", "None"]);
});

test("a Druid picks a Druidic Focus, and the pick shows on Equipment only (ORC-436)", () => {
  const path = ["class", "druid", "starting-equipment-druidic-focus"];
  const picked = newWith("druid", [path, "yew-wand"]);
  const nodes = stepsOf(picked).map((s) => ({ step: s.name, picks: treeNodes(s.selections).filter((node) => node.actualPath.join("/") === path.join("/")) }));
  expect(nodes.filter(({ picks }) => picks.length > 0).map(({ step, picks }) => ({ step, selected: picks.map((p) => p.selected) }))).toEqual([
    { step: "Equipment", selected: [["yew-wand"]] },
  ]);
});

test("each option comes from the engine, with its selected state", () => {
  const [race] = step(newWith("barbarian"), "Race").selections;
  expect(race.options).toHaveLength(9);
  expect(race.options.find((o) => o.key === "human")).toEqual({ key: "human", name: "Human", selected: false, unmet: [], selections: [] });

  const [klass] = step(newWith("barbarian"), "Class").selections;
  expect(klass.options.filter((o) => o.selected).map((o) => o.key)).toEqual(["barbarian"]);
});

test("fighter-3-wizard-2 nests subclasses under the levels of each class", () => {
  const [klass] = step(readFixture("fighter-3-wizard-2"), "Class").selections;
  const levels = child(klass, "fighter", "levels");
  expect(levels.sequential).toBe(true);
  expect(levels.selected).toEqual(["level-1", "level-2", "level-3"]);
  expect(child(levels, "level-3", "martial-archetype").selected).toEqual(["champion"]);
  expect(child(child(klass, "wizard", "levels"), "level-2", "arcane-tradition").selected).toEqual(["school-of-evocation"]);
  // A starting equipment choice opens its own selection.
  const weapons = step(readFixture("fighter-3-wizard-2"), "Equipment").selections.find((s) => s.key === "starting-equipment-weapons")!;
  expect(child(weapons, "martial-weapon-and-shield", "starting-equipment-martial-weapon").selected).toEqual(["longsword"]);
});

test("a ref selection at several positions is one merged selection", () => {
  // Half-elf gives 1 language and acolyte 2; the character has 4. It shows once, on the Proficiencies step.
  const languages = step(readFixture("fighter-3-wizard-2"), "Proficiencies").selections.filter((s) => s.key === "languages");
  expect(languages).toEqual([expect.objectContaining({ actualPath: ["languages"], min: 3, max: 3, remaining: -1, sources: ["Acolyte", "Half-Elf"] })]);
  expect(languages[0].selected).toEqual(["common", "elvish", "dwarvish", "orc"]);
  expect(languages[0].options).toHaveLength(16);
  const klass = step(readFixture("fighter-3-wizard-2"), "Class").selections;

  // Spells known at wizard levels 1 and 2: 6 + 2, with no maximum. It shows once, on the Spells step.
  const spells = step(readFixture("fighter-3-wizard-2"), "Spells").selections.filter((s) => s.key === "wizard-spells-known");
  expect(spells).toEqual([expect.objectContaining({ actualPath: ["class", "wizard", "wizard-spells-known"], min: 8, max: null, remaining: 0 })]);
  expect(child(child(klass[0], "wizard", "levels"), "level-1", "wizard-spells-known")).toBeUndefined();
});

test("wizard-20's spell selections are on the Spells step, not under the wizard's levels", () => {
  const steps = stepsOf(readFixture("wizard-20"));
  const spells = steps.find((s) => s.name === "Spells")!.selections;
  // In template order: the class's selections, then those of the levels.
  expect(spells.map((s) => [s.name, s.min, s.max, s.selected.length])).toEqual([
    ["Wizard Cantrips Known", 5, 5, 5],
    ["Wizard Spells Known", 44, null, 44],
    ["Signature Spells", 2, 2, 2],
    ["Spell Mastery Level 1 Spell", 1, 1, 1],
    ["Spell Mastery Level 2 Spell", 1, 1, 1],
  ]);
  const [klass] = steps.find((s) => s.name === "Class")!.selections;
  const levels = child(klass, "wizard", "levels");
  const underLevels = levels.options.flatMap((o) => o.selections);
  expect(underLevels.filter((s) => s.tags.includes("spells"))).toEqual([]);
  expect(steps.map((s) => s.name)).toEqual(STEP_ORDER);
  expect(remainingByStep(steps)[steps.findIndex((s) => s.name === "Spells")]).toEqual({ toDo: 0, tooMany: 0 });
});

// A pack with a fighter subclass and a rogue subclass that cast spells, and a patron with spells of its own (ORC-612).
const CASTERS = {
  Casters: {
    "~:orcpub.dnd.e5/subclasses": {
      "~:spell-blade": { "~:key": "~:spell-blade", "~:name": "Spell Blade", "~:class": "~:fighter", "~:spellcasting": { "~:level-factor": 3 } },
      "~:spell-thief": { "~:key": "~:spell-thief", "~:name": "Spell Thief", "~:class": "~:rogue", "~:spellcasting": { "~:level-factor": 3 } },
      "~:the-storm": {
        "~:key": "~:the-storm",
        "~:name": "The Storm",
        "~:class": "~:warlock",
        "~:warlock-spells": { "~i1": { "~i0": "~:thunderwave" }, "~i2": { "~i0": "~:gust-of-wind" }, "~i3": { "~i0": "~:call-lightning" } },
      },
    },
  },
} as unknown as Homebrew;

test.each([
  ["fighter", "martial-archetype", "spell-blade", "abjuration-or-evocation-spells-known"],
  ["rogue", "roguish-archetype", "spell-thief", "enchantment-or-illusion-spells-known"],
])("a homebrew %s subclass that casts spells offers the spells of each level that the character has (ORC-612)", (classKey, type, subclass, school) => {
  const content = { homebrew: CASTERS };
  const place = ["class", classKey, "levels", "level-3", type];
  /** The spell levels in each list of known spells. */
  const offered = (level: number) => {
    const { entity } = buildCharacter([[classKey, level]], [[place, subclass]], undefined, content);
    const spells = stepsOf(entity, content).find((s) => s.name === "Spells")!.selections;
    return [school, "spells-known-any-school"].map((key) => {
      const path = [...place, subclass, key].join("/");
      const lists = spells.filter((s) => s.actualPath.join("/") === path);
      expect(lists, path).toHaveLength(1);
      return [...new Set(lists[0].options.map((o) => o.spellLevel))];
    });
  };
  expect(offered(3)).toEqual([[1], [1]]);
  expect(offered(8)).toEqual([
    [1, 2],
    [1, 2],
  ]);
  expect(offered(20)).toEqual([
    [1, 2, 3, 4],
    [1, 2, 3, 4],
  ]);
});

test("a homebrew patron adds its spells of each spell level that the warlock has (ORC-612)", () => {
  const content = { homebrew: CASTERS };
  /** The spells of the patron that the list of the warlock's known spells has. */
  const offered = (level: number) => {
    const { entity } = buildCharacter(
      [["warlock", level]],
      [[["class", "warlock", "levels", "level-1", "otherworldly-patron"], "the-storm"]],
      undefined,
      content,
    );
    const lists = stepsOf(entity, content)
      .find((s) => s.name === "Spells")!
      .selections.filter((s) => s.key === "warlock-spells-known");
    expect(lists).toHaveLength(1);
    return lists[0].options.map((o) => o.key).filter((key) => ["thunderwave", "gust-of-wind", "call-lightning"].includes(key));
  };
  expect(offered(1)).toEqual(["thunderwave"]);
  expect(offered(3)).toEqual(["thunderwave", "gust-of-wind"]);
  expect(offered(5)).toEqual(["thunderwave", "gust-of-wind", "call-lightning"]);
});

test("a subrace's cantrips are on the Spells step too", () => {
  // wizard-1 is a high elf.
  const spells = step(readFixture("wizard-1"), "Spells").selections;
  expect(spells.map((s) => [s.name, s.selected.length])).toContainEqual(["High Elf Cantrips Known", 1]);
});

test("the Spells step counts the picks it shows", () => {
  // A wizard 1 picks 3 cantrips and 6 spells.
  const steps = stepsOf(newWith("wizard"));
  expect(steps.find((s) => s.name === "Spells")!.selections.map((s) => s.remaining)).toEqual([3, 6]);
  expect(remainingByStep(steps)[steps.findIndex((s) => s.name === "Spells")]).toEqual({ toDo: 9, tooMany: 0 });
});

test("a merged ref selection counts every pick once", () => {
  // Human gives 1 language and acolyte 2.
  let character = { entity: newWith("barbarian", [["race"], "human"], [["background"], "acolyte"]) };
  const languages = () => step(character.entity, "Proficiencies").selections.find((s) => s.key === "languages")!;
  expect(languages().remaining).toBe(3);
  character = withPicks(character, [[languages().actualPath, "dwarvish"]]);
  expect(languages().remaining).toBe(2);
});

test("remainingOf counts a selection as the engine does", () => {
  for (const name of ["fighter-3-wizard-2", "warlock-10-drow", "wizard-20"])
    for (const s of evaluationOf(readFixture(name)).selections) expect(remainingOf(s.min, s.max, s.selected.length), s.actualPath.join("/")).toBe(s.remaining);
});

test.each(readdirSync(charactersDir).filter((f) => f.endsWith(".strict.json")))("%s shows every selection under the steps", (file) => {
  const { selections } = evaluationOf(readFixture(file.replace(".strict.json", "")));
  const shown = new Set<string>();
  const walk = (s: BuilderSelection) => {
    shown.add(JSON.stringify(s.actualPath));
    for (const o of s.options) o.selections.forEach(walk);
  };
  for (const step of builderSteps(selections)) step.selections.forEach(walk);
  // The lists of the items show in the Inventory, and the slots of a race in the dialog of Custom Origin.
  const shows = ({ actualPath, tags }: (typeof selections)[number]) =>
    !LISTS.includes(actualPath[0]) && actualPath[0] !== "feats" && !tags.includes("custom-origin");
  const expected = selections.filter(shows).map((s) => JSON.stringify(s.actualPath));
  expect([...shown].sort()).toEqual([...new Set(expected)].sort());
});

test("a selection an option of a ref selection opens nests under that option", () => {
  // Children of an invocation have paths under the ref path, not the levels.
  // Invocations are tagged spells, so they are on the Spells step, and the rituals stay under them.
  const invocations = step(readFixture("warlock-10-drow"), "Spells").selections.find((s) => s.key === "eldritch-invocations")!;
  expect(child(invocations, "book-of-ancient-secrets", "book-of-ancient-secrets-rituals").selected).toEqual(["detect-poison-and-disease", "illusory-script"]);
});

const metaFixtures = ["legacy", "characters"].flatMap((dir) =>
  readdirSync(join(fixturesDir, dir))
    .filter((f) => f.endsWith(".meta.json"))
    .map((f) => `${dir}/${f.slice(0, -".meta.json".length)}`),
);
const readJson = (file: string) => JSON.parse(readFileSync(join(fixturesDir, file), "utf8"));
/** The packs in fixtures/orcbrew, loaded as the app loads them. */
function loadPacks(packs: string[]): Homebrew | undefined {
  let homebrew: Homebrew | undefined;
  for (const pack of packs) {
    const text = readFileSync(join(fixturesDir, "orcbrew", pack), "utf8");
    homebrew = engine2014().parseOrcbrew(text, { name: pack.replace(".orcbrew", ""), existing: homebrew }).data!;
  }
  return homebrew;
}

// The meta files count each position of a ref selection alone, and list
// only picks to make. The old builder merges the positions, and also flags
// picks to remove. These characters differ, as "actualPath remaining".
// The golden ones have a pick too few or too many by the rules, and the engine
// is right to report it (ORC-118). fixtures/ is a permanent record, so their
// entries stay.
const KNOWN_UNFILLED: Record<string, string[]> = {
  // A Champion above level 10 has two fighting styles; these have one.
  "characters/fighter-11": ["class/fighter/fighting-style 1"],
  "characters/fighter-20": ["class/fighter/fighting-style 1"],
  // The feat option at levels 4 and 8, but only Keen Mind.
  "characters/warlock-10-drow": ["class/warlock/levels/level-8/asi-or-feat/feat/feats 1"],
  // Common and Elvish are picked in the half-elf's choice of 1, which a half-elf knows anyway.
  "characters/fighter-3-wizard-2": ["languages -1"],
  // Real data, so it stays. Noble is not in the SRD, so its language choice is missing,
  // and the two languages picked are one too many for the human's choice of 1.
  "legacy/character-test-2": ["class/fighter/skill-proficiency 2", "languages -1"],
};

test.each(metaFixtures)("%s has the picks its meta file records, with its packs loaded", (name) => {
  const meta = readJson(`${name}.meta.json`);
  const content = { homebrew: loadPacks(meta.orcbrew) };
  const steps = stepsOf(strictCharacter(name.split("/")[1], content).entity, content);
  const actual = unfilled(steps).map((s) => `${s.actualPath.join("/")} ${s.remaining}`);
  if (name in KNOWN_UNFILLED) {
    expect(actual.sort()).toEqual([...KNOWN_UNFILLED[name]].sort());
  } else {
    // Alignment is optional (ORC-488), and the meta files count it. They give paths only, and only picks to make, so there must be no picks to remove.
    const expected = (meta.unfilledSelections as string[][]).map((p) => p.join("/")).filter((path) => path !== "alignment");
    expect(unfilled(steps).filter((s) => s.remaining < 0)).toEqual([]);
    expect(
      unfilled(steps)
        .map((s) => s.actualPath.join("/"))
        .sort(),
    ).toEqual(expected.sort());
  }
});

test("remainingByStep counts picks to remove apart from picks to make", () => {
  // fighter-3-wizard-2's half-elf has Common and Elvish in its choice of 1 language: 1 too many.
  const steps = stepsOf(readFixture("fighter-3-wizard-2"));
  expect(remainingByStep(steps)[steps.findIndex((s) => s.name === "Proficiencies")]).toEqual({ toDo: 0, tooMany: 1 });
  expect(remainingByStep(steps)[steps.findIndex((s) => s.name === "Race")]).toEqual({ toDo: 0, tooMany: 0 });
});

test("unfilled and remainingByStep count a merged selection once", () => {
  // Human gives 1 language and acolyte 2: one selection with 3 to choose.
  const steps = stepsOf(newWith("barbarian", [["race"], "human"], [["background"], "acolyte"]));
  expect(unfilled(steps).filter((s) => s.key === "languages")).toEqual([expect.objectContaining({ remaining: 3 })]);
  // Race: subrace 1 and variant 1. Proficiencies: the 3 languages and the
  // barbarian's 2 skills. Equipment: the barbarian's 2 weapons, and the
  // acolyte's holy symbol and prayer book. Description: alignment is optional, so 0 (ORC-488).
  const toDo = remainingByStep(steps).map((count) => count.toDo);
  expect(Object.fromEntries(steps.map((s, i) => [s.name, toDo[i]]))).toEqual({
    Name: 0,
    Class: 0,
    Background: 0,
    Race: 2,
    "Ability scores": 0,
    Proficiencies: 5,
    Feats: 0,
    Spells: 0,
    Equipment: 4,
    Description: 0,
  });
  expect(remainingByStep(steps).every((count) => count.tooMany === 0)).toBe(true);
});

test("pickName names a pick by its selection and its option, at any depth, and gives the bare key for a pick not in the tree", () => {
  const race = step(readFixture("fighter-20"), "Race").selections.find((s) => s.key === "race")!;
  expect(pickName(race, ["race", "human", "subrace", "illuskan"])).toBe("Subrace (Illuskan)");
  expect(pickName(race, ["race", "human", "variant", "standard-human"])).toBe("Variant (Standard Human)");
  expect(pickName(race, ["race", "human"])).toBe("Race (Human)");
  // The human's languages moved to the Proficiencies step, but they are still in the race's tree.
  const language = step(readFixture("fighter-20"), "Proficiencies").selections.find((s) => s.key === "languages")!.selected[0];
  expect(pickName(race, ["languages", language])).toMatch(/^Languages \(\w+\)$/);
  // A key that the tree does not have, such as a pick under an option that is gone.
  expect(pickName(race, ["race", "human", "subrace", "no-such-subrace"])).toBe("no-such-subrace");
  expect(pickName(race, ["race", "dwarf", "subrace", "hill-dwarf"])).toBe("hill-dwarf");
});

test("the step that opens is the first step with picks to make or to remove, or Class when no step has one", () => {
  // The new character has no class: Class has 1 left, and Name never has a mark.
  expect(openingStep(stepsOf(engine2014().emptyCharacter()))).toBe("Class");
  // With a class, and no background.
  expect(openingStep(stepsOf(newWith("barbarian")))).toBe("Background");
  // A step with a pick too many counts too.
  const steps = stepsOf(newWith("barbarian")).map((s) => ({ ...s, selections: [] as BuilderSelection[] }));
  expect(openingStep(steps)).toBe("Class");
  const over = { ...stepsOf(newWith("barbarian")).find((s) => s.name === "Race")!.selections[0], remaining: -1 };
  expect(openingStep(steps.map((s) => (s.name === "Spells" ? { ...s, selections: [over] } : s)))).toBe("Spells");
});

test("the hash of each step in the URL, and the step that a hash or an old ?step= value names (ORC-434)", () => {
  expect(STEP_NAMES.map(stepHash)).toEqual([
    "name",
    "class",
    "background",
    "race",
    "ability-scores",
    "proficiencies",
    "feats",
    "spells",
    "equipment",
    "description",
  ]);
  for (const name of STEP_NAMES) expect(stepFromUrl(`#${stepHash(name)}`)).toBe(name);
  // The old ?step= value is the step name.
  expect(stepFromUrl("Spells")).toBe("Spells");
  expect(stepFromUrl("Ability%20scores")).toBe("Ability scores");
  for (const value of ["", "#", "#abilities", "#%zz", null, undefined]) expect(stepFromUrl(value)).toBeUndefined();
});
