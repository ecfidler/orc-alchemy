// The texts of the options of a class (ORC-604, docs/design/level-up.md "The text of an option"), from the SRD records
// and from the records of a pack.
import { beforeAll, expect, test } from "vitest";
import { type BuilderOption, builderSteps, treeNodes } from "../engine/builder.ts";
import { evaluationOf } from "../engine/character-2014.ts";
import { type Homebrew, loadEngine2014 } from "../engine/engine-2014.ts";
import { buildCharacter } from "../engine/test-characters.ts";
import { RUNE_PACKS } from "../engine/test-subclasses.ts";
import { blocksText } from "./markdown-blocks.ts";
import { classOptionText, type OptionText, packDescription, srdClassText, subclassText, type TextSources } from "./option-text.ts";

beforeAll(() => loadEngine2014());

const sources = (classKey: string, homebrew = RUNE_PACKS) => ({ homebrew, custom: undefined, srd: srdClassText(classKey) });

/** A choice with the options that has the key of the last part of its path. */
const choiceAt = (path: string, ...options: { key: string; name: string }[]) => {
  const actualPath = path.split("/");
  return { key: actualPath.at(-1)!, actualPath, options: options as BuilderOption[] };
};
/** The text of an option of a choice, from the option alone. */
const textAt = (from: TextSources, path: string, option: { key: string; name: string }) => classOptionText(from, choiceAt(path, option), option);

const words = (text: OptionText | undefined) => (text === undefined ? undefined : text.from === "pack" ? text.text : blocksText(text.blocks));

type Picks = [path: string[], key: string][];
const HUNTER: Picks = [[["class", "ranger", "levels", "level-3", "ranger-archetype"], "hunter"]];

/** The choices whose options each have a text: the class, its new level, the key of the choice, and the picks that open it. */
const WITH_TEXT: [classKey: string, level: number, key: string, picks: Picks][] = [
  ["fighter", 1, "fighting-style", []],
  ["paladin", 2, "fighting-style", []],
  ["ranger", 2, "fighting-style", []],
  ["sorcerer", 3, "metamagic", []],
  ["warlock", 3, "pact-boon", []],
  ["ranger", 3, "hunters-prey", HUNTER],
  ["ranger", 7, "defensive-tactics", HUNTER],
  ["ranger", 11, "multiattack", HUNTER],
  ["ranger", 15, "superior-hunters-defense", HUNTER],
];

test.each(WITH_TEXT)("%s %i: each option of %s has its own SRD text", (classKey, level, key, picks) => {
  const steps = builderSteps(evaluationOf(buildCharacter([[classKey, level]], picks).entity).selections);
  const selection = steps.flatMap((step) => treeNodes(step.selections, { picked: true })).find((node) => node.key === key)!;
  const srd = srdClassText(classKey);
  const texts = selection.options.map((option) => words(classOptionText({ homebrew: undefined, custom: undefined, srd }, selection, option)));
  expect(texts.length).toBeGreaterThan(1);
  for (const text of texts) expect(text).toMatch(/^[A-Z].{40,}/s);
  expect(new Set(texts).size).toBe(texts.length);
});

test("a pact boon has all of its rules, and not the notes on its look", () => {
  const text = words(textAt(sources("warlock"), "class/warlock/levels/level-3/pact-boon", { key: "pact-of-the-chain", name: "Pact of the Chain" }))!;
  expect(text).toMatch(/^You learn the find familiar spell/);
  expect(text).toContain("forgo one of your own attacks");
  expect(text).not.toContain("more cunning than a typical familiar");
});

test("a land has the table of its circle spells, and a favored terrain and a dragon ancestor have no text", () => {
  expect(textAt(sources("druid"), "class/druid/levels/level-2/druid-circle/circle-of-the-land/land-type", { key: "arctic", name: "Arctic" })).toMatchObject({
    from: "srd",
    blocks: [{ table: { columns: ["Druid Level", "Circle Spells"] } }],
  });
  expect(textAt(sources("ranger"), "class/ranger/favored-terrain", { key: "arctic", name: "arctic" })).toBeUndefined();
  expect(
    textAt(sources("sorcerer"), "class/sorcerer/levels/level-1/sorcerous-origin/draconic-bloodline/dragon-ancestor", { key: "black", name: "Black" }),
  ).toBeUndefined();
});

const RUNE_GIFT = "class/fighter/levels/level-3/martial-archetype/rune-path/rune-gift";

test("an option of a pack has the text of its record, and no SRD text of the same name", () => {
  const from = sources("fighter");
  expect(textAt(from, RUNE_GIFT, { key: "fire-rune", name: "Fire Rune" })).toEqual({ from: "pack", text: "Your weapon burns." });
  expect(textAt(from, RUNE_GIFT, { key: "archery", name: "Archery" })).toBeUndefined();
  expect(words(textAt(from, "class/fighter/fighting-style", { key: "archery", name: "Archery" }))).toContain("+2 bonus to attack rolls");
  const boon = { key: "pact-of-the-rune", name: "Pact of the Rune" };
  expect(textAt(sources("warlock"), "class/warlock/levels/level-3/pact-boon", boon)).toEqual({ from: "pack", text: "You get a rune." });
});

test("given a pack with a list that has the key of a choice of the engine, then the options of the engine keep their SRD texts", () => {
  const list = (key: string, ...names: string[]) => ({
    [`~:${key}`]: { "~:key": `~:${key}`, "~:name": key, "~:options": names.map((name) => ({ "~:name": name, "~:description": "Of the pack." })) },
  });
  const selections = { ...list("fighting-style", "Archery", "Blind Fighting"), ...list("pact-boon", "Pact of the Chain") };
  const packs = { "Style Pack": { "~:orcpub.dnd.e5/selections": selections } } as unknown as Homebrew;
  const archery = { key: "archery", name: "Archery" };
  const fighter = sources("fighter", packs);
  expect(words(textAt(fighter, "class/fighter/fighting-style", archery))).toContain("+2 bonus to attack rolls");
  expect(textAt(fighter, "class/knight/levels/level-1/fighting-style", archery)).toEqual({ from: "pack", text: "Of the pack." });
  const [chain, blade] = ["Chain", "Blade"].map((name) => ({ key: `pact-of-the-${name.toLowerCase()}`, name: `Pact of the ${name}` }));
  const boons = choiceAt("class/warlock/levels/level-3/pact-boon", chain, blade);
  expect(words(classOptionText(sources("warlock", packs), boons, chain))).toMatch(/^You learn the find familiar spell/);
});

test("the text of an SRD subclass: its sentence, the rows with the names of the SRD, and each feature with its level", () => {
  const text = subclassText(sources("bard"), "college-of-lore")!;
  expect(text.description).toBe("A bard who collects knowledge and secrets from all sources.");
  expect(text.rows).toEqual([
    { level: 3, names: ["Bonus Proficiencies", "Cutting Words"] },
    { level: 6, names: ["Additional Magical Secrets"] },
    { level: 14, names: ["Peerless Skill"] },
  ]);
  expect(text.features[0]).toMatchObject({ name: "Bonus Proficiencies", level: 3 });
  expect(words(text.features[0].text)).toMatch(/^When you join the College of Lore/);
});

test("the text of a pack subclass is that of its record, with the features by level", () => {
  const text = subclassText(sources("fighter"), "rune-path")!;
  expect(text).toEqual({
    description: "You learn the runes of the giants.",
    features: [
      { name: "Rune Lore", level: 3, text: { from: "pack", text: "You read each rune." } },
      { name: "Rune Ward", level: 7, text: { from: "pack", text: "A rune guards you." } },
    ],
  });
  expect(subclassText(sources("fighter"), "no-such-subclass")).toBeUndefined();
  expect(packDescription({ "~:description": "One.", "~:help": " Two. " })).toBe("One.\nTwo.");
});

test("a class that is not in the SRD has no SRD text", () => {
  expect(srdClassText("rune-knight")).toBeNull();
});

test("a text of a pack shows without its Transit escape", () => {
  expect(["~~5 gp", "~^up", "~`tick`"].map((description) => packDescription({ "~:description": description }))).toEqual(["~5 gp", "^up", "`tick`"]);
});
