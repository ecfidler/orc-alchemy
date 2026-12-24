// The new features of a level with their texts (ORC-609, docs/design/level-up.md "New features"), on the real engine.
import { beforeAll, expect, test } from "vitest";
import { type LevelTexts, loadLevelTexts, type OptionText } from "../compendium/option-text.ts";
import { blocksText, plainName, SRD_CLASS_KEYS } from "../compendium/srd-text.ts";
import { setBaseScores } from "../engine/abilities.ts";
import { treeNodes } from "../engine/builder.ts";
import { subclassChoice } from "../engine/class-detail.ts";
import { type Content, engine, type Homebrew, loadEngine, type StrictEntity } from "../engine/engine.ts";
import { type LevelUpState, levelUpChoices, startLevelUp } from "../engine/level-up.ts";
import { levelUpChanges } from "../engine/level-up-end.ts";
import { loadSheetContent } from "../engine/sheet-content.ts";
import { character, type Picks, pick, SRD, stateOf } from "../engine/test-level-up.ts";
import { RUNE_PACK, RUNE_PACKS } from "../engine/test-subclasses.ts";
import { newFeatures } from "./new-features.ts";

beforeAll(() => loadEngine());

const words = (text: OptionText | undefined) => (text === undefined ? undefined : text.from === "pack" ? text.text : blocksText(text.blocks));

/** The new features of the next level of the class, with the picks. */
const featuresOf = async (entity: StrictEntity, classKey: string, picks: Picks = {}, content: Content = SRD, texts?: LevelTexts) =>
  (await levelOf(stateOf(entity, content), classKey, picks, content, texts)).features;

/** The next level of the class: the character with the level and the picks, and its new features. */
async function levelOf(before: LevelUpState, classKey: string, picks: Picks = {}, content: Content = SRD, texts?: LevelTexts) {
  const after = stateOf(pick(startLevelUp(engine(), before, classKey, content), picks, content), content);
  const { newFeatures: sheet } = levelUpChanges(engine(), before, after, await loadSheetContent(after.built, content), null);
  const frame = { after, classKey, level: after.built.levels[classKey]["class-level"], choices: levelUpChoices(before.steps, after.steps, []), replaced: [] };
  return { after, features: newFeatures(sheet, frame, texts ?? (await loadLevelTexts(classKey)), { homebrew: content.homebrew, custom: undefined }) };
}
const namesOf = (features: { name: string }[]) => features.map(({ name }) => name);
const textOf = (features: Awaited<ReturnType<typeof featuresOf>>, name: string) => words(features.find((feature) => feature.name === name)?.text);

const ALL_15 = { str: 15, dex: 15, con: 15, int: 15, wis: 15, cha: 15 };

/** The features of the class texts that are only a choice. */
const CHOICES = [
  "Ability Score Improvement",
  "Expertise",
  "Magical Secrets",
  "Additional Magical Secrets",
  "Bonus Proficiencies",
  "Bonus Cantrip",
  "Mystic Arcanum",
  "Fighting Style",
  "Additional Fighting Style",
  "Metamagic",
  "Eldritch Invocations",
  "Pact Boon",
  "Hunter’s Prey",
  "Defensive Tactics",
  "Multiattack",
  "Superior Hunter’s Defense",
];

test.each(SRD_CLASS_KEYS)("%s: each level has the full text of each new feature that the SRD names", async (classKey) => {
  const texts = await loadLevelTexts(classKey);
  const srd = texts.srd!;
  const [subclass] = srd.subclasses;
  const choice = subclassChoice(classKey, SRD)!;
  const subclassPick = { [`class/${classKey}/levels/level-${choice.level}/${choice.key}`]: [subclass.key] };
  const named = [...srd.features, ...subclass.features].filter(({ name }) => ![...CHOICES, srd.subclassTitle].includes(name));
  // Level 1 is that of a second class, with the scores that each class asks for.
  let before = stateOf(setBaseScores(character(classKey === "bard" ? "cleric" : "bard", 1), "standard-scores", ALL_15));
  for (let level = 1; level <= 20; level++) {
    if (level === 2) before = stateOf(character(classKey, 1, choice.level === 1 ? subclassPick : {}));
    const { after, features } = await levelOf(before, classKey, level === choice.level ? subclassPick : {}, SRD, texts);
    before = after;
    const names = namesOf(features);
    for (const feature of named.filter((f) => f.level === level)) expect(names, `${classKey} ${level}`).toContain(feature.name);
    expect(names.filter((name) => [...CHOICES, srd.subclassTitle].includes(name))).toEqual([]);
    expect(new Set(names).size, `${classKey} ${level}: ${names}`).toBe(names.length);
    for (const { name, text } of features) if (name !== subclass.name) expect(text?.from, `${classKey} ${level}: ${name}`).toBe("srd");
    for (const { name, text } of features) expect(words(text)?.length, `${classKey} ${level}: ${name}`).toBeGreaterThan(20);
  }
});

test("Fighter 4 to 5: Extra Attack has its full text", async () => {
  const features = await featuresOf(character("fighter", 4), "fighter");
  expect(namesOf(features)).toEqual(["Extra Attack"]);
  expect(textOf(features, "Extra Attack")).toMatch(/^Beginning at 5th level, you can attack twice, instead of once/);
});

test("Monk 1 to 2: each part of Ki that the sheet shows as a feature has its own text, and Ki does not repeat it", async () => {
  const features = await featuresOf(character("monk", 1), "monk");
  expect(namesOf(features)).toEqual(["Ki", "Flurry of Blows", "Patient Defense", "Step of the Wind", "Unarmored Movement"]);
  expect(textOf(features, "Flurry of Blows")).toMatch(/^Immediately after you take the Attack action/);
  expect(textOf(features, "Ki")).toMatch(/^Starting at 2nd level/);
  expect(textOf(features, "Ki")).not.toContain("Immediately after you take the Attack action");
});

test("Monk 17 to 18: the two uses of Empty Body are one feature", async () => {
  expect(namesOf(await featuresOf(character("monk", 17), "monk"))).toEqual(["Empty Body"]);
});

test("what the player picks shows in the place of the choice, one time", async () => {
  const paladin = await featuresOf(character("paladin", 1), "paladin", { "class/paladin/fighting-style": ["protection"] });
  expect(namesOf(paladin)).toEqual(["Protection", "Spellcasting", "Divine Smite"]);
  expect(textOf(paladin, "Protection")).toMatch(/^When a creature you can see attacks a target other than you/);

  const invocation = await featuresOf(character("warlock", 1), "warlock", { "class/warlock/eldritch-invocations": ["beast-speech"] });
  expect(namesOf(invocation)).toEqual(["Beast Speech"]);
  expect(textOf(invocation, "Beast Speech")).toBe("You can cast speak with animals at will, without expending a spell slot.");
});

const HUNTER = { "class/ranger/levels/level-3/ranger-archetype": ["hunter"] };
const HUNTER_PATH = "class/ranger/levels/level-3/ranger-archetype/hunter";
/** Each choice of a class whose options have an SRD text: the class, its new level, the path of the choice, and earlier picks. */
const PICKS: [classKey: string, level: number, path: string, picks: Picks][] = [
  ["fighter", 10, "class/fighter/fighting-style", {}],
  ["paladin", 2, "class/paladin/fighting-style", {}],
  ["ranger", 2, "class/ranger/fighting-style", {}],
  ["sorcerer", 3, "class/sorcerer/metamagic", {}],
  ["warlock", 3, "class/warlock/levels/level-3/pact-boon", {}],
  ["ranger", 7, `${HUNTER_PATH}/defensive-tactics`, HUNTER],
  ["ranger", 11, `${HUNTER_PATH}/multiattack`, HUNTER],
  ["ranger", 15, `${HUNTER_PATH}/superior-hunters-defense`, HUNTER],
];

test.each(PICKS)("%s %i: each option of %s shows one time, with its SRD text", async (classKey, level, path, picks) => {
  const before = character(classKey, level - 1, picks);
  const none = namesOf(await featuresOf(before, classKey));
  const { steps } = stateOf(startLevelUp(engine(), stateOf(before), classKey));
  const choice = steps.flatMap((step) => treeNodes(step.selections, { picked: true })).find((node) => node.actualPath.join("/") === path)!;
  expect(choice.options.length).toBeGreaterThan(1);
  for (const { key, name } of choice.options) {
    const added = (await featuresOf(before, classKey, { [path]: [key] })).filter((feature) => !none.includes(feature.name));
    expect(namesOf(added).map(plainName)).toEqual([plainName(name)]);
    expect(added[0].text?.from).toBe("srd");
  }
});

test("a pick has its SRD name", async () => {
  const features = await featuresOf(character("ranger", 1), "ranger", { "class/ranger/fighting-style": ["two-weapon-fighting"] });
  expect(namesOf(features)).toEqual(["Two-Weapon Fighting", "Spellcasting"]);
});

test("a subclass shows with its sentence, before its features", async () => {
  const features = await featuresOf(character("fighter", 2), "fighter", { "class/fighter/levels/level-3/martial-archetype": ["champion"] });
  expect(namesOf(features)).toEqual(["Champion", "Improved Critical"]);
  expect(textOf(features, "Champion")).toMatch(/^Raw physical power/);
});

test("a feat shows one time with its text, and a favored terrain does not show", async () => {
  const row = "class/ranger/levels/level-4/asi-or-feat";
  const features = await featuresOf(character("ranger", 3), "ranger", { [row]: ["feat"], feats: ["grappler"] });
  expect(namesOf(features)).toEqual(["Grappler"]);
  expect(textOf(features, "Grappler")).toMatch(/^You’ve developed the skills necessary to hold your own/);
  expect(namesOf(await featuresOf(character("ranger", 5), "ranger", { "class/ranger/favored-terrain": ["underdark"] }))).toEqual([]);
});

test("a pack subclass, its features and the option of its choice have the texts of the pack", async () => {
  const content: Content = { homebrew: withExtraAttack() };
  const path = "class/fighter/levels/level-3/martial-archetype";
  const features = await featuresOf(
    character("fighter", 2, {}, content),
    "fighter",
    { [path]: ["rune-path"], [`${path}/rune-path/rune-gift`]: ["fire-rune"] },
    content,
  );
  expect(Object.fromEntries(features.map(({ name, text }) => [name, words(text)]))).toEqual({
    "Rune Path": "You learn the runes of the giants.",
    "Fire Rune": "Your weapon burns.",
    "Rune Lore": "You read each rune.",
    "Extra Attack": "Your rune attacks too.",
  });
});

/** The pack with a feature of the subclass that has the name of an SRD feature of the fighter. */
function withExtraAttack(): Homebrew {
  const packs = structuredClone(RUNE_PACKS) as unknown as Record<string, Record<string, Record<string, { "~:traits": object[] }>>>;
  packs[RUNE_PACK]["~:orcpub.dnd.e5/subclasses"]["~:rune-path"]["~:traits"].push({
    "~:name": "Extra Attack",
    "~:level": 3,
    "~:description": "Your rune attacks too.",
  });
  return packs as unknown as Homebrew;
}

test("with no text files, each feature has the text of the sheet", async () => {
  const none: LevelTexts = { srd: null, invocations: [], feats: [] };
  const features = await featuresOf(character("paladin", 1), "paladin", { "class/paladin/fighting-style": ["protection"] }, SRD, none);
  expect(namesOf(features).toSorted()).toEqual(["Divine Smite", "Protection Fighting Style"]);
  expect(features.map(({ text }) => text?.from)).toEqual(["pack", "pack"]);

  const champion = await featuresOf(character("fighter", 2), "fighter", { "class/fighter/levels/level-3/martial-archetype": ["champion"] }, SRD, none);
  expect(textOf(champion, "Champion")).toMatch(/^Raw physical power/);
});
