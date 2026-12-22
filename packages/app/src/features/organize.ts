// The order of the tabs of the box "Features & traits" with the organization of the character (ORC-474,
// docs/design/features-and-traits.md "What the user can change", "A move" and "The organization"). This module is
// pure: engine/organization.ts reads and writes the record.
//
// A tab that the user did not change follows the order of the app. After the first move in a tab, the record has the
// full order of that tab: the saved ids first, in their order, without the ids that no item has now; then each item
// that the saved order does not have, in the order of the app. Thus a feature that goes away and comes back keeps its
// place, and a new item goes at the end. The options of a group have one order, the same in each tab. The All tab
// keeps the order of the app.
import type { Organization } from "../engine/organization.ts";
import type { AppTab, TabItem } from "./tabs.ts";

/**
 * The id of a tab item in the organization: the id of a resource group, a pick group or an item, or of a plain entry. The
 * tab item of a pick is always its pick group, also when the group shows as one plain entry ("The organization").
 */
export function tabItemId(item: TabItem): string {
  if (item.kind !== "entry") return item.id;
  return item.feature.group?.kind === "pick" ? item.feature.group.id : item.feature.id;
}

/** The items in the saved order: the saved ids first, then the items that the order does not have, in their order. */
function ordered<T>(items: readonly T[], idOf: (item: T) => string, saved: readonly string[] | undefined): T[] {
  if (!saved || saved.length === 0) return [...items];
  const rank = new Map(saved.map((id, index) => [id, index]));
  const known = items.filter((item) => rank.has(idOf(item))).sort((a, b) => (rank.get(idOf(a)) ?? 0) - (rank.get(idOf(b)) ?? 0));
  return [...known, ...items.filter((item) => !rank.has(idOf(item)))];
}

/** The options of a group or of an item in the order of the organization. */
function withOptions(item: TabItem, organization: Organization): TabItem {
  if (item.kind === "entry") return item;
  return withOrder(item, organization.optionOrders?.[item.id]);
}

/** The item with its options in the saved order. The type of the options stays with the type of the item. */
const withOrder = <T extends { options: { id: string }[] }>(item: T, saved: readonly string[] | undefined): T => ({
  ...item,
  options: ordered(item.options, (option) => option.id, saved),
});

/** A tab with the order of the organization: its items, and the options of each group. The All tab does not change. */
export function organizedTab(tab: AppTab, organization: Organization): AppTab {
  if (tab.id === "all") return tab;
  const items = ordered(tab.items, tabItemId, organization.orders?.[tab.id]).map((item) => withOptions(item, organization));
  return { ...tab, items };
}

/**
 * The full order after a move of the row at `from` to the place `to` of the shown ids. The saved ids that do not show
 * keep their places; an id that shows and is not saved yet joins the order at the end.
 */
export function reorder(saved: readonly string[] | undefined, shown: readonly string[], from: number, to: number): string[] {
  const moved = [...shown];
  const [id] = moved.splice(from, 1);
  moved.splice(to, 0, id);
  const showing = new Set(shown);
  const full = [...(saved ?? []), ...shown.filter((other) => !saved?.includes(other))];
  let next = 0;
  return full.map((other) => (showing.has(other) ? moved[next++] : other));
}

/** A move in a list of rows: the row at `from` goes to the place `to`. A place that is not in the list is no move. */
export const isMove = (shown: readonly string[], from: number, to: number) =>
  from !== to && Number.isInteger(from) && Number.isInteger(to) && from >= 0 && to >= 0 && from < shown.length && to < shown.length;

/**
 * The organization after a move of a tab item in an app tab. `shown`: the ids of the tab items as the tab shows them
 * (tabItemId of the items of organizedTab). The record keeps the full order of the tab. The All tab takes no move.
 */
export function moveTabItem(organization: Organization, tabId: string, shown: readonly string[], from: number, to: number): Organization {
  if (tabId === "all" || !isMove(shown, from, to)) return organization;
  return { ...organization, orders: { ...organization.orders, [tabId]: reorder(organization.orders?.[tabId], shown, from, to) } };
}

/** The organization after a move of an option in its group. `shown`: the ids of the options as the group shows them. */
export function moveOption(organization: Organization, groupId: string, shown: readonly string[], from: number, to: number): Organization {
  if (!isMove(shown, from, to)) return organization;
  const optionOrders = { ...organization.optionOrders, [groupId]: reorder(organization.optionOrders?.[groupId], shown, from, to) };
  return { ...organization, optionOrders };
}
