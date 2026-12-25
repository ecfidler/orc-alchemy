// Tests of the interactivity of an item in the item panel (ORC-560, docs/design/inventory.md "The item data",
// "Consumable", "The count", "The uses in the panel" and "The uses form"): the count with its cost buttons, the Use
// button of a consumable item, and the uses form, each as one sheet change, as the sheet page does.
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { expect, test } from "vitest";
import { magicItem } from "../compendium/test-magic-items.ts";
import type { SavedCharacter } from "../engine/character-2014.ts";
import { engine2014 } from "../engine/engine-2014.ts";
import { withSpent } from "../engine/test-play.ts";
import { withHomebrewUses } from "../items/homebrew-uses.ts";
import { current, dialog, fighter, inventoryTestHooks, panel, showPage, withCustomItem, withFacts, withItem, withQuantity } from "./test-inventory.tsx";

inventoryTestHooks();

const STAFF = "magic-weapons/staff-of-fire";
const staffCount = `item/${STAFF}`;

/** Opens the popup and shows the item of the row with the name in the panel. */
function openItem(name: string) {
  if (!screen.queryByRole("dialog", { name: "Inventory" })) fireEvent.click(screen.getByRole("button", { name: "Inventory" }));
  fireEvent.click(dialog().getByRole("button", { name: new RegExp(`^${name}( ×\\d+)?(,|$)`) }));
}

/** The character with `n` of an item of a list. */
const withMany = (character: SavedCharacter, list: string, key: string, n: number) => withQuantity(withItem(character, list, key), `${list}/${key}`, n);
const factsOf = (identity: string) => engine2014().itemFactsOf(current().entity, identity);

/** The character with a Staff of Fire, `spent` of its charges spent. */
const withStaff = (spent = 0) => {
  const entity = withItem(fighter(), "magic-weapons", "staff-of-fire");
  return spent > 0 ? withSpent(entity, [staffCount, spent]) : entity;
};

/** The text of the quantity field of the panel; undefined while the uses form is open. */
const quantity = () => (document.querySelector("[data-pane=item] dl") ? panel().getByRole<HTMLInputElement>("textbox", { name: "Quantity" }).value : undefined);

/** The count of a pool in the panel: "Charges, 10 of 10 charges left". */
const pool = (left: number, max: number) => panel().getByRole("button", { name: `Charges, ${left} of ${max} charges left` });

test("when a character adds a Staff of Fire, its count is 10 charges, its tag is Dawn (1d6 + 4), and it has three options with their costs", () => {
  showPage(withStaff());
  openItem("Staff of Fire");
  expect(pool(10, 10)).toBeTruthy();
  const count = panel().getByRole("group", { name: "Charges" });
  // The unit shows under the number, in small capitals by its style: "CHARGES".
  expect(count.querySelector(".ui-use-bubble-unit")?.textContent).toBe("charges");
  // The tag shows in capitals by its style: "DAWN (1D6 + 4)".
  expect(count.textContent).toContain("Dawn (1d6 + 4)");
  expect(panel().getByRole("button", { name: "Burning Hands: spend 1 charge, 10 left" })).toBeTruthy();
  expect(panel().getByRole("button", { name: "Fireball: spend 3 charges, 10 left" })).toBeTruthy();
  expect(panel().getByRole("button", { name: "Wall of Fire: spend 4 charges, 10 left" })).toBeTruthy();
});

test("given a Staff of Fire with 4 charges left, the Fireball button spends 3: 1 charge is left and the toast says so", async () => {
  showPage(withStaff(6));
  openItem("Staff of Fire");
  fireEvent.click(panel().getByRole("button", { name: "Fireball: spend 3 charges, 4 left" }));
  await waitFor(() => expect(pool(1, 10)).toBeTruthy());
  expect(current().play.spent?.[staffCount]).toBe(9);
  expect(screen.getByText("Staff of Fire: Fireball: 3 charges spent, 1 left.")).toBeTruthy();
});

test("given a Staff of Fire with 2 charges left, the Fireball button is disabled and keeps its place", () => {
  showPage(withStaff(8));
  openItem("Staff of Fire");
  const fireball = panel().getByRole("button", { name: "Fireball: spend 3 charges, 2 left" });
  expect(fireball.getAttribute("aria-disabled") ?? fireball.getAttribute("disabled")).not.toBeNull();
  expect(panel().getByRole("button", { name: "Burning Hands: spend 1 charge, 2 left" }).hasAttribute("disabled")).toBe(false);
});

test("the minus of the pool spends one charge, and the plus gives it back", async () => {
  showPage(withStaff());
  openItem("Staff of Fire");
  fireEvent.click(panel().getByRole("button", { name: "Spend 1 Charges" }));
  await waitFor(() => expect(pool(9, 10)).toBeTruthy());
  fireEvent.click(panel().getByRole("button", { name: "Regain 1 Charges" }));
  await waitFor(() => expect(pool(10, 10)).toBeTruthy());
  expect(current().play.spent?.[staffCount]).toBeUndefined();
});

test("given two Wands of Magic Missiles, they show one count of 14 charges", () => {
  showPage(withMany(fighter(), "other-magic-items", "wand-of-magic-missiles", 2));
  openItem("Wand of Magic Missiles");
  expect(pool(14, 14)).toBeTruthy();
});

test("given 3 Potions of Healing, Use takes 1: the quantity is 2 and the toast says so; Undo gives 3 again", async () => {
  showPage(withMany(fighter(), "other-magic-items", "potion-of-healing", 3));
  openItem("Potion of Healing");
  // A consumable item has no count.
  expect(panel().queryByRole("group", { name: "Uses" })).toBeNull();
  fireEvent.click(panel().getByRole("button", { name: "Use Potion of Healing" }));
  await waitFor(() => expect(quantity()).toBe("2"));
  expect(screen.getByText("Potion of Healing: 1 used, 2 left.")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Undo" }));
  await waitFor(() => expect(quantity()).toBe("3"));
});

test("given a Potion of healing in Gear and one in Magic items, Use of the magic potion does not change the quantity of the gear potion", async () => {
  const entity = withMany(withMany(fighter(), "equipment", "potion-of-healing", 2), "other-magic-items", "potion-of-healing", 3);
  const { container } = showPage(entity);
  const quantityOf = (identity: string) => container.querySelector(`[data-equipment-line="${identity}"]`)?.textContent;
  const gear = quantityOf("equipment/potion-of-healing");
  expect(gear).toContain("×2");
  const line = container.querySelector<HTMLElement>('[data-equipment-line="other-magic-items/potion-of-healing"]')!;
  fireEvent.click(within(line).getByRole("button", { name: /^Use / }));
  await waitFor(() => expect(quantityOf("other-magic-items/potion-of-healing")).toContain("×2"));
  expect(quantityOf("equipment/potion-of-healing")).toBe(gear);
});

test("given a quantity of 0, the row stays and the Use button is disabled", () => {
  showPage(withMany(fighter(), "other-magic-items", "potion-of-healing", 0));
  openItem("Potion of Healing");
  const use = panel().getByRole("button", { name: "Use Potion of Healing" });
  expect(use.getAttribute("aria-disabled") ?? use.getAttribute("disabled")).not.toBeNull();
});

/** Types a text in a field of the uses form. */
const type = (name: string, text: string) => fireEvent.change(panel().getByRole("textbox", { name }), { target: { value: text } });

test("when the user sets the Staff of Fire to 12 charges and saves, the count shows 12 and the toast says the interactivity is set by hand", async () => {
  showPage(withStaff());
  openItem("Staff of Fire");
  fireEvent.click(panel().getByRole("button", { name: "Change interactivity" }));
  const form = panel().getByRole("form", { name: "Change interactivity" });
  // The form opens with the uses of the item, in place of the quantity and the count.
  expect(within(form).getByRole<HTMLInputElement>("textbox", { name: "Uses" }).value).toBe("10");
  expect(within(form).getByRole<HTMLInputElement>("textbox", { name: "Roll" }).value).toBe("1d6 + 4");
  expect(within(form).getByRole<HTMLInputElement>("textbox", { name: "Name, option 2" }).value).toBe("Fireball");
  expect(quantity()).toBeUndefined();
  type("Uses", "12");
  fireEvent.click(within(form).getByRole("button", { name: "Save" }));
  await waitFor(() => expect(pool(12, 12)).toBeTruthy());
  expect(screen.getByText("Staff of Fire: the interactivity is set by hand.")).toBeTruthy();
  expect(factsOf(STAFF).uses?.amount).toBe(12);
  expect(factsOf(STAFF).uses?.options).toHaveLength(3);
});

test("a focus that is on another element when the uses form closes stays there, and a later render does not move it", async () => {
  showPage(withStaff());
  openItem("Staff of Fire");
  const link = () => panel().getByRole("button", { name: "Change interactivity" });
  fireEvent.click(link());
  const search = dialog().getByRole("textbox", { name: "Search items" });
  search.focus();
  fireEvent.click(panel().getByRole("button", { name: "Cancel" }));
  expect(document.activeElement).toBe(search);
  search.blur();
  fireEvent.click(panel().getByRole("button", { name: "Spend 1 Charges" }));
  await waitFor(() => expect(pool(9, 10)).toBeTruthy());
  expect(document.activeElement).not.toBe(link());
  // With the focus in the form, it goes to the link.
  fireEvent.click(link());
  panel().getByRole("button", { name: "Cancel" }).focus();
  fireEvent.click(panel().getByRole("button", { name: "Cancel" }));
  expect(document.activeElement).toBe(link());
});

test("when the user clicks Back to the SRD interactivity, the count shows 10, and Undo gives the uses by hand back", async () => {
  showPage(withFacts(withStaff(), STAFF, { uses: { unit: "charge", amount: 12, recharge: "dawn" } }));
  openItem("Staff of Fire");
  expect(pool(12, 12)).toBeTruthy();
  fireEvent.click(panel().getByRole("button", { name: "Back to the SRD interactivity" }));
  await waitFor(() => expect(pool(10, 10)).toBeTruthy());
  expect(screen.getByText("Staff of Fire: back to the SRD interactivity.")).toBeTruthy();
  expect(panel().queryByRole("button", { name: "Back to the SRD interactivity" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Undo" }));
  await waitFor(() => expect(pool(12, 12)).toBeTruthy());
});

test("given a Lantern with no uses, Add interactivity opens the form with empty fields; Cancel closes it", () => {
  showPage(withItem(fighter(), "equipment", "lantern-hooded"));
  openItem("Lantern, hooded");
  fireEvent.click(panel().getByRole("button", { name: "Add interactivity" }));
  const form = panel().getByRole("form", { name: "Add interactivity" });
  expect(within(form).getByRole<HTMLInputElement>("textbox", { name: "Uses" }).value).toBe("");
  expect(within(form).queryByRole("textbox", { name: "Unit name" })).toBeNull();
  expect(within(form).getByRole("checkbox", { name: "Consumable" }).getAttribute("aria-checked")).toBe("false");
  expect(within(form).queryByRole("textbox", { name: "Name, option 1" })).toBeNull();
  fireEvent.click(within(form).getByRole("button", { name: "Cancel" }));
  expect(quantity()).toBe("1");
});

test("an empty Add interactivity form on a Lantern saves nothing by hand: the facts stay empty, and there is no back link", async () => {
  showPage(withItem(fighter(), "equipment", "lantern-hooded"));
  openItem("Lantern, hooded");
  fireEvent.click(panel().getByRole("button", { name: "Add interactivity" }));
  fireEvent.click(panel().getByRole("button", { name: "Save" }));
  await waitFor(() => expect(quantity()).toBe("1"));
  expect(factsOf("equipment/lantern-hooded")).toEqual({});
  expect(panel().queryByRole("button", { name: /^Back to/ })).toBeNull();
});

test("a save of the uses form and the back link with Undo change only the uses by hand: the notes stay", async () => {
  const notes = "Kept in the tower";
  const byHand = { unit: "charge", amount: 11, recharge: "dawn" as const, recover: "all" as const };
  showPage(withFacts(withStaff(), STAFF, { notes, uses: byHand }));
  openItem("Staff of Fire");
  fireEvent.click(panel().getByRole("button", { name: "Change interactivity" }));
  type("Uses", "12");
  fireEvent.click(panel().getByRole("button", { name: "Save" }));
  await waitFor(() => expect(pool(12, 12)).toBeTruthy());
  const saved = { notes, uses: { ...byHand, amount: 12 } };
  expect(factsOf(STAFF)).toEqual(saved);
  fireEvent.click(panel().getByRole("button", { name: "Back to the SRD interactivity" }));
  await waitFor(() => expect(pool(10, 10)).toBeTruthy());
  expect(factsOf(STAFF)).toEqual({ notes });
  fireEvent.click(screen.getByRole("button", { name: "Undo" }));
  await waitFor(() => expect(pool(12, 12)).toBeTruthy());
  expect(factsOf(STAFF)).toEqual(saved);
});

test("a field with a problem does not save, and lists its problem", () => {
  showPage(withItem(fighter(), "equipment", "lantern-hooded"));
  openItem("Lantern, hooded");
  const { entity } = current();
  fireEvent.click(panel().getByRole("button", { name: "Add interactivity" }));
  type("Uses", "-2");
  fireEvent.click(panel().getByRole("button", { name: "Save" }));
  expect(panel().getByText("Type a number of 0 or more.")).toBeTruthy();
  expect(current().entity).toBe(entity);
});

test("an empty form on the Staff of Fire saves no uses by hand: the item has no count, and the link adds interactivity", async () => {
  showPage(withStaff());
  openItem("Staff of Fire");
  fireEvent.click(panel().getByRole("button", { name: "Change interactivity" }));
  type("Uses", "");
  for (const n of [3, 2, 1]) fireEvent.click(panel().getByRole("button", { name: `Remove option ${n}` }));
  fireEvent.click(panel().getByRole("button", { name: "Save" }));
  await waitFor(() => expect(panel().getByRole("button", { name: "Add interactivity" })).toBeTruthy());
  expect(panel().queryByRole("group", { name: "Charges" })).toBeNull();
  expect(panel().getByRole("button", { name: "Back to the SRD interactivity" })).toBeTruthy();
});

test("the form of a custom item has the uses fields: a save writes the uses and Consumable into its facts", async () => {
  const added = withCustomItem(fighter(), { name: "Shrine water", type: "gear", quantity: 3 });
  showPage(added.character);
  openItem("Shrine water");
  fireEvent.click(panel().getByRole("button", { name: "Edit" }));
  type("Uses", "2");
  type("Unit name", "sip");
  fireEvent.click(panel().getByRole("checkbox", { name: "Consumable" }));
  fireEvent.click(panel().getByRole("button", { name: "Save" }));
  await waitFor(() => expect(panel().getByText("Custom item, gear")).toBeTruthy());
  expect(factsOf(added.identity)).toMatchObject({ uses: { amount: 2, unit: "sip" }, consumable: true });
  // A consumable item has a Use button and no count.
  expect(panel().getByRole("button", { name: "Use Shrine water" })).toBeTruthy();
});

test("a custom item with uses has Remove the interactivity, with Undo", async () => {
  const uses = { amount: 3, recharge: "long-rest" };
  showPage(withCustomItem(fighter(), { name: "Shrine water", type: "gear", quantity: 1, uses }).character);
  openItem("Shrine water");
  expect(panel().getByRole("group", { name: "Uses" })).toBeTruthy();
  expect(panel().queryByRole("button", { name: /^Back to/ })).toBeNull();
  fireEvent.click(panel().getByRole("button", { name: "Remove the interactivity" }));
  await waitFor(() => expect(panel().queryByRole("group", { name: "Uses" })).toBeNull());
  expect(screen.getByText("Shrine water: the interactivity is removed.")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Undo" }));
  await waitFor(() => expect(panel().getByRole("group", { name: "Uses" })).toBeTruthy());
});

test("a homebrew wand with 7 charges at dawn shows its count in the Equipment box and in the Items tab, and has a way back to the homebrew interactivity (ORC-568)", async () => {
  const wand = withHomebrewUses(magicItem("Wand of Embers", "wand"), { unit: "charge", amount: 7, recharge: "dawn", recover: "all" }, false);
  const entity = withItem(fighter(), "other-magic-items", "wand-of-embers", false, { homebrew: undefined, magicItems: [wand] });
  showPage(entity, { magicItems: [wand] });
  const line = () => within(document.querySelector<HTMLElement>('[data-equipment-line="other-magic-items/wand-of-embers"]')!);
  expect(line().getByRole("button", { name: /7 of 7 charges left/ })).toBeTruthy();
  fireEvent.click(screen.getByRole("tab", { name: "Items" }));
  const tab = within(screen.getByRole("group", { name: "Features & traits" })).getByRole("tabpanel");
  expect(tab.textContent).toContain("Wand of Embers");
  expect(within(tab).getByText("Dawn")).toBeTruthy();

  openItem("Wand of Embers");
  fireEvent.click(panel().getByRole("button", { name: "Change interactivity" }));
  type("Uses", "2");
  fireEvent.click(panel().getByRole("button", { name: "Save" }));
  // The open popup hides the box from the roles.
  await waitFor(() => expect(factsOf("other-magic-items/wand-of-embers").uses).toMatchObject({ amount: 2 }));
  fireEvent.click(panel().getByRole("button", { name: "Back to the homebrew interactivity" }));
  await waitFor(() => expect(line().getByRole("button", { name: /7 of 7 charges left/, hidden: true })).toBeTruthy());
  expect(factsOf("other-magic-items/wand-of-embers")).toEqual({});

  // An emptied form takes the uses of the record away for this character.
  fireEvent.click(panel().getByRole("button", { name: "Change interactivity" }));
  type("Uses", "");
  fireEvent.click(panel().getByRole("button", { name: "Save" }));
  await waitFor(() => expect(factsOf("other-magic-items/wand-of-embers").uses).toEqual({ recharge: "none" }));
  expect(line().queryByRole("button", { name: /charges left/, hidden: true })).toBeNull();
});
