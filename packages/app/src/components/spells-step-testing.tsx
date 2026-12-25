// The helpers of the tests of the Spells step (Spells.test.tsx and SpellsPopup.test.tsx).
import { fireEvent, render, screen, within } from "@testing-library/react";
import type { PlayedEntity, SavedCharacter } from "../engine/character-2014.ts";
import { sheetOf } from "../engine/sheet.ts";
import { buildCharacter } from "../engine/test-characters.ts";
import { useCharacter } from "../state/character.ts";
import { Builder } from "./Builder.tsx";

/** A character of the class at the level (1 by default), with Int 10 and Wis 13, as stored before the Spells step. */
export const caster = (klass: string, levels = 1): SavedCharacter =>
  buildCharacter([[klass, levels]], [], { str: 8, dex: 14, con: 13, int: 10, wis: 13, cha: 15 });

/** Opens the character in the builder, on the Spells step. */
export function open(id: string, character: PlayedEntity) {
  useCharacter.getState().load(id, character);
  render(<Builder />);
  fireEvent.click(within(screen.getByRole("navigation", { name: "Steps" })).getByRole("button", { name: /^Spells/ }));
}

export const entity = () => useCharacter.getState().entity!;
// With the popup open, the page behind it is hidden from a screen reader, so the step is found with its hidden parts.
export const region = (name: string) => within(screen.getByRole("region", { name: new RegExp(`^${name}`), hidden: true }));
/** The prepare counts of the Spells step, as the left marks of its prepare headings (ORC-488): [data-left, text]. */
export const marks = () =>
  [...document.querySelectorAll('[aria-label^="Prepared spells"] h3 .ui-left-mark')].map((mark) => [mark.getAttribute("data-left"), mark.textContent]);
/** Clicks "Prepare spells" on the step (ORC-437) and returns the Spells panel, in prepare mode, after its rows load. */
export async function openPreparer() {
  fireEvent.click(screen.getByRole("button", { name: "Prepare spells" }));
  const dialog = await screen.findByRole("dialog", { name: "Spells" });
  await within(dialog).findAllByRole("heading", { level: 3 });
  return dialog;
}
/** The "Add spells" popup of a selection, after a click on its button. */
export function openPopup(name: string) {
  fireEvent.click(screen.getByRole("button", { name: `Add spells: ${name}` }));
  return within(screen.getByRole("dialog", { name }));
}
/** The box of a spell in the open popup. */
export const box = (name: string) => within(screen.getByRole("dialog")).getByRole("checkbox", { name: `Chosen: ${name}` });
/** The names of the picks on the step. */
export const chosen = (name: string) =>
  within(screen.getByRole("list", { name: `Chosen: ${name}`, hidden: true }))
    .queryAllByRole("button", { hidden: true })
    .map((b) => b.textContent);
/** The number of known spells of the level in the built character. */
export const known = (level: number) => sheetOf({ entity: entity() })?.spellcasting?.byLevel.find((group) => group.level === level)?.spells.length ?? 0;
