// Tests of the item rows of the box "Features & traits" (ORC-562, docs/design/features-and-traits.md "The app tabs" and
// "The All tab"): the tab Items, the section Items, the spends, the Use button, and the name that opens the Inventory.
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { expect, test } from "vitest";
import { closedIds, setClosedIds } from "../engine/closed.ts";
import { engine, type StrictEntity } from "../engine/engine.ts";
import { organization, setOrganization } from "../engine/organization.ts";
import type { SheetPlay } from "../engine/sheet-play.ts";
import { setFeatureSpent, spentCounts } from "../engine/spent.ts";
import { setItemQuantity, setUsesByHand } from "../items/item-changes.ts";
import { usedToast } from "../items/item-uses.ts";
import { monk20 } from "../resources/test-characters.ts";
import { current, dialog, fighter, inventoryTestHooks, type Page, showPage, withItem } from "./test-inventory.tsx";

inventoryTestHooks();

const STAFF = "item/magic-weapons/staff-of-fire";
const POTION = "other-magic-items/potion-of-healing";

function playOf({ state, set }: Page): Partial<SheetPlay> {
  const e = engine();
  const spend = (id: string, spent: number) => setFeatureSpent(e, state.entity, [], id, spent);
  return {
    onUses: (id, spent) => set(spend(id, spent)),
    onCost: (cost) => {
      if ("id" in cost && cost.spent !== null) set(spend(cost.id, cost.spent), cost.status);
    },
    onUseItem: (item) => set(setItemQuantity(e, state.entity, item.identity, item.quantity - 1), usedToast(item.name, item.quantity - 1)),
    closed: closedIds(state.entity),
    onClosed: (ids) => set(setClosedIds(e, state.entity, ids)),
    organization: organization(state.entity),
    onOrganization: (next) => set(setOrganization(e, state.entity, next)),
  };
}

const box = () => within(screen.getByRole("group", { name: "Features & traits" }));
const rows = () => within(box().getByRole("tabpanel"));
const openTab = (name: string) => fireEvent.click(box().getByRole("tab", { name }));
const staff = () => withItem(fighter(), "magic-weapons", "staff-of-fire");
const potions = (n: number) => setItemQuantity(engine(), withItem(fighter(), "other-magic-items", "potion-of-healing"), POTION, n);
const spentAs = (entity: StrictEntity, spent: number) => setFeatureSpent(engine(), entity, [], STAFF, spent);

test("the tab Items shows a Staff of Fire as a resource; a cost click spends from its count and the toast names the item first", async () => {
  showPage(spentAs(staff(), 3), playOf);
  openTab("Items");
  const group = rows().getByRole("group", { name: "Staff Of Fire" });
  expect(group.textContent).toContain("Dawn (1d6 + 4)");
  expect(group.querySelector(".ui-use-bubble-unit")?.textContent).toBe("charges");
  expect(rows().getByRole("button", { name: "Staff Of Fire, 7 of 10 charges left" })).toBeTruthy();
  expect(rows().getByRole("button", { name: "Burning Hands: spend 1 charge, 7 left" })).toBeTruthy();
  expect(rows().getByRole("button", { name: "Wall of Fire: spend 4 charges, 7 left" })).toBeTruthy();
  fireEvent.click(rows().getByRole("button", { name: "Fireball: spend 3 charges, 7 left" }));
  await waitFor(() => expect(rows().getByRole("button", { name: "Staff Of Fire, 4 of 10 charges left" })).toBeTruthy());
  expect(spentCounts(current).get(STAFF)).toBe(6);
  expect(screen.getByText("Staff Of Fire: Fireball: 3 charges spent, 4 left.")).toBeTruthy();
});

test("the tab Items shows the Daylight entry of a Driftglobe, with its count of 1 at dawn", () => {
  showPage(withItem(fighter(), "other-magic-items", "driftglobe", true), playOf);
  openTab("Items");
  const daylight = rows().getByRole("group", { name: "Driftglobe Emanation (daylight)" });
  expect(daylight.textContent).toContain("Dawn");
  expect(within(daylight).getByRole("slider").getAttribute("aria-valuetext")).toBe("0 of 1 spent");
});

test("the All tab has the section Items after Resources and before Actions, with the count and no options", () => {
  showPage(withItem(monk20(), "magic-weapons", "staff-of-fire"), playOf);
  const titles = [...box().getByRole("tabpanel").querySelectorAll("[data-section-title]")].map((title) => title.textContent);
  expect(titles.slice(0, 3)).toEqual(["Resources", "Items", "Actions"]);
  expect(rows().getByRole("button", { name: "Staff Of Fire, 10 of 10 charges left" })).toBeTruthy();
  expect(rows().queryByText("Fireball")).toBeNull();
});

test("the chevron closes the row in each tab, and the name opens the Inventory with the item", async () => {
  showPage(staff(), playOf);
  openTab("Items");
  fireEvent.click(rows().getByRole("button", { name: "Staff Of Fire, open" }));
  await waitFor(() => expect(rows().getByRole("button", { name: "Staff Of Fire, closed" })).toBeTruthy());
  expect(closedIds(current)).toEqual([STAFF]);
  expect(rows().queryByText("Fireball")).toBeNull();
  expect(rows().getByRole("group", { name: "Staff Of Fire" }).textContent).not.toContain("Dawn");
  openTab("All");
  expect(rows().getByRole("button", { name: "Staff Of Fire, closed" })).toBeTruthy();
  expect(screen.queryByRole("dialog")).toBeNull();
  fireEvent.click(rows().getByRole("button", { name: "Staff Of Fire" }));
  expect(dialog().getByRole("heading", { name: "Staff Of Fire" })).toBeTruthy();
  expect(closedIds(current)).toEqual([STAFF]);
});

test("a consumable item is one line with its quantity and Use; at 0 the row stays and Use is disabled", async () => {
  showPage(potions(1), playOf);
  openTab("Items");
  const line = () => box().getByRole("tabpanel").querySelector<HTMLElement>(`[data-item-row="${POTION}"]`)!;
  expect(line().textContent).toBe("Potion Of HealingUse");
  expect(within(line()).queryByRole("button", { name: /, open$/ })).toBeNull();
  fireEvent.click(within(line()).getByRole("button", { name: "Use: Potion Of Healing" }));
  await waitFor(() => expect(line().textContent).toBe("Potion Of Healing ×0Use"));
  expect(screen.getByText("Potion Of Healing: 1 used, 0 left.")).toBeTruthy();
  expect(within(line()).getByRole("button", { name: "Use: Potion Of Healing" }).getAttribute("aria-disabled")).toBe("true");
});

test("an item with options and no count is a heading with its options, and an own count of an option is its own bubble", () => {
  const uses = { options: [{ name: "Bead of Blessing", uses: { amount: 1, recharge: "dawn" } }, { name: "Bead of Light" }] };
  const beads = withItem(fighter(), "other-magic-items", "necklace-of-prayer-beads");
  showPage(setUsesByHand(engine(), beads, "other-magic-items/necklace-of-prayer-beads", { uses }), playOf);
  // No count and no Use button: the item is not in the All tab.
  expect(rows().queryByRole("button", { name: "Necklace Of Prayer Beads" })).toBeNull();
  openTab("Items");
  const group = within(rows().getByRole("group", { name: "Necklace Of Prayer Beads" }));
  expect(within(group.getByRole("group", { name: "Bead of Blessing" })).getByText("Dawn")).toBeTruthy();
  expect(group.getByText("Bead of Light")).toBeTruthy();
});

test("without play the rows show and take no click, and the name still opens the Inventory", () => {
  showPage(withItem(potions(2), "magic-weapons", "staff-of-fire"), null);
  openTab("Items");
  expect(rows().getByRole("group", { name: "Staff Of Fire" }).textContent).toContain("10 / 10");
  expect(rows().queryByRole("button", { name: /spend|Spend|^Use/ })).toBeNull();
  fireEvent.click(rows().getByRole("button", { name: /^Potion Of Healing/ }));
  expect(dialog().getByRole("heading", { name: "Potion Of Healing" })).toBeTruthy();
});

test("the Organize mode moves an item row and its options", async () => {
  showPage(withItem(potions(2), "magic-weapons", "staff-of-fire"), playOf);
  openTab("Items");
  fireEvent.click(box().getByRole("button", { name: "Organize" }));
  fireEvent.click(rows().getByRole("button", { name: "Move Wall of Fire up" }));
  await waitFor(() =>
    expect(organization(current).optionOrders?.[STAFF]).toEqual(["burning-hands", "wall-of-fire", "fireball"].map((key) => `${STAFF}/${key}`)),
  );
  const name = "Move Staff Of Fire up";
  fireEvent.click(rows().getByRole("button", { name }));
  await waitFor(() => expect(organization(current).orders?.items).toContain(STAFF));
  const order = organization(current).orders?.items ?? [];
  fireEvent.click(rows().getByRole("button", { name }));
  await waitFor(() => expect(organization(current).orders?.items?.indexOf(STAFF)).toBe(order.indexOf(STAFF) - 1));
});
