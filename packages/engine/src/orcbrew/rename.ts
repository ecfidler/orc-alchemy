// New keys for the items of a pack, with the references to them in the
// same pack.
// Spec: docs/design/2014-engine.md ("`.orcbrew` pipeline, conflict
// settlement, and static validation"). Port of key-reference-map and
// rename-key-in-plugin of import_validation.cljs (patch D4), and of
// renameKey in facade.cljs of the fork.

import { type ContentType, itemsAt } from "./content.ts";
import { EACH, MAP_KEYS, type Place, REFERENCE_PLACES } from "./places.ts";
import {
  asSet,
  type Homebrew,
  isStoredMap,
  isStoredSet,
  listItems,
  type StoredMap,
  type StoredPlugin,
  type StoredValue,
  setItems,
  storedText,
  tag,
} from "./stored.ts";

/** One new key for one item of one pack. The keys have no colon before them. */
export interface KeyRename {
  /** The pack that holds the item. */
  pack: string;
  /** The content type of the item, such as "orcpub.dnd.e5/classes". */
  contentType: string;
  from: string;
  to: string;
}

/**
 * The renames of one content type of one pack, made one after the other on
 * its keys only. The items and the references change once, at the end.
 */
class KeyMoves {
  /** The key that the item at each touched key had at first, or undefined when no item is there now. */
  private readonly items = new Map<string, string | undefined>();
  /** The first keys of the references that now have each touched key. The last of two that meet wins in a map. */
  private readonly references = new Map<string, string[]>();
  private readonly group: StoredMap;

  constructor(group: StoredMap) {
    this.group = group;
  }

  /** The key that the item at a key had at first, or undefined when no item is there. */
  private firstKey(key: string): string | undefined {
    if (this.items.has(key)) return this.items.get(key);
    return Object.hasOwn(this.group, key) ? key : undefined;
  }

  has(key: string): boolean {
    return this.firstKey(key) !== undefined;
  }

  move(from: string, to: string): void {
    const item = this.firstKey(from);
    this.items.set(from, undefined);
    this.items.set(to, item);
    if (from === to) return;
    const moved = this.references.get(from) ?? [from];
    this.references.set(from, []);
    this.references.set(to, [...(this.references.get(to) ?? [to]), ...moved]);
  }

  /** The new key of each item that a rename names, by its first key. */
  itemKeys(): Map<string, string> {
    return new Map([...this.items].flatMap(([to, first]) => (first === undefined ? [] : [[first, to] as const])));
  }

  /** The new key of each reference, by its first key, with its rank among the ones with the same new key. */
  referenceKeys(): Map<string, { to: string; rank: number }> {
    return new Map([...this.references].flatMap(([to, firsts]) => firsts.map((first, rank) => [first, { to, rank }] as const)));
  }
}

type NewKeys = ReturnType<KeyMoves["referenceKeys"]>;

function rewriteMapKeys(map: StoredMap, keys: NewKeys): StoredMap {
  if (!Object.keys(map).some((key) => keys.has(key))) return map;
  const result: StoredMap = {};
  const ranks = new Map<string, number>();
  for (const [key, value] of Object.entries(map)) {
    const { to, rank } = keys.get(key) ?? { to: key, rank: 0 };
    if ((ranks.get(to) ?? -1) > rank) continue;
    ranks.set(to, rank);
    result[to] = value;
  }
  return result;
}

/** The value with the references at a place under their new keys. A value without the place stays as it is. */
function rewriteAt(value: StoredValue, [step, ...rest]: Place, keys: NewKeys): StoredValue {
  const inside = (item: StoredValue) => rewriteAt(item, rest, keys);
  if (step === undefined) return typeof value === "string" ? (keys.get(value)?.to ?? value) : value;
  if (step === MAP_KEYS) return isStoredMap(value) ? rewriteMapKeys(value, keys) : value;
  if (typeof step === "function") return isStoredMap(value) && step(value) ? inside(value) : value;
  if (typeof step === "string") {
    const field = isStoredMap(value) ? value[step] : undefined;
    if (field === undefined) return value;
    const next = inside(field);
    return next === field ? value : { ...(value as StoredMap), [step]: next };
  }
  const items = Array.isArray(value) ? value : listItems(value);
  if (items !== undefined) return items.map(inside);
  if (step === EACH) return value;
  if (isStoredSet(value)) return asSet([...new Set(setItems(value).map(inside))]);
  return isStoredMap(value) ? Object.fromEntries(Object.entries(value).map(([key, item]) => [key, inside(item)])) : value;
}

/** The pack with the renames of each of its content types, by the stored content type. */
function renameInPack(plugin: StoredPlugin, moves: ReadonlyMap<string, KeyMoves>): StoredPlugin {
  const references = new Map([...moves].map(([type, move]) => [type, move.referenceKeys()]));
  const groups = Object.entries(plugin).map(([type, group]): [string, StoredValue] => {
    const places = (REFERENCE_PLACES[type.slice(2) as ContentType] ?? []).flatMap(({ place, to }) => {
      const keys = references.get(tag(`orcpub.dnd.e5/${to}`));
      return keys === undefined ? [] : [{ place, keys }];
    });
    const newKeys = moves.get(type)?.itemKeys();
    if (!isStoredMap(group) || (places.length === 0 && newKeys === undefined)) return [type, group];
    const items = Object.entries(group).map(([key, item]) => {
      const rewritten = places.reduce((value, { place, keys }) => rewriteAt(value, place, keys), item);
      const to = newKeys?.get(key);
      if (to === undefined) return [key, rewritten];
      return [to, isStoredMap(rewritten) ? { ...rewritten, "~:key": to } : rewritten];
    });
    return [type, Object.fromEntries(items)];
  });
  return Object.fromEntries(groups);
}

function assertRename(rename: KeyRename): void {
  for (const field of ["pack", "contentType", "from", "to"] as const) {
    const value: unknown = rename[field];
    if (typeof value !== "string" || value.trim() === "") throw new Error(`renameKey: ${field} must be a non-empty string`);
  }
}

/**
 * The homebrew with a new key for an item of a pack, or for more than one:
 * an array of renames gives the result of each one after the other, in one
 * pass over the packs that it names. The `:key` of the item changes too,
 * and so does each reference to the item in the same pack:
 * - to a class: the class of a subclass, the spell list that a class or a
 *   subclass uses, and the spell lists of a spell;
 * - to a race: the race of a subrace and the race prerequisites of a feat;
 * - to a selection: the level selections of a class or a subclass;
 * - to a spell: the spells of a class, a subclass, a race or a subrace.
 *
 * The change applies to this pack only. Throws when the pack
 * is not in the homebrew, when it has no item at `from`, or when it already
 * has one at `to`.
 */
export function renameKey(homebrew: Homebrew, rename: KeyRename | readonly KeyRename[]): Homebrew {
  const packs = new Map<string, Map<string, KeyMoves>>();
  for (const one of Array.isArray(rename) ? (rename as readonly KeyRename[]) : [rename as KeyRename]) {
    assertRename(one);
    const { pack, contentType, from, to } = one;
    const name = storedText(pack);
    if (!Object.hasOwn(homebrew, name)) throw new Error(`No pack named ${JSON.stringify(pack)} in homebrew`);
    const types = packs.get(name) ?? new Map<string, KeyMoves>();
    packs.set(name, types);
    const type = tag(contentType);
    const moves = types.get(type) ?? new KeyMoves(itemsAt(homebrew[name] ?? {}, type) ?? {});
    types.set(type, moves);
    const place = `in ${contentType}`;
    if (!moves.has(tag(from))) throw new Error(`Pack ${JSON.stringify(pack)} has no key ${JSON.stringify(from)} ${place}`);
    if (from !== to && moves.has(tag(to))) throw new Error(`Pack ${JSON.stringify(pack)} already has the key ${JSON.stringify(to)} ${place}`);
    moves.move(tag(from), tag(to));
  }
  const renamed = [...packs].map(([name, moves]) => [name, renameInPack(homebrew[name] ?? {}, moves)] as const);
  return { ...homebrew, ...Object.fromEntries(renamed) };
}
