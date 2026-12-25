// The content types of a stored 2014 pack, and the helpers that read and
// change its items.
// Spec: docs/design/2014-engine.md ("`.orcbrew` pipeline, conflict
// settlement, and static validation").

import { nameToKey } from "../core/name-key.ts";
import { KEYED_BY_NAME_TYPES_2014 } from "../rules2014/keyed-by-name.ts";
import {
  type Homebrew,
  isNothing,
  isStoredKeyword,
  isStoredMap,
  isStoredText,
  type StoredMap,
  type StoredPlugin,
  type StoredValue,
  tag,
  untag,
} from "./stored.ts";

const NAMESPACE = "orcpub.dnd.e5/";

/** The content types of a pack, in the order of the old My Content page, with the name for one item and for more. */
export const CONTENT_TYPES = [
  { type: "orcpub.dnd.e5/spells", one: "spell", many: "spells" },
  { type: "orcpub.dnd.e5/monsters", one: "monster", many: "monsters" },
  { type: "orcpub.dnd.e5/encounters", one: "encounter", many: "encounters" },
  { type: "orcpub.dnd.e5/backgrounds", one: "background", many: "backgrounds" },
  { type: "orcpub.dnd.e5/races", one: "race", many: "races" },
  { type: "orcpub.dnd.e5/subraces", one: "subrace", many: "subraces" },
  { type: "orcpub.dnd.e5/classes", one: "class", many: "classes" },
  { type: "orcpub.dnd.e5/subclasses", one: "subclass", many: "subclasses" },
  { type: "orcpub.dnd.e5/invocations", one: "eldritch invocation", many: "eldritch invocations" },
  { type: "orcpub.dnd.e5/boons", one: "pact boon", many: "pact boons" },
  { type: "orcpub.dnd.e5/feats", one: "feat", many: "feats" },
  { type: "orcpub.dnd.e5/languages", one: "language", many: "languages" },
  { type: "orcpub.dnd.e5/selections", one: "selection", many: "selections" },
] as const;

/** A content type of a pack, such as "orcpub.dnd.e5/spells". */
export type ContentType = (typeof CONTENT_TYPES)[number]["type"];

/** The type of the custom magic items. A pack has none: the old app keeps them outside of its packs. */
export const MAGIC_ITEMS = "orcpub.dnd.e5/magic-items";

/** The namespace of the fields of a custom magic item. */
export const MAGIC_ITEM_NAMESPACE = "orcpub.dnd.e5.magic-items/";

/**
 * The content types whose option key the engine makes from the name of the
 * item, and not from its stored key (ORC-402).
 */
export const KEYED_BY_NAME: ReadonlySet<string> = new Set([...KEYED_BY_NAME_TYPES_2014].map((type) => `${NAMESPACE}${type}`));

/** The content types whose items get the key of the name when they have no key of their own, as in the old engine. */
const NAME_IS_DEFAULT: ReadonlySet<string> = new Set<ContentType>([
  "orcpub.dnd.e5/races",
  "orcpub.dnd.e5/feats",
  "orcpub.dnd.e5/spells",
  "orcpub.dnd.e5/languages",
]);

/** The name part of a keyword name: "orcpub.dnd.e5/races" gives "races". */
export const unqualify = (name: string): string => name.slice(name.lastIndexOf("/") + 1);

/** True for a stored key with the namespace of the content types. */
export const isContentKey = (key: string): boolean => key.startsWith(`~:${NAMESPACE}`);

/** True for data with only strings as its keys, and at least one: the packs of a file by their names. */
export function isMultiPlugin(data: StoredMap): boolean {
  const keys = Object.keys(data);
  return keys.length > 0 && keys.every(isStoredText);
}

/** The items of one tagged content type in a pack, or undefined when it has none. */
export function itemsAt(plugin: StoredPlugin, taggedType: string): StoredMap | undefined {
  const items = plugin[taggedType];
  return isStoredMap(items) ? items : undefined;
}

/** One item of a pack, by its tagged type and key. */
export const itemAt = (plugin: StoredPlugin, taggedType: string, taggedKey: string): StoredValue | undefined => itemsAt(plugin, taggedType)?.[taggedKey];

/** The pack with one item replaced, by its tagged type and key. */
export const withItem = (plugin: StoredPlugin, taggedType: string, taggedKey: string, item: StoredValue): StoredPlugin => ({
  ...plugin,
  [taggedType]: { ...itemsAt(plugin, taggedType), [taggedKey]: item },
});

/** The pack without one item, or the same pack when it does not have the item. */
export function withoutItem(plugin: StoredPlugin, taggedType: string, taggedKey: string): StoredPlugin {
  const items = itemsAt(plugin, taggedType);
  if (items === undefined || !(taggedKey in items)) return plugin;
  const { [taggedKey]: _removed, ...rest } = items;
  return { ...plugin, [taggedType]: rest };
}

/**
 * True for a pack or an item that carries :disabled?, the flag of the old
 * app that turns it off. Any value but false and nil turns it off.
 */
export const disabledInFile = (value: unknown): boolean => isStoredMap(value) && !isNothing(value["~:disabled?"]);

/**
 * The key of the option that the engine makes from an item. `tagged` is the
 * key of the item in its pack.
 * - A class: `tagged`, also when the item has another key.
 * - A KEYED_BY_NAME type: the key of its name.
 * - A race, a feat, a spell or a language: its own key, else the key of its
 *   name.
 * - Another type: its own key.
 *
 * An item that has none of these gets `tagged`.
 */
export function optionKeyOf(contentType: string, item: StoredMap, tagged: string): string {
  if (contentType === "orcpub.dnd.e5/classes") return untag(tagged);
  const name = item["~:name"];
  const nameKey = typeof name === "string" && name !== "" ? nameToKey(name) : undefined;
  if (KEYED_BY_NAME.has(contentType) && nameKey !== undefined) return nameKey;
  return untag(item["~:key"] ?? (NAME_IS_DEFAULT.has(contentType) ? nameKey : undefined) ?? tagged);
}

/** One content item of a pack, with its place. */
export interface PackEntry {
  /** The stored key of the content type. */
  type: string;
  /** The stored key of the item. */
  key: string;
  item: StoredValue;
}

/** Each content item of a pack, in the order of the pack. */
export function packEntries(plugin: StoredPlugin): PackEntry[] {
  return Object.entries(plugin).flatMap(([type, items]) =>
    isContentKey(type) && isStoredMap(items) ? Object.entries(items).map(([key, item]) => ({ type, key, item })) : [],
  );
}

/** The place of an item in the data of an import. `pack` is set in a file with more than one pack. */
export interface ItemPlace {
  pack?: string;
  type: string;
  key: string;
}

function mapPluginItems(plugin: StoredPlugin, pack: string | undefined, fix: (item: StoredMap, place: ItemPlace) => StoredMap): StoredPlugin {
  return Object.fromEntries(
    Object.entries(plugin).map(([type, items]) => {
      if (!isContentKey(type) || !isStoredMap(items)) return [type, items];
      const place = pack === undefined ? { type } : { pack, type };
      return [type, Object.fromEntries(Object.entries(items).map(([key, item]) => [key, isStoredMap(item) ? fix(item, { ...place, key }) : item]))];
    }),
  );
}

/**
 * The data of an import with a fix applied to each content item that is a
 * map. A pack or an item that is not a map stays, for the validation to
 * skip.
 */
export function mapImportItems(data: StoredMap, fix: (item: StoredMap, place: ItemPlace) => StoredMap): StoredMap {
  if (!isMultiPlugin(data)) return mapPluginItems(data, undefined, fix);
  return Object.fromEntries(Object.entries(data).map(([pack, plugin]) => [pack, isStoredMap(plugin) ? mapPluginItems(plugin, pack, fix) : plugin]));
}

/** A background whose stored key is not the key of its name. */
export interface BackgroundKeyWarning {
  pack: string;
  name: string;
  key: string;
  /** The key of the name: the one a character gets the background by. */
  nameKey: string;
}

/**
 * The backgrounds whose stored key differs from the key of the name. The
 * engine keys a background option by its name, so a character with the
 * stored key does not find the background.
 */
export function backgroundKeyWarnings(homebrew: Homebrew): BackgroundKeyWarning[] {
  const type = "orcpub.dnd.e5/backgrounds";
  return Object.entries(homebrew).flatMap(([pack, plugin]) =>
    Object.entries((isStoredMap(plugin) && itemsAt(plugin, tag(type))) || {}).flatMap(([tagged, item]) => {
      const name = isStoredMap(item) ? item["~:name"] : undefined;
      if (!isStoredMap(item) || typeof name !== "string" || name === "") return [];
      const key = untag(item["~:key"] ?? tagged);
      const nameKey = optionKeyOf(type, item, tagged);
      return key === nameKey ? [] : [{ pack, name, key, nameKey }];
    }),
  );
}

/** True for a stored keyword that has a namespace. */
export const isQualifiedKey = (key: string): boolean => isStoredKeyword(key) && key.includes("/");
