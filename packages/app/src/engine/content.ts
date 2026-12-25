// The content of one homebrew pack, as My Content lists it: one list per content type, in the order of CONTENT_TYPES.
// The helpers that read and change a stored pack are in @orc-alchemy/engine/2014/stored.
import { anyItems, CONTENT_TYPES, isStoredMap, itemsAt, MAGIC_ITEM_NAMESPACE, nameToKey, tag, textOf, untag } from "@orc-alchemy/engine/2014/stored";
import type { ContentType, StoredMap, StoredPlugin, StoredValue, ValidatorName } from "./engine-2014.ts";

/** The validator of the items of each content type. */
const VALIDATORS: Record<ContentType, ValidatorName> = {
  "orcpub.dnd.e5/spells": "spell",
  "orcpub.dnd.e5/monsters": "monster",
  "orcpub.dnd.e5/encounters": "encounter",
  "orcpub.dnd.e5/backgrounds": "background",
  "orcpub.dnd.e5/races": "race",
  "orcpub.dnd.e5/subraces": "subrace",
  "orcpub.dnd.e5/classes": "class",
  "orcpub.dnd.e5/subclasses": "subclass",
  "orcpub.dnd.e5/invocations": "invocation",
  "orcpub.dnd.e5/boons": "boon",
  "orcpub.dnd.e5/feats": "feat",
  "orcpub.dnd.e5/languages": "language",
  "orcpub.dnd.e5/selections": "selection",
};

/**
 * The fields of a pack content type's form (BuilderType) that come from the
 * content type: the type, its validator, and the name of one item. Throws
 * for a type that a pack does not have.
 */
export function packType(type: ContentType): { contentType: ContentType; validator: ValidatorName; one: string } {
  const entry = CONTENT_TYPES.find((t) => t.type === type);
  if (entry === undefined) throw new Error(`${type} is not a pack content type`);
  return { contentType: type, validator: VALIDATORS[type], one: entry.one };
}

/** The pack name that the old class list leaves off a class's name. */
export const DEFAULT_PACK = "Default Option Source";

/** A class's name as the old class list shows it: with its pack after it, unless the pack is the default one. */
export const classDisplayName = (name: string, pack: string) => (pack === DEFAULT_PACK ? name : `${name} (${pack})`);

/**
 * The name of a class without the name of its pack at the end, and the pack: classDisplayName names a pack class "Rune
 * Knight (Class Pack)", and a card shows "Rune Knight" with the pack small under it (ORC-429). A name that does not end
 * with its pack stays whole, with no pack.
 */
export function splitPack(full: string, pack: string | undefined): { name: string; pack?: string } {
  const suffix = pack === undefined ? "" : ` (${pack})`;
  return suffix && full.endsWith(suffix) && full.length > suffix.length ? { name: full.slice(0, -suffix.length), pack } : { name: full };
}

/** The field of an item that names its pack, its option source, Transit-encoded. */
export const OPTION_PACK = "~:option-pack";

/** Whether a value that is not in the stored form of homebrew is a map: an object that is not null and not an array. A stored value has isStoredMap. */
export const isMap = (value: unknown): value is StoredMap => typeof value === "object" && value !== null && !Array.isArray(value);

/** A stored string without the space around it, or "" for a value that is not a string. */
export const trimmedString = (value: unknown): string => (typeof value === "string" ? value.trim() : "");

// The readers of a stored value, which can be any value: the packs keep an item as its file has it. A reader gives only
// a value of its kind, so a form or a page needs no check of its own.

/** The items of a stored vector, set or list, as the engine reads them; [] for another value. */
export const listOf = (value: unknown): StoredValue[] => anyItems(value) ?? [];

/** A stored text without its Transit escape; undefined for another value. */
export const plainText = (value: unknown): string | undefined => (typeof value === "string" ? textOf(value) : undefined);

/** A stored map; an empty one for another value. */
export const mapOf = (value: unknown): StoredMap => (isStoredMap(value) ? value : {});

/** The maps of a stored list, such as the traits of an item, without its other items. */
export const maps = (value: unknown): StoredMap[] => listOf(value).filter(isStoredMap);

/** The rows of a stored list of maps, for a form: an item that is not a map is an empty row, so each row keeps its index in the list. */
export const mapRows = (value: unknown): StoredMap[] => listOf(value).map(mapOf);

/** True for a stored text or keyword, to filter the items of a vector or a set. */
export const isText = (value: unknown): value is string => typeof value === "string";

/**
 * The old app's own on/off flag, :disabled?, which an .orcbrew file can carry
 * on a pack or an item. The engine leaves out a pack or item that has it.
 */
const DISABLED = "~:disabled?";

/** The pack or item with the old app's flag that turns it off. */
export const withDisabledFlag = (value: StoredMap): StoredMap => ({ ...value, [DISABLED]: true });

/** The pack or item without the old app's flag. */
export function withoutDisabledFlag(value: StoredMap): StoredMap {
  const { [DISABLED]: _flag, ...rest } = value;
  return rest;
}

export interface PackItem {
  key: string;
  /** The key as the pack has it, for the store's item actions. */
  tagged: string;
  /** The name to show: the item's name, or its key if it has none. A class's name ends with its pack, as in the old class list. */
  name: string;
}

/** One pack's items of one content type, sorted by key as the old page sorts them. The plugin is Transit-encoded, as a stored pack is. */
export function packItems(pack: string, plugin: StoredPlugin, type: ContentType): PackItem[] {
  return Object.entries(itemsAt(plugin, tag(type)) ?? {})
    .map(([tagged, item]) => {
      const key = untag(tagged);
      const name = plainText(mapOf(item)["~:name"]) || key;
      return { key, tagged, name: type === "orcpub.dnd.e5/classes" ? classDisplayName(name, pack) : name };
    })
    .sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
}

/** The items of a pack in the order of CONTENT_TYPES, each with its content type and the name of one item of the type. */
export const allPackItems = (pack: string, plugin: StoredPlugin): (PackItem & { type: ContentType; one: string; many: string })[] =>
  CONTENT_TYPES.flatMap(({ type, one, many }) => packItems(pack, plugin, type).map((item) => ({ ...item, type, one, many })));

/**
 * What a pack holds, as a text: "7 spells, 3 subclasses, 2 selections". A content type with no item is not in the
 * text (ORC-423), and a pack with no item gives "No items".
 */
export function packContents(pack: string, plugin: StoredPlugin): string {
  const parts = CONTENT_TYPES.flatMap(({ type, one, many }) => {
    const n = packItems(pack, plugin, type).length;
    return n === 0 ? [] : [`${n} ${n === 1 ? one : many}`];
  });
  return parts.join(", ") || "No items";
}

/** The content type of the backgrounds, whose option key comes from the name (optionKeyOf). */
export const BACKGROUND_TYPE = "orcpub.dnd.e5/backgrounds" satisfies ContentType;

/** The namespace of the weapon fields of a weapon and of a magic weapon, such as "orcpub.dnd.e5.weapons/damage-die". */
export const WEAPON_NS = "orcpub.dnd.e5.weapons/";

/** A custom magic item's name, or "" without one. */
export const magicItemName = (item: StoredMap): string => {
  const name = item[`~:${MAGIC_ITEM_NAMESPACE}name`];
  return typeof name === "string" ? name : "";
};

/**
 * A custom magic item's key, from its name, as the old app made it:
 * "Warden's Plate" is "wardens-plate". A weapon or armor with subtypes gives
 * options keyed "<key>-<base>".
 */
export const magicItemKey = (item: StoredMap): string => nameToKey(magicItemName(item));

/** The content type of the feats. */
export const FEAT_TYPE: ContentType = "orcpub.dnd.e5/feats";

/**
 * Whether a value of a record is the same as no value: a field that the
 * user empties holds "", a checkbox that the user clears holds false, and
 * a list with no picks holds an empty list or set.
 */
function empty(value: unknown): boolean {
  if (value === undefined || value === "" || value === false) return true;
  if (typeof value !== "object" || value === null) return false;
  return Array.isArray(value) ? value.length === 0 : filled(value).length === 0;
}

/** The entries of the object that have a value. */
const filled = (record: object) => Object.entries(record).filter(([, value]) => !empty(value));

/**
 * Whether two values of a form's record are the same. The order of the keys
 * of an object does not count, and a key with an empty value is the same
 * as no key. Thus a change that the user reverses is not a change.
 */
export function sameRecord(a: unknown, b: unknown): boolean {
  if (Object.is(a, b) || (empty(a) && empty(b))) return true;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false;
  if (Array.isArray(a) || Array.isArray(b)) {
    return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((value, i) => sameRecord(value, b[i]));
  }
  const left = filled(a);
  const right = new Map(filled(b));
  return left.length === right.size && left.every(([key, value]) => right.has(key) && sameRecord(value, right.get(key)));
}
