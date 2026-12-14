// The app tabs of the box "Features & traits" (features-and-traits.md, "The tabs" and "Groups"; ORC-472): the row of
// tabs, and the items of each tab in their order. This module is the model only; a component draws the box from it.
import type { Edition } from "../engine/edition.ts";
import type { Sheet, SheetFeature } from "../engine/sheet.ts";
import { allFeatures, FEATURE_SECTIONS, type FeatureSection } from "../engine/sheet-features.ts";
import type { CharacterResource } from "../resources/resources.ts";
import { classOrder, type ResourceEntry, resourceEntries } from "../resources/sheet-resources.ts";

/** The id of an app tab: All, a class tab by its class key, Race, Background, Feats or Other. */
export type AppTabId = "all" | `class/${string}` | "race" | "background" | "feats" | "other";

/**
 * An item of a tab other than All. A resource group: the count of the resource of THIS class (a shared count has the
 * same count id in each class tab) and its options. A pick group: only with two picks or more. A plain entry.
 */
export type TabItem =
  | { kind: "resource"; id: string; entry: ResourceEntry; options: SheetFeature[] }
  | { kind: "pick"; id: string; name: string; options: SheetFeature[] }
  | { kind: "entry"; feature: SheetFeature };

/** An app tab: its id, its name in the row and its items. The All tab has no items: allSections gives its list. */
export interface AppTab {
  id: AppTabId;
  label: string;
  items: TabItem[];
}

/** The parts of the sheet that the tabs read. */
export type TabSheet = Pick<Sheet, "classes" | "features" | "resources">;

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);

/** The features of the four sections that are entries: the engine features that the resources replace are not. */
function entrySections(sheet: TabSheet): Sheet["features"] {
  const replaced = new Set(sheet.resources?.replaced);
  const features = sheet.resources?.features ?? sheet.features;
  const entries = (section: FeatureSection) => features[section].filter((feature) => !replaced.has(feature.id));
  return Object.fromEntries(FEATURE_SECTIONS.map((section) => [section, entries(section)])) as Sheet["features"];
}

/** The list of the All tab: the section Resources, then the four sections by type, in the order of the sheet. */
export interface AllSections {
  resources: ResourceEntry[];
  sections: [FeatureSection, SheetFeature[]][];
}

/**
 * The list of the All tab (features-and-traits.md, "The All tab"): the section Resources, one entry for each count,
 * then the sections by type, with the options of the resources and without the replaced engine features.
 */
export function allSections(sheet: TabSheet): AllSections {
  const entries = entrySections(sheet);
  return { resources: resourceEntries(sheet), sections: FEATURE_SECTIONS.map((section) => [section, entries[section]]) };
}

/**
 * The short name of an option below its group heading (features-and-traits.md, "Groups"): the name without the group
 * name at the start, with a colon after it, or at the end, with a space before it. A plural group name also matches
 * in the singular. Otherwise the name does not change.
 */
export function shortName(optionName: string, groupName: string): string {
  const names = groupName.endsWith("s") ? [groupName, groupName.slice(0, -1)] : [groupName];
  for (const name of names) {
    const start = `${name}: `;
    if (optionName.startsWith(start) && optionName.length > start.length) return optionName.slice(start.length);
    const end = ` ${name}`;
    if (optionName.endsWith(end) && optionName.length > end.length) return optionName.slice(0, -end.length);
  }
  return optionName;
}

/** The name of a tab item: the full name of an entry, or the name of a group. */
export const itemName = (item: TabItem) => (item.kind === "entry" ? item.feature.name : item.kind === "pick" ? item.name : item.entry.resource.name);

/** The order of a level in a class tab: an entry with no level goes after the entries of level 1. */
const levelRank = (level: number | null) => level ?? 1.5;

/** An item of a class tab with its level, for the order. */
type Ranked = { level: number | null; name: string; item: TabItem };

/** What the class tabs share: the resources, the options of each resource, the spent counts and the level of a resource. */
interface ClassContext {
  resources: CharacterResource[];
  options: Map<string, SheetFeature[]>;
  spent: Readonly<Record<string, number>>;
  levelOf: (r: CharacterResource) => number;
}

/** The items of a class tab: its resources by level and name, then its pick groups and plain entries by level and name. */
function classItems(key: string, features: SheetFeature[], { resources, options, spent, levelOf }: ClassContext): TabItem[] {
  const resourceItems = resources
    .filter((r) => r.classKey === key)
    .sort((a, b) => levelOf(a) - levelOf(b) || byName(a, b))
    .map(
      (resource): TabItem => ({
        kind: "resource",
        id: resource.id,
        entry: { resource, count: resource.count, spent: spent[resource.count.id] ?? 0 },
        options: options.get(resource.id) ?? [],
      }),
    );
  const picks = new Map<string, SheetFeature[]>();
  const ranked: Ranked[] = [];
  for (const feature of features) {
    if (feature.group?.kind === "pick") picks.set(feature.group.id, [...(picks.get(feature.group.id) ?? []), feature]);
    else ranked.push({ level: feature.level, name: feature.name, item: { kind: "entry", feature } });
  }
  for (const [id, group] of picks) {
    if (group.length < 2) {
      ranked.push({ level: group[0].level, name: group[0].name, item: { kind: "entry", feature: group[0] } });
      continue;
    }
    const levels = group.flatMap((f) => (f.level === null ? [] : [f.level]));
    const name = group[0].group?.name ?? id;
    ranked.push({ level: levels.length > 0 ? Math.min(...levels) : null, name, item: { kind: "pick", id, name, options: [...group].sort(byName) } });
  }
  ranked.sort((a, b) => levelRank(a.level) - levelRank(b.level) || a.name.localeCompare(b.name));
  return [...resourceItems, ...ranked.map((r) => r.item)];
}

/** The items of the Feats tab: by feat, the entries of one feat together, by name. */
function featItems(features: SheetFeature[]): TabItem[] {
  const featKey = (f: SheetFeature) => (f.source.kind === "feat" ? f.source.key : "");
  return [...features].sort((a, b) => featKey(a).localeCompare(featKey(b)) || byName(a, b)).map((feature) => ({ kind: "entry", feature }));
}

const plainItems = (features: SheetFeature[]): TabItem[] => [...features].sort(byName).map((feature) => ({ kind: "entry", feature }));

/**
 * The app tabs of a character (features-and-traits.md, "The app tabs"), in the order of the row: All, a tab for each
 * class (the highest class level first, a tie by the order of the builder), Race ("Species" for 2024), Background,
 * Feats and Other. A tab with no entry does not show; All always shows, with no items. Each entry is in one tab other
 * than All, by the kind of its Feature source. A 2024 sheet gets no group and no resource.
 */
export function appTabs(sheet: TabSheet, edition: Edition): AppTab[] {
  const groups = edition === "2014";
  const all = allFeatures(entrySections(sheet));
  const features: SheetFeature[] = groups ? all : all.map(({ group: _group, ...feature }) => feature);
  const resources = groups ? (sheet.resources?.resources ?? []) : [];
  const resourceIds = new Set(resources.map((r) => r.id));
  const options = new Map<string, SheetFeature[]>();
  const rest: SheetFeature[] = [];
  for (const feature of features) {
    const group = feature.group;
    if (group?.kind === "resource" && resourceIds.has(group.id)) options.set(group.id, [...(options.get(group.id) ?? []), feature]);
    else rest.push(feature);
  }
  for (const list of options.values()) list.sort(byName);
  // A 2024 class key has its pack ("srd52:fighter"); the Feature source of a 2024 class feature has the key without it.
  const sourceKey = (key: string) => (groups ? key : key.slice(key.indexOf(":") + 1));
  const order = classOrder(sheet);
  const classKeys = new Set(order.map(sourceKey));
  const of = (kind: string) => rest.filter((f) => f.source.kind === kind);
  const engineFeatures = allFeatures(sheet.features);
  const levelOf = (r: CharacterResource) => engineFeatures.find((f) => f.id === r.replaces)?.level ?? 0;
  const context: ClassContext = { resources, options, spent: sheet.resources?.spent ?? {}, levelOf };
  const classTabs = order.map((classKey): AppTab => {
    const key = sourceKey(classKey);
    const own = rest.filter((f) => f.source.kind === "class" && f.source.key === key);
    const label = sheet.classes.find((c) => c.key === classKey)?.name ?? key;
    return { id: `class/${key}`, label, items: classItems(key, own, context) };
  });
  // A class feature of a class that the sheet does not list has no class tab: it goes in Other.
  const other = rest.filter((f) => f.source.kind === "other" || (f.source.kind === "class" && !classKeys.has(f.source.key)));
  const tabs: AppTab[] = [
    ...classTabs,
    { id: "race", label: edition === "2024" ? "Species" : "Race", items: plainItems(of("race")) },
    { id: "background", label: "Background", items: plainItems(of("background")) },
    { id: "feats", label: "Feats", items: featItems(of("feat")) },
    { id: "other", label: "Other", items: plainItems(other) },
  ];
  return [{ id: "all", label: "All", items: [] }, ...tabs.filter((tab) => tab.items.length > 0)];
}
