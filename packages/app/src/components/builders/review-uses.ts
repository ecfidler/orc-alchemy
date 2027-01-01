// The rows of the Review uses page (ORC-207, docs/design/homebrew-forms.md,
// "Review uses page"): each feature of a pack that has no uses and whose
// text gives suggested uses or a hint. The features are the :traits of a
// race, subrace, background, class, subclass, feat and monster, as the forms
// have them, and a feat's own entry, from its :description. pageRows adds the
// rows of a resource and its options and of the Wild Shape limits of a circle
// (review-resource-rows.ts, ORC-480, ORC-658), and
// suggestedOffer gives what the offer of the import log writes. This module
// only reads a pack and makes the changed items; the page shows the rows, and
// the store saves the items (useHomebrew saveItems).

import { CONTENT_TYPES, isStoredMap, itemAt, tag, untag } from "@orc-alchemy/engine/2014/stored";
import type { Choice } from "../../engine/builder-choices.ts";
import { trimmedString } from "../../engine/content.ts";
import type { ContentType, StoredMap, StoredPlugin } from "../../engine/engine-2014.ts";
import type { CreatureName } from "../../engine/monsters.ts";
import { AMOUNT_FIELD } from "../../resources/pack-keys.ts";
import type { ItemChange } from "../../state/homebrew.ts";
import { FEATURE_LIST } from "./feature-fields.tsx";
import { type Options, type Path, setIn } from "./fields.tsx";
import { MONSTER_FEATURES } from "./MonsterForm.tsx";
import { featureName } from "./resource-suggestion-form.ts";
import {
  draftStores,
  parseRowId,
  RESOURCE_HOLDERS,
  type ResourceDraft,
  type ResourcePageRow,
  type RowIdParts,
  resourceRows,
  rowId,
  rowlessSelections,
  startResourceDraft,
  withResourceDrafts,
} from "./review-resource-rows.ts";
import { suggestedUsesValue } from "./suggested-resources.ts";
import { readFeatureText, suggestedTypeOption, type TypeSuggestion, type UsesHint, type UsesSuggestion } from "./suggested-uses.ts";
import { usesKind } from "./uses.ts";

type TransitMap = StoredMap;

/** The content types whose forms have a feature list. */
const WITH_FEATURES: ContentType[] = [
  "orcpub.dnd.e5/monsters",
  "orcpub.dnd.e5/backgrounds",
  "orcpub.dnd.e5/races",
  "orcpub.dnd.e5/subraces",
  "orcpub.dnd.e5/classes",
  "orcpub.dnd.e5/subclasses",
  "orcpub.dnd.e5/feats",
];

/** The content types whose items have features, in the order of My Content, with the name of one item. */
export const FEATURE_HOLDERS = CONTENT_TYPES.filter(({ type }) => WITH_FEATURES.includes(type));

/** One feature with no uses whose text gives suggested uses or a hint. */
export interface UsesRow {
  kind: "uses";
  /**
   * Names the row in its pack: its content type, its item key, the place
   * of the feature and its name. It stays the same after a reload, so the
   * skipped rows (state/skipped-uses.ts) use it.
   */
  id: string;
  /** The tagged content type of the item. */
  contentType: string;
  /** The tagged key of the item in the pack. */
  key: string;
  /** "race", "feat" … */
  one: string;
  itemName: string;
  /** The path of the feature in its item: ["traits", i], or [] for a feat's own entry. */
  path: Path;
  /** The name of the feature. For a feat's own entry, "Feat". */
  featureName: string;
  /** Names the row's controls, as the forms name a feature: "<Item> <Feature>", such as "Tidecaller Song of Courage". */
  name: string;
  /** The stored feature: a trait, or the feat itself. */
  feature: TransitMap;
  uses: UsesSuggestion | UsesHint;
  /** The suggested type, only when the stored type is Other and the type list of the form has it, as the form shows its line. */
  type: { suggestion: TypeSuggestion; value: unknown } | null;
  /** The type list of the form, as its Type select has it. */
  types: Options;
  /**
   * Whose level a level amount counts: a class feature counts its class,
   * named as the class form names it; a subclass feature counts its class,
   * by the key without its "~:"; any other feature counts the character
   * level (null). levelName gives the name that the uses control takes.
   */
  level: { className: string } | { parentClass: string } | null;
}

/**
 * The class whose level a level amount of the row counts, as the uses
 * control takes it, and named as the class and subclass forms name it: a
 * class feature by the class's name, a subclass feature by the name of its
 * class in classes (the class list of the forms). Null for the character
 * level.
 */
export function levelName({ level }: UsesRow, classes: readonly Choice[]): string | null {
  if (level === null) return null;
  if ("className" in level) return level.className;
  return classes.find((c) => c.key === level.parentClass)?.name ?? "Class";
}

/** Whose level a level amount of the item's features counts (UsesRow level). */
function levelOf(type: ContentType, item: TransitMap): UsesRow["level"] {
  // As ClassForm.tsx and SubclassForm.tsx give it to their feature lists.
  if (type === "orcpub.dnd.e5/classes") return { className: trimmedString(item[tag("name")]) || "Class" };
  if (type === "orcpub.dnd.e5/subclasses") return { parentClass: untag(item[tag("class")]) };
  return null;
}

/** The row of one feature, or null when it has uses or its text gives no uses and no hint. */
function rowOf(
  holder: { type: ContentType; one: string },
  key: string,
  itemName: string,
  path: Path,
  rowName: string,
  feature: TransitMap,
  types: Options,
  level: UsesRow["level"],
): UsesRow | null {
  if (usesKind(feature[tag("frequency")]) !== "none") return null;
  const description = feature[tag("description")];
  const name = feature[tag("name")];
  const reading =
    typeof description === "string"
      ? readFeatureText(description, {
          name: typeof name === "string" ? name : undefined,
          // A pool text in the features of an item that can store a resource gives no row here (suggested-resources.ts).
          resources: RESOURCE_HOLDERS.some((h) => h.type === holder.type),
        })
      : null;
  if (reading?.uses == null) return null;
  const option = suggestedTypeOption(reading.type, feature[tag("type")], types);
  return {
    kind: "uses",
    id: rowId({ type: holder.type, key: untag(key), at: path.join("/"), name: rowName }),
    contentType: tag(holder.type),
    key,
    one: holder.one,
    itemName,
    path,
    featureName: rowName,
    name: `${itemName} ${rowName}`,
    feature,
    uses: reading.uses,
    type: option && reading.type ? { suggestion: reading.type, value: option[0] } : null,
    types,
    level,
  };
}

const cache = new WeakMap<object, UsesRow[]>();

/**
 * The rows of a stored pack (its plugin, Transit-encoded): in the order of
 * FEATURE_HOLDERS, then by item key, then in the order of the features. A
 * feat's own entry comes before its features. The rows of a plugin object
 * are worked out once.
 */
export function usesRows(plugin: StoredPlugin): UsesRow[] {
  const known = cache.get(plugin);
  if (known) return known;
  const rows: UsesRow[] = [];
  for (const holder of FEATURE_HOLDERS) {
    const items = (plugin as StoredMap)[tag(holder.type)];
    if (!isStoredMap(items)) continue;
    const types = holder.type === "orcpub.dnd.e5/monsters" ? MONSTER_FEATURES.types : FEATURE_LIST.types;
    for (const key of Object.keys(items).sort()) {
      const item = items[key];
      if (!isStoredMap(item)) continue;
      const itemName = trimmedString(item[tag("name")]) || untag(key);
      const level = levelOf(holder.type, item);
      const add = (row: UsesRow | null) => row && rows.push(row);
      if (holder.type === "orcpub.dnd.e5/feats") add(rowOf(holder, key, itemName, [], "Feat", item, FEATURE_LIST.types, null));
      const traits = item[tag("traits")];
      if (!Array.isArray(traits)) continue;
      traits.forEach((trait, i) => {
        if (isStoredMap(trait)) add(rowOf(holder, key, itemName, ["traits", i], featureName(trimmedString(trait[tag("name")]), i), trait, types, level));
      });
    }
  }
  cache.set(plugin, rows);
  return rows;
}

/** A row of the page: plain uses, or a resource, an option, a selection or Wild Shape limits (review-resource-rows.ts). */
export type PageRow = UsesRow | ResourcePageRow;

const HOLDER_ORDER = FEATURE_HOLDERS.map(({ type }) => tag(type));
/** The place of a row in its item: a feat's own entry first, then each feature by its index, then the selections. */
const placeOf = (row: PageRow) => (row.kind === "uses" ? (row.path.length === 0 ? -1 : Number(row.path[1])) : row.place);
const compare = (a: PageRow, b: PageRow) =>
  HOLDER_ORDER.indexOf(a.contentType) - HOLDER_ORDER.indexOf(b.contentType) || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0) || placeOf(a) - placeOf(b);

/** The rows of each plugin object, for the creatures that they were worked out with. */
const pageCache = new WeakMap<object, { creatures: readonly CreatureName[]; rows: PageRow[] }>();

/**
 * All the rows of the Review uses page of a stored pack: the rows of plain uses (usesRows) and the rows of a resource
 * and its options (resourceRows), in the order of usesRows, each item in the order of its features. A row of plain
 * uses comes before a row of a resource or an option of the same feature. `creatures` are those of the
 * content (use-creature-names.ts), for the Wild Shape limits of a circle. The rows of a plugin object are worked
 * out once for a list of creatures.
 */
export function pageRows(plugin: StoredPlugin, creatures: readonly CreatureName[]): PageRow[] {
  const known = pageCache.get(plugin);
  if (known?.creatures === creatures) return known.rows;
  const rows = [...usesRows(plugin), ...resourceRows(plugin, creatures)].sort(compare);
  pageCache.set(plugin, { creatures, rows });
  return rows;
}

/** The rows that a count of features counts: Wild Shape limits do not count a feature again that has a different row. */
function countedRows(rows: readonly PageRow[]): PageRow[] {
  const placeId = (row: PageRow) => JSON.stringify([row.contentType, row.key, placeOf(row)]);
  const others = new Set(rows.filter((row) => row.kind !== "wild-shape").map(placeId));
  return rows.filter((row) => row.kind !== "wild-shape" || !others.has(placeId(row)));
}

/** The number of rows of a feature: all but the selection rows. */
export const countFeatures = (rows: readonly PageRow[]) => countedRows(rows).filter((row) => row.kind !== "selection").length;

/** The number of rows of the pack that are not skipped: the "N features may have uses" of the import log and My Content. */
export const usesCount = (plugin: StoredPlugin, skipped: readonly string[], creatures: readonly CreatureName[]) =>
  countedRows(pageRows(plugin, creatures).filter((row) => !skipped.includes(row.id))).length;

/** What the user set in a row: checked or not, and the choice of uses and type, or the resource or the cost. */
export type PageDraft = { checked: boolean; kind: "uses"; choice: RowChoice } | ResourceDraft;

/** A row starts checked when it has a suggestion and is not skipped. A row of a resource or an option always has one. */
export function startDraft(row: PageRow, skipped: boolean): PageDraft {
  if (row.kind !== "uses") return startResourceDraft(row, skipped);
  return { checked: row.uses.kind === "suggestion" && !skipped, kind: "uses", choice: startChoice(row) };
}

/** True when the row has a suggestion: after Save, an unchecked row with a suggestion is skipped. */
export const hasSuggestion = (row: PageRow) => row.kind !== "uses" || row.uses.kind === "suggestion";

/**
 * The rows that Save writes, with their drafts: the checked rows that store something (a uses row with uses, an option
 * with a cost), without an option row whose resource row is not one of them. draftOf gives the draft of a row by id,
 * or undefined for a row that the page does not show.
 */
export function rowsToSave(rows: readonly PageRow[], draftOf: (id: string) => PageDraft | undefined): { row: PageRow; draft: PageDraft }[] {
  const stores = (row: PageRow) => {
    const draft = draftOf(row.id);
    if (!draft?.checked) return false;
    return draft.kind === "uses" ? draft.choice.frequency !== undefined : draftStores(draft);
  };
  return rows.flatMap((row) => {
    if (!stores(row)) return [];
    if ((row.kind === "option" || row.kind === "selection") && row.needs !== undefined) {
      const resource = rows.find((r) => r.id === row.needs);
      if (!resource || !stores(resource)) return [];
    }
    return [{ row, draft: draftOf(row.id)! }];
  });
}

/**
 * The items of the pack with the drafts of their rows, one change for each item, as the store saves them (useHomebrew
 * saveItems): the plain uses (withChoices), then the costs and the resources (withResourceDrafts). Throws when an item
 * of a row is no longer in the pack.
 */
export function pageChanges(plugin: StoredPlugin, entries: readonly { row: PageRow; draft: PageDraft }[]): ItemChange[] {
  const byItem = new Map<string, { row: PageRow; draft: PageDraft }[]>();
  for (const entry of entries) {
    const id = JSON.stringify([entry.row.contentType, entry.row.key]);
    byItem.set(id, [...(byItem.get(id) ?? []), entry]);
  }
  return [...byItem.values()].map((ofItem) => {
    const { contentType, key, itemName } = ofItem[0].row;
    const item = itemAt(plugin, contentType, key);
    if (!isStoredMap(item)) throw new Error(`${itemName} is no longer in the pack`);
    const uses = ofItem.flatMap(({ row, draft }) => (row.kind === "uses" && draft.kind === "uses" ? [{ row, choice: draft.choice }] : []));
    const others = ofItem.flatMap(({ row, draft }) => (row.kind !== "uses" && draft.kind !== "uses" ? [{ row, draft }] : []));
    return { contentType, key, item: withResourceDrafts(withChoices(item, uses), others) };
  });
}

/** What the offer of the import log adds to a pack (suggestedOffer). */
export interface SuggestedOffer {
  /** The rows that the offer writes. */
  rows: PageRow[];
  /** The changed items, as Save on the Review uses page writes the rows as they start. */
  changes: ItemChange[];
  /**
   * The number of rows of each kind: plain uses, resources (also a resource in place of a plain use), and options (a
   * feature or a selection, also a selection with no row whose costs a resource writes), and Wild Shape limits. features
   * counts the rows of a feature: all but the selection rows, and no Wild Shape limits of a feature with a different row.
   */
  counts: { uses: number; resources: number; options: number; wildShape: number; features: number };
}

/**
 * What the offer of the import log ("Add the N suggested uses") writes to a pack: each row of the page with a
 * suggestion that is not skipped, as it starts, without an option whose resource row is skipped. These are the items
 * that Save on the Review uses page writes when the user changes no row. A hint row is not one of them.
 */
export function suggestedOffer(plugin: StoredPlugin, skipped: readonly string[], creatures: readonly CreatureName[]): SuggestedOffer {
  const rows = pageRows(plugin, creatures).filter((row) => hasSuggestion(row) && !skipped.includes(row.id));
  const saved = rowsToSave(rows, (id) => {
    const row = rows.find((r) => r.id === id);
    return row && startDraft(row, false);
  });
  const kinds = saved.map(({ row }) => row.kind);
  const rowless = saved.reduce((n, { row }) => n + (row.kind === "resource" ? rowlessSelections(row).length : 0), 0);
  return {
    rows: saved.map(({ row }) => row),
    changes: pageChanges(plugin, saved),
    counts: {
      uses: kinds.filter((k) => k === "uses").length,
      resources: kinds.filter((k) => k === "resource").length,
      options: kinds.filter((k) => k === "option" || k === "selection").length + rowless,
      wildShape: kinds.filter((k) => k === "wild-shape").length,
      features: countFeatures(saved.map(({ row }) => row)),
    },
  };
}

/** Where the feature of a row id is: its item (content type and key), the index in :traits, and the parts of the id. Undefined for a selection or a feat's own entry. */
function featureOfId(id: string): { item: string; index: number; parts: RowIdParts } | undefined {
  const parts = parseRowId(id);
  const m = parts && /^traits\/(\d+)$/.exec(parts.at);
  return parts && m ? { item: JSON.stringify([parts.type, parts.key]), index: Number(m[1]), parts } : undefined;
}

/**
 * The skipped ids after a write of the saved rows. Each saved resource row takes its feature out of :traits, so the
 * later features of its item move down. The id of a later feature (a row of plain uses or of a resource or an option)
 * then gets the new index, and an id of a feature that went is left out. A feature with no name has the name "Feature
 * N" from its place (featureName), so its id gets the new name too. Compute the ids to skip against the rows before
 * the write, then give them to this function.
 */
export function shiftSkipped(skipped: readonly string[], saved: readonly PageRow[]): string[] {
  const gone = new Map<string, number[]>();
  for (const row of saved) {
    const at = row.kind === "resource" ? featureOfId(row.id) : undefined;
    if (at) gone.set(at.item, [...(gone.get(at.item) ?? []), at.index]);
  }
  return skipped.flatMap((id) => {
    const at = featureOfId(id);
    const removed = at && gone.get(at.item);
    if (!at || !removed) return [id];
    if (removed.includes(at.index)) return [];
    const down = removed.filter((i) => i < at.index).length;
    if (down === 0) return [id];
    const index = at.index - down;
    const name = at.parts.name === featureName("", at.index) ? featureName("", index) : at.parts.name;
    return [rowId({ ...at.parts, at: `traits/${index}`, name })];
  });
}

/** "1 feature may have interactivity to set up", "3 features may have interactivity to set up" (ORC-547). */
export const usesCountText = (n: number) => `${n} ${n === 1 ? "feature may" : "features may"} have interactivity to set up`;

/** The link of the Review interactivity page of a pack (ORC-547). */
export const reviewUsesPath = (pack: string) => `/content/review-interactivity/${encodeURIComponent(pack)}`;

/** What the user chose in a row: the frequency to store (undefined for none), and the type to store. */
export interface RowChoice {
  frequency: TransitMap | undefined;
  /** The app amount (:orc-alchemy.content/amount) of uses by level, or undefined for none. */
  amount?: TransitMap;
  type: unknown;
}

/**
 * The choice that a row starts with: the suggested uses as the uses control
 * writes them (a hint has none), with the table of uses by level
 * (suggestedUsesValue), and the suggested type, or else the stored type.
 */
export function startChoice(row: UsesRow): RowChoice {
  const type = row.type ? row.type.value : row.feature[tag("type")];
  if (row.uses.kind !== "suggestion") return { frequency: undefined, type };
  const { frequency, amount } = suggestedUsesValue(row.uses.uses);
  return { frequency, ...(amount ? { amount } : {}), type };
}

/**
 * The item with the choices of its rows, as the form writes them: :frequency
 * at the path of each feature, and :type when the choice differs from the
 * stored type. A choice with no uses changes nothing. A type of "" stores no type, as the
 * monster's Other. Every other key stays.
 */
export function withChoices(item: StoredMap, choices: { row: UsesRow; choice: RowChoice }[]): StoredMap {
  return choices.reduce<unknown>((result, { row, choice }) => {
    // A row with no uses writes nothing, not even its type. The page does not send such a row; this is a safety net.
    if (choice.frequency === undefined) return result;
    const withUses = setIn(result, [...row.path, "frequency"], choice.frequency);
    // Uses by level have a table (ORC-477), as the form stores it.
    const withFrequency = choice.amount === undefined ? withUses : setIn(withUses, [...row.path, AMOUNT_FIELD], choice.amount);
    if (choice.type === row.feature[tag("type")]) return withFrequency;
    return setIn(withFrequency, [...row.path, "type"], choice.type === "" ? undefined : choice.type);
  }, item) as StoredMap;
}
