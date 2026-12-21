// Tests of the quantity, the notes and Remove of the item panel (ORC-558, docs/design/inventory.md "The quantity", "Item
// notes", "Remove an item", "A left out item" and "A failed save"): each control changes the sheet at once, as the sheet
// page does, and a remove has a toast with Undo.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useState } from "react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeAll, expect, test } from "vitest";
import { engine, loadEngine, type StrictEntity } from "../engine/engine.ts";
import { addCustomItem, changeCustomItem, customItems, hand, itemWeights, setCarried } from "../engine/equipment.ts";
import { toSheet } from "../engine/sheet.ts";
import { keyToName } from "../engine/sheet-text.ts";
import { srdList } from "../engine/srd-lists.ts";
import { loadWeightRules, type WeightRules } from "../engine/weight-rules.ts";
import { type ItemInfoOf, itemInfoOf, setWornPair } from "../items/equipped.ts";
import { allItemFacts, setItemFacts, withCustomIds } from "../items/facts.ts";
import { customIdentity } from "../items/identity.ts";
import { equipInventoryItem, type InventoryItem, inventoryOf } from "../items/inventory.ts";
import { type RemoveUndo, removedToast, removeItem, setItemNotes, setItemQuantity, undoRemove } from "../items/item-changes.ts";
import { loadItemData } from "../items/item-data.ts";
import { useStorage } from "../storage/characters.ts";
import { CharacterSheet } from "./CharacterSheet.tsx";
import { playMocks } from "./test-sheet.ts";

let info: ItemInfoOf;
let engineWeights: Map<string, number>;
let rules: WeightRules;
beforeAll(async () => {
  rules = await loadWeightRules();
  await loadEngine();
  await loadItemData();
  info = itemInfoOf(await srdList("armor"), await srdList("magic-items"));
  engineWeights = await itemWeights();
});
afterEach(() => {
  cleanup();
  useStorage.setState({ failed: false });
});

const readJson = (file: string) => JSON.parse(readFileSync(join(import.meta.dirname, "../../../../fixtures/characters", file), "utf8"));
/** fighter-20: plate and a shield worn, a +1 longsword, an attuned Amulet of Health; a longsword, a handaxe and chain mail from the picks. */
const fighter = (): StrictEntity => readJson("fighter-20.strict.json");

/** Adds an item to a stored list. */
function withItem(entity: StrictEntity, list: string, key: string, on = false): StrictEntity {
  const e = engine();
  return setCarried(e, e.addInventoryItem(entity, list, key) as StrictEntity, list, key, on);
}

/** Adds the custom item "Shrine water", with notes when `notes` is given. */
function withShrineWater(entity: StrictEntity, notes?: string): StrictEntity {
  const e = engine();
  let next: StrictEntity = addCustomItem(e, entity, "custom-equipment");
  const id = customItems(next, "custom-equipment").at(-1)!.id!;
  next = changeCustomItem(e, next, "custom-equipment", id, { name: "Shrine water" });
  return notes === undefined ? next : setItemFacts(e, next, customIdentity(id), { notes, weight: 1 });
}

/** The last entity of the sheet page of the test. */
let current: StrictEntity;

/** The sheet page with its Inventory: the controls of the panel write the change, and a remove gives a toast with Undo. */
function SheetPage({ initial }: { initial: StrictEntity }) {
  const [state, setState] = useState<{ entity: StrictEntity; status: string; key: number; refused?: boolean; undo?: RemoveUndo }>({
    entity: initial,
    status: "",
    key: 0,
  });
  current = state.entity;
  const built = engine().evaluate(state.entity).built;
  const inventory = inventoryOf(state.entity, built, { info, itemName: keyToName, engineWeights, rules });
  const set = (entity: StrictEntity, status = "", undo?: RemoveUndo) => setState((last) => ({ entity, status, key: last.key + 1, undo }));
  const { undo } = state;
  const play = {
    ...playMocks(),
    status: state.status,
    statusKey: state.key,
    statusRefused: state.refused,
    onRefusal: (text: string) => setState((last) => ({ ...last, status: text, key: last.key + 1, refused: true, undo: undefined })),
    onUndo: undo && (() => set(undoRemove(engine(), state.entity, undo))),
    onEquip: (item: InventoryItem, on: boolean) => {
      const change = equipInventoryItem(engine(), { entity: state.entity, built, info }, inventory, item, on);
      if (change) set(change.entity, change.status);
    },
    onQuantity: (item: InventoryItem, quantity: number) => set(setItemQuantity(engine(), state.entity, item.identity, quantity)),
    onNotes: (item: InventoryItem, notes: string) => set(setItemNotes(engine(), state.entity, item.identity, notes)),
    onRemove: (item: InventoryItem) => {
      const removed = removeItem(engine(), state.entity, built, item.identity);
      if (removed) set(removed.entity, removedToast(item.name), removed.undo);
    },
  };
  return <CharacterSheet sheet={toSheet(built, state.entity)} inventory={inventory} play={play} />;
}

const show = (entity: StrictEntity) => render(<RouterProvider router={createMemoryRouter([{ path: "*", element: <SheetPage initial={entity} /> }])} />);

const dialog = () => within(screen.getByRole("dialog", { name: "Inventory" }));
const panel = () => within(document.querySelector<HTMLElement>("[data-pane=item]")!);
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
const weight = () => dialog().getByRole("group", { name: "Weight" }).textContent;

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
  show(fighter());
  openItem("Torch");
  const before = weight();
  typeQuantity("5");
  await waitFor(() => expect(rows()).toContainEqual(expect.stringMatching(/^Torch ×5/)));
  expect(weight()).not.toBe(before);
  expect(panel().getByRole<HTMLInputElement>("textbox", { name: "Quantity" }).value).toBe("5");
});

test('when the user types "-1", the quantity does not change and the toast says "Type a number of 0 or more."', async () => {
  show(withItem(fighter(), "equipment", "abacus"));
  openItem("Abacus");
  const entity = current;
  typeQuantity("-1");
  expect(await screen.findByText("Type a number of 0 or more.")).toBeTruthy();
  expect(current).toBe(entity);
  await waitFor(() => expect(panel().getByRole<HTMLInputElement>("textbox", { name: "Quantity" }).value).toBe("1"));
});

test("a quantity of 0 keeps the row; the item of a pick keeps its quantity in its picked facts", async () => {
  show(withItem(fighter(), "equipment", "abacus"));
  openItem("Abacus");
  typeQuantity("0");
  await waitFor(() => expect(rows()).toContainEqual(expect.stringMatching(/^Abacus ×0/)));
  openItem("Handaxe");
  typeQuantity("3");
  await waitFor(() => expect(rows()).toContainEqual(expect.stringMatching(/^Handaxe ×3/)));
  expect(allItemFacts(current).get("weapons/handaxe")?.picked?.quantity).toBe(3);
});

test("the quantity of a stored item that a pick also gives: the row shows the typed quantity, and the picked facts hold it", async () => {
  // The picks give 2 handaxes; the build has the quantity of the pick, whatever the stored quantity.
  show(withItem(fighter(), "weapons", "handaxe"));
  openItem("Handaxe");
  typeQuantity("5");
  await waitFor(() => expect(rows()).toContainEqual(expect.stringMatching(/^Handaxe ×5/)));
  expect(allItemFacts(current).get("weapons/handaxe")?.picked?.quantity).toBe(5);
  expect(panel().getByRole<HTMLInputElement>("textbox", { name: "Quantity" }).value).toBe("5");
});

test("the notes save when the field loses the focus, and a text that starts with ^ comes back as it was typed", async () => {
  show(withItem(fighter(), "equipment", "abacus"));
  openItem("Abacus");
  typeNotes("Wet since the river.");
  await waitFor(() => expect(allItemFacts(current).get("equipment/abacus")?.notes).toBe("Wet since the river."));
  typeNotes("^lit");
  await waitFor(() => expect(allItemFacts(current).get("equipment/abacus")?.notes).toBe("^lit"));
  // The stored string is escaped: the engine reads a string that starts with "^" as a cache reference.
  expect(JSON.stringify(current)).toContain('"~^lit"');
  expect(panel().getByRole<HTMLTextAreaElement>("textbox", { name: "Notes" }).value).toBe("^lit");
});

test("notes and a quantity that the user typed save when Escape closes the popup with the focus in the field", async () => {
  show(withItem(fighter(), "equipment", "abacus"));
  openItem("Abacus");
  const notes = panel().getByRole("textbox", { name: "Notes" });
  notes.focus();
  fireEvent.change(notes, { target: { value: "Cracked bead." } });
  fireEvent.keyDown(notes, { key: "Escape" });
  await waitFor(() => expect(screen.queryByRole("dialog", { name: "Inventory" })).toBeNull());
  expect(allItemFacts(current).get("equipment/abacus")?.notes).toBe("Cracked bead.");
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
  const e = engine();
  let entity = withShrineWater(fighter());
  const id = customItems(entity, "custom-equipment").at(-1)!.id!;
  entity = setItemFacts(e, entity, customIdentity(id), { weight: 1 });
  show(entity);
  openItem("Shrine water");
  fireEvent.click(panel().getByRole("button", { name: "Remove" }));
  expect(await screen.findByText("Shrine water removed.")).toBeTruthy();
  expect(rows()).not.toContainEqual(expect.stringMatching(/^Shrine water/));
  expect(allItemFacts(current).has(customIdentity(id))).toBe(false);
  // The focus goes to the search field.
  expect(document.activeElement).toBe(dialog().getByRole("textbox", { name: "Search items" }));
  act(() => fireEvent.click(screen.getByRole("button", { name: "Undo" })));
  expect(rows()).toContainEqual(expect.stringMatching(/^Shrine water/));
  expect(current).toEqual(entity);
});

test("Remove of the worn Plate, then Undo: the Plate is worn again, and the record is as before the remove", async () => {
  // The remove gives an id to each custom item of the old app first; Undo keeps the ids.
  const before = withCustomIds(engine(), fighter());
  show(fighter());
  expect(hand(current, "worn-armor")).toBe("plate");
  openItem("Plate");
  fireEvent.click(panel().getByRole("button", { name: "Remove" }));
  expect(await screen.findByText("Plate removed.")).toBeTruthy();
  expect(hand(current, "worn-armor")).toBe("none");
  act(() => fireEvent.click(screen.getByRole("button", { name: "Undo" })));
  expect(current).toEqual(before);
  openItem("Plate");
  expect(panel().getByRole("checkbox", { name: "Equipped: Plate" })).toBeChecked();
});

test("given Shrine water with notes, Remove asks first: the dialog lists The notes, Cancel has the focus and keeps the item", async () => {
  show(withShrineWater(fighter(), "From the shrine at Brindol."));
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
  const entity = fighter() as Record<string, { "~:orcpub.entity.strict/key": string; "~:orcpub.entity.strict/options": object[] }[]>;
  entity["~:orcpub.entity.strict/selections"]
    .find((selection) => selection["~:orcpub.entity.strict/key"] === "~:other-magic-items")
    ?.["~:orcpub.entity.strict/options"].push({ "~:orcpub.entity.strict/key": "~:wand-of-embers" });
  show(entity);
  openItem("Wand Of Embers");
  expect(panel().getByText("The homebrew item of this entry is off or deleted. The character keeps the quantity and the notes.")).toBeTruthy();
  expect(panel().getByRole("textbox", { name: "Quantity" })).toBeTruthy();
  expect(panel().getByRole("textbox", { name: "Notes" })).toBeTruthy();
  expect(panel().getByRole("button", { name: "Remove" })).toBeTruthy();
});

test("when a save fails, the popup shows the note with Try again above the panel, and the change stays on the screen", async () => {
  show(withItem(fighter(), "equipment", "abacus"));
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
  const e = engine();
  let entity = withItem(fighter(), "armor", "leather");
  entity = setWornPair(e, { entity, built: e.evaluate(entity).built, info }, { armor: "plate", shield: "shield" }).entity;
  const removed = removeItem(e, entity, e.evaluate(entity).built, "armor/leather")!;
  expect(removed.undo.values).toEqual([]);
  expect(undoRemove(e, removed.entity, removed.undo)).toEqual(withCustomIds(e, entity));
});
