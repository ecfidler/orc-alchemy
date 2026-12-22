// Tests of the list to add from and the custom item of the Inventory popup (ORC-559, docs/design/inventory.md "Add an
// item", "The custom item", "A left out item" and "Keyboard and screen reader"): each add changes the sheet at once, as
// the sheet page does, and the popup stays in the list to add from.
import { optionNames, pickOption } from "@orc-alchemy/ui/testing";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { expect, test } from "vitest";
import { magicItem, subtypes } from "../compendium/test-magic-items.ts";
import { engine, type StrictEntity } from "../engine/engine.ts";
import { customItems, storedItems } from "../engine/equipment.ts";
import { itemFacts } from "../items/facts.ts";
import { customIdentity } from "../items/identity.ts";
import type { InventoryItem } from "../items/inventory.ts";
import { type AddOption, addCustom, addedToast, addItem, type CustomFields, changeCustom } from "../items/item-adds.ts";
import { setItemNotes } from "../items/item-changes.ts";
import { useHomebrew } from "../state/homebrew.ts";
import { current, dialog, fighter, inventoryTestHooks, type Page, panel, showPage } from "./test-inventory.tsx";

inventoryTestHooks();

/** The play of the sheet page: an add writes the change and says so, and the toast of a custom item has Open. */
const playOf = ({ state, built, set }: Page) => ({
  onNotes: (item: InventoryItem, notes: string) => set(setItemNotes(engine(), state.entity, item.identity, notes)),
  onAddItem: (option: AddOption, had: number) => set(addItem(engine(), state.entity, built, option, had), addedToast(option.name, had)),
  onAddCustom: (fields: CustomFields) => {
    const added = addCustom(engine(), state.entity, fields);
    set(added.entity, addedToast(fields.name, 0), { item: added.identity });
  },
  onChangeCustom: (item: InventoryItem, fields: CustomFields) => set(changeCustom(engine(), state.entity, item.identity, fields)),
});

const show = (entity: StrictEntity) => showPage(entity, playOf);

const list = () => within(document.querySelector<HTMLElement>("[data-pane=list]")!);
/** The names of the row buttons of the list to add from. */
const addRows = () => [...document.querySelectorAll("[data-add-row]")].map((row) => row.getAttribute("aria-label"));

/** Opens the popup and the list to add from, and waits for the type rows to have their counts. */
async function openAdd(magicItems = 337) {
  fireEvent.click(screen.getByRole("button", { name: "Inventory" }));
  // The popup opens with the first item: its heading gets the focus.
  await waitFor(() => expect(document.activeElement?.hasAttribute("data-item-heading")).toBe(true));
  fireEvent.click(dialog().getByRole("button", { name: "Add item" }));
  await waitFor(() => expect(addRows()).toContain(`Magic items ${magicItems}`));
}
const search = (text: string) => fireEvent.change(dialog().getByRole("textbox", { name: "Search all items" }), { target: { value: text } });
/** The custom items with the name. */
const customNamed = (name: string) =>
  (["custom-equipment", "custom-treasure"] as const).flatMap((list) =>
    customItems(current, list).flatMap((item) => (item.name === name ? [{ list, ...item }] : [])),
  );

/** Fills a text field of the form by its label. */
const fill = (label: string, value: string) => fireEvent.change(panel().getByRole("textbox", { name: label }), { target: { value } });

test("the list to add from shows A custom item and four type rows, and no item row; the focus is in its search", async () => {
  show(fighter());
  await openAdd();
  expect(addRows()).toEqual(["A custom item", "Weapons 40", "Armor 14", "Magic items 337", "Gear 162"]);
  expect(document.activeElement).toBe(dialog().getByRole("textbox", { name: "Search all items" }));
  // A type row shows its items, and "All types" goes back.
  fireEvent.click(list().getByRole("button", { name: "Weapons 40" }));
  expect(addRows()).toContain("Dagger");
  expect(addRows()).toHaveLength(40);
  fireEvent.click(list().getByRole("button", { name: "All types" }));
  expect(addRows()).toHaveLength(5);
});

test('when the user types "rope", the list shows the rope of Gear and, first, "rope" as a custom item', async () => {
  show(fighter());
  await openAdd();
  search("rope");
  expect(addRows()[0]).toBe('"rope" as a custom item');
  expect(addRows()).toContain("Rope, hempen, have 1");
  expect(within(screen.getByRole("group", { name: "Gear" })).getByRole("button", { name: "Rope, hempen, have 1" })).toBeTruthy();
});

test('a broad search shows the typed-name row and 50 item rows, then the muted line "Type more to see more items."', async () => {
  show(fighter());
  await openAdd();
  search("e");
  expect(addRows()[0]).toBe('"e" as a custom item');
  expect(addRows()).toHaveLength(51);
  expect(list().getByText("Type more to see more items.")).toBeTruthy();
  search("rope");
  expect(list().queryByText("Type more to see more items.")).toBeNull();
});

test('the plus adds with no read: "Dagger added. The character has 3.", the popup stays in the list, and the bar counts the adds', async () => {
  show(fighter());
  await openAdd();
  search("dagger");
  fireEvent.click(list().getByRole("button", { name: "Add Dagger" }));
  expect(await screen.findByText("Dagger added.")).toBeTruthy();
  fireEvent.click(list().getByRole("button", { name: "Add Dagger" }));
  expect(await screen.findByText("Dagger added. The character has 2.")).toBeTruthy();
  fireEvent.click(list().getByRole("button", { name: "Add Dagger" }));
  expect(await screen.findByText("Dagger added. The character has 3.")).toBeTruthy();
  expect(addRows()).toContain("Dagger, have 3");
  expect(dialog().getByText("3 items added")).toBeTruthy();
  expect(storedItems(current, "weapons").find((item) => item.key === "dagger")).toMatchObject({ quantity: 3, equipped: false });
  // Done goes back to the list of the character.
  fireEvent.click(dialog().getByRole("button", { name: "Done" }));
  expect(dialog().getByRole("button", { name: /^Dagger ×3/ })).toBeTruthy();
});

test('"Weapon, +1" has no plus and shows its base items; with the base item Club, Add stores the option of the Club', async () => {
  show(fighter());
  await openAdd();
  search("weapon, +1");
  const row = list().getByRole("button", { name: /^Weapon, \+1, have 1, 40 base items$/ });
  expect(list().queryByRole("button", { name: "Add Weapon, +1" })).toBeNull();
  fireEvent.click(row);
  expect(panel().getByText("In the inventory: 0")).toBeTruthy();
  // The row is the name, and so is the entry (ORC-567).
  expect(panel().getByRole("link", { name: "Open in the Compendium" }).getAttribute("href")).toBe("/compendium/magic-items/srd/weapon-1");
  const base = panel().getByRole("combobox", { name: "Base item" });
  expect(await optionNames(base)).toContain("Club");
  await pickOption(base, "Club");
  fireEvent.click(panel().getByRole("button", { name: "Add to the inventory" }));
  expect(await screen.findByText("Club +1 added.")).toBeTruthy();
  expect(storedItems(current, "magic-weapons").map((item) => item.key)).toContain("club-1");
  expect(panel().getByText("In the inventory: 1")).toBeTruthy();
});

test("a homebrew weapon or armor shows the weight of its picked base item, as the Inventory does", async () => {
  const { loadMagicItems, removeMagicItem } = useHomebrew.getState();
  await loadMagicItems([
    magicItem("Twin Edge", "weapon", subtypes("longsword", "greataxe")),
    magicItem("Frost Shield", "armor", subtypes("shield")),
    magicItem("Tide Ring", "ring"),
  ]);
  try {
    show(fighter());
    await openAdd(340);
    const weight = async () => (await panel().findByText("Weight")).closest("div")?.querySelector("dd")?.textContent;
    search("twin edge");
    fireEvent.click(list().getByRole("button", { name: /^Twin Edge/ }));
    const base = panel().getByRole("combobox", { name: "Base item" });
    await pickOption(base, "Longsword");
    expect(await weight()).toBe("3 lb.");
    await pickOption(base, "Greataxe");
    expect(await weight()).toBe("7 lb.");
    // One base item, which has its weight from the item data.
    search("frost shield");
    fireEvent.click(list().getByRole("button", { name: /^Frost Shield/ }));
    expect(await weight()).toBe("6 lb.");
    search("tide ring");
    fireEvent.click(list().getByRole("button", { name: /^Tide Ring/ }));
    expect(await weight()).toBe("—");
  } finally {
    for (const key of ["twin-edge", "frost-shield", "tide-ring"]) await removeMagicItem(key);
  }
});

test("an added magic armor is not equipped", async () => {
  show(fighter());
  await openAdd();
  search("armor, +1");
  fireEvent.click(list().getByRole("button", { name: /^Armor, \+1/ }));
  await pickOption(panel().getByRole("combobox", { name: "Base item" }), "Plate");
  fireEvent.click(panel().getByRole("button", { name: "Add to the inventory" }));
  expect(await screen.findByText("Plate +1 added.")).toBeTruthy();
  expect(storedItems(current, "magic-armor").find((item) => item.key === "plate-1")?.equipped).toBe(false);
});

test('the plus of "shrine water" as a custom item adds a custom Gear item with the quantity 1; Open shows it in the panel', async () => {
  show(fighter());
  await openAdd();
  search("shrine water");
  fireEvent.click(list().getByRole("button", { name: "Add shrine water" }));
  expect(await screen.findByText("shrine water added.")).toBeTruthy();
  expect(customNamed("shrine water")).toEqual([expect.objectContaining({ list: "custom-equipment", quantity: 1 })]);
  act(() => fireEvent.click(screen.getByRole("button", { name: "Open" })));
  await waitFor(() => expect(panel().getByRole("heading", { level: 3 }).textContent).toBe("shrine water"));
  expect(panel().getByText("Custom item, gear")).toBeTruthy();
});

test('"Shrine water" with a weight of one of 0.5 lb. and the quantity 3: "Custom item, gear", "0.5 lb. each", "1.5 lb. in all"', async () => {
  show(fighter());
  await openAdd();
  fireEvent.click(list().getByRole("button", { name: "A custom item" }));
  expect(panel().getByRole("heading", { name: "Custom item" })).toBeTruthy();
  // A blank name does not save, and the field lists the problem.
  fireEvent.click(panel().getByRole("button", { name: "Add to the inventory" }));
  expect(within(panel().getByRole("list", { name: "Problems: Name" })).getByText("Type a name for the item.")).toBeTruthy();
  expect(customNamed("Shrine water")).toEqual([]);
  fill("Name", "Shrine water");
  fireEvent.change(panel().getByRole("textbox", { name: "Quantity" }), { target: { value: "3" } });
  fill("Weight of one, lb.", "0.5");
  fireEvent.click(panel().getByRole("button", { name: "Add to the inventory" }));
  expect(await screen.findByText("Shrine water added.")).toBeTruthy();
  act(() => fireEvent.click(screen.getByRole("button", { name: "Open" })));
  await waitFor(() => expect(panel().getByText("Custom item, gear")).toBeTruthy());
  expect(panel().getByText("0.5 lb. each")).toBeTruthy();
  expect(panel().getByText("1.5 lb. in all")).toBeTruthy();
});

test('Edit opens "Change Shrine water" with the values; a type change to Treasure keeps the id and the notes', async () => {
  const e = engine();
  const added = addCustom(e, fighter(), { name: "Shrine water", type: "gear", quantity: 3, weight: 0.5, cost: 2, notes: "From the shrine." });
  show(added.entity);
  fireEvent.click(screen.getByRole("button", { name: "Inventory" }));
  fireEvent.click(dialog().getByRole("button", { name: /^Shrine water ×3/ }));
  fireEvent.click(panel().getByRole("button", { name: "Edit" }));
  expect(panel().getByRole("heading", { name: "Change Shrine water" })).toBeTruthy();
  expect(panel().getByRole<HTMLInputElement>("textbox", { name: "Name" }).value).toBe("Shrine water");
  expect(panel().getByRole<HTMLInputElement>("textbox", { name: "Quantity" }).value).toBe("3");
  expect(panel().getByRole<HTMLInputElement>("textbox", { name: "Weight of one, lb." }).value).toBe("0.5");
  expect(panel().getByRole<HTMLInputElement>("textbox", { name: "Cost, gp" }).value).toBe("2");
  expect(panel().getByRole<HTMLTextAreaElement>("textbox", { name: "Notes" }).value).toBe("From the shrine.");
  expect(panel().getByRole("radio", { name: "Gear" })).toBeChecked();
  fireEvent.click(panel().getByRole("radio", { name: "Treasure" }));
  fireEvent.click(panel().getByRole("button", { name: "Save" }));
  await waitFor(() => expect(panel().getByText("Custom item, treasure")).toBeTruthy());
  expect(customNamed("Shrine water")).toEqual([expect.objectContaining({ list: "custom-treasure", id: added.identity.slice("custom/".length) })]);
  expect(itemFacts(current, added.identity).notes).toBe("From the shrine.");
});

test("a custom item that the old app saved stays in the panel after its first write", async () => {
  const old = engine().setValue(fighter(), "custom-equipment", [{ "~:orcpub.dnd.e5.character.equipment/name": "Lucky coin" }]) as StrictEntity;
  show(old);
  fireEvent.click(screen.getByRole("button", { name: "Inventory" }));
  fireEvent.click(dialog().getByRole("button", { name: /^Lucky coin/ }));
  const notes = panel().getByRole("textbox", { name: "Notes" });
  fireEvent.focus(notes);
  fireEvent.change(notes, { target: { value: "From the river." } });
  fireEvent.blur(notes);
  await waitFor(() => expect(customItems(current, "custom-equipment")[0]?.id).toBeTruthy());
  expect(panel().getByRole("heading", { level: 3 }).textContent).toBe("Lucky coin");
  expect(itemFacts(current, customIdentity(customItems(current, "custom-equipment")[0]!.id!)).notes).toBe("From the river.");
});

test("a left out homebrew Wand of Embers is in Magic items with a muted name, the tag Left out, and the note", () => {
  // As a saved character keeps a homebrew wand after the user turned its pack off.
  const entity = fighter() as Record<string, { "~:orcpub.entity.strict/key": string; "~:orcpub.entity.strict/options": object[] }[]>;
  entity["~:orcpub.entity.strict/selections"]
    .find((selection) => selection["~:orcpub.entity.strict/key"] === "~:other-magic-items")
    ?.["~:orcpub.entity.strict/options"].push({ "~:orcpub.entity.strict/key": "~:wand-of-embers" });
  show(entity);
  fireEvent.click(screen.getByRole("button", { name: "Inventory" }));
  const row = within(dialog().getByRole("group", { name: "Magic items" })).getByRole("button", { name: "Wand Of Embers, Left out" });
  expect(row.querySelector(".text-ink-muted")?.textContent).toBe("Wand Of Embers");
  fireEvent.click(row);
  expect(panel().getByText("The homebrew item of this entry is off or deleted. The character keeps the quantity and the notes.")).toBeTruthy();
  expect(panel().queryByRole("checkbox")).toBeNull();
  expect(panel().queryByRole("link")).toBeNull();
});
