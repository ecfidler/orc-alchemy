import "fake-indexeddb/auto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { notBusy, pickFromPicker, pickOption } from "@orc-alchemy/ui/testing";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, expect, test } from "vitest";
import { engine, loadEngine, type StrictEntity } from "../engine/engine.ts";
import { attunedItems, customItems } from "../engine/equipment.ts";
import { addFirstClass, newCharacter } from "../engine/new-character.ts";
import { toSheet } from "../engine/sheet.ts";
import { useCharacter } from "../state/character.ts";
import { useHomebrew } from "../state/homebrew.ts";
import { Builder } from "./Builder.tsx";

const charactersDir = join(import.meta.dirname, "../../../../fixtures/characters");

/** fighter-20 without its armor, magic items, hands and attunement: as it is before the Equipment step. */
function unequippedFighter20(): StrictEntity {
  const strict = JSON.parse(readFileSync(join(charactersDir, "fighter-20.strict.json"), "utf8"));
  const lists = ["~:armor", "~:magic-weapons", "~:other-magic-items"];
  strict["~:orcpub.entity.strict/selections"] = strict["~:orcpub.entity.strict/selections"].filter(
    (s: Record<string, string>) => !lists.includes(s["~:orcpub.entity.strict/key"]),
  );
  for (const key of ["worn-armor", "wielded-shield", "main-hand-weapon", "attuned-magic-items"]) {
    delete strict["~:orcpub.entity.strict/values"][`~:orcpub.dnd.e5.character/${key}`];
  }
  return strict;
}

beforeAll(() => loadEngine());
afterEach(cleanup);

/** Opens the entity in the builder, on the Equipment step. */
function open(entity: StrictEntity) {
  useCharacter.getState().load("equipment", entity);
  render(<Builder />);
  fireEvent.click(within(screen.getByRole("navigation", { name: "Steps" })).getByRole("button", { name: /^Equipment/ }));
}

const entity = () => useCharacter.getState().entity!;
const sheet = () => toSheet(engine().evaluate(entity()).built, entity());
const region = (name: string) => within(screen.getByRole("region", { name: new RegExp(`^${name}`) }));
// Each control here has an aria-label, and a direct query is faster than getByLabelText on a page of many tables.
const labelled = (label: string) => document.querySelector<HTMLElement>(`[aria-label="${label}"]`)!;
const type = (label: string, value: string) => fireEvent.change(labelled(label), { target: { value } });
const choose = (label: string, name: string) => pickOption(labelled(label), name);
const addItems = () => screen.getByRole("button", { name: /^Add items/ });
/** Adds the items with the one "Add items" list modal of the step (ORC-373). */
const add = (...names: string[]) => pickFromPicker(addItems(), names);

test("a starting equipment selection has the control of its rule: option cards to 6 options, then a Choose button (ORC-352)", async () => {
  open(engine().emptyCharacter());
  // The barbarian's martial weapon: 3 options, so option cards, with the left mark. The heading leaves out "Starting
  // Equipment", which the group heading says (ORC-506).
  const group = screen.getByRole("group", { name: "Starting equipment" });
  expect(
    within(group)
      .getAllByRole("heading", { level: 3 })
      .map((h) => h.textContent),
  ).toEqual(["Starting equipment"]);
  const weapon = region("Martial Weapon");
  expect(weapon.getByRole("heading", { level: 4 }).textContent).toBe("Martial Weapon,Choose 1");
  expect(weapon.getAllByRole("button").map((b) => b.textContent)).toEqual(["Any Martial Weapon", "Greataxe", "None"]);
  fireEvent.click(weapon.getByRole("button", { name: "Any Martial Weapon" }));
  await notBusy();
  // The pick opens a flat section below it: one pick of more than 6 options, a Choose button.
  const any = screen.getAllByRole("region", { name: /^Martial Weapon/ })[1];
  expect(
    within(any)
      .getByRole("button", { name: /^Choose / })
      .getAttribute("aria-haspopup"),
  ).toBe("dialog");
  // The inventory lists do not change: they have no mark.
  expect(region("Armor").getByRole("heading").textContent).toBe("Armor");
});

test("fighter-20 equipped through the Equipment step has its AC, hit points and attacks", async () => {
  open(unequippedFighter20());
  expect(sheet().armorClass).toBe(18);
  await add("Plate", "Longsword +1", "Amulet of Health");
  expect(labelled("Carried: Plate")).toBeChecked();
  await choose("Worn armor", "Plate");
  await choose("Wielded shield", "Shield");
  await choose("Main hand", "Longsword +1");
  // A longsword +1 is not a dual-wield weapon, so the off hand is not offered.
  expect(document.querySelector('[aria-label="Off hand"]')).toBeNull();
  fireEvent.click(labelled("Attuned: Amulet of Health"));

  const built = engine().evaluate(entity()).built;
  expect(built["worn-armor"]).toBe("plate");
  expect(built["main-hand-weapon"]).toBe("longsword-1");
  expect(built["off-hand-weapon"]).toBe("none");
  expect(built["attuned-magic-items"]).toEqual(["amulet-of-health"]);
  expect(sheet().armorClass).toBe(20);
  expect(sheet().maxHitPoints).toBe(204);
  expect(sheet().weaponAttacks.find((w) => w.key === "longsword-1")).toMatchObject({ attackBonus: 12, damageModifier: 6 });

  // Quantity and Remove.
  type("Quantity: Plate", "2");
  expect(engine().evaluate(entity()).built.armor!.plate["orcpub.dnd.e5.character.equipment/quantity"]).toBe(2);
  fireEvent.click(labelled("Remove Plate"));
  expect(engine().evaluate(entity()).built.armor!.plate).toBeUndefined();
  // Each change is an engine mutation and a render of the step, which jsdom is slow at.
}, 20_000);

test("one Add items modal has a group for each inventory list and a search; a pick goes to its own list and leaves the modal (ORC-373)", async () => {
  open(engine().emptyCharacter());
  // The lists have no add control of their own.
  expect(screen.getAllByRole("button", { name: /^Add items/ })).toHaveLength(1);
  expect(document.querySelector('[aria-label^="Add an item"]')).toBeNull();
  fireEvent.click(addItems());
  const dialog = within(await screen.findByRole("dialog", { name: "Add items" }));
  const groups = () =>
    dialog
      .getAllByRole("list")
      .map((list) => list.getAttribute("aria-labelledby") && document.getElementById(list.getAttribute("aria-labelledby")!)!.textContent);
  // In the order of the lists on the step.
  // The page is inert under the modal, so the headings are found in the DOM, not by role.
  const lists = [...document.querySelectorAll("section h3")].map((h) => h.textContent);
  expect(groups()).toEqual(["Armor", "Equipment", "Magic Armor", "Magic Weapons", "Other Magic Items", "Treasure", "Weapons"]);
  expect(lists.filter((name) => groups().includes(name!))).toEqual(groups());
  // The search filters the rows of all the groups.
  fireEvent.change(dialog.getByRole("searchbox"), { target: { value: "Longsword" } });
  expect(groups()).toEqual(["Magic Weapons", "Weapons"]);
  fireEvent.click(within(dialog.getAllByRole("list")[1]).getByRole("button", { name: "Longsword" }));
  // The row is busy while its pick is on its way, then it leaves the modal, which stays open.
  expect(within(dialog.getAllByRole("list")[1]).getByRole("button", { name: "Longsword" })).toHaveAttribute("aria-busy", "true");
  await notBusy();
  // Longsword was the one row of Weapons, so the group goes too.
  expect(groups()).toEqual(["Magic Weapons"]);
  expect(dialog.getByRole("status").textContent).toBe("1 item added");
  fireEvent.click(dialog.getByRole("button", { name: "Done" }));
  expect(region("Weapons").getByText("Longsword")).toBeTruthy();
  expect(region("Magic Weapons").queryByText("Longsword")).toBeNull();
}, 20_000);

test("a custom item is added, renamed, counted and removed", () => {
  open(engine().emptyCharacter());
  const treasure = region("Treasure");
  fireEvent.click(treasure.getByRole("button", { name: "Add custom item" }));
  fireEvent.change(treasure.getByLabelText("Custom item 1 name"), { target: { value: "Ruby" } });
  fireEvent.change(treasure.getByLabelText("Quantity: Ruby"), { target: { value: "3" } });
  fireEvent.click(treasure.getByRole("checkbox", { name: "Carried: Ruby" }));
  // The item has an id (ORC-551), and each change writes by it.
  expect(customItems(entity(), "custom-treasure")).toEqual([
    { id: expect.stringMatching(/^[a-z0-9]{8}$/), name: "Ruby", quantity: 3, equipped: false, starting: false },
  ]);
  // The custom item is a row of the table, with its name field in the Name cell and no weight (ORC-374).
  const row = treasure.getAllByRole("row")[1];
  expect([...row.children].map((cell) => cell.textContent)).toEqual(["", "", "—", "", ""]);
  expect(within(row).getByRole("textbox", { name: "Custom item 1 name" })).toHaveValue("Ruby");
  fireEvent.click(treasure.getByRole("button", { name: "Remove Ruby" }));
  expect(customItems(entity(), "custom-treasure")).toEqual([]);
});

test("no more than 3 magic items are attuned at once", async () => {
  open(engine().emptyCharacter());
  // Removing an item that is not attuned does not store the attuned items.
  fireEvent.click(labelled("Remove Explorer's Pack"));
  expect(JSON.stringify(entity())).not.toContain("attuned-magic-items");
  await add("Amulet of Health", "Cloak of Protection", "Ring of Protection", "Bag of Holding");
  for (const name of ["Amulet of Health", "Cloak of Protection", "Ring of Protection"]) fireEvent.click(labelled(`Attuned: ${name}`));
  const bag = labelled("Attuned: Bag of Holding");
  expect(bag).toHaveAttribute("aria-disabled", "true");
  fireEvent.click(labelled("Attuned: Ring of Protection"));
  expect(bag).not.toHaveAttribute("aria-disabled", "true");
  // A removed item is no longer attuned, so it frees its place.
  fireEvent.click(labelled("Attuned: Ring of Protection"));
  expect(labelled("Attuned: Bag of Holding")).toHaveAttribute("aria-disabled", "true");
  fireEvent.click(labelled("Remove Amulet of Health"));
  expect(attunedItems(entity())).toEqual(["cloak-of-protection", "ring-of-protection"]);
  expect(labelled("Attuned: Bag of Holding")).not.toHaveAttribute("aria-disabled", "true");
});

test("an imported magic item is offered, and wearing it changes the build", async () => {
  const edn = readFileSync(join(charactersDir, "../magic-items/custom-items.edn"), "utf8");
  await useHomebrew.getState().loadMagicItems(engine().readServerEdn(edn));
  try {
    open(unequippedFighter20());
    const built = () => engine().evaluate(entity(), useHomebrew.getState().content).built;
    const wis = built().abilities["orcpub.dnd.e5.character/wis"];
    await add("Circlet of the Hawk");
    fireEvent.click(labelled("Attuned: Circlet of the Hawk"));
    expect(built().abilities["orcpub.dnd.e5.character/wis"]).toBe(wis + 2);

    await add("Warden's Plate");
    await choose("Worn armor", "Warden's Plate");
    expect(built()["worn-armor"]).toBe("wardens-plate");
    // Plate is 18, and Warden's Plate adds 2.
    expect(toSheet(built(), entity()).armorClass).toBe(20);
  } finally {
    for (const { id } of useHomebrew.getState().magicItems) await useHomebrew.getState().removeMagicItem(id);
  }
}, 20_000);

/** The text of each cell of the inventory table of a list, row by row. */
const cells = (name: string) =>
  region(name)
    .getAllByRole("row")
    .map((row) => [...row.children].map((cell) => cell.textContent));

test("each inventory list is a table with its columns and its total weight; an empty list shows one line (ORC-374)", async () => {
  open(engine().emptyCharacter());
  // An empty list is one line: its name and "None yet." (ORC-506).
  expect(region("Magic Armor").getByText("None yet.")).toBeTruthy();
  expect(region("Magic Armor").queryByRole("table")).toBeNull();
  await add("Plate", "Arrow", "Amulet of Health");
  type("Quantity: Arrow", "20");
  // The weights load as their own chunk.
  await region("Armor").findAllByText("65 lb.");
  expect(cells("Armor")).toEqual([
    ["Carried", "Name", "Weight", "Quantity", "Remove"],
    ["", "Plate", "65 lb.", "", ""],
  ]);
  expect(region("Armor").getByRole("table").getAttribute("aria-labelledby")).toBe(region("Armor").getByRole("heading").id);
  // An arrow weighs 1 lb. for 20. A pack has the weight of its items (ORC-510).
  expect(cells("Equipment")).toEqual([
    ["Carried", "Name", "Weight", "Quantity", "Remove"],
    // The fixed starting equipment of the barbarian has the Starting tag (ORC-506).
    ["", "Explorer's PackStarting", "59 lb.", "", ""],
    ["", "Arrow", "0.05 lb.", "", ""],
  ]);
  expect(region("Equipment").getByText(/^Total weight:/).textContent).toBe("Total weight: 60 lb.");
  // A magic list has the Attuned column. With no known weight, the total is a dash.
  expect(cells("Other Magic Items")).toEqual([
    ["Carried", "Name", "Attuned", "Weight", "Quantity", "Remove"],
    ["", "Amulet of Health", "", "—", "", ""],
  ]);
  expect(region("Other Magic Items").getByText(/^Total weight:/).textContent).toBe("Total weight: —");
}, 20_000);

test("a starting equipment pick shows as a row of its table with the Starting tag, and the tables list what the sheet lists (ORC-506)", async () => {
  open(engine().emptyCharacter());
  expect(region("Weapons").queryByText("Greataxe")).toBeNull();
  fireEvent.click(region("Martial Weapon").getByRole("button", { name: "Greataxe" }));
  await notBusy();
  const row = region("Weapons")
    .getAllByRole("row")
    .find((r) => r.textContent?.includes("Greataxe"))!;
  expect(within(row).getByText("Starting")).toBeTruthy();
  // The pick changes the row: the row has no field, box or Remove button of its own.
  expect(within(row).getByRole("checkbox", { name: "Carried: Greataxe" }).getAttribute("aria-disabled")).toBe("true");
  expect(within(row).queryByRole("button", { name: "Remove Greataxe" })).toBeNull();
  expect(within(row).queryByRole("textbox")).toBeNull();
  // Each item that the sheet lists as a weapon is a row of the Weapons table.
  const names = region("Weapons")
    .getAllByRole("rowheader")
    .map((cell) => cell.textContent!.replace(/Starting$/, ""));
  expect(names.sort()).toEqual(
    sheet()
      .equipment.weapons.map((item) => item.name)
      .sort(),
  );
  // Another pick changes the row.
  fireEvent.click(region("Martial Weapon").getByRole("button", { name: "None" }));
  await notBusy();
  expect(region("Weapons").queryByText("Greataxe")).toBeNull();
}, 20_000);

test("a starting pack is one row of the Equipment table, with the weight of its items; the sheet lists its items (ORC-510)", async () => {
  const e = engine();
  open(addFirstClass(e, newCharacter(e), "cleric"));
  fireEvent.click(region("Equipment Pack").getByRole("button", { name: "Explorer's Pack" }));
  await notBusy();
  // The weights load as their own chunk.
  await region("Equipment$").findAllByText("59 lb.");
  const names = region("Equipment$")
    .getAllByRole("rowheader")
    .map((cell) => cell.textContent);
  expect(names).toContain("Explorer's PackStarting");
  expect(names.some((name) => /Bedroll|Backpack|Torch/.test(name ?? ""))).toBe(false);
  expect(sheet().equipment.other.map((item) => item.name)).toEqual(expect.arrayContaining(["Bedroll", "Backpack"]));
}, 20_000);
