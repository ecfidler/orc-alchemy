// The app tabs of the box "Features & traits" (ORC-472, features-and-traits.md, "The tabs" and "Groups"): the tab row,
// the groups of a class tab, the order of the items, and the short name of an option.

import { evaluate } from "@orc-alchemy/engine";
import { GOLDEN_CHARACTERS } from "@orc-alchemy/engine/golden/characters";
import { beforeAll, expect, test } from "vitest";
import { engine, loadEngine, type StrictEntity } from "../engine/engine.ts";
import type { FeatureSource, SheetFeatureGroup } from "../engine/feature-identity.ts";
import type { SheetFeature } from "../engine/sheet.ts";
import { toSheet2024 } from "../engine/sheet-2024.ts";
import type { InventoryItem } from "../items/inventory.ts";
import { clericPaladin, sheetOf, singleClass } from "../resources/test-characters.ts";
import { allRowIds } from "./closing.ts";
import { type AppTab, allSections, appTabs, itemName, shortName, type TabItem, type TabSheet } from "./tabs.ts";

beforeAll(() => loadEngine());

const withRaceAndBackground = (entity: StrictEntity) => {
  const e = engine();
  return e.select(e.select(entity, ["race"], "elf"), ["background"], "acolyte") as StrictEntity;
};

const tabIds = (tabs: AppTab[]) => tabs.map((tab) => [tab.id, tab.label]);
const tab = (tabs: AppTab[], id: string) => tabs.find((t) => t.id === id)!;
/** An item as a short text: "resource <id>", "pick <name>: <options>", or the name of an entry. */
const show = (item: TabItem) =>
  item.kind === "resource"
    ? `resource ${item.id}`
    : item.kind === "pick"
      ? `pick ${item.name}: ${item.options.map((o) => o.name).join(", ")}`
      : item.kind === "item"
        ? `item ${item.id}: ${item.options.map((o) => o.id).join(", ")}`
        : item.feature.name;

test("a cleric 6 / paladin 4 has the tabs All, Cleric, Paladin, Race, Background, and a Channel Divinity group with the shared count in each class tab", () => {
  const sheet = sheetOf(withRaceAndBackground(clericPaladin()));
  const tabs = appTabs(sheet, "2014");
  expect(tabIds(tabs)).toEqual([
    ["all", "All"],
    ["class/cleric", "Cleric"],
    ["class/paladin", "Paladin"],
    ["race", "Race"],
    ["background", "Background"],
  ]);
  expect(tab(tabs, "all").items).toEqual([]);
  const divinity = (id: string) => tab(tabs, id).items.find((item) => item.kind === "resource" && item.entry.resource.name === "Channel Divinity");
  const cleric = divinity("class/cleric");
  const paladin = divinity("class/paladin");
  if (cleric?.kind !== "resource" || paladin?.kind !== "resource") throw new Error("no Channel Divinity group");
  expect([cleric.id, paladin.id]).toEqual(["resource/cleric/channel-divinity", "resource/paladin/channel-divinity"]);
  expect(cleric.entry.count.id).toBe("shared/channel-divinity");
  expect(paladin.entry.count).toBe(cleric.entry.count);
  expect(paladin.entry.spent).toBe(cleric.entry.spent);
  expect(paladin.entry.resource.classKey).toBe("paladin");
  // Each class tab starts with its resources, and the options of a resource are its group, by name.
  expect(tab(tabs, "class/cleric").items[0]).toBe(cleric);
  expect(cleric.options.map((o) => shortName(o.name, cleric.entry.resource.name))).toContain("Turn Undead");
  expect(cleric.options.every((o) => o.group?.id === cleric.id)).toBe(true);
  expect(cleric.options.map((o) => o.name)).toEqual(cleric.options.map((o) => o.name).sort((a, b) => a.localeCompare(b)));
  // Each entry is in one tab other than All; the replaced engine feature is not an entry.
  const entries = tabs.flatMap((t) => t.items.flatMap((item) => (item.kind === "entry" ? [item.feature] : item.kind === "item" ? [] : item.options)));
  const { resources, sections } = allSections(sheet);
  const allEntries = sections.flatMap(([, list]) => list);
  expect(entries.map((f) => f.id).sort()).toEqual(allEntries.map((f) => f.id).sort());
  expect(allEntries.some((f) => sheet.resources?.replaced.includes(f.id))).toBe(false);
  expect(resources.map((r) => r.count.id)).toEqual(["shared/channel-divinity"]);
});

const INVOCATIONS = ["class", "warlock", "eldritch-invocations"];

test("a warlock with two invocations has the pick group Eldritch Invocations; with one, a plain entry with its full name", () => {
  const e = engine();
  const one = e.select(singleClass("warlock", 2, "the-fiend"), INVOCATIONS, "beast-speech") as StrictEntity;
  const two = e.select(one, INVOCATIONS, "armor-of-shadows") as StrictEntity;
  const twoTabs = appTabs(sheetOf(two), "2014");
  expect(tabIds(twoTabs)).toEqual([
    ["all", "All"],
    ["class/warlock", "Warlock"],
  ]);
  const group = tab(twoTabs, "class/warlock").items.find((item) => item.kind === "pick");
  expect(group && show(group)).toBe("pick Eldritch Invocations: Eldritch Invocation: Armor of Shadows, Eldritch Invocation: Beast Speech");
  expect(group?.kind === "pick" && group.id).toBe("pick/warlock/eldritch-invocations");
  const oneItems = tab(appTabs(sheetOf(one), "2014"), "class/warlock").items;
  expect(oneItems.some((item) => item.kind === "pick")).toBe(false);
  expect(oneItems.map(show)).toContain("Eldritch Invocation: Beast Speech");
});

const feature = (name: string, source: FeatureSource, level: number | null = null, group?: SheetFeatureGroup): SheetFeature => ({
  id: `${source.kind}/${name}`,
  source,
  level,
  type: "none",
  ...(group ? { group } : {}),
  name,
  text: "",
});
const sheetWith = (classes: [string, number][], traits: SheetFeature[]): TabSheet => ({
  classes: classes.map(([key, level]) => ({ key, name: key[0].toUpperCase() + key.slice(1), level, hitDie: 8, subclass: null })),
  features: { actions: [], bonusActions: [], reactions: [], traits },
});
const fighter = (): FeatureSource => ({ kind: "class", key: "fighter" });
const STYLE: SheetFeatureGroup = { kind: "pick", id: "pick/fighter/fighting-style", key: "fighting-style", name: "Fighting Style" };

test("a class tab: resources first, then by level and name; no level after level 1; a pick group at the level of its selection", () => {
  const sheet = sheetWith(
    [["fighter", 3]],
    [
      feature("Martial Archetype", fighter(), 3),
      feature("Action Surge", fighter(), 2),
      feature("Proficiencies", fighter(), null),
      feature("Second Wind", fighter(), 1),
      feature("Archery Fighting Style", fighter(), 1, STYLE),
      feature("Defense Fighting Style", fighter(), 1, STYLE),
    ],
  );
  expect(tab(appTabs(sheet, "2014"), "class/fighter").items.map(show)).toEqual([
    "pick Fighting Style: Archery Fighting Style, Defense Fighting Style",
    "Second Wind",
    "Proficiencies",
    "Action Surge",
    "Martial Archetype",
  ]);
  // The resources of a class come before its entries (the monk's Ki, from the engine).
  const monk = tab(appTabs(sheetOf(singleClass("monk", 2, "way-of-the-open-hand")), "2014"), "class/monk").items;
  expect(show(monk[0])).toBe("resource resource/monk/ki");
  expect(monk.slice(1).some((item) => item.kind === "resource")).toBe(false);
});

test("the Feats tab is by feat, with the entries of one feat together by name; Race, Background and Other by name", () => {
  const sheet = sheetWith(
    [],
    [
      feature("Tough", { kind: "feat", key: "tough" }),
      feature("Mobile: Dash", { kind: "feat", key: "mobile" }),
      feature("Alert", { kind: "feat", key: "alert" }),
      feature("Mobile", { kind: "feat", key: "mobile" }),
      feature("Trance", { kind: "race" }),
      feature("Darkvision", { kind: "race" }),
      feature("Alchemy Jug", { kind: "other" }),
    ],
  );
  const tabs = appTabs(sheet, "2014");
  expect(tabIds(tabs)).toEqual([
    ["all", "All"],
    ["race", "Race"],
    ["feats", "Feats"],
    ["other", "Other"],
  ]);
  expect(tab(tabs, "feats").items.map(show)).toEqual(["Alert", "Mobile", "Mobile: Dash", "Tough"]);
  expect(tab(tabs, "race").items.map(show)).toEqual(["Darkvision", "Trance"]);
});

/** The rows of a sheet: a staff with a count and options, a blade with an own count and no count, and potions. */
const ITEMS = [
  {
    identity: "magic-weapons/luck-blade",
    name: "Luck Blade",
    options: [{ name: "Luck", count: { id: "x", left: 1, count: 1, unit: "use", comesBack: "Dawn" } }],
  },
  { identity: "other-magic-items/potion-of-healing", name: "Potion of Healing", quantity: 3, consumable: true },
  {
    identity: "magic-weapons/staff-of-fire",
    name: "Staff of Fire",
    count: { id: "item/magic-weapons/staff-of-fire", left: 10, count: 10, unit: "charge", comesBack: "Dawn (1d6 + 4)" },
    options: [
      { name: "Fireball", cost: 3 },
      { name: "Wall of Fire", cost: 4 },
    ],
  },
] as InventoryItem[];

test("the Items tab comes after Feats and before Other, with the item rows and the entries of items together by name (ORC-562)", () => {
  const boots = { kind: "item" as const, key: "other-magic-items/boots-of-levitation" };
  const sheet = {
    ...sheetWith([], [feature("Oddity", { kind: "other" }), feature("Alert", { kind: "feat", key: "alert" }), feature("Boots of Levitation", boots)]),
    items: ITEMS,
  };
  const tabs = appTabs(sheet, "2014");
  expect(tabIds(tabs)).toEqual([
    ["all", "All"],
    ["feats", "Feats"],
    ["items", "Items"],
    ["other", "Other"],
  ]);
  expect(tab(tabs, "items").items.map(show)).toEqual([
    "Boots of Levitation",
    "item item/magic-weapons/luck-blade: item/magic-weapons/luck-blade/luck",
    "item item/other-magic-items/potion-of-healing: ",
    "item item/magic-weapons/staff-of-fire: item/magic-weapons/staff-of-fire/fireball, item/magic-weapons/staff-of-fire/wall-of-fire",
  ]);
  expect(tab(tabs, "items").items.map(itemName)).toEqual(["Boots of Levitation", "Luck Blade", "Potion of Healing", "Staff of Fire"]);
  // The section Items of the All tab has the rows with a count or a Use button; the entry stays in the section of its type.
  const all = allSections(sheet);
  expect(all.items.map((row) => row.item.name)).toEqual(["Potion of Healing", "Staff of Fire"]);
  expect(Object.fromEntries(all.sections).traits.map((f) => f.name)).toContain("Boots of Levitation");
  // Close all closes an item row, but no consumable item and no option of an item.
  const closed = allRowIds(all, tabs).filter((id) => id.startsWith("item/magic-weapons") || id.includes("potion"));
  expect(closed.sort()).toEqual(["item/magic-weapons/luck-blade", "item/magic-weapons/staff-of-fire"]);
});

test("the tab row: the highest class level first, a tie by the order of the builder, empty tabs hidden", () => {
  const traits = ["rogue", "fighter", "wizard"].map((key) => feature(`${key} feature`, { kind: "class", key }, 1));
  const ids = (classes: [string, number][]) => appTabs(sheetWith(classes, traits), "2014").map((t) => t.id);
  expect(
    ids([
      ["rogue", 3],
      ["fighter", 5],
      ["wizard", 3],
    ]),
  ).toEqual(["all", "class/fighter", "class/rogue", "class/wizard"]);
  expect(
    ids([
      ["wizard", 3],
      ["rogue", 3],
      ["fighter", 3],
    ]),
  ).toEqual(["all", "class/wizard", "class/rogue", "class/fighter"]);
  expect(appTabs(sheetWith([], []), "2014").map((t) => t.id)).toEqual(["all"]);
});

test("a 2024 sheet has the Race tab as Species, and no group and no resource", () => {
  const golden = GOLDEN_CHARACTERS.find((character) => character.name.startsWith("Fighter"))!;
  const built = evaluate(golden.checks[golden.checks.length - 1]!.entity, { rules: "2024" }).built;
  const tabs = appTabs(toSheet2024(built), "2024");
  expect(tabs.map((t) => t.id)).toContain("race");
  expect(tab(tabs, "race").label).toBe("Species");
  // The class key of the 2024 sheet has its pack ("srd52:fighter"); the tab holds the class features all the same.
  expect(tab(tabs, "class/fighter").label).toBe("Fighter");
  expect(tab(tabs, "class/fighter").items.length).toBeGreaterThan(0);
  expect(tabs.map((t) => t.id).indexOf("class/fighter")).toBe(1);
  // With the 2014 groups of a sheet, the 2024 tabs still have only plain entries.
  const paladin = appTabs(sheetOf(clericPaladin()), "2024");
  expect(paladin.flatMap((t) => t.items).every((item) => item.kind === "entry" && item.feature.group === undefined)).toBe(true);
});

test("shortName removes the group name from the start or the end of the option name", () => {
  expect(shortName("Channel Divinity: Turn Undead", "Channel Divinity")).toBe("Turn Undead");
  expect(shortName("Eldritch Invocation: Agonizing Blast", "Eldritch Invocations")).toBe("Agonizing Blast");
  expect(shortName("Archery Fighting Style", "Fighting Style")).toBe("Archery");
  expect(shortName("Empty Body: Invisibility", "Ki")).toBe("Empty Body: Invisibility");
  expect(shortName("Two Weapon Fighting", "Fighting Style")).toBe("Two Weapon Fighting");
  expect(shortName("Fighting Style", "Fighting Style")).toBe("Fighting Style");
});
