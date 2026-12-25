// The organization of the box "Features & traits" (ORC-474, docs/design/features-and-traits.md "The organization" and
// "The record"): the value orc-alchemy.sheet/organization of the entity holds the changes that the user made to the tabs
// of one character, as an Organization. Only this file reads and writes it.
//
// A reader accepts a value that is not valid and gives the empty state for it, and keeps an id that no feature has now. A
// write leaves out each empty part; with no part, the value goes. nextTab, the number of the next user tab (ORC-475),
// stays only while the value holds another part.

import { isMap } from "./content.ts";
import type { Entity2014 } from "./engine-2014.ts";
import { sheetValue, withSheetValue } from "./sheet-value.ts";

const ORGANIZATION = "orc-alchemy.sheet/organization";

/** The parts by their names in the record of an entity in Transit form. */
const OLD_PARTS: Readonly<Record<string, keyof Organization>> = {
  "tab-row": "tabRow",
  "user-tabs": "userTabs",
  "option-orders": "optionOrders",
  "next-tab": "nextTab",
};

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

/** A list of ids: its strings, in their order. A value that is not a list gives none. `clean` drops repeats and empty ids. */
function readIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((id): id is string => typeof id === "string");
}

/** A map of id to a list of ids. A value that is not a map gives none. `clean` drops empty keys and lists. */
function readOrders(value: unknown): Record<string, string[]> {
  if (!isMap(value)) return {};
  return Object.fromEntries(Object.entries(value).map(([key, ids]) => [key, readIds(ids)]));
}

const withIds = (orders: Record<string, string[]>, idOf: (id: string) => string) =>
  Object.fromEntries(Object.entries(orders).map(([key, ids]) => [key, ids.map(idOf)]));

/** The user tabs: a map with a string id and a string name. Another value is left out, and so is a second tab with the same id. */
function readUserTabs(value: unknown): UserTab[] {
  if (!Array.isArray(value)) return [];
  const tabs = new Map<string, UserTab>();
  for (const tab of value) {
    if (!isMap(tab)) continue;
    const { id, name } = tab;
    if (typeof id !== "string" || id === "" || typeof name !== "string" || tabs.has(id)) continue;
    const items = readIds(tab.items);
    tabs.set(id, { id, name, ...(items.length > 0 ? { items } : {}) });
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
export function organization(entity: Entity2014, idOf: (id: string) => string = (id) => id): Organization {
  const value = sheetValue(entity, ORGANIZATION);
  if (!isMap(value)) return {};
  return clean({
    tabRow: readIds(value.tabRow),
    hidden: readIds(value.hidden),
    userTabs: readUserTabs(value.userTabs).map((tab) => (tab.items ? { ...tab, items: tab.items.map(idOf) } : tab)),
    orders: withIds(readOrders(value.orders), idOf),
    optionOrders: withIds(readOrders(value.optionOrders), idOf),
    nextTab: readNextTab(value.nextTab),
  });
}

/** Writes the organization. Each empty part is left out; with no part the value goes, as after Reset. */
export function setOrganization(entity: Entity2014, next: Organization): Entity2014 {
  const value = clean(next);
  return withSheetValue(entity, ORGANIZATION, Object.keys(value).length > 0 ? value : undefined);
}

/** An imported entity with the organization of a record in Transit form as an Organization. `idOf` changes the ids of its tab items. */
export function importOrganization(entity: Entity2014, idOf: (id: string) => string): Entity2014 {
  const value = sheetValue(entity, ORGANIZATION);
  if (!isMap(value)) return entity;
  const parts = Object.fromEntries(Object.entries(value).map(([name, part]) => [OLD_PARTS[name] ?? name, part]));
  return setOrganization(entity, organization(withSheetValue(entity, ORGANIZATION, parts), idOf));
}
