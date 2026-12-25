import "fake-indexeddb/auto";
import { act, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, expect, test } from "vitest";
import { loadEngine2014 } from "../engine/engine-2014.ts";
import { noSpellsText } from "../engine/spell-feature.ts";
import { buildCharacter } from "../engine/test-characters.ts";
import { useHomebrew } from "../state/homebrew.ts";
import { loadPack } from "../state/test-open-character.ts";
import { openStep, resetBuilder } from "./test-builder.tsx";

// The line of a class with a Spellcasting feature and no spells (ORC-504, docs/design/character-builder.md "The Spells
// and Equipment steps"). The artificer of duplicate-external-b has a "Spellcasting" trait at level 1 with text only.

const LINE =
  "Artificer (Alternate) has a Spellcasting feature, but its pack gives the class no spells. To add them, turn on Spellcasting for the class in My Content.";

beforeAll(async () => {
  await loadEngine2014();
});
afterEach(resetBuilder);

/** A character of these classes, each at level 1, made with the loaded pack, open in the builder on the Spells step. */
function openSpells(classes: string[]) {
  const levels = classes.map((key): [string, number] => [key, 1]);
  openStep("Spells", buildCharacter(levels, [], undefined, useHomebrew.getState().content));
  return within(screen.getByRole("region", { name: "Builder" }));
}

/** The paragraphs of the step after its title row, as text, up to the step foot. */
const lines = (builder: ReturnType<typeof openSpells>) =>
  [...builder.getByRole("heading", { level: 2 }).parentElement!.parentElement!.children].slice(1, 3).map((el) => el.textContent);

test("the text of the line, with the class name and the feature name", () => {
  expect(noSpellsText("Artificer (Alternate)", "Spellcasting")).toBe(LINE);
  expect(noSpellsText("Hexblade", "Pact Magic")).toMatch(/^Hexblade has a Pact Magic feature, but/);
});

test("an empty Spells step shows the line after 'This character has no spell to pick.'", async () => {
  await act(() => loadPack("duplicate-external-b"));
  const builder = openSpells(["artificer"]);
  expect(lines(builder)).toEqual(["This character has no spell to pick.", LINE]);
  expect(builder.getByText(LINE).tagName).toBe("P");
});

test("with the spell selections of another class, the line is at the start of the step", async () => {
  await act(() => loadPack("duplicate-external-b"));
  const builder = openSpells(["wizard", "artificer"]);
  expect(lines(builder)[0]).toBe(LINE);
  expect(builder.queryByText("This character has no spell to pick.")).toBeNull();
});

test("a class with spell data has no line", () => {
  const builder = openSpells(["wizard"]);
  expect(builder.queryByText(/has a Spellcasting feature/)).toBeNull();
});
