// Tests of the tab row, the hidden app tabs and the user tabs (ORC-475, docs/design/features-and-traits.md "What the
// user can change", "A user tab", "The Edit tabs dialog", "A tab name", "Reset" and "The record").
import { expect, test } from "vitest";
import type { Organization } from "../engine/organization.ts";
import type { SheetFeature } from "../engine/sheet.ts";
import type { InventoryItem } from "../items/inventory.ts";
import type { AppTab, TabItem } from "./tabs.ts";
import {
  addUserTab,
  deleteUserTab,
  hasOrganization,
  moveInUserTab,
  moveTab,
  orderedTabs,
  removeCopy,
  renameUserTab,
  resetLines,
  type SheetTab,
  setTabHidden,
  tabNameProblem,
  takenNames,
  toggleCopy,
} from "./user-tabs.ts";

const entry = (id: string): TabItem => ({ kind: "entry", feature: { id, name: id } as SheetFeature });
const tab = (id: AppTab["id"], label: string, ...items: string[]): AppTab => ({ id, label, items: items.map(entry) });
const ALL = tab("all", "All");
const CLERIC = tab("class/cleric", "Cleric", "turn-undead", "divine-domain");
const PALADIN = tab("class/paladin", "Paladin", "divine-sense");
const RACE = tab("race", "Race", "darkvision");
const BACKGROUND = tab("background", "Background", "shelter");
const APP = [ALL, CLERIC, PALADIN, RACE, BACKGROUND];
const ids = (tabs: readonly SheetTab[]) => tabs.map((t) => t.id);
/** The ids of the row: the tabs that are not hidden. */
const row = (app: readonly AppTab[], org: Organization) => ids(orderedTabs(app, org).filter((t) => !t.hidden));

test("with no organization the row is All and the app tabs in the order of the app; user tabs follow, in the order made", () => {
  expect(row(APP, {})).toEqual(["all", "class/cleric", "class/paladin", "race", "background"]);
  const org: Organization = {
    userTabs: [
      { id: "user/2", name: "B" },
      { id: "user/1", name: "A" },
    ],
  };
  expect(row(APP, org)).toEqual(["all", "class/cleric", "class/paladin", "race", "background", "user/2", "user/1"]);
});

test("after the first move a level change does not sort the class tabs again", () => {
  const shown = ids(orderedTabs(APP, {})).slice(1);
  const org = moveTab({}, shown, 1, 0);
  expect(org.tabRow).toEqual(["class/paladin", "class/cleric", "race", "background"]);
  // The paladin gets the higher level: the app puts it first, then the cleric. The saved row does not change.
  expect(row([ALL, PALADIN, CLERIC, RACE, BACKGROUND], org)).toEqual(["all", "class/paladin", "class/cleric", "race", "background"]);
  expect(row([ALL, CLERIC, PALADIN, RACE, BACKGROUND], org)).toEqual(["all", "class/paladin", "class/cleric", "race", "background"]);
});

test("a later app tab goes after the last app tab of the row; a new user tab goes at the end", () => {
  const org: Organization = { tabRow: ["race", "user/1", "class/cleric"], userTabs: [{ id: "user/1", name: "Combat" }] };
  const feats = tab("feats", "Feats", "alert");
  expect(row([ALL, CLERIC, RACE, feats], org)).toEqual(["all", "race", "user/1", "class/cleric", "feats"]);
  const withTab = addUserTab(org, " Healing ");
  expect(withTab.organization.userTabs?.at(-1)).toEqual({ id: "user/2", name: "Healing" });
  expect(row([ALL, CLERIC, RACE, feats], withTab.organization)).toEqual(["all", "race", "user/1", "class/cleric", "feats", "user/2"]);
  // An app tab of the row with no entry now keeps its place in the record for later.
  expect(moveTab(org, ["race", "user/1"], 0, 1).tabRow).toEqual(["user/1", "race", "class/cleric"]);
});

test("a user tab id is never the id of a tab of the record", () => {
  let org: Organization = {};
  for (const name of ["A", "B", "C"]) org = addUserTab(org, name).organization;
  expect(org.userTabs?.map((t) => t.id)).toEqual(["user/1", "user/2", "user/3"]);
  org = deleteUserTab(org, "user/1");
  expect(addUserTab(org, "D").id).toBe("user/4");
  // A moved row also holds the ids.
  expect(addUserTab({ tabRow: ["race", "user/7"] }, "E").id).toBe("user/8");
});

test("the number of a deleted user tab is not used again, also when it was the highest", () => {
  let org: Organization = {};
  for (const name of ["A", "B"]) org = addUserTab(org, name).organization;
  expect(org.nextTab).toBe(3);
  org = deleteUserTab(org, "user/2");
  expect(addUserTab(org, "C").id).toBe("user/3");
  // A higher id in the record wins over next-tab; next-tab alone is not an organization for Reset.
  expect(addUserTab({ nextTab: 2, hidden: ["user/5"] }, "D").id).toBe("user/6");
  expect(hasOrganization({ nextTab: 4 })).toBe(false);
});

test("hide and show: a hidden tab keeps its place in the order, the row leaves it out, and All cannot be hidden", () => {
  const org = setTabHidden({}, "race", true);
  expect(org.hidden).toEqual(["race"]);
  expect(row(APP, org)).toEqual(["all", "class/cleric", "class/paladin", "background"]);
  expect(ids(orderedTabs(APP, org))).toEqual(["all", "class/cleric", "class/paladin", "race", "background"]);
  expect(orderedTabs(APP, org)[3].hidden).toBe(true);
  expect(setTabHidden(org, "race", false).hidden).toEqual([]);
  expect(setTabHidden({}, "all", true)).toEqual({});
});

test("a copy stays in its app tab, goes in a user tab one time only, and can be in more than one user tab", () => {
  let org: Organization = {
    userTabs: [
      { id: "user/1", name: "Combat" },
      { id: "user/2", name: "Healing" },
    ],
  };
  org = toggleCopy(org, "user/1", "divine-sense");
  org = toggleCopy(org, "user/1", "turn-undead");
  org = toggleCopy(org, "user/2", "divine-sense");
  const tabs = orderedTabs(APP, org);
  expect(tabs.find((t) => t.id === "user/1")?.items.map((i) => (i.kind === "entry" ? i.feature.id : ""))).toEqual(["divine-sense", "turn-undead"]);
  expect(tabs.find((t) => t.id === "class/paladin")?.items).toHaveLength(1);
  expect(tabs.find((t) => t.id === "user/2")?.items).toHaveLength(1);
  // A second toggle takes the copy away; Remove does the same.
  expect(toggleCopy(org, "user/2", "divine-sense").userTabs?.[1].items).toEqual([]);
  expect(removeCopy(org, "user/1", "divine-sense").userTabs?.[0].items).toEqual(["turn-undead"]);
});

test("a user tab keeps an id that no item has now, and a move in it keeps that place", () => {
  const org: Organization = { userTabs: [{ id: "user/1", name: "Combat", items: ["turn-undead", "gone", "darkvision"] }] };
  const user = orderedTabs(APP, org).find((t) => t.id === "user/1");
  expect(user?.items).toHaveLength(2);
  expect(moveInUserTab(org, "user/1", ["turn-undead", "darkvision"], 1, 0).userTabs?.[0].items).toEqual(["darkvision", "gone", "turn-undead"]);
});

test("rename and delete; the delete takes the tab out of the row too", () => {
  const org: Organization = { tabRow: ["user/1", "race"], userTabs: [{ id: "user/1", name: "Combat", items: ["turn-undead"] }] };
  expect(renameUserTab(org, "user/1", "Fight ").userTabs?.[0].name).toBe("Fight");
  expect(deleteUserTab(org, "user/1")).toEqual({ tabRow: ["race"], userTabs: [] });
});

test("a tab name: not empty, not the name of a different tab with capitals ignored, also of a hidden app tab", () => {
  const org: Organization = { hidden: ["background"], userTabs: [{ id: "user/1", name: "Combat" }] };
  const tabs = orderedTabs(APP, org);
  expect(tabNameProblem("  ", takenNames(tabs))).toBe("Give the tab a name.");
  expect(tabNameProblem("cleric", takenNames(tabs))).toBe('A tab has the name "cleric" already. Give this tab a different name.');
  expect(tabNameProblem("BACKGROUND", takenNames(tabs))).toBe('A tab has the name "BACKGROUND" already. Give this tab a different name.');
  expect(tabNameProblem("combat", takenNames(tabs))).not.toBe("");
  expect(tabNameProblem("All", takenNames(tabs))).not.toBe("");
  // A user tab can keep its own name.
  expect(tabNameProblem("combat", takenNames(tabs, "user/1"))).toBe("");
  expect(tabNameProblem("Healing", takenNames(tabs))).toBe("");
});

test("Reset lists only the lines that apply", () => {
  expect(hasOrganization({})).toBe(false);
  const org: Organization = {
    tabRow: ["race"],
    hidden: ["background"],
    userTabs: [
      { id: "user/1", name: "Combat" },
      { id: "user/2", name: "Healing" },
    ],
    orders: { "class/cleric": ["divine-domain"] },
  };
  expect(hasOrganization(org)).toBe(true);
  expect(resetLines(org, orderedTabs(APP, org))).toEqual([
    "The order of the entries that you changed. Each tab gets the order of the app again.",
    "The order of the tabs.",
    "Your 2 tabs: Combat, Healing.",
    "The hidden tab Background shows again.",
  ]);
  expect(resetLines({ hidden: ["race", "background"] }, orderedTabs(APP, { hidden: ["race", "background"] }))).toEqual([
    "The hidden tabs Race, Background show again.",
  ]);
  expect(resetLines({ userTabs: [{ id: "user/1", name: "Combat" }] }, [])).toEqual(["Your tab: Combat."]);
});

test("a user tab holds a copy of an item row (ORC-562)", () => {
  const staff: TabItem = { kind: "item", id: "item/magic-weapons/staff-of-fire", item: { name: "Staff of Fire" } as InventoryItem, options: [] };
  const app = [ALL, { id: "items", label: "Items", items: [staff] } satisfies AppTab];
  const made = addUserTab({}, "Combat");
  const org = toggleCopy(made.organization, made.id, staff.id);
  expect(orderedTabs(app, org).find((t) => t.id === made.id)?.items).toEqual([staff]);
});
