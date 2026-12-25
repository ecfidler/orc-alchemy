// The organization of the box "Features & traits" (ORC-474, docs/design/features-and-traits.md "The organization" and
// "The record"): the key orc-alchemy.sheet/organization holds a map of the changes that the user made to the tabs of
// one character. Only this file reads and writes the key.
//
// The map has the keys tab-row, hidden, user-tabs, orders, option-orders and next-tab. Each order is a vector of ids, because the
// engine does not keep the order of the keys of a map. A reader accepts a value that is not valid and gives the empty
// state for it, and keeps an id that no feature has now. A write leaves out each empty part; with no part, the key goes.
// next-tab, the number of the next user tab (ORC-475), stays only while the map holds another part.
import { isMap, tag } from "./content.ts";
import type { Engine, StrictEntity } from "./engine.ts";
import { escapeKey, stored, unescapeKey } from "./play.ts";

/** The key, as setValue takes it. */
const ORGANIZATION = "orc-alchemy.sheet/organization";

const TAB_ROW = tag("tab-row");
const HIDDEN = tag("hidden");
const USER_TABS = tag("user-tabs");
const ORDERS = tag("orders");
const OPTION_ORDERS = tag("option-orders");
const NEXT_TAB = tag("next-tab");
const ID = tag("id");
const NAME = tag("name");
const ITEMS = tag("items");

/** A tab that the user made: its id (`user/<n>`), its name, and the ids of its tab items. A tab with no item has no `items`. */
export interface UserTab {
  id: string;
  name: string;
  items?: string[];
}

/**
 * The organization of a character. A part that the user did not change is not there. `tabRow`: the tab ids of the row,
 * after the first move of a tab. `hidden`: the ids of the hidden app tabs. `orders`: by tab id, the ids of the tab
 * items of each app tab that the user changed. `optionOrders`: by group id, the feature ids of each group that the
 * user changed. `nextTab`: the number of the next user tab (a positive integer), so that a number is not used again.
 */
export interface Organization {
  tabRow?: string[];
  hidden?: string[];
  userTabs?: UserTab[];
  orders?: Record<string, string[]>;
  optionOrders?: Record<string, string[]>;
  nextTab?: number;
}

/** A vector of ids: its strings, in their order. A value that is not a vector gives none. `clean` drops repeats and empty ids. */
function readIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((id): id is string => typeof id === "string").map(unescapeKey);
}

/** A map of id to a vector of ids. A value that is not a map gives none. `clean` drops empty keys and lists. */
function readOrders(value: unknown): Record<string, string[]> {
  if (!isMap(value)) return {};
  return Object.fromEntries(Object.entries(value).map(([key, ids]) => [unescapeKey(key), readIds(ids)]));
}

const withIds = (orders: Record<string, string[]>, idOf: (id: string) => string) =>
  Object.fromEntries(Object.entries(orders).map(([key, ids]) => [key, ids.map(idOf)]));

/** The user tabs: a map with a string id and a string name. Another value is left out, and so is a second tab with the same id. */
function readUserTabs(value: unknown): UserTab[] {
  if (!Array.isArray(value)) return [];
  const tabs = new Map<string, UserTab>();
  for (const tab of value) {
    if (!isMap(tab)) continue;
    const id = tab[ID];
    const name = tab[NAME];
    if (typeof id !== "string" || id === "" || typeof name !== "string" || tabs.has(unescapeKey(id))) continue;
    const items = readIds(tab[ITEMS]);
    tabs.set(unescapeKey(id), { id: unescapeKey(id), name: unescapeKey(name), ...(items.length > 0 ? { items } : {}) });
  }
  return [...tabs.values()];
}

/** A positive integer, or none. */
const readNextTab = (value: unknown) => (typeof value === "number" && Number.isInteger(value) && value > 0 ? value : undefined);

/** The organization without its empty parts. `nextTab` goes when no other part stays: then no tab id remains to collide with. */
function clean(organization: Organization): Organization {
  const ids = (list: readonly string[] | undefined) => [...new Set(list ?? [])].filter((id) => id !== "");
  const orders = (map: Record<string, string[]> | undefined) => {
    const entries = Object.entries(map ?? {}).map(([key, list]) => [key, ids(list)] as const);
    return Object.fromEntries(entries.filter(([key, list]) => key !== "" && list.length > 0));
  };
  const userTabs = (organization.userTabs ?? []).map(({ id, name, items }) => ({ id, name, ...(ids(items).length > 0 ? { items: ids(items) } : {}) }));
  const parts: Organization = {
    tabRow: ids(organization.tabRow),
    hidden: ids(organization.hidden),
    userTabs: userTabs.filter((tab) => tab.id !== ""),
    orders: orders(organization.orders),
    optionOrders: orders(organization.optionOrders),
  };
  const empty = (part: unknown) => (Array.isArray(part) ? part.length === 0 : Object.keys(part as object).length === 0);
  const kept: Organization = Object.fromEntries(Object.entries(parts).filter(([, part]) => !empty(part)));
  const nextTab = readNextTab(organization.nextTab);
  return Object.keys(kept).length > 0 && nextTab !== undefined ? { ...kept, nextTab } : kept;
}

/**
 * The organization of a character, without its empty parts. A value that is not valid reads as the layout of the app.
 * `idOf` gives the id of the engine for an id of an older record (currentId of character-2014.ts); the next write stores it.
 */
export function organization(entity: StrictEntity, idOf: (id: string) => string = (id) => id): Organization {
  const value = stored(entity, ORGANIZATION);
  if (!isMap(value)) return {};
  return clean({
    tabRow: readIds(value[TAB_ROW]),
    hidden: readIds(value[HIDDEN]),
    userTabs: readUserTabs(value[USER_TABS]).map((tab) => (tab.items ? { ...tab, items: tab.items.map(idOf) } : tab)),
    orders: withIds(readOrders(value[ORDERS]), idOf),
    optionOrders: withIds(readOrders(value[OPTION_ORDERS]), idOf),
    nextTab: readNextTab(value[NEXT_TAB]),
  });
}

/** Writes the organization. Each empty part is left out; with no part the key goes, as after Reset. */
export function setOrganization(e: Engine, entity: StrictEntity, next: Organization) {
  const { tabRow, hidden, userTabs, orders, optionOrders, nextTab } = clean(next);
  const escapeIds = (ids: readonly string[]) => ids.map(escapeKey);
  const escapeOrders = (map: Record<string, string[]>) => Object.fromEntries(Object.entries(map).map(([key, ids]) => [escapeKey(key), escapeIds(ids)]));
  const value: Record<string, unknown> = {};
  if (tabRow) value[TAB_ROW] = escapeIds(tabRow);
  if (hidden) value[HIDDEN] = escapeIds(hidden);
  if (userTabs) {
    value[USER_TABS] = userTabs.map(({ id, name, items }) => ({
      [ID]: escapeKey(id),
      [NAME]: escapeKey(name),
      ...(items ? { [ITEMS]: escapeIds(items) } : {}),
    }));
  }
  if (orders) value[ORDERS] = escapeOrders(orders);
  if (optionOrders) value[OPTION_ORDERS] = escapeOrders(optionOrders);
  if (nextTab) value[NEXT_TAB] = nextTab;
  return e.setValue(entity, ORGANIZATION, Object.keys(value).length > 0 ? value : null);
}
