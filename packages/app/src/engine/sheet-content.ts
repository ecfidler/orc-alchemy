// The names of the items that the Inventory shows and the built character of the old engine does not have (ORC-105). The
// SRD part is from the engine's content lists (srd-lists.ts). The custom magic items give the rest. The sheet itself
// takes its names from the records of the new engine (sheet-records.ts).
import type { Built2014, ContentItem } from "@pubdoor/dmv";
import { useEffect, useState } from "react";
import { itemIdentity } from "../items/identity.ts";
import { engineMagicIds, magicItemList } from "../items/item-lines.ts";
import { isMap, MAGIC_ITEM_NS, magicItemKey, magicItemName, nameToKw, untag, WEAPON_NS } from "./content.ts";
import type { Content } from "./engine.ts";
import { keyToName } from "./sheet-text.ts";
import { type SrdListName, srdList } from "./srd-lists.ts";

/** The names of the items. A key that is not in the map shows as a name made from the key. */
export interface SheetContent {
  /** The name of each weapon, armor, piece of equipment, tool, treasure and magic item, by key: "crossbow-light" to "Crossbow, light". */
  itemNames: ReadonlyMap<string, string>;
}

/** The SRD part of the sheet content, with the base items that a custom magic item can name. */
interface SrdContent extends SheetContent {
  /** The weapons and the ammunition: the bases of a custom magic weapon. */
  baseWeapons: ContentItem[];
  baseArmor: ContentItem[];
  /** The identities of the engine's own magic items: a custom magic item with such an option key does not change its name. */
  engineMagic: ReadonlySet<string>;
}

const W = WEAPON_NS;

/** The SRD lists of the sheet content. The magic items are apart, because their list is large. */
const BASE_LISTS = ["weapons", "armor", "equipment", "treasure"] as const satisfies readonly SrdListName[];

function srdContent(lists: Record<(typeof BASE_LISTS)[number], ContentItem[]>, magicItems: ContentItem[]): SrdContent {
  const items = [...lists.weapons, ...lists.armor, ...lists.equipment, ...lists.treasure, ...magicItems];
  return {
    itemNames: new Map(items.map((item) => [item.key, item.name])),
    baseWeapons: [...lists.weapons, ...lists.equipment.filter((item) => item[`${W}type`] === "ammunition")],
    baseArmor: lists.armor,
    engineMagic: engineMagicIds(magicItems),
  };
}

// The SRD content, without and with the magic item list: the loads that run or are done, and their results.
type SrdKind = "base" | "withMagicItems";
const pendingLoads = new Map<SrdKind, Promise<SrdContent>>();
const loadedContent = new Map<SrdKind, SrdContent>();

/**
 * Loads the SRD part of the sheet content, one time for each kind. The magic item list is
 * 734 KB, so it loads only for a character that carries a magic item. A load that fails is not kept, so the next
 * call tries again.
 */
function loadSrdContent(kind: SrdKind): Promise<SrdContent> {
  let load = pendingLoads.get(kind);
  if (load === undefined) {
    load = Promise.all([Promise.all(BASE_LISTS.map((name) => srdList(name))), kind === "withMagicItems" ? srdList("magic-items") : []]).then(
      ([lists, magicItems]) => {
        const content = srdContent(Object.fromEntries(BASE_LISTS.map((name, i) => [name, lists[i]])) as Parameters<typeof srdContent>[0], magicItems);
        loadedContent.set(kind, content);
        return content;
      },
      (error) => {
        pendingLoads.delete(kind);
        throw error;
      },
    );
    pendingLoads.set(kind, load);
  }
  return load;
}

/**
 * The weapon subtypes that a custom magic weapon can name for a group of base weapons, as the engine's weapon-subtypes
 * has them; another subtype is the key of one base. The magic item form offers only two of them.
 */
const WEAPON_SUBTYPES = ["axe", "sword", "staff"];

/**
 * The base weapons of a custom magic weapon, as the engine's expand-weapon finds them from its subtypes: all of
 * them for "all", the weapons of a subtype such as "sword", and the weapons whose key is a subtype. None for a
 * weapon of its own kind ("other") and for one with no subtype.
 */
function baseWeaponsOf(item: Record<string, unknown>, srd: SrdContent): ContentItem[] {
  const raw = item[`~:${MAGIC_ITEM_NS}subtypes`];
  const subtypes = (Array.isArray(raw) ? raw : []).map(untag);
  if (subtypes.length === 0 || subtypes.includes("other")) return [];
  if (subtypes.includes("all")) return srd.baseWeapons;
  return srd.baseWeapons.filter((base) => {
    const subtype = String(base[`${W}subtype`] ?? "");
    return (WEAPON_SUBTYPES.includes(subtype) && subtypes.includes(subtype)) || subtypes.includes(base.key);
  });
}

/**
 * The name of a custom magic item, added to the map. The engine keys an item by its name. It makes a weapon or an armor
 * with more than one base item into one item for each base, named "<item>, <base>" and keyed by that name, such as
 * "Emberbrand, Longsword" and "emberbrand-longsword"; a weapon with one base keeps its own name and key. The engine
 * gives its own item for an option key that both have, so that item keeps its name (docs/design/compendium.md, "Two
 * items with the same key").
 */
function addCustomItem(item: Record<string, unknown>, srd: SrdContent, itemNames: Map<string, string>) {
  const name = magicItemName(item);
  if (name === "") return;
  const list = magicItemList(item);
  const add = (key: string, value: string) => {
    if (!srd.engineMagic.has(itemIdentity(list, key))) itemNames.set(key, value);
  };
  add(magicItemKey(item), name);
  const type = untag(item[`~:${MAGIC_ITEM_NS}type`]);
  // For armor, a name for each base is enough: a name that the engine does not make is not read.
  const bases = type === "weapon" ? baseWeaponsOf(item, srd) : type === "armor" ? srd.baseArmor : [];
  if (type === "weapon" && bases.length === 1) return;
  for (const base of bases) add(nameToKw(`${name}, ${base.name}`), `${name}, ${base.name}`);
}

/** The SRD names with the custom magic items of the content. Content with no custom magic item gives the SRD names. */
function withCustom(srd: SrdContent, magicItems: Content["magicItems"]): SheetContent {
  if (!Array.isArray(magicItems) || magicItems.length === 0) return srd;
  const itemNames = new Map(srd.itemNames);
  for (const item of magicItems) if (isMap(item)) addCustomItem(item, srd, itemNames);
  return { itemNames };
}

// The last results of sheetContent, the newest first. Each component that reads a character asks for the same one. Two
// are kept: the one of the open character, and the one of a draft with other custom content beside it (ORC-598).
let memo: { srd: SrdContent; magicItems: Content["magicItems"]; result: SheetContent }[] = [];

function sheetContent(srd: SrdContent, { magicItems }: Content): SheetContent {
  const kept = memo.find((m) => m.srd === srd && m.magicItems === magicItems);
  const entry = kept ?? { srd, magicItems, result: withCustom(srd, magicItems) };
  if (memo[0] !== entry) memo = [entry, ...memo.filter((m) => m !== entry)].slice(0, 2);
  return entry.result;
}

/**
 * Loads the SRD sheet content without the magic items, so that the first Inventory of a page has its names at
 * its first render (EngineGate waits for it). It does not reject: after a failed load, the Inventory shows the names
 * made from the keys, and useSheetContent tries the load again.
 */
export const preloadSheetContent = (): Promise<void> =>
  loadSrdContent("base").then(
    () => undefined,
    (error) => console.error(error),
  );

/** The name of an SRD item that is not a magic item, by its key, from the loaded lists; before they load, the name made from the key. */
export const itemName = (key: string): string => loadedContent.get("base")?.itemNames.get(key) ?? keyToName(key);

/** The SRD content that the character needs: with the magic item list when it carries a magic weapon, magic armor or another magic item. */
const srdKindOf = (built: Built2014): SrdKind =>
  [built["magic-weapons"], built["magic-armor"], built["magic-items"]].some((inventory) => Object.keys(inventory ?? {}).length > 0) ? "withMagicItems" : "base";

/** Loads the sheet content of a built character and its content. Rejects when a content list does not load. */
export async function loadSheetContent(built: Built2014, content: Content = { homebrew: undefined }): Promise<SheetContent> {
  return sheetContent(await loadSrdContent(srdKindOf(built)), content);
}

/**
 * The sheet content of the built character; null with no character, and until the content lists load. While the
 * magic item list loads, it is the content without the magic items. If a load fails, for example offline, the
 * content stays as it is: the Inventory then shows the names made from the keys for what it lacks,
 * and the next mount tries the load again.
 */
export function useSheetContent(built: Built2014 | null, content: Content): SheetContent | null {
  const kind = built === null ? null : srdKindOf(built);
  const [, setLoads] = useState(0);
  useEffect(() => {
    if (kind === null || loadedContent.has(kind)) return;
    let live = true;
    loadSrdContent(kind).then(
      () => live && setLoads((n) => n + 1),
      (error) => console.error(error),
    );
    return () => {
      live = false;
    };
  }, [kind]);
  const srd = kind === null ? undefined : (loadedContent.get(kind) ?? loadedContent.get("base"));
  return srd === undefined ? null : sheetContent(srd, content);
}
