// Tests of the quantity, the notes and Remove of the item panel (ORC-558, docs/design/inventory.md "The quantity", "Item
// notes", "Remove an item", "A left out item" and "A failed save"): each control changes the sheet at once, as the sheet
// page does, and a remove has a toast with Undo.
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { evaluationOf, type SavedCharacter } from "../engine/character-2014.ts";
import { engine2014 } from "../engine/engine-2014.ts";
import { customItems } from "../engine/equipment.ts";
import { useStorage } from "../storage/characters.ts";
import {
  current,
  dialog,
  fighter,
  inventoryFor,
  inventoryTestHooks,
  panel,
  showPage,
  withCustomItem,
  withItem,
  withLeftOutWand,
  withWorn,
} from "./test-inventory.tsx";

inventoryTestHooks();
afterEach(() => useStorage.setState({ failed: false }));

/** Adds the custom item "Shrine water", with notes and a weight when `notes` is given. */
const withShrineWater = (character: SavedCharacter, notes?: string) =>
  withCustomItem(character, { name: "Shrine water", type: "gear", quantity: 1, ...(notes !== undefined && { notes, weight: 1 }) });
const factsOf = (identity: string) => engine2014().itemFactsOf(current().entity, identity);
const wornArmor = () => current().entity.values?.wornArmor;
const quantityOf = (identity: string) => inventoryFor(current()).items.find((item) => item.identity === identity)?.quantity;

/** Opens the popup and shows the item of the row with the name in the panel. */
function openItem(name: string) {
  if (!screen.queryByRole("dialog", { name: "Inventory" })) fireEvent.click(screen.getByRole("button", { name: "Inventory" }));
  fireEvent.click(dialog().getByRole("button", { name: new RegExp(`^${name}( ×\\d+)?(,|$)`) }));
}
/** The names of the rows of the list. */
const rows = () =>
  dialog()
    .getAllByRole("button")
    .flatMap((row) => (row.hasAttribute("data-item-row") ? [row.getAttribute("aria-label")] : []));
const weight = () => dialog().getByRole("button", { name: /^Weight, / }).textContent;

/** Types a text in the quantity field, and presses Enter. */
function typeQuantity(text: string) {
  const field = panel().getByRole("textbox", { name: "Quantity" });
  field.focus();
  fireEvent.change(field, { target: { value: text } });
  fireEvent.keyDown(field, { key: "Enter" });
}

/** Types a text in the field "Notes", and leaves the field. */
function typeNotes(text: string) {
  const field = panel().getByRole("textbox", { name: "Notes" });
  fireEvent.focus(field);
  fireEvent.change(field, { target: { value: text } });
  fireEvent.blur(field);
}

test("when the user types 5 in the quantity of a Torch, the row shows Torch ×5 and the total weight changes", async () => {
  // The 10 torches come from the Dungeoneer's pack of a pick.
  showPage(fighter());
  openItem("Torch");
  const before = weight();
  typeQuantity("5");
  await waitFor(() => expect(rows()).toContainEqual(expect.stringMatching(/^Torch ×5/)));
  expect(weight()).not.toBe(before);
  expect(panel().getByRole<HTMLInputElement>("textbox", { name: "Quantity" }).value).toBe("5");
});

test('when the user types "-1", the quantity does not change and the toast says "Type a number of 0 or more."', async () => {
  showPage(withItem(fighter(), "equipment", "abacus"));
  openItem("Abacus");
  const { entity } = current();
  typeQuantity("-1");
  expect(await screen.findByText("Type a number of 0 or more.")).toBeTruthy();
  expect(current().entity).toBe(entity);
  await waitFor(() => expect(panel().getByRole<HTMLInputElement>("textbox", { name: "Quantity" }).value).toBe("1"));
});

test("a quantity of 0 keeps the row; the item of a pick keeps its typed quantity", async () => {
  showPage(withItem(fighter(), "equipment", "abacus"));
  openItem("Abacus");
  typeQuantity("0");
  await waitFor(() => expect(rows()).toContainEqual(expect.stringMatching(/^Abacus ×0/)));
  openItem("Handaxe");
  typeQuantity("3");
  await waitFor(() => expect(rows()).toContainEqual(expect.stringMatching(/^Handaxe ×3/)));
  expect(quantityOf("weapons/handaxe")).toBe(3);
});

test("the quantity of a stored item that a pick also gives: the row shows the typed quantity, and the record holds it", async () => {
  // The picks give 2 handaxes; the build has the quantity of the pick, whatever the stored quantity.
  showPage(withItem(fighter(), "weapons", "handaxe"));
  openItem("Handaxe");
  typeQuantity("5");
  await waitFor(() => expect(rows()).toContainEqual(expect.stringMatching(/^Handaxe ×5/)));
  expect(quantityOf("weapons/handaxe")).toBe(5);
  expect(panel().getByRole<HTMLInputElement>("textbox", { name: "Quantity" }).value).toBe("5");
});

test("the notes save when the field loses the focus, and a text that starts with ^ comes back as it was typed", async () => {
  showPage(withItem(fighter(), "equipment", "abacus"));
  openItem("Abacus");
  typeNotes("Wet since the river.");
  await waitFor(() => expect(factsOf("equipment/abacus").notes).toBe("Wet since the river."));
  typeNotes("^lit");
  await waitFor(() => expect(factsOf("equipment/abacus").notes).toBe("^lit"));
  expect(panel().getByRole<HTMLTextAreaElement>("textbox", { name: "Notes" }).value).toBe("^lit");
});

test("notes and a quantity that the user typed save when Escape closes the popup with the focus in the field", async () => {
  showPage(withItem(fighter(), "equipment", "abacus"));
  openItem("Abacus");
  const notes = panel().getByRole("textbox", { name: "Notes" });
  notes.focus();
  fireEvent.change(notes, { target: { value: "Cracked bead." } });
  fireEvent.keyDown(notes, { key: "Escape" });
  await waitFor(() => expect(screen.queryByRole("dialog", { name: "Inventory" })).toBeNull());
  expect(factsOf("equipment/abacus").notes).toBe("Cracked bead.");
  openItem("Abacus");
  const quantity = panel().getByRole("textbox", { name: "Quantity" });
  quantity.focus();
  fireEvent.change(quantity, { target: { value: "4" } });
  fireEvent.keyDown(quantity, { key: "Escape" });
  await waitFor(() => expect(screen.queryByRole("dialog", { name: "Inventory" })).toBeNull());
  openItem("Abacus");
  expect(rows()).toContainEqual(expect.stringMatching(/^Abacus ×4/));
});

test("given Shrine water with no notes, Remove takes the row away with the toast and Undo; Undo brings it back with its facts", async () => {
  const { character, identity } = withCustomItem(fighter(), { name: "Shrine water", type: "gear", quantity: 1, weight: 1 });
  showPage(character);
  openItem("Shrine water");
  fireEvent.click(panel().getByRole("button", { name: "Remove" }));
  expect(await screen.findByText("Shrine water removed.")).toBeTruthy();
  expect(rows()).not.toContainEqual(expect.stringMatching(/^Shrine water/));
  expect(factsOf(identity)).toEqual({});
  expect(customItems(current().entity).map((item) => item.name)).not.toContain("Shrine water");
  // The focus goes to the search field.
  expect(document.activeElement).toBe(dialog().getByRole("textbox", { name: "Search items" }));
  act(() => fireEvent.click(screen.getByRole("button", { name: "Undo" })));
  expect(rows()).toContainEqual(expect.stringMatching(/^Shrine water/));
  expect(current()).toEqual({ entity: character.entity, play: character.play });
});

test("Remove of the worn Plate, then Undo: the Plate is worn again, and the record is as before the remove", async () => {
  const before = fighter();
  showPage(before);
  expect(wornArmor()).toBe("plate");
  openItem("Plate");
  fireEvent.click(panel().getByRole("button", { name: "Remove" }));
  expect(await screen.findByText("Plate removed.")).toBeTruthy();
  expect(wornArmor()).toBeNull();
  act(() => fireEvent.click(screen.getByRole("button", { name: "Undo" })));
  expect(current().entity).toEqual(before.entity);
  openItem("Plate");
  expect(panel().getByRole("checkbox", { name: "Equipped: Plate" })).toBeChecked();
});

test("given Shrine water with notes, Remove asks first: the dialog lists The notes, Cancel has the focus and keeps the item", async () => {
  showPage(withShrineWater(fighter(), "From the shrine at Brindol.").character);
  openItem("Shrine water");
  fireEvent.click(panel().getByRole("button", { name: "Remove" }));
  const question = await screen.findByRole("alertdialog", { name: "Remove Shrine water?" });
  expect(question.textContent).toContain("These go with the item:");
  expect(within(question).getByRole("listitem").textContent).toBe("The notes");
  const cancel = within(question).getByRole("button", { name: "Cancel" });
  await waitFor(() => expect(document.activeElement).toBe(cancel));
  fireEvent.click(cancel);
  await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
  expect(rows()).toContainEqual(expect.stringMatching(/^Shrine water/));
});

test("a left out homebrew item has the quantity, the notes and Remove", () => {
  // As a saved character keeps a homebrew wand after the user turned its pack off.
  const entity = withLeftOutWand(fighter());
  showPage(entity);
  openItem("Wand Of Embers");
  expect(panel().getByText("The homebrew item of this entry is off or deleted. The character keeps the quantity and the notes.")).toBeTruthy();
  expect(panel().getByRole("textbox", { name: "Quantity" })).toBeTruthy();
  expect(panel().getByRole("textbox", { name: "Notes" })).toBeTruthy();
  expect(panel().getByRole("button", { name: "Remove" })).toBeTruthy();
});

test("when a save fails, the popup shows the note with Try again above the panel, and the change stays on the screen", async () => {
  showPage(withItem(fighter(), "equipment", "abacus"));
  openItem("Abacus");
  typeQuantity("4");
  act(() => useStorage.setState({ failed: true }));
  const note = dialog().getByRole("alert");
  expect(note.textContent).toContain("Saving to this browser failed.");
  expect(within(note).getByRole("button", { name: "Try again" })).toBeTruthy();
  expect(rows()).toContainEqual(expect.stringMatching(/^Abacus ×4/));
  // The note is above the panes.
  expect(note.compareDocumentPosition(document.querySelector("[data-pane=item]")!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});

test("the Plate removed with no stored worn pair keeps the worn pair empty after Undo (the best pair reads again)", () => {
  // A remove of an armor that the stored pair does not name changes no character value.
  const { removeInventoryItem, restoreInventoryItem } = engine2014();
  const { entity } = withWorn(withItem(fighter(), "armor", "leather"), { armor: "plate", shield: "shield" });
  const removed = removeInventoryItem(entity, evaluationOf(entity).built.inventory, "armor/leather")!;
  expect(removed.entity.values).toMatchObject({ wornArmor: "plate", wieldedShield: "shield" });
  expect(restoreInventoryItem(removed.entity, removed.removed)).toEqual(entity);
});
