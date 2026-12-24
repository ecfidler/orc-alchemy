// The choices and the pages of one level up (ORC-596, docs/design/level-up.md "The pages" and "Only the choices of the
// new level"). The hit points are in level-up-hit-points.test.ts, and each level of each SRD class is in
// level-up-classes.test.ts.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, expect, test } from "vitest";
import { STANDARD_SCORES, setBaseScores } from "./abilities.ts";
import type { BuilderStep } from "./builder.ts";
import { engine, type Homebrew, loadEngine, type StrictEntity } from "./engine.ts";
import { firstOpenStep, type LevelUpChoice, levelUpPages, pageTree } from "./level-up.ts";
import { CLASS_PACKS } from "./test-classes.ts";
import { FEAT_PACK, SKILL_EXPERT } from "./test-feats.ts";
import { character, choice, levelUp, type Picks, pick, stateOf } from "./test-level-up.ts";

beforeAll(() => loadEngine());

const fixture = (path: string) => readFileSync(join(import.meta.dirname, "../../../../fixtures", path), "utf8");

const CANTRIPS: Picks = { "class/bard/bard-cantrips-known": ["light", "mage-hand"] };
const BARD_SPELLS = "class/bard/bard-spells-known";
const SPELLS = ["bane", "heroism", "identify", "healing-word", "faerie-fire"];
const WIZARD_SPELLS = "class/wizard/wizard-spells-known";

test("a Barbarian 4 levels up: no page has a choice", () => {
  const { choices, hitPoints, pages } = levelUp(character("barbarian", 4), "barbarian").show();
  expect(pages.map((page) => page.name)).toEqual(["Hit points", "Summary"]);
  // From the sheet, the popup has the page Class too.
  expect(levelUpPages(choices, hitPoints, ["class"]).map((page) => page.name)).toEqual(["Class", "Hit points", "Summary"]);
});

test("a Druid 2 picks the Circle of the Land: Spells shows with the mark 1, and goes away with the pick", () => {
  const { start, show } = levelUp(character("druid", 1), "druid");
  expect(show().marks).toEqual({ "Hit points": 0, "Class choices": 1, Summary: 0 });
  const circle = "class/druid/levels/level-2/druid-circle";
  const land = pick(start, { [circle]: ["circle-of-the-land"] });
  // The mark of Class choices is the Land Type, which the circle opens. No druid cantrip was picked before.
  expect(show(land).marks).toEqual({ "Hit points": 0, "Class choices": 1, Spells: 1, Summary: 0 });
  expect(show(pick(start, { [circle]: ["custom"] })).marks).not.toHaveProperty("Spells");
});

test("a Bard 3 picks the College of Lore: the mark of Proficiencies goes from 2 to 5", () => {
  const { start, show } = levelUp(character("bard", 2), "bard");
  expect(show().marks.Proficiencies).toBe(2);
  const lore = pick(start, { "class/bard/levels/level-3/bard-college": ["college-of-lore"] });
  expect(show(lore).marks.Proficiencies).toBe(5);
});

test("a Cleric 5 levels up to 6: no page Spells", () => {
  expect(
    levelUp(character("cleric", 5), "cleric")
      .show()
      .pages.map((page) => page.id),
  ).toEqual(["hit-points", "summary"]);
});

test("Spells shows with no choice when a replacement is possible", () => {
  const { choices, hitPoints } = levelUp(character("ranger", 5), "ranger").show();
  expect(levelUpPages(choices, hitPoints, ["spells"]).map(({ name, left }) => [name, left])).toEqual([
    ["Hit points", 1],
    ["Class choices", 2],
    ["Spells", 0],
    ["Summary", 0],
  ]);
});

test("a Bard 2 with one known spell not picked: Bard 3 has 1 spell to choose, and the old spells are not options", () => {
  const old = SPELLS.slice(0, 4);
  const { start, show } = levelUp(character("bard", 2, { ...CANTRIPS, [BARD_SPELLS]: old }), "bard");
  const spells = choice(show().choices, BARD_SPELLS);
  expect(spells).toMatchObject({ step: "Spells", page: "spells", had: old, selection: { min: 1, max: 1, remaining: 1, selected: [] } });
  const options = spells.selection.options.map((o) => o.key);
  expect(options).toContain("faerie-fire");
  expect(options.filter((key) => old.includes(key))).toEqual([]);

  // A pick through the selection writes to the list of the character.
  const picked = pick(start, { [spells.selection.actualPath.join("/")]: ["faerie-fire"] });
  const after = choice(show(picked).choices, BARD_SPELLS).selection;
  expect(after).toMatchObject({ min: 1, max: 1, remaining: 0, selected: ["faerie-fire"] });
  expect(after.options.filter((o) => o.selected).map((o) => o.key)).toEqual(["faerie-fire"]);
});

test("a Wizard 2 with 9 spells in the spellbook: Wizard 3 has 2 spells to choose, and no more", () => {
  const spells = ["alarm", "burning-hands", "charm-person", "color-spray", "detect-magic", "disguise-self", "false-life", "fog-cloud", "grease"];
  const { start, show } = levelUp(character("wizard", 2, { [WIZARD_SPELLS]: spells }), "wizard");
  expect(choice(show().choices, WIZARD_SPELLS).selection).toMatchObject({ min: 2, max: 2, remaining: 2, selected: [] });
  const full = pick(start, { [WIZARD_SPELLS]: ["identify", "sleep"] });
  expect(choice(show(full).choices, WIZARD_SPELLS).selection).toMatchObject({ remaining: 0, selected: ["identify", "sleep"] });
});

test("a Rogue 6 with two skills: 2 Expertise picks, and the old two are not options", () => {
  const old = ["stealth", "perception"];
  const rogue = character("rogue", 5, {
    "class/rogue/skill-proficiency": [...old, "acrobatics", "deception"],
    "class/rogue/expertise": ["two-skills"],
    "skill-expertise": old,
  });
  const { start, show } = levelUp(rogue, "rogue");
  expect(show().marks).toMatchObject({ Proficiencies: 1 });
  const { choices } = show(pick(start, { "class/rogue/levels/level-6/expertise": ["two-skills"] }));
  const skills = choice(choices, "skill-expertise");
  expect(skills).toMatchObject({ page: "proficiencies", had: old, selection: { min: 2, max: 2, remaining: 2, selected: [] } });
  expect(skills.selection.options.filter((o) => old.includes(o.key))).toEqual([]);
  // On the page, the skills are under the pick that opens them.
  const { after } = show(pick(start, { "class/rogue/levels/level-6/expertise": ["two-skills"] }));
  const [cards, ...others] = pageTree(choices, after.steps, "proficiencies");
  expect(others).toEqual([]);
  expect(cards.options.find((o) => o.selected)).toMatchObject({ key: "two-skills", selections: [{ actualPath: ["skill-expertise"], remaining: 2 }] });
});

test("a Ranger 6 with the favored enemy giants: one language on Proficiencies", () => {
  // The language of the favored enemy of level 1 is still open. It is in the same list, and it does not count.
  const types = "class/ranger/favored-enemy-type";
  const ranger = character("ranger", 5, { "class/ranger/favored-enemy-1": ["type"], [types]: ["beast"] });
  const { start, show } = levelUp(ranger, "ranger");
  const type = pick(start, { "class/ranger/levels/level-6/favored-enemy-2": ["type"] });
  expect(choice(show(type).choices, types)).toMatchObject({ page: "class-choices", had: ["beast"], selection: { min: 1, max: 1, remaining: 1 } });
  const giants = show(pick(type, { [types]: ["giant"] }));
  expect(giants.marks.Proficiencies).toBe(1);
  expect(choice(giants.choices, "languages")).toMatchObject({ page: "proficiencies", selection: { min: 1, max: 1, remaining: 1 } });
});

test("the subclass gives a choice at a later level: Fighter 10 has a second Fighting Style, and Ranger 7 has Defensive Tactics", () => {
  const champion = character("fighter", 9, {
    "class/fighter/fighting-style": ["defense"],
    "class/fighter/levels/level-3/martial-archetype": ["champion"],
  });
  const style = choice(levelUp(champion, "fighter").show().choices, "class/fighter/fighting-style");
  expect(style).toMatchObject({ page: "class-choices", had: ["defense"], selection: { min: 1, max: 1, remaining: 1 } });
  const hunter = character("ranger", 6, { "class/ranger/levels/level-3/ranger-archetype": ["hunter"] });
  const { choices } = levelUp(hunter, "ranger").show();
  // Hunter's Prey of level 3 is still open, and it does not count.
  expect(choices.map(({ selection }) => selection.name)).toEqual(["Defensive Tactics", "Ranger Spells Known"]);
});

test("the Custom subclass: tools and feats with no maximum, which are not left to choose", () => {
  const { before, start, show } = levelUp(character("rogue", 2), "rogue");
  // The list of the feats was there before, with a maximum of 0. The list of the tools was not.
  expect(before.steps.find((step) => step.name === "Feats")!.selections).toMatchObject([{ key: "feats", max: 0 }]);
  const { choices, marks } = show(pick(start, { "class/rogue/levels/level-3/roguish-archetype": ["custom"] }));
  expect(choice(choices, "feats")).toMatchObject({ page: "improvement", selection: { min: 0, max: null, remaining: 0 } });
  expect(choice(choices, "tool-profs")).toMatchObject({ page: "proficiencies", selection: { min: 0, max: null, remaining: 0 } });
  expect(marks).toEqual({ "Hit points": 1, "Class choices": 0, "ASI or Feat": 0, Proficiencies: 0, Summary: 0 });
});

test("an old list with too many picks: no choice that the engine has no room for", () => {
  // The engine keeps the sixth spell of a Bard 3 who loses a level: 6 picks of 5.
  const e = engine();
  const three = character("bard", 3, { [BARD_SPELLS]: [...SPELLS, "sleep"] });
  const { show } = levelUp(e.removeLevel(three, "bard") as StrictEntity, "bard");
  expect(show().choices.map(({ selection }) => selection.name)).toEqual(["Bard College", "Skill Expertise"]);
});

test("the points of an improvement are on ASI or Feat, also two points in one ability", () => {
  const { start, show } = levelUp(character("fighter", 3), "fighter");
  const row = "class/fighter/levels/level-4/asi-or-feat";
  expect(show().marks).toEqual({ "Hit points": 1, "ASI or Feat": 1, Summary: 0 });
  const improvement = pick(start, { [row]: ["ability-score-improvement"] });
  expect(show(improvement).marks).toEqual({ "Hit points": 1, "ASI or Feat": 2, Summary: 0 });
  const str = "orcpub.dnd.e5.character/str";
  const points = show(pick(improvement, { [`${row}/ability-score-improvement/asi`]: [str, str] }));
  expect(points.marks["ASI or Feat"]).toBe(0);
  expect(choice(points.choices, `${row}/ability-score-improvement/asi`).selection.selected).toEqual([str, str]);
});

test("a feat that stays after its improvement changes is a pick to remove", () => {
  const { start, show } = levelUp(character("fighter", 3), "fighter");
  const row = "class/fighter/levels/level-4/asi-or-feat";
  const changed = pick(start, { [row]: ["feat"], feats: ["grappler"] });
  const { choices } = show(pick(changed, { [row]: ["ability-score-improvement"] }));
  expect(choice(choices, "feats").selection).toMatchObject({ max: 0, remaining: -1, selected: ["grappler"] });
});

test("a feat, and the ability point that it gives, are on ASI or Feat; the skill of a feat is on Proficiencies", () => {
  const drift = engine().parseOrcbrew(fixture("orcbrew/drift-12-ability-key-places.orcbrew"), { name: "Drift 12" }).data!;
  const homebrew = { ...drift, [FEAT_PACK]: { "~:orcpub.dnd.e5/feats": { "~:skill-expert": SKILL_EXPERT } } } as unknown as Homebrew;
  const content = { homebrew };
  const { start, show } = levelUp(character("fighter", 3, {}, content), "fighter", content);
  const feat = pick(start, { "class/fighter/levels/level-4/asi-or-feat": ["feat"] }, content);
  expect(show(feat).marks).toEqual({ "Hit points": 1, "ASI or Feat": 1, Summary: 0 });
  const grip = show(pick(feat, { feats: ["mighty-grip"] }, content));
  expect(grip.marks).toEqual({ "Hit points": 1, "ASI or Feat": 1, Summary: 0 });
  expect(grip.choices.filter(({ selection }) => selection.remaining > 0)).toMatchObject([
    { step: "Ability scores", selection: { actualPath: ["feats", "mighty-grip", "asi"] } },
  ]);
  expect(show(pick(feat, { feats: ["skill-expert"] }, content)).marks).toEqual({ "Hit points": 1, "ASI or Feat": 0, Proficiencies: 1, Summary: 0 });
});

test("given two picks that open one choice, then the page has the choice one time, under the first pick", () => {
  const node = (key: string, options: object[]) => ({ key, actualPath: [key], options, moved: [], selected: options.length > 0 ? ["pick"] : [] });
  const shared = node("shared", []);
  const nodes = ["first", "second"].map((key) => node(key, [{ key: "pick", selected: true, selections: [shared] }]));
  const steps = [{ name: "Proficiencies", selections: nodes, empty: false }] as unknown as BuilderStep[];
  // The order of the choices has the opened one before its picks.
  const choices = [shared, ...nodes].map((selection) => ({ selection, page: "proficiencies" })) as unknown as LevelUpChoice[];
  const tree = pageTree(choices, steps, "proficiencies");
  expect(tree.map(({ key, options }) => [key, options[0].selections.map((opened) => opened.key)])).toEqual([
    ["first", ["shared"]],
    ["second", []],
  ]);
});

test("a new second class: its choices in full, with the average hit points", () => {
  const entity = JSON.parse(fixture("characters/fighter-3-wizard-2.strict.json")) as StrictEntity;
  const { choices, marks, hitPoints } = levelUp(entity, "rogue").show();
  expect(choices.map(({ selection }) => [selection.name, selection.remaining])).toEqual([
    ["Skill Proficiency", 1],
    ["Expertise", 1],
  ]);
  expect(marks).toEqual({ "Hit points": 0, Proficiencies: 2, Summary: 0 });
  expect(hitPoints).toMatchObject({ path: ["class", "rogue", "levels", "level-1", "hit-points"], value: 5, stored: "average" });
});

test("a wizard as the second class: the spellbook takes the 6 spells of the level and no more", () => {
  const { choices, marks } = levelUp(setBaseScores(character("fighter", 3), "standard-scores", { ...STANDARD_SCORES, int: 13 }), "wizard").show();
  expect(choice(choices, "class/wizard/wizard-spells-known").selection).toMatchObject({ min: 6, max: 6, remaining: 6 });
  expect(marks).toEqual({ "Hit points": 0, Spells: 9, Summary: 0 });
});

test("a homebrew class: its subclass at 3 and its improvement at 4", () => {
  const content = { homebrew: CLASS_PACKS };
  const names = (level: number) =>
    levelUp(character("rune-knight", level, {}, content), "rune-knight", content)
      .show()
      .choices.map(({ selection, page }) => [selection.name, page]);
  expect(names(2)).toEqual([["Rune Path", "class-choices"]]);
  expect(names(3)).toEqual([["Ability Score Improvement or Feat", "improvement"]]);
});

test("the first step with an open choice; the steps Equipment and Description do not count", () => {
  const { steps } = stateOf(character("fighter", 1));
  expect(firstOpenStep(steps)).toBe("Class");
  const only = (...names: string[]) => steps.map((step): BuilderStep => (names.includes(step.name) ? step : { ...step, selections: [] }));
  expect(firstOpenStep(only("Proficiencies", "Equipment"))).toBe("Proficiencies");
  expect(firstOpenStep(only("Equipment", "Description"))).toBeNull();
});
