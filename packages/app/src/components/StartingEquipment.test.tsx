// The starting equipment picks on the Equipment step (ORC-506, ORC-565, docs/design/character-builder.md "The starting
// equipment"): the control of a pick, the change of a pick with the question when the item of the old pick has a change from the Inventory, and the mark
// "Removed" of a pick whose item the Inventory does not have.
import "fake-indexeddb/auto";
import { answerConfirmDialog, notBusy } from "@orc-alchemy/ui/testing";
import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, expect, test } from "vitest";
import { evaluationOf } from "../engine/character-2014.ts";
import { loadEngine } from "../engine/engine.ts";
import { type Entity2014, engine2014 } from "../engine/engine-2014.ts";
import { buildCharacter } from "../engine/test-characters.ts";
import { useCharacter } from "../state/character.ts";
import { itemPanel, itemRows, openEquipment, pickItem, typeQuantity } from "./test-builder-inventory.tsx";
import { changed, inventoryFor } from "./test-inventory.tsx";

beforeAll(() => loadEngine());
afterEach(cleanup);

const MACE = "weapons/mace";
const entity = () => useCharacter.getState().entity!;
const region = (name: string) => within(screen.getByRole("region", { name: new RegExp(`^${name}`) }));
const card = (name: string) => region("Cleric Weapon").getByRole("button", { name });
/** A first class with these picks. A Dwarf has the proficiency that the Warhammer needs. */
const character = (classKey: string, ...picks: [path: string[], key: string][]) =>
  buildCharacter([[classKey, 1]], [[["race"], "dwarf"], ...picks.map(([path, key]): [string[], string] => [["class", classKey, ...path], key])]);
const factsOf = (identity: string) => engine2014().itemFactsOf(entity(), identity);
const setMaces = (n: number) => (now: Entity2014) => engine2014().setInventoryQuantity(now, evaluationOf(now).built.inventory, MACE, n);
const clericWithMace = () => character("cleric", [["starting-equipment-cleric-weapon"], "mace"]);

test("a starting equipment selection has the control of its rule: option cards to 6 options, then a Choose button (ORC-352)", async () => {
  await openEquipment(character("barbarian"));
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
});

test("a Mace with quantity 2: Warhammer asks with Cancel solid and in focus; Cancel keeps the Mace, and Change drops its quantity", async () => {
  await openEquipment(clericWithMace());
  pickItem("Mace");
  await typeQuantity("2");
  card("Warhammer").focus();
  fireEvent.click(card("Warhammer"));
  const dialog = await screen.findByRole("alertdialog", { name: "Change Weapon to Warhammer?" });
  expect(within(dialog).getByText("These changes will be lost:")).toBeTruthy();
  expect(within(dialog).getByRole("term").textContent).toBe("Mace");
  expect(within(dialog).getByRole("definition").textContent).toBe("Quantity 2");
  expect(
    within(dialog)
      .getAllByRole("button")
      .map((button) => [button.textContent, button.dataset.variant]),
  ).toEqual([
    ["Cancel", "solid"],
    ["Change", "ghost"],
  ]);
  await waitFor(() => expect(document.activeElement?.textContent).toBe("Cancel"));
  await answerConfirmDialog("Cancel");
  expect(itemRows()).toContain("Mace ×2");
  expect(card("Mace")).toHaveAttribute("aria-pressed", "true");

  fireEvent.click(card("Warhammer"));
  await answerConfirmDialog("Change");
  await waitFor(() => expect(card("Warhammer")).toHaveAttribute("aria-pressed", "true"));
  expect(itemRows()).toContain("Warhammer");
  // The Warhammer has no change, so the Mace comes back with no question, and with quantity 1.
  fireEvent.click(card("Mace"));
  await notBusy();
  expect(screen.queryByRole("alertdialog")).toBeNull();
  expect(itemRows()).toContain("Mace");
}, 20_000);

test("while the question is open, another change of the item is not lost: the pick does not change", async () => {
  await openEquipment(changed(clericWithMace(), setMaces(2)));
  fireEvent.click(card("Warhammer"));
  await screen.findByRole("alertdialog");
  act(() => useCharacter.getState().update(setMaces(7)));
  await answerConfirmDialog("Change");
  expect(card("Mace")).toHaveAttribute("aria-pressed", "true");
  expect(inventoryFor({ entity: entity(), play: useCharacter.getState().play! }).items.find((item) => item.identity === MACE)?.quantity).toBe(7);
});

test("the card of a removed item has the mark Removed as its description; its line is there before, and it goes with Undo", async () => {
  await openEquipment(clericWithMace());
  const line = () => card("Mace").querySelector("[data-reason]")!;
  expect(line()).not.toBeNull();
  expect(card("Mace")).not.toHaveAttribute("aria-describedby");
  pickItem("Mace");
  fireEvent.click(itemPanel().getByRole("button", { name: "Remove" }));
  await waitFor(() => expect(card("Mace")).toHaveAccessibleDescription("Removed"));
  expect(line().textContent).toBe("Removed");
  expect(card("Warhammer")).not.toHaveAttribute("aria-describedby");
  fireEvent.click(screen.getByRole("button", { name: "Undo" }));
  await waitFor(() => expect(line().textContent).toBe(""));
});

test("a pick made from a list has the mark after its Change button", async () => {
  const outer = "starting-equipment-additional-weapon";
  await openEquipment(character("cleric", [[outer], "simple-weapon"], [[outer, "simple-weapon", "starting-equipment-simple-weapon"], "club"]));
  pickItem("Club");
  await typeQuantity("0");
  const change = region("Simple Weapon").getByRole("button", { name: /^Change/ });
  await waitFor(() => expect(change).toHaveAccessibleDescription("Removed"));
  expect(region("Additional Weapon").getByRole("button", { name: "Simple Weapon" })).not.toHaveAttribute("aria-describedby");
});

test("the two weapons of a Ranger: a line names the removed one, and its X asks", async () => {
  const outer = "starting-equipment-melee-weapon";
  const path = [outer, "simple-melee-weapon", "starting-equipment-simple-melee-weapon"];
  await openEquipment(character("ranger", [[outer], "simple-melee-weapon"], [path, "club"], [path, "mace"]));
  pickItem("Mace");
  await typeQuantity("0");
  const weapons = region("Simple Melee Weapon");
  await waitFor(() => expect(weapons.getByText("Removed: Mace")).toBeTruthy());
  fireEvent.click(weapons.getByRole("button", { name: "Remove Mace" }));
  expect(await answerConfirmDialog("Remove")).toBe("Remove Mace?");
  await waitFor(() => expect(weapons.queryByRole("button", { name: "Remove Mace" })).toBeNull());
  await waitFor(() => expect(document.activeElement).toBe(weapons.getByRole("button", { name: "Add: Simple Melee Weapon" })));
  expect(factsOf(MACE)).toEqual({});
});

test("a change of a pick hides the toast of a removed item, so that its Undo cannot write the old facts back", async () => {
  await openEquipment(character("cleric", [["starting-equipment-armor"], "leather"]));
  pickItem("Leather");
  await typeQuantity("2");
  fireEvent.click(itemPanel().getByRole("button", { name: "Remove" }));
  expect(screen.getByRole("button", { name: "Undo" })).toBeTruthy();
  const armor = region("Armor");
  fireEvent.click(armor.getByRole("button", { name: "Scale mail" }));
  await screen.findByRole("alertdialog", { name: "Change Armor to Scale mail?" });
  // Cancel changes nothing, so the Undo stays.
  await answerConfirmDialog("Cancel");
  expect(screen.getByRole("button", { name: "Undo" })).toBeTruthy();
  fireEvent.click(armor.getByRole("button", { name: "Scale mail" }));
  await answerConfirmDialog("Change");
  await waitFor(() => expect(armor.getByRole("button", { name: "Scale mail" })).toHaveAttribute("aria-pressed", "true"));
  await waitFor(() => expect(screen.queryByRole("button", { name: "Undo" })).toBeNull());
  expect(factsOf("armor/leather")).toEqual({});
});

test("a change of a pick with no question hides the toast too", async () => {
  await openEquipment(clericWithMace());
  pickItem("Shield");
  fireEvent.click(itemPanel().getByRole("button", { name: "Remove" }));
  expect(screen.getByRole("button", { name: "Undo" })).toBeTruthy();
  fireEvent.click(card("Warhammer"));
  await waitFor(() => expect(card("Warhammer")).toHaveAttribute("aria-pressed", "true"));
  await waitFor(() => expect(screen.queryByRole("button", { name: "Undo" })).toBeNull());
});
