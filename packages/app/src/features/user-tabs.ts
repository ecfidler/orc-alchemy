// The tab row, the hidden app tabs and the user tabs of the box "Features & traits" (ORC-475,
// docs/design/features-and-traits.md "What the user can change", "A user tab", "The Edit tabs dialog", "A tab name",
// "Reset" and "The record"). This module is pure: engine/organization.ts reads and writes the record.
//
// Until the first move of a tab, the row has the app tabs in the order of the app, then the user tabs in the order that
// the user made them. After it, `tabRow` has the saved order: a tab that is not in it now keeps its place for later, a
// later app tab goes after the last app tab of the row, and a later user tab goes at the end. A hidden app tab keeps its
// place in the order but does not show in the row. A user tab holds copies: the ids of tab items of the app tabs.
import type { Organization, UserTab } from "../engine/organization.ts";
import { isMove, reorder, tabItemId } from "./organize.ts";
import type { AppTab, TabItem } from "./tabs.ts";

/** A tab of the box: an app tab, or a user tab (`user`). A hidden app tab has `hidden`. */
export type SheetTab = Omit<AppTab, "id"> & { id: string; user?: true; hidden?: true };

/** The most characters of a tab name. The field stops at it. */
export const TAB_NAME_MAX = 30;

const USER_PREFIX = "user/";

/** The tab items of the app tabs by their ids. */
function itemsById(app: readonly AppTab[]): Map<string, TabItem> {
  const items = new Map<string, TabItem>();
  for (const tab of app) for (const item of tab.items) if (!items.has(tabItemId(item))) items.set(tabItemId(item), item);
  return items;
}

/** The items of a user tab, in its order. An id that no tab item has now does not show, and stays in the record. */
function userTabItems(tab: UserTab, items: ReadonlyMap<string, TabItem>): TabItem[] {
  return (tab.items ?? []).flatMap((id) => items.get(id) ?? []);
}

/**
 * Each tab of the character in the order of the row: All first, then the app tabs and the user tabs, also the hidden app
 * tabs. `app`: the app tabs, All first, each in the order of the organization (organizedTab). The row shows the tabs that
 * are not hidden; the Edit tabs dialog lists them all.
 */
export function orderedTabs(app: readonly AppTab[], organization: Organization): SheetTab[] {
  const [all, ...appRest] = app;
  const hidden = new Set(organization.hidden);
  const items = itemsById(appRest);
  const appSheet: SheetTab[] = appRest.map((tab) => (hidden.has(tab.id) ? { ...tab, hidden: true } : tab));
  const userTabs: SheetTab[] = (organization.userTabs ?? []).map((tab) => ({ id: tab.id, label: tab.name, items: userTabItems(tab, items), user: true }));
  const saved = organization.tabRow ?? [];
  if (saved.length === 0) return [all, ...appSheet, ...userTabs];
  const byId = new Map([...appSheet, ...userTabs].map((tab) => [tab.id, tab]));
  const known = saved.flatMap((id) => byId.get(id) ?? []);
  const isKnown = (tab: SheetTab) => known.includes(tab);
  const lastApp = known.findLastIndex((tab) => !tab.user);
  const later = appSheet.filter((tab) => !isKnown(tab));
  return [all, ...known.slice(0, lastApp + 1), ...later, ...known.slice(lastApp + 1), ...userTabs.filter((tab) => !isKnown(tab))];
}

/** The number of a user tab id, or 0. */
const userNumber = (id: string) => (id.startsWith(USER_PREFIX) ? Number.parseInt(id.slice(USER_PREFIX.length), 10) || 0 : 0);

/**
 * The number of the next user tab: `nextTab`, or one more than the highest number of a user tab id in the record (the
 * user tabs, the tab row and the hidden ids) when that is higher. Thus the number of a deleted tab is not used again.
 */
function nextUserTabNumber(organization: Organization): number {
  const ids = [...(organization.userTabs ?? []).map((tab) => tab.id), ...(organization.tabRow ?? []), ...(organization.hidden ?? [])];
  return Math.max(organization.nextTab ?? 1, Math.max(0, ...ids.map(userNumber)) + 1);
}

/** The organization with a new user tab at the end of the row, and the id of the new tab. */
export function addUserTab(organization: Organization, name: string): { organization: Organization; id: string } {
  const n = nextUserTabNumber(organization);
  const id = `${USER_PREFIX}${n}`;
  return { organization: { ...organization, userTabs: [...(organization.userTabs ?? []), { id, name: name.trim() }], nextTab: n + 1 }, id };
}

/** The organization with a change of one user tab. */
function withUserTab(organization: Organization, tabId: string, change: (tab: UserTab) => UserTab): Organization {
  return { ...organization, userTabs: (organization.userTabs ?? []).map((tab) => (tab.id === tabId ? change(tab) : tab)) };
}

/** The organization without the copy of a tab item in a user tab. The item stays in its other tabs. */
export function removeCopy(organization: Organization, tabId: string, itemId: string): Organization {
  return withUserTab(organization, tabId, (tab) => ({ ...tab, items: (tab.items ?? []).filter((id) => id !== itemId) }));
}

/** The organization with the copy of a tab item in a user tab, at its end, or without it when the tab has it. */
export function toggleCopy(organization: Organization, tabId: string, itemId: string): Organization {
  const tab = organization.userTabs?.find((user) => user.id === tabId);
  if (tab?.items?.includes(itemId)) return removeCopy(organization, tabId, itemId);
  return withUserTab(organization, tabId, (user) => ({ ...user, items: [...(user.items ?? []), itemId] }));
}

/** The organization after a move in a user tab. `shown`: the ids of the items as the tab shows them. */
export function moveInUserTab(organization: Organization, tabId: string, shown: readonly string[], from: number, to: number): Organization {
  if (!isMove(shown, from, to)) return organization;
  return withUserTab(organization, tabId, (tab) => ({ ...tab, items: reorder(tab.items, shown, from, to) }));
}

/**
 * The organization after a move of a tab in the Edit tabs dialog. `shown`: the ids of the tabs of the dialog, without
 * All. The tab row then has the full order, also the ids that do not show now.
 */
export function moveTab(organization: Organization, shown: readonly string[], from: number, to: number): Organization {
  if (!isMove(shown, from, to)) return organization;
  return { ...organization, tabRow: reorder(organization.tabRow, shown, from, to) };
}

/** The organization with an app tab hidden, or shown again. The All tab cannot be hidden. */
export function setTabHidden(organization: Organization, tabId: string, hide: boolean): Organization {
  if (tabId === "all") return organization;
  const others = (organization.hidden ?? []).filter((id) => id !== tabId);
  return { ...organization, hidden: hide ? [...others, tabId] : others };
}

/** The organization with a new name for a user tab. */
export function renameUserTab(organization: Organization, tabId: string, name: string): Organization {
  return withUserTab(organization, tabId, (tab) => ({ ...tab, name: name.trim() }));
}

/** The organization without a user tab. Its entries stay in their app tabs. */
export function deleteUserTab(organization: Organization, tabId: string): Organization {
  return {
    ...organization,
    userTabs: (organization.userTabs ?? []).filter((tab) => tab.id !== tabId),
    tabRow: (organization.tabRow ?? []).filter((id) => id !== tabId),
  };
}

/**
 * The names that a tab name cannot have: the names of all the app tabs of the character, shown or hidden, and of the
 * user tabs other than `self`. `tabs`: orderedTabs.
 */
export function takenNames(tabs: readonly SheetTab[], self?: string): string[] {
  return tabs.filter((tab) => tab.id !== self).map((tab) => tab.label);
}

/** The message for a tab name that cannot be, or "". Capitals do not count. */
export function tabNameProblem(name: string, taken: readonly string[]): string {
  const text = name.trim();
  if (text === "") return "Give the tab a name.";
  const lower = text.toLocaleLowerCase();
  if (taken.some((other) => other.toLocaleLowerCase() === lower)) return `A tab has the name "${text}" already. Give this tab a different name.`;
  return "";
}

/** True when the character has an organization, so Reset has something to remove. `nextTab` alone does not count. */
export const hasOrganization = (organization: Organization) => Object.keys(organization).some((key) => key !== "nextTab");

/** "1 entry", "6 entries". */
export const entryCount = (count: number) => `${count} ${count === 1 ? "entry" : "entries"}`;

/** The lines of the Reset dialog: only the lines that apply. `tabs`: orderedTabs, for the names of the hidden tabs. */
export function resetLines(organization: Organization, tabs: readonly SheetTab[]): string[] {
  const lines: string[] = [];
  if (organization.orders || organization.optionOrders) lines.push("The order of the entries that you changed. Each tab gets the order of the app again.");
  if (organization.tabRow) lines.push("The order of the tabs.");
  const userTabs = organization.userTabs ?? [];
  if (userTabs.length > 0) lines.push(`Your ${userTabs.length === 1 ? "tab" : `${userTabs.length} tabs`}: ${userTabs.map((tab) => tab.name).join(", ")}.`);
  const hidden = tabs.filter((tab) => tab.hidden).map((tab) => tab.label);
  if (hidden.length === 1) lines.push(`The hidden tab ${hidden[0]} shows again.`);
  if (hidden.length > 1) lines.push(`The hidden tabs ${hidden.join(", ")} show again.`);
  return lines;
}
