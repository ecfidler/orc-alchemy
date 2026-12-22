// The item facts of a character (ORC-551, docs/design/inventory.md "The record"): the key orc-alchemy.items/facts
// holds a map from the identity of an item (identity.ts) to the facts that the user added. The keys
// orc-alchemy.items/size and orc-alchemy.items/variant-encumbrance hold the size for the capacity and the switch of the
// variant encumbrance. Only this file reads and writes the three keys and the key orc-alchemy.items/id of a custom item.
//
// A reader accepts a value that is not valid and leaves out each part that is not valid. A writer leaves out each empty
// part: the engine removes an empty map, thus an item with no facts has no entry, and with no entry the key goes. Each
// string is escaped as escapeKey does for a key: the engine reads a string that starts with "^" as a cache reference.
//
// A custom item that the old app saved has no id. Each writer of the items of a character first gives an id to each
// custom item without one (withCustomIds): that is the first change of the user to the items. Until then it has no facts.
import { isMap, tag, untag } from "../engine/content.ts";
import type { Engine, StrictEntity } from "../engine/engine.ts";
import { escapeKey, stored, unescapeKey } from "../engine/play.ts";
import { CUSTOM_LISTS, type CustomList, newCustomId } from "./identity.ts";

/** The keys, as setValue takes them. */
const FACTS = "orc-alchemy.items/facts";
const SIZE = "orc-alchemy.items/size";
const VARIANT_ENCUMBRANCE = "orc-alchemy.items/variant-encumbrance";
/** The key of the id in an element of custom-equipment or custom-treasure, as Transit writes it. */
const ID = tag("orc-alchemy.items/id");

/** The recharge of the uses: a rest, each turn, none, or another string, which is the text of Other ("7 days"). */
export type Recharge = "short-rest" | "long-rest" | "dawn" | "turn" | "none" | (string & {});
/** What comes back at the recharge: all, a number, or a string, which is a roll that the user types ("1d6 + 4"). */
export type Recover = "all" | number | (string & {});

/** A named ability below the count of an item: it costs uses of the item, or has its own uses. */
export interface ItemOption {
  name: string;
  /** Spends from the count of the item; "choice" is a cost that the player chooses. */
  cost?: number | "choice";
  /** Its own uses, in place of a cost. */
  uses?: { amount: number; recharge?: Recharge; recover?: Recover };
}

/** The uses of an item (inventory.md "The parts of the uses"). An item with only options has no amount. */
export interface ItemUses {
  /** The name of one unit, such as "charge"; none is "use". */
  unit?: string;
  /** The uses of one copy. */
  amount?: number;
  recharge?: Recharge;
  recover?: Recover;
  options?: ItemOption[];
}

/** What the user changed of an item from a starting equipment pick. */
export interface PickedFacts {
  quantity?: number;
  equipped?: boolean;
  removed?: true;
}

/** The facts that the user added to one item. */
export interface ItemFacts {
  notes?: string;
  /** By hand; takes the place of the uses of the source. */
  uses?: ItemUses;
  /** By hand. */
  consumable?: boolean;
  /** The lb of one item; a custom item only. */
  weight?: number;
  /** In gp; a custom item only. */
  cost?: number;
  picked?: PickedFacts;
}

/** The sizes for the carrying capacity. */
export const SIZES = ["tiny", "small", "medium", "large", "huge", "gargantuan"] as const;
export type Size = (typeof SIZES)[number];

// Read and write of the parts. Each reader gives undefined for a value that is not valid; each writer gives undefined
// for an empty value, which the write leaves out.

/** The object without its undefined values; undefined when none stays. */
export function compact<T extends object>(value: T): T | undefined {
  const kept = Object.fromEntries(Object.entries(value).filter(([, part]) => part !== undefined));
  return Object.keys(kept).length > 0 ? (kept as T) : undefined;
}

const readText = (value: unknown) => (typeof value === "string" && value !== "" ? unescapeKey(value) : undefined);
const writeText = (text: string | undefined) => (text ? escapeKey(text) : undefined);
const readAmount = (value: unknown) => (typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : undefined);
const readBoolean = (value: unknown) => (typeof value === "boolean" ? value : undefined);
const readRecover = (value: unknown): Recover | undefined => readAmount(value) ?? readText(value);

/** A map with the keyword keys of the parts, from the parts. */
const tagged = (parts: Record<string, unknown>) => compact(Object.fromEntries(Object.entries(parts).map(([key, part]) => [tag(key), part])));

function readOption(value: unknown): ItemOption | undefined {
  if (!isMap(value)) return undefined;
  const name = readText(value[tag("name")]);
  if (name === undefined) return undefined;
  const cost = value[tag("cost")] === "choice" ? "choice" : readAmount(value[tag("cost")]);
  const own = value[tag("uses")];
  const amount = isMap(own) ? readAmount(own[tag("amount")]) : undefined;
  const uses =
    isMap(own) && amount !== undefined ? compact({ amount, recharge: readText(own[tag("recharge")]), recover: readRecover(own[tag("recover")]) }) : undefined;
  return compact({ name, cost, uses }) as ItemOption;
}

/** The uses from their stored map; undefined for a value with no valid part. The record of a homebrew item has them too (homebrew-uses.ts). */
export function readUses(value: unknown): ItemUses | undefined {
  if (!isMap(value)) return undefined;
  const options = Array.isArray(value[tag("options")]) ? (value[tag("options")] as unknown[]).flatMap((o) => readOption(o) ?? []) : [];
  return compact({
    unit: readText(value[tag("unit")]),
    amount: readAmount(value[tag("amount")]),
    recharge: readText(value[tag("recharge")]),
    recover: readRecover(value[tag("recover")]),
    options: options.length > 0 ? options : undefined,
  });
}

const writeRecover = (recover: Recover | undefined) => (typeof recover === "string" ? writeText(recover) : recover);

/** The stored map of the uses; undefined for none. */
export function writeUses(uses: ItemUses | undefined) {
  if (uses === undefined) return undefined;
  const options = (uses.options ?? []).flatMap((option) => {
    if (!option.name) return [];
    const own = option.uses && tagged({ amount: option.uses.amount, recharge: writeText(option.uses.recharge), recover: writeRecover(option.uses.recover) });
    return [tagged({ name: escapeKey(option.name), cost: option.cost, uses: own })];
  });
  return tagged({
    unit: writeText(uses.unit),
    amount: uses.amount,
    recharge: writeText(uses.recharge),
    recover: writeRecover(uses.recover),
    options: options.length > 0 ? options : undefined,
  });
}

function readPicked(value: unknown): PickedFacts | undefined {
  if (!isMap(value)) return undefined;
  const quantity = readAmount(value[tag("quantity")]);
  return compact({
    quantity: quantity === undefined ? undefined : Math.trunc(quantity),
    equipped: readBoolean(value[tag("equipped")]),
    removed: value[tag("removed")] === true ? (true as const) : undefined,
  });
}

/** The facts of one item from its stored value; undefined when no part is valid. */
function readFacts(value: unknown): ItemFacts | undefined {
  if (!isMap(value)) return undefined;
  return compact({
    notes: readText(value[tag("notes")]),
    uses: readUses(value[tag("uses")]),
    consumable: readBoolean(value[tag("consumable")]),
    weight: readAmount(value[tag("weight")]),
    cost: readAmount(value[tag("cost")]),
    picked: readPicked(value[tag("picked")]),
  });
}

/** The stored value of the facts of one item; undefined when it has no part. */
const writeFacts = (facts: ItemFacts) =>
  tagged({
    notes: writeText(facts.notes),
    uses: writeUses(facts.uses),
    consumable: facts.consumable,
    weight: facts.weight,
    cost: facts.cost,
    picked: facts.picked && tagged({ quantity: facts.picked.quantity, equipped: facts.picked.equipped, removed: facts.picked.removed }),
  });

// The facts.

/** The facts of each item that has facts, by its identity. A value that is not valid gives none. An identity that no item has now stays. */
export function allItemFacts(entity: StrictEntity): Map<string, ItemFacts> {
  const value = stored(entity, FACTS);
  const facts = new Map<string, ItemFacts>();
  if (!isMap(value)) return facts;
  for (const [key, item] of Object.entries(value)) {
    const read = readFacts(item);
    if (read) facts.set(unescapeKey(key), read);
  }
  return facts;
}

/** The facts of one item; {} for an item with no facts. */
export const itemFacts = (entity: StrictEntity, identity: string): ItemFacts => allItemFacts(entity).get(identity) ?? {};

/** Writes the full map of the facts. An item with no part has no entry; with no entry, the key goes. */
function writeAllFacts(e: Engine, entity: StrictEntity, facts: ReadonlyMap<string, ItemFacts>) {
  const entries = [...facts].flatMap(([identity, item]) => {
    const value = writeFacts(item);
    return value === undefined || identity === "" ? [] : [[escapeKey(identity), value] as const];
  });
  return e.setValue(withCustomIds(e, entity), FACTS, entries.length > 0 ? Object.fromEntries(entries) : null);
}

/** Writes the facts of one item in place of its facts. Facts with no part remove the entry. */
export function setItemFacts(e: Engine, entity: StrictEntity, identity: string, facts: ItemFacts) {
  return writeAllFacts(e, entity, new Map(allItemFacts(entity)).set(identity, facts));
}

/** Changes some parts of the facts of one item: a part with the value undefined goes, the other parts stay. */
export function changeItemFacts(e: Engine, entity: StrictEntity, identity: string, change: Partial<ItemFacts>) {
  return setItemFacts(e, entity, identity, { ...itemFacts(entity, identity), ...change });
}

/** The result of a remove: the new entity, and what Undo needs, the identity of the item and its facts before the remove. */
export interface RemovedItem {
  entity: StrictEntity;
  identity: string;
  facts: ItemFacts;
}

/**
 * Takes the facts of an item that the user removes (inventory.md "The record", Remove). Gives the entity without them
 * and the facts, which Undo gives back to setItemFacts. The spent count of the item (spent.ts) stays.
 */
export function removeItemFacts(e: Engine, entity: StrictEntity, identity: string): RemovedItem {
  const facts = itemFacts(entity, identity);
  const all = new Map(allItemFacts(entity));
  all.delete(identity);
  return { entity: writeAllFacts(e, entity, all), identity, facts };
}

/**
 * Removes the picked facts, the uses by hand and Consumable by hand of the items of an old starting equipment pick, when
 * the user changes the pick in the builder (inventory.md "An item from a starting equipment pick"). The notes and the other parts stay.
 */
export function withoutPickFacts(e: Engine, entity: StrictEntity, identities: Iterable<string>) {
  const all = new Map(allItemFacts(entity));
  for (const identity of identities) {
    const facts = all.get(identity);
    if (facts) all.set(identity, { ...facts, picked: undefined, uses: undefined, consumable: undefined });
  }
  return writeAllFacts(e, entity, all);
}

// The ids of the custom items.

/** The elements of a custom vector, as stored. */
export const customElements = (entity: StrictEntity, list: CustomList): Record<string, unknown>[] => {
  const value = stored(entity, `orcpub.dnd.e5.character/${list}`);
  return Array.isArray(value) ? value.filter(isMap) : [];
};

/** The id of a custom item element; null for an element that the old app saved, which has none. */
export const customIdOf = (element: Record<string, unknown>): string | null => readText(element[ID]) ?? null;

/** The ids of the custom items of both vectors. */
const takenIds = (entity: StrictEntity) => new Set(CUSTOM_LISTS.flatMap((list) => customElements(entity, list).flatMap((item) => customIdOf(item) ?? [])));

/** A custom item element with the id, and the other keys as they were. */
export const withCustomId = (element: Record<string, unknown>, id: string) => ({ ...element, [ID]: id });

/** Numbers from 0 to 1, as Math.random, from a seed text: the same text gives the same numbers (FNV-1a, then mulberry32). */
function seeded(text: string): () => number {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  let state = hash >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The id that withCustomIds gives to each custom item with no id, and to the second of two items with one id, by vector
 * and by place in the vector. The id comes from the vector, the place and the element, so the same entity always plans the same
 * ids: the Inventory names an item that the old app saved by the id that its first write gives it, and the panel keeps
 * the item after that write (ORC-559).
 */
export function plannedCustomIds(entity: StrictEntity): Map<CustomList, Map<number, string>> {
  const taken = takenIds(entity);
  const seen = new Set<string>();
  const planned = new Map<CustomList, Map<number, string>>();
  for (const list of CUSTOM_LISTS) {
    const places = new Map<number, string>();
    customElements(entity, list).forEach((element, place) => {
      const id = customIdOf(element);
      if (id !== null && !seen.has(id)) {
        seen.add(id);
        return;
      }
      const fresh = newCustomId(taken, seeded(`${list}:${place}:${JSON.stringify(element)}`));
      taken.add(fresh);
      seen.add(fresh);
      places.set(place, fresh);
    });
    if (places.size > 0) planned.set(list, places);
  }
  return planned;
}

/**
 * Gives an id to each custom item that has none, and to the second of two items with one id: the id of
 * plannedCustomIds. The order and the other keys of the elements stay. The same entity when each item has its own id.
 */
export function withCustomIds(e: Engine, entity: StrictEntity): StrictEntity {
  const planned = plannedCustomIds(entity);
  if (planned.size === 0) return entity;
  let next = entity;
  for (const [list, places] of planned)
    next = e.setValue(
      next,
      list,
      customElements(next, list).map((element, place) => {
        const fresh = places.get(place);
        return fresh === undefined ? element : withCustomId(element, fresh);
      }),
    );
  return next;
}

/** A new id for a custom item of the entity, which no custom item has now. */
export const newCustomIdFor = (entity: StrictEntity) => newCustomId(takenIds(entity));

// The size and the variant encumbrance.

/** The size for the capacity; null for none, which is the size of the race, or for a value that is not a size. */
export function itemSize(entity: StrictEntity): Size | null {
  const value = stored(entity, SIZE);
  const size = typeof value === "string" ? untag(value) : null;
  return (SIZES as readonly string[]).includes(size ?? "") ? (size as Size) : null;
}

/** Writes the size for the capacity as a keyword; null removes it. */
export const setItemSize = (e: Engine, entity: StrictEntity, size: Size | null) => e.setValue(entity, SIZE, size === null ? null : tag(size));

/** True when the switch of the variant encumbrance is on. */
export const variantEncumbrance = (entity: StrictEntity): boolean => stored(entity, VARIANT_ENCUMBRANCE) === true;

/** Writes the switch of the variant encumbrance: on is true, off removes the key. */
export const setVariantEncumbrance = (e: Engine, entity: StrictEntity, on: boolean) => e.setValue(entity, VARIANT_ENCUMBRANCE, on ? true : null);
