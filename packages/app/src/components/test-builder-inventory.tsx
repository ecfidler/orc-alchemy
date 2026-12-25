// Test helpers for the Inventory part of the Equipment step (ORC-565): the builder on the step, the parts of the
// Inventory, and the add of an item. Their Playwright twins are in e2e/builder-helpers.ts.
import { pickOption } from "@orc-alchemy/ui/testing";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { expect } from "vitest";
import type { SavedCharacter, UnbuiltCharacter } from "../engine/character-2014.ts";
import { useCharacter } from "../state/character.ts";
import { Builder } from "./Builder.tsx";
import { inRouter } from "./test-inventory.tsx";

export const inventoryPart = () => within(screen.getByRole("region", { name: "Inventory" }));
export const itemPanel = () => within(document.querySelector<HTMLElement>("[data-inventory-part] [data-pane=item]")!);
/** The names of the rows of the list to add from. */
export const addRowNames = () => [...document.querySelectorAll("[data-add-row]")].map((row) => row.getAttribute("aria-label")!);

/** Opens the character in the builder, on the step, in a router: the item panel has links. */
export function openBuilder(character: UnbuiltCharacter & Pick<SavedCharacter, "custom">, step: string) {
  useCharacter.getState().load("builder-items", character);
  inRouter(<Builder />);
  fireEvent.click(within(screen.getByRole("navigation", { name: "Steps" })).getByRole("button", { name: new RegExp(`^${step}`) }));
}

/** Opens the character on the Equipment step, and waits for its Inventory. */
export async function openEquipment(character: UnbuiltCharacter) {
  openBuilder(character, "Equipment");
  await waitFor(() => expect(inventoryPart().getByRole("textbox", { name: "Search items" })).toBeTruthy(), { timeout: 5000 });
}

/** Opens the list to add from, and waits for the type rows to have their counts. */
export async function openAddList() {
  fireEvent.click(inventoryPart().getByRole("button", { name: "Add item" }));
  await waitFor(() => expect(addRowNames()).toContainEqual(expect.stringMatching(/^Magic items [1-9]/)));
}

export const searchAll = (text: string) => fireEvent.change(inventoryPart().getByRole("textbox", { name: "Search all items" }), { target: { value: text } });

/**
 * Adds a magic weapon or armor with a base item, such as "Weapon, +1" of the Longsword: its row has no plus, so the
 * panel has the field "Base item". Leaves the list to add from open.
 */
export async function addWithBase(name: string, base: string) {
  searchAll(name);
  fireEvent.click(document.querySelector<HTMLElement>(`[data-add-row]:not([data-add-row="typed"])[aria-label^="${name}"]`)!);
  await pickOption(itemPanel().getByRole("combobox", { name: "Base item" }), base);
  fireEvent.click(itemPanel().getByRole("button", { name: "Add to the inventory" }));
}

/** Adds one of each item with the plus of its row, and goes back to the list of the character. */
export async function addItems(...names: string[]) {
  await openAddList();
  for (const name of names) {
    searchAll(name);
    // The row of the typed name has the same words, thus the plus after the row of the item.
    const row = document.querySelector<HTMLElement>(`[data-add-row]:not([data-add-row="typed"])[aria-label^="${name}"]`)!;
    fireEvent.click(within(row.closest("li")!).getByRole("button", { name: `Add ${name}` }));
  }
  fireEvent.click(inventoryPart().getByRole("button", { name: "Done" }));
}

/** The rows of the list of the character, by their names for a screen reader. */
export const itemRows = () => [...document.querySelectorAll("[data-item-row]")].map((row) => row.getAttribute("aria-label")!);

/** Shows an item of the list in the panel. */
export function pickItem(name: string) {
  const row = [...document.querySelectorAll<HTMLElement>("[data-item-row]")].find((el) =>
    el.getAttribute("aria-label")!.toLowerCase().startsWith(name.toLowerCase()),
  );
  if (!row) throw new Error(`No row ${name}: ${itemRows().join(" | ")}`);
  fireEvent.click(row);
}

/** Types the quantity of the item in the panel, and saves it with Enter. */
export async function typeQuantity(text: string) {
  const field = itemPanel().getByRole("textbox", { name: "Quantity" });
  field.focus();
  fireEvent.change(field, { target: { value: text } });
  fireEvent.keyDown(field, { key: "Enter" });
  await waitFor(() => {});
}

/** Clicks the box "Equipped" or "Attuned" of an item. */
export function equip(name: string) {
  pickItem(name);
  fireEvent.click(itemPanel().getByRole("checkbox", { name: new RegExp(`^(Equipped|Attuned): ${name.replace(/[+]/g, "\\+")}`, "i") }));
}
