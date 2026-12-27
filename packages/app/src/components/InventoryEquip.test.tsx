// Tests of Equip and Attune (ORC-557, docs/design/inventory.md "Equipped", "Attuned", "The header boxes", "The item
// panel", "Equip and Attune" and "Keyboard and screen reader"; sheet-interactivity.md "The Show AC for menu"): the
// checkbox of the item panel and the menu "Show AC for" change the sheet at once, as the sheet page does.
import { pickOption } from "@orc-alchemy/ui/testing";
import { act, fireEvent, screen, within } from "@testing-library/react";
import { expect, test } from "vitest";
import { engine2014 } from "../engine/engine-2014.ts";
import { changed, current, dialog, fighter, inventoryTestHooks, panel, showPage, withCustomItem, withItem, withWorn } from "./test-inventory.tsx";
import { withAcPick } from "./test-sheet.ts";

inventoryTestHooks();

const wornValues = () => current().entity.values;

/** Opens the popup and shows the item of the row with the name in the panel. */
function openItem(name: string) {
  if (!screen.queryByRole("dialog")) fireEvent.click(screen.getByRole("button", { name: "Inventory" }));
  fireEvent.click(dialog().getByRole("button", { name: new RegExp(`^${name.replace(/[()]/g, "\\$&")}( ×\\d+)?(,|$)`) }));
}
/** The names of the rows of a group of the list. */
const groupRows = (heading: string) => {
  const group = dialog()
    .queryAllByRole("group")
    .find((g) => g.querySelector("h3")?.textContent === heading);
  return group
    ? within(group)
        .getAllByRole("button")
        .map((row) => row.getAttribute("aria-label"))
    : [];
};
/** The names of the rows of the Attacks table. */
const attackRows = () =>
  // The open popup hides the sheet from the screen reader, thus the query takes the hidden elements too.
  within(screen.getByRole("group", { name: "Attacks", hidden: true }))
    .getAllByRole("row", { hidden: true })
    .slice(1)
    .map((row) => row.querySelector("td")?.textContent);

test("when the user checks Equipped on a Dagger, it moves to the group Equipped and the Attacks table gets a Dagger row; out of use, the row goes", () => {
  showPage(withItem(fighter(), "weapons", "dagger"));
  expect(attackRows()).not.toContain("Dagger");
  openItem("Dagger");
  expect(groupRows("Weapons")).toEqual(["Dagger"]);
  const box = panel().getByRole("checkbox", { name: "Equipped: Dagger" });
  expect(box).not.toBeChecked();
  act(() => fireEvent.click(box));
  expect(panel().getByRole("checkbox", { name: "Equipped: Dagger" })).toBeChecked();
  expect(groupRows("Equipped")).toContain("Dagger");
  expect(attackRows()).toContain("Dagger");
  // The change has no toast.
  expect(screen.queryByText(/equipped in place of/)).toBeNull();
  act(() => fireEvent.click(panel().getByRole("checkbox", { name: "Equipped: Dagger" })));
  expect(attackRows()).not.toContain("Dagger");
});

test("when the user equips a Longsword of a pick that was out of use, the Attacks table gets a Longsword row", () => {
  showPage(fighter());
  openItem("Longsword");
  act(() => fireEvent.click(panel().getByRole("checkbox", { name: "Equipped: Longsword" })));
  expect(attackRows()).not.toContain("Longsword");
  act(() => fireEvent.click(panel().getByRole("checkbox", { name: "Equipped: Longsword" })));
  expect(attackRows()).toContain("Longsword");
  expect(groupRows("Equipped")).toContain("Longsword");
});

test("given Leather armor equipped, when the user equips Hide armor, the Leather is not equipped and the toast names the two items", async () => {
  showPage(withWorn(withItem(withItem(fighter(), "armor", "leather"), "armor", "hide"), { armor: "leather", shield: null }));
  openItem("Hide");
  act(() => fireEvent.click(panel().getByRole("checkbox", { name: "Equipped: Hide" })));
  expect(await screen.findByText("Hide equipped in place of Leather.")).toBeTruthy();
  expect(groupRows("Equipped")).toContain("Hide");
  expect(groupRows("Armor")).toContain("Leather");
  expect(current().entity.values?.wornArmor).toBe("hide");
});

test("given 3 attuned items, attuning a Pearl of Power shows 4 / 3 in the danger colour with Over the limit; ending one shows 3 / 3 with no mark", () => {
  let entity = fighter();
  for (const key of ["ring-of-protection", "cloak-of-protection"]) entity = withItem(entity, "other-magic-items", key, true);
  showPage(withItem(entity, "other-magic-items", "pearl-of-power"));
  openItem("Pearl of Power");
  const attuned = () => dialog().getByRole("group", { name: "Attuned" });
  expect(attuned().textContent).toBe("3 / 3Attuned");
  const box = panel().getByRole("checkbox", { name: "Attuned: Pearl of Power" });
  act(() => fireEvent.click(box));
  expect(attuned().textContent).toBe("Over the limit4 / 3Attuned");
  expect(within(attuned()).getByText("4 / 3").className).toContain("text-danger");
  // No toast, and no line in the panel.
  expect(screen.queryByText(/limit/, { selector: "[data-pane=item] *" })).toBeNull();
  openItem("Cloak of Protection");
  act(() => fireEvent.click(panel().getByRole("checkbox", { name: "Attuned: Cloak of Protection" })));
  expect(attuned().textContent).toBe("3 / 3Attuned");
  expect(within(attuned()).getByText("3 / 3").className).not.toContain("text-danger");
});

test("a saved Ring of Protection with its flag on that the list does not name shows as attuned; a Wand of Web has the checkbox Attuned", () => {
  const ring = withItem(fighter(), "other-magic-items", "ring-of-protection", true);
  const entity = changed(ring, (now) => engine2014().setValue(now, "attunedItems", ["amulet-of-health"]));
  showPage(withItem(entity, "other-magic-items", "wand-of-web"));
  openItem("Ring of Protection");
  expect(panel().getByRole("checkbox", { name: "Attuned: Ring of Protection" })).toBeChecked();
  openItem("Wand of Web");
  expect(panel().getByRole("checkbox", { name: "Attuned: Wand of Web" })).not.toBeChecked();
  expect(panel().queryByRole("checkbox", { name: /^Equipped/ })).toBeNull();
});

test("gear, treasure and a custom item have no checkbox; a magic item with only text has one", () => {
  const held = withItem(withItem(fighter(), "equipment", "dice-set"), "treasure", "gem-50-gp");
  const { character } = withCustomItem(held, { name: "New Custom Item", type: "gear", quantity: 1 });
  showPage(withItem(character, "other-magic-items", "bag-of-holding"));
  for (const name of ["Dice Set", "New Custom Item", "Gem (50 GP)"]) {
    openItem(name);
    expect(panel().queryByRole("checkbox"), name).toBeNull();
  }
  openItem("Bag of Holding");
  expect(panel().getByRole("checkbox", { name: "Equipped: Bag of Holding" })).toBeTruthy();
});

test("without play controls the panel has no checkbox", () => {
  showPage(withItem(fighter(), "weapons", "dagger"), { readOnly: true });
  openItem("Dagger");
  expect(panel().queryByRole("checkbox")).toBeNull();
});

test("given Chain mail and a Shield equipped, a pick of Leather armor in Show AC for equips Leather and no shield, with the toast", async () => {
  showPage(withWorn(withItem(fighter(), "armor", "leather"), { armor: "chain-mail", shield: "shield" }));
  const box = screen.getByRole("button", { name: /^Armor class, / });
  await pickOption(box, /^Leather \d+$/);
  expect(await screen.findByText("Leather equipped in place of Chain mail.")).toBeTruthy();
  expect(wornValues()).toMatchObject({ wornArmor: "leather", wieldedShield: null });
  fireEvent.click(screen.getByRole("button", { name: "Inventory" }));
  expect(groupRows("Equipped")).toContain("Leather");
  expect(groupRows("Armor")).toEqual(expect.arrayContaining(["Chain mail", "Shield"]));
});

test("a character with a stored AC pick and no worn armor opens with that pair equipped; the next change writes the worn pair and removes the pick", () => {
  showPage(withAcPick(fighter(), { armor: "chain-mail", shield: "shield" }));
  expect(screen.getByRole("button", { name: /^Armor class, / }).textContent).toBe("18Armor Class");
  fireEvent.click(screen.getByRole("button", { name: "Inventory" }));
  expect(groupRows("Equipped")).toEqual(expect.arrayContaining(["Chain mail", "Shield"]));
  expect(groupRows("Armor")).toContain("Plate");
  openItem("Plate");
  act(() => fireEvent.click(panel().getByRole("checkbox", { name: "Equipped: Plate" })));
  expect(wornValues()).toMatchObject({ wornArmor: "plate", wieldedShield: "shield" });
  expect(wornValues()).not.toHaveProperty("acPick");
});
