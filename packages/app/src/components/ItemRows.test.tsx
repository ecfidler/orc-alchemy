// Tests of the item rows of the box "Features & traits" (ORC-562, docs/design/features-and-traits.md "The app tabs" and
// "The All tab"): the tab Items, the section Items, the spends, the Use button, and the name that opens the Inventory.
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { expect, test } from "vitest";
import { closedIds } from "../engine/closed.ts";
import { organization } from "../engine/organization.ts";
import { strictCharacter } from "../engine/test-characters.ts";
import { withSpent } from "../engine/test-play.ts";
import { current, dialog, fighter, inventoryTestHooks, showPage, withFacts, withItem, withQuantity } from "./test-inventory.tsx";

inventoryTestHooks();

const STAFF = "item/magic-weapons/staff-of-fire";
const POTION = "other-magic-items/potion-of-healing";

const box = () => within(screen.getByRole("group", { name: "Features & traits" }));
const rows = () => within(box().getByRole("tabpanel"));
const openTab = (name: string) => fireEvent.click(box().getByRole("tab", { name }));
const staff = () => withItem(fighter(), "magic-weapons", "staff-of-fire");
const potions = (n: number) => withQuantity(withItem(fighter(), "other-magic-items", "potion-of-healing"), POTION, n);
const monk20 = () => strictCharacter("monk-20");

test("the tab Items shows a Staff of Fire as a resource; a cost click spends from its count and the toast names the item first", async () => {
  showPage(withSpent(staff(), [STAFF, 3]));
  openTab("Items");
  const group = rows().getByRole("group", { name: "Staff of Fire" });
  expect(group.textContent).toContain("Dawn (1d6 + 4)");
  expect(group.querySelector(".ui-use-bubble-unit")?.textContent).toBe("charges");
  expect(rows().getByRole("button", { name: "Staff of Fire, 7 of 10 charges left" })).toBeTruthy();
  expect(rows().getByRole("button", { name: "Burning Hands: spend 1 charge, 7 left" })).toBeTruthy();
  expect(rows().getByRole("button", { name: "Wall of Fire: spend 4 charges, 7 left" })).toBeTruthy();
  fireEvent.click(rows().getByRole("button", { name: "Fireball: spend 3 charges, 7 left" }));
  await waitFor(() => expect(rows().getByRole("button", { name: "Staff of Fire, 4 of 10 charges left" })).toBeTruthy());
  expect(current().play.spent?.[STAFF]).toBe(6);
  expect(screen.getByText("Staff of Fire: Fireball: 3 charges spent, 4 left.")).toBeTruthy();
});

test("the All tab has the section Items after Resources and before Actions, with the count and no options", () => {
  showPage(withItem(monk20(), "magic-weapons", "staff-of-fire"));
  const titles = [...box().getByRole("tabpanel").querySelectorAll("[data-section-title]")].map((title) => title.textContent);
  expect(titles.slice(0, 3)).toEqual(["Resources", "Items", "Actions"]);
  expect(rows().getByRole("button", { name: "Staff of Fire, 10 of 10 charges left" })).toBeTruthy();
  expect(rows().queryByText("Fireball")).toBeNull();
});

test("the chevron closes the row in each tab, and the name opens the Inventory with the item", async () => {
  showPage(staff());
  openTab("Items");
  fireEvent.click(rows().getByRole("button", { name: "Staff of Fire, open" }));
  await waitFor(() => expect(rows().getByRole("button", { name: "Staff of Fire, closed" })).toBeTruthy());
  expect(closedIds(current().entity)).toEqual([STAFF]);
  expect(rows().queryByText("Fireball")).toBeNull();
  expect(rows().getByRole("group", { name: "Staff of Fire" }).textContent).not.toContain("Dawn");
  openTab("All");
  expect(rows().getByRole("button", { name: "Staff of Fire, closed" })).toBeTruthy();
  expect(screen.queryByRole("dialog")).toBeNull();
  fireEvent.click(rows().getByRole("button", { name: "Staff of Fire" }));
  expect(dialog().getByRole("heading", { name: "Staff of Fire" })).toBeTruthy();
  expect(closedIds(current().entity)).toEqual([STAFF]);
});

test("a consumable item is one line with its quantity and Use; at 0 the row stays and Use is disabled", async () => {
  showPage(potions(1));
  openTab("Items");
  const line = () => box().getByRole("tabpanel").querySelector<HTMLElement>(`[data-item-row="${POTION}"]`)!;
  expect(line().textContent).toBe("Potion of HealingUse");
  expect(within(line()).queryByRole("button", { name: /, open$/ })).toBeNull();
  fireEvent.click(within(line()).getByRole("button", { name: "Use Potion of Healing" }));
  await waitFor(() => expect(line().textContent).toBe("Potion of Healing ×0Use"));
  expect(screen.getByText("Potion of Healing: 1 used, 0 left.")).toBeTruthy();
  expect(within(line()).getByRole("button", { name: "Use Potion of Healing" }).getAttribute("aria-disabled")).toBe("true");
});

test("an item with options and no count is a heading with its options, and an own count of an option is its own bubble", () => {
  const uses = { options: [{ name: "Bead of Blessing", uses: { amount: 1, recharge: "dawn" } }, { name: "Bead of Light" }] };
  const beads = withItem(fighter(), "other-magic-items", "necklace-of-prayer-beads");
  showPage(withFacts(beads, "other-magic-items/necklace-of-prayer-beads", { uses }));
  // No count and no Use button: the item is not in the All tab.
  expect(rows().queryByRole("button", { name: "Necklace of Prayer Beads" })).toBeNull();
  openTab("Items");
  const group = within(rows().getByRole("group", { name: "Necklace of Prayer Beads" }));
  expect(within(group.getByRole("group", { name: "Bead of Blessing" })).getByText("Dawn")).toBeTruthy();
  expect(group.getByText("Bead of Light")).toBeTruthy();
});

test("without play the rows show and take no click, and the name still opens the Inventory", () => {
  showPage(withItem(potions(2), "magic-weapons", "staff-of-fire"), { readOnly: true });
  openTab("Items");
  expect(rows().getByRole("group", { name: "Staff of Fire" }).textContent).toContain("10 / 10");
  expect(rows().queryByRole("button", { name: /spend|Spend|^Use/ })).toBeNull();
  fireEvent.click(rows().getByRole("button", { name: /^Potion of Healing/ }));
  expect(dialog().getByRole("heading", { name: "Potion of Healing" })).toBeTruthy();
});

test("the Organize mode moves an item row and its options", async () => {
  showPage(withItem(potions(2), "magic-weapons", "staff-of-fire"));
  openTab("Items");
  fireEvent.click(box().getByRole("button", { name: "Organize" }));
  fireEvent.click(rows().getByRole("button", { name: "Move Wall of Fire up" }));
  await waitFor(() =>
    expect(organization(current().entity).optionOrders?.[STAFF]).toEqual(["burning-hands", "wall-of-fire", "fireball"].map((key) => `${STAFF}/${key}`)),
  );
  const name = "Move Staff of Fire up";
  fireEvent.click(rows().getByRole("button", { name }));
  await waitFor(() => expect(organization(current().entity).orders?.items).toContain(STAFF));
  const order = organization(current().entity).orders?.items ?? [];
  fireEvent.click(rows().getByRole("button", { name }));
  await waitFor(() => expect(organization(current().entity).orders?.items?.indexOf(STAFF)).toBe(order.indexOf(STAFF) - 1));
});
