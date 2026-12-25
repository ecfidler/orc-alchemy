// The numbers and the notes of the 2014 features on the sheet (ORC-543, docs/design/features-and-traits.md "The text of
// a feature" and "The facts of a feature", docs/design/2014-engine.md "Uses for each turn" and "Limited condition
// immunities").
import { beforeAll, expect, test } from "vitest";
import { isMarkdown } from "../compendium/markdown-blocks.ts";
import { singleClass } from "../resources/test-characters.ts";
import { optionsOf, type PlayedEntity } from "./character-2014.ts";
import { loadEngine } from "./engine.ts";
import { engine2014 } from "./engine-2014.ts";
import { sheetOf } from "./sheet.ts";
import { allFeatures } from "./sheet-features.ts";
import { featureText } from "./sheet-text.ts";

beforeAll(() => loadEngine());

const featureOf = (character: PlayedEntity, name: string) => allFeatures(sheetOf(character).features).find((feature) => feature.name === name);

test("a feature has the facts of its level, and its text does not change with the level", () => {
  const [low, high] = [5, 11].map((level) => featureOf(singleClass("rogue", level, "thief"), "Sneak Attack")!);
  expect([low!.facts, high!.facts]).toEqual([[{ label: "Extra damage", value: "3d6" }], [{ label: "Extra damage", value: "6d6" }]]);
  expect(low!.text).toBe(high!.text);
});

test("a feature for each turn says so", () => {
  expect(featureOf(singleClass("rogue", 5, "thief"), "Sneak Attack")?.uses).toMatchObject({ recharge: "Once per turn", spent: 0 });
});

test("an immunity of Nature's Ward names what it is against", () => {
  const druid = sheetOf(singleClass("druid", 10, "circle-of-the-land"));
  expect(druid.conditionImmunities).toEqual(expect.arrayContaining(["Charmed (by elementals or fey)", "Frightened (by elementals or fey)"]));
  expect(druid.conditionImmunities).not.toContain("Charmed");
});

test("Find Familiar of Pact of the Chain is a ritual only", () => {
  const path = ["class", "warlock", "levels", "level-3", "pact-boon"];
  const entity = engine2014().select(singleClass("warlock", 3, "the-fiend").entity, path, "pact-of-the-chain", optionsOf());
  const spells = sheetOf({ entity }).spellcasting!.byLevel.flatMap((level) => level.spells);
  expect(spells.find(({ key }) => key === "find-familiar")?.castNote).toBe("ritual only");
});

test("a plain homebrew text gets a capital and a full stop, and a text with Markdown stays", () => {
  expect(featureText("a pool of healing")).toBe("A pool of healing.");
  const text = "you gain:\n\n- one\n- two";
  expect(isMarkdown(text)).toBe(true);
  expect(featureText(text)).toBe(text);
});
