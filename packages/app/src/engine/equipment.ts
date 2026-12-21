// The Equipment step (ORC-59): the inventory lists, custom items, hands and
// attunement, read from the strict entity, and the writes the old builder
// and sheet make. This file owns the Transit keys of the stored items and of
// the hands (orcpub.dnd.e5.character.equipment/*). items/facts.ts owns the
// keys orc-alchemy.items/*, and items/equipped.ts reads the attunement and
// type keys of the magic item records. The keys of the strict entity are in
// strict.ts.

import { customElements, customIdOf, newCustomIdFor, type RemovedItem, removeItemFacts, withCustomId, withCustomIds } from "../items/facts.ts";
import { type CustomList, customIdentity, type ItemList, itemIdentity } from "../items/identity.ts";
import type { Built2014, Content, Engine, StrictEntity } from "./engine.ts";
import { AC_PICK, type AcPick, setAcPick, stored } from "./play.ts";
import { srdList } from "./srd-lists.ts";
import { KEY, keyOf, MAP_VALUE, OPTIONS, optionsOf, rootOf, SELECTIONS, type StrictNode, selectionsOf, unkeyword, VALUES } from "./strict.ts";

const QUANTITY = "~:orcpub.dnd.e5.character.equipment/quantity";
const EQUIPPED = "~:orcpub.dnd.e5.character.equipment/equipped?";
const NAME = "~:orcpub.dnd.e5.character.equipment/name";
const BACKGROUND_STARTING = "~:orcpub.dnd.e5.character.equipment/background-starting-equipment?";
const CLASS_STARTING = "~:orcpub.dnd.e5.character.equipment/class-starting-equipment?";

/** The inventory lists with custom items: "equipment" holds custom-equipment, and "treasure" custom-treasure. */
export const CUSTOM_VALUES: Record<string, CustomList> = { equipment: "custom-equipment", treasure: "custom-treasure" };

/** The value keys of the hands, without their namespace. */
export type Hand = "worn-armor" | "wielded-shield" | "main-hand-weapon" | "off-hand-weapon";

type ItemValue = Record<string, unknown>;
type StrictOption = { [KEY]: string; [MAP_VALUE]?: ItemValue };
type Strict = {
  [SELECTIONS]?: { [KEY]: string; [OPTIONS]?: StrictOption[] }[];
  [VALUES]?: Record<string, unknown>;
};

export interface Item {
  key: string;
  quantity: number;
  equipped: boolean;
  /** From the fixed starting equipment of a class or a background, such as the Shield of a Cleric (ORC-506). */
  starting?: true;
}

export interface CustomItem {
  /** The id (orc-alchemy.items/id, ORC-551); null for an item that the old app saved, until the first change of the items. */
  id: string | null;
  name: string;
  quantity: number;
  equipped: boolean;
  /** From a class or background's starting equipment; the old builder does not let its name change. */
  starting: boolean;
}

const strict = (entity: StrictEntity) => rootOf(entity) as Strict;

function storedValues(entity: StrictEntity, list: string): [key: string, value: ItemValue][] {
  const selection = strict(entity)[SELECTIONS]?.find((s) => s[KEY] === `~:${list}`);
  return (selection?.[OPTIONS] ?? []).map((o) => [unkeyword(o[KEY]), o[MAP_VALUE] ?? {}]);
}

/** The items stored in an inventory list, such as "armor", in the entity's order. */
export const storedItems = (entity: StrictEntity, list: string): Item[] =>
  storedValues(entity, list).map(([key, value]) => ({
    key,
    quantity: Number(value[QUANTITY] ?? 1),
    equipped: value[EQUIPPED] === true,
    ...((value[BACKGROUND_STARTING] === true || value[CLASS_STARTING] === true) && { starting: true as const }),
  }));

/** The inventory of the built character for each inventory list. "other-magic-items" is the built "magic-items". */
const BUILT_LISTS: Record<string, "weapons" | "armor" | "equipment" | "treasure" | "magic-weapons" | "magic-armor" | "magic-items"> = {
  weapons: "weapons",
  armor: "armor",
  equipment: "equipment",
  treasure: "treasure",
  "magic-weapons": "magic-weapons",
  "magic-armor": "magic-armor",
  "other-magic-items": "magic-items",
};

const EQUIPMENT_NS = "orcpub.dnd.e5.character.equipment/";

/**
 * The items of an inventory list that the starting equipment picks give, such as the Mace of the "Cleric Weapon" pick
 * (ORC-506): the items of the built character's list that no inventory list of the entity stores, and for an item that
 * the list stores, the rest of the built quantity. The engine adds them from the pick, so the player changes them with
 * the pick, not in the table. A magic weapon or a magic armor is not an
 * other magic item.
 */
export function pickedItems(built: Built2014, entity: StrictEntity, list: string): Item[] {
  const accessor = BUILT_LISTS[list];
  if (accessor === undefined) return [];
  const own = new Map(storedItems(entity, list).map((i) => [i.key, i.quantity]));
  const elsewhere = new Set(
    Object.keys(BUILT_LISTS)
      .filter((l) => l !== list)
      .flatMap((l) => storedValues(entity, l).map(([key]) => key)),
  );
  if (list === "other-magic-items") for (const key of Object.keys({ ...built["magic-weapons"], ...built["magic-armor"] })) elsewhere.add(key);
  return Object.entries(built[accessor] ?? {}).flatMap(([key, item]) => {
    // An item that the list also stores gets a row for the rest of the built quantity, so the table counts as the sheet.
    const quantity = Number(item[`${EQUIPMENT_NS}quantity`] ?? 1) - (own.get(key) ?? 0);
    if (elsewhere.has(key) || quantity <= 0) return [];
    return [{ key, quantity, equipped: !own.has(key) && item[`${EQUIPMENT_NS}equipped?`] === true }];
  });
}

/** The items in each SRD pack, by the key of the pack: the quantity of each item by its key (ORC-510). */
export type PackContents = Map<string, Map<string, number>>;

let packs: Promise<PackContents> | undefined;

/**
 * The items in each SRD pack, such as the bedroll and the 10 torches of the Explorer's Pack, from the engine's
 * equipment list. The map is made once; after a failed load, the next call tries again.
 */
export function packContents(): Promise<PackContents> {
  packs ??= srdList("equipment").then(
    (list) =>
      new Map(
        list.flatMap((item) => {
          const items = item.items;
          if (typeof items !== "object" || items === null) return [];
          return [[item.key, new Map(Object.entries(items).map(([key, quantity]) => [key, Number(quantity)]))]];
        }),
      ),
    (error) => {
      packs = undefined;
      throw error;
    },
  );
  return packs;
}

/** The keys of the options that the entity picks, at each depth of its tree. */
function pickedOptionKeys(entity: StrictEntity): Set<string> {
  const keys = new Set<string>();
  const walk = (node: StrictNode) => {
    for (const selection of selectionsOf(node))
      for (const option of optionsOf(selection)) {
        keys.add(keyOf(option));
        walk(option);
      }
  };
  walk(rootOf(entity));
  return keys;
}

/**
 * The picked items (pickedItems) with each pack that a starting equipment pick gives as one item of the pack, with the
 * quantity 1 (ORC-510): the items of the pack leave the list. A pack folds only when the entity picks it and the picked
 * items hold all the items of the pack. The sheet still lists the items of the pack.
 */
export function foldPacks(picked: Item[], entity: StrictEntity, packs: PackContents): Item[] {
  const chosen = pickedOptionKeys(entity);
  const left = new Map(picked.map((item) => [item.key, item.quantity]));
  const carried = new Set(picked.filter((item) => item.equipped).map((item) => item.key));
  const folded: Item[] = [];
  for (const [pack, contents] of packs) {
    if (!chosen.has(pack) || ![...contents].every(([key, quantity]) => (left.get(key) ?? 0) >= quantity)) continue;
    for (const [key, quantity] of contents) left.set(key, (left.get(key) ?? 0) - quantity);
    // The pack is carried when each of its items is.
    folded.push({ key: pack, quantity: 1, equipped: [...contents.keys()].every((key) => carried.has(key)) });
  }
  const rest = picked.flatMap((item) => {
    const quantity = left.get(item.key) ?? 0;
    return quantity > 0 ? [{ ...item, quantity }] : [];
  });
  return [...rest, ...folded];
}

/**
 * The weights with the weight of each pack added (ORC-510): the weight × the quantity of each of its items with a known
 * weight. A pack without an item of known weight has no weight.
 */
export function withPackWeights(weights: Map<string, number>, packs: PackContents): Map<string, number> {
  const result = new Map(weights);
  for (const [pack, contents] of packs) {
    const known = [...contents].filter(([key]) => weights.has(key));
    if (known.length > 0 && !weights.has(pack))
      result.set(
        pack,
        known.reduce((sum, [key, quantity]) => sum + weights.get(key)! * quantity, 0),
      );
  }
  return result;
}

/** A character value, such as "worn-armor", as stored. */
const value = (entity: StrictEntity, key: string) => strict(entity)[VALUES]?.[`~:orcpub.dnd.e5.character/${key}`];

/** The item key in a hand; "none" when set to nothing, and null when not set. */
export function hand(entity: StrictEntity, key: Hand): string | null {
  const stored = value(entity, key);
  return typeof stored === "string" ? unkeyword(stored) : null;
}

/** The attuned magic item keys. */
export const attunedItems = (entity: StrictEntity): string[] => ((value(entity, "attuned-magic-items") ?? []) as string[]).map(unkeyword);

/** The custom items in custom-equipment or custom-treasure. */
export const customItems = (entity: StrictEntity, valueKey: CustomList): CustomItem[] =>
  customElements(entity, valueKey).map((item) => ({
    id: customIdOf(item),
    name: String(item[NAME] ?? ""),
    quantity: Number(item[QUANTITY] ?? 1),
    equipped: item[EQUIPPED] === true,
    starting: item[BACKGROUND_STARTING] === true || item[CLASS_STARTING] === true,
  }));

/** Sets whether an item is carried, as the old builder: the other keys stay. */
export function setCarried(e: Engine, entity: StrictEntity, list: string, key: string, equipped: boolean, content?: Content) {
  const [, item] = storedValues(entity, list).find(([k]) => k === key)!;
  return e.setField(entity, [list, key], { ...item, [EQUIPPED]: equipped }, content);
}

/** Sets an item's quantity, as the old builder: it keeps only equipped?, so the starting-equipment flags go. */
export function setQuantity(e: Engine, entity: StrictEntity, list: string, key: string, quantity: number, content?: Content) {
  const [, item] = storedValues(entity, list).find(([k]) => k === key)!;
  return e.setField(entity, [list, key], { [EQUIPPED]: item[EQUIPPED] === true, [QUANTITY]: quantity }, content);
}

/** Sets the quantity of a stored item, as the quantity field of the Inventory (ORC-558): the other keys stay. */
export function setStoredQuantity(e: Engine, entity: StrictEntity, list: ItemList, key: string, quantity: number): StrictEntity {
  const item = storedItemValue(entity, list, key);
  return item === undefined ? entity : e.setField(entity, [list, key], { ...item, [QUANTITY]: quantity });
}

/** Puts an item key, or "none", in a hand. The main hand also sets the off hand to none, as the old sheet. */
export function wield(e: Engine, entity: StrictEntity, key: Hand, itemKey: string) {
  const next = e.setValue(entity, key, `~:${itemKey}`);
  return key === "main-hand-weapon" ? e.setValue(next, "off-hand-weapon", "~:none") : next;
}

/**
 * Writes the worn pair (ORC-551, inventory.md "Equipped"): worn-armor and wielded-shield, "none" for no item, and
 * removes orc-alchemy.play/ac-pick.
 */
export function writeWornPair(e: Engine, entity: StrictEntity, pair: AcPick): StrictEntity {
  const next = e.setValue(e.setValue(entity, "worn-armor", `~:${pair.armor ?? "none"}`), "wielded-shield", `~:${pair.shield ?? "none"}`);
  return setAcPick(e, next, null);
}

/**
 * Clears each slot of the stored worn pair that names the item (inventory.md "Remove an item"): writes the pair with
 * "none" in that slot (writeWornPair). The same entity when no slot names it.
 */
export function withoutWorn(e: Engine, entity: StrictEntity, itemKey: string): StrictEntity {
  const [armor, shield] = [hand(entity, "worn-armor"), hand(entity, "wielded-shield")];
  if (armor !== itemKey && shield !== itemKey) return entity;
  const keep = (slot: string | null) => (slot === itemKey || slot === "none" ? null : slot);
  return writeWornPair(e, entity, { armor: keep(armor), shield: keep(shield) });
}

/** The character values that a remove of an item can change: the worn pair, the attunement list and the AC pick. */
const WORN_VALUES = [...(["worn-armor", "wielded-shield", "attuned-magic-items"] as const).map((key) => `orcpub.dnd.e5.character/${key}`), AC_PICK];

/** Each value of WORN_VALUES that differs from `before` to `after`, with its stored value in `before` (undefined for none). */
export type WornValues = [key: string, value: unknown][];

/** True when the two values are the same as JSON. */
export const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** The values of WORN_VALUES that a change from `before` to `after` changed, as they were before it, for restoreWornValues. */
export const snapshotWornValues = (before: StrictEntity, after: StrictEntity): WornValues =>
  WORN_VALUES.flatMap((key): WornValues => (same(stored(before, key), stored(after, key)) ? [] : [[key, stored(before, key)]]));

/** Writes the values of a snapshot (snapshotWornValues) back; a value of none removes the key. */
export const restoreWornValues = (e: Engine, entity: StrictEntity, values: WornValues): StrictEntity =>
  values.reduce((next, [key, value]) => e.setValue(next, key, value ?? null), entity);

/** Adds or removes an item from the attuned magic items. */
export function setAttuned(e: Engine, entity: StrictEntity, itemKey: string, attuned: boolean) {
  const others = attunedItems(entity).filter((k) => k !== itemKey);
  return e.setValue(
    entity,
    "attuned-magic-items",
    (attuned ? [...others, itemKey] : others).map((k) => `~:${k}`),
  );
}

/** Adds a custom item, as the old "Add Custom Item", with a new id (ORC-551). The custom items without an id get one. */
export function addCustomItem(e: Engine, entity: StrictEntity, valueKey: CustomList) {
  const next = withCustomIds(e, entity);
  const item = withCustomId({ [NAME]: "New Custom Item", [QUANTITY]: 1, [EQUIPPED]: true }, newCustomIdFor(next));
  return e.setValue(next, valueKey, [...customElements(next, valueKey), item]);
}

/**
 * Adds a custom item of the Inventory (ORC-559, inventory.md "The custom item"): an element with the name, the quantity
 * and a new id, at the end of its vector. Gives the entity and the id. The custom items without an id get one first.
 */
export function addNamedCustomItem(e: Engine, entity: StrictEntity, valueKey: CustomList, name: string, quantity: number) {
  const next = withCustomIds(e, entity);
  const id = newCustomIdFor(next);
  const item = withCustomId({ [NAME]: name, [QUANTITY]: quantity }, id);
  return { entity: e.setValue(next, valueKey, [...customElements(next, valueKey), item]), id };
}

/**
 * Moves a custom item by its id to the end of the other vector, as a change of its type does (inventory.md "The custom
 * item"): the element keeps all its keys, the id with them, and its facts stay.
 */
export function moveCustomItem(e: Engine, entity: StrictEntity, from: CustomList, id: string, to: CustomList): StrictEntity {
  const next = withCustomIds(e, entity);
  const items = customElements(next, from);
  const element = items.find((item) => customIdOf(item) === id);
  if (element === undefined || from === to) return next;
  const moved = e.setValue(
    next,
    from,
    items.filter((item) => item !== element),
  );
  return e.setValue(moved, to, [...customElements(moved, to), element]);
}

/**
 * Stores a new item of an inventory list with the quantity 1, not equipped (ORC-559, inventory.md "Add an item"): the
 * engine stores a new item with its flag on, and a new item is not in use.
 */
export const storeNewItem = (e: Engine, entity: StrictEntity, list: ItemList, key: string): StrictEntity =>
  e.setField(e.addInventoryItem(entity, list, key), [list, key], { [QUANTITY]: 1, [EQUIPPED]: false });

/**
 * A custom item, as a writer names it: its id, or, for an item that the old app saved with no id, its index in the
 * vector. The writer first gives an id to each item without one, which keeps the order, so the index still names it.
 */
export type CustomItemRef = string | number;

/** The index of the custom item in its vector; -1 when no item has the id or the index. */
function indexOf(entity: StrictEntity, valueKey: CustomList, ref: CustomItemRef) {
  const items = customElements(entity, valueKey);
  if (typeof ref === "number") return ref >= 0 && ref < items.length ? ref : -1;
  return items.findIndex((item) => customIdOf(item) === ref);
}

/**
 * Changes one custom item by its id (ORC-551, inventory.md "The writers keep the id"): the change writes its key, and
 * the other keys of the element stay, the id with them. The other items do not change.
 */
export function changeCustomItem(
  e: Engine,
  entity: StrictEntity,
  valueKey: CustomList,
  ref: CustomItemRef,
  change: { name: string } | { equipped: boolean } | { quantity: number },
) {
  const next = withCustomIds(e, entity);
  const index = indexOf(next, valueKey, ref);
  if (index < 0) return next;
  const items = customElements(next, valueKey).map((item, i) => {
    if (i !== index) return item;
    if ("name" in change) return { ...item, [NAME]: change.name };
    if ("equipped" in change) return { ...item, [EQUIPPED]: change.equipped };
    return { ...item, [QUANTITY]: change.quantity };
  });
  return e.setValue(next, valueKey, items);
}

/**
 * Removes each item of a class's starting equipment: the items of the inventory lists and the custom items with the
 * class-starting-equipment flag. The other items stay.
 */
export function withoutClassStartingEquipment(e: Engine, entity: StrictEntity): StrictEntity {
  let next = entity;
  for (const selection of strict(entity)[SELECTIONS] ?? []) {
    const list = unkeyword(selection[KEY]);
    for (const [key, item] of storedValues(entity, list)) if (item[CLASS_STARTING] === true) next = e.removeInventoryItem(next, list, key);
  }
  for (const valueKey of Object.values(CUSTOM_VALUES)) {
    const items = customElements(next, valueKey);
    if (items.some((item) => item[CLASS_STARTING] === true))
      next = e.setValue(
        next,
        valueKey,
        items.filter((item) => item[CLASS_STARTING] !== true),
      );
  }
  return next;
}

/**
 * Removes one custom item by its id (ORC-551): another item with the same name stays. The facts of the item go with
 * it (removeItemFacts); `facts` holds them for Undo. The other items keep their keys.
 */
export function removeCustomItem(e: Engine, entity: StrictEntity, valueKey: CustomList, ref: CustomItemRef): RemovedItem {
  const next = withCustomIds(e, entity);
  const index = indexOf(next, valueKey, ref);
  if (index < 0) return { entity: next, identity: typeof ref === "string" ? customIdentity(ref) : "", facts: {} };
  const items = customElements(next, valueKey);
  const id = customIdOf(items[index]!)!;
  return removeItemFacts(
    e,
    e.setValue(
      next,
      valueKey,
      items.filter((_, i) => i !== index),
    ),
    customIdentity(id),
  );
}

/**
 * Removes a stored item of an inventory list (inventory.md "Remove an item"). An item removed is no longer attuned, and
 * a slot of the worn pair that names it gets "none" (withoutWorn). The facts of the item go with it (removeItemFacts);
 * `facts` holds them for Undo, which gives them back to setItemFacts. The spent count of the item stays.
 */
export function removeStoredItem(e: Engine, entity: StrictEntity, list: ItemList, key: string): RemovedItem {
  let next: StrictEntity = e.removeInventoryItem(withCustomIds(e, entity), list, key);
  if (attunedItems(next).includes(key)) next = setAttuned(e, next, key, false);
  next = withoutWorn(e, next, key);
  return removeItemFacts(e, next, itemIdentity(list, key));
}

/** The stored value of an item of an inventory list, with all its keys; undefined when the list does not store the item. */
export const storedItemValue = (entity: StrictEntity, list: ItemList, key: string): ItemValue | undefined =>
  storedValues(entity, list).find(([k]) => k === key)?.[1];

/** Stores an item again with its value from storedItemValue, as Undo of a remove does (ORC-558). */
export function restoreStoredItem(e: Engine, entity: StrictEntity, list: ItemList, key: string, value: ItemValue): StrictEntity {
  return e.setField(e.addInventoryItem(entity, list, key), [list, key], value);
}

/** Puts a custom element back in its vector at `index`, as Undo of a remove does (ORC-558). */
export function restoreCustomItem(e: Engine, entity: StrictEntity, valueKey: CustomList, index: number, element: Record<string, unknown>): StrictEntity {
  const items = customElements(entity, valueKey);
  return e.setValue(entity, valueKey, [...items.slice(0, index), element, ...items.slice(index)]);
}

const FRACTIONS: Record<string, number> = { "": 0, "½": 0.5, "¼": 0.25, "/2": 0.5, "/4": 0.25 };

/**
 * The pounds of a weight in the engine's content lists: a number, such as 65 for Plate, or a text, such as "1 lb.",
 * "1½ lb." or "1/2 lb." (ORC-374). Null for "—" and for no weight.
 */
function pounds(weight: unknown): number | null {
  if (typeof weight === "number") return weight;
  const match = typeof weight === "string" ? /^(\d+)?(½|¼|\/2|\/4)? lb\./.exec(weight) : null;
  if (!match || (match[1] === undefined && match[2] === undefined)) return null;
  const whole = Number(match[1] ?? 0);
  // "1/2 lb." is a half pound, not one and a half.
  return match[2]?.startsWith("/") ? whole * FRACTIONS[match[2]] : whole + FRACTIONS[match[2] ?? ""];
}

let weights: Promise<Map<string, number>> | undefined;

/** The engine list of an SRD magic item, by its type. */
function magicListOf(item: Record<string, unknown>): ItemList {
  const type = item["orcpub.dnd.e5.magic-items/type"];
  return type === "weapon" ? "magic-weapons" : type === "armor" ? "magic-armor" : "other-magic-items";
}

/**
 * The weight in pounds of one of each SRD item with a weight, by its identity (`equipment/rope-hempen`), because one key
 * can be in two lists (ORC-564): from the engine's weapon, armor, equipment and magic item lists. The weight of ammunition is for its bundle, for example 20 arrows, so one piece has a part of it.
 * A magic weapon has the weight of its base weapon (ORC-377, engine 0.4.2). The map is made once; after a failed
 * load, the next call tries again.
 */
export function itemWeights(): Promise<Map<string, number>> {
  weights ??= Promise.all([srdList("weapons"), srdList("armor"), srdList("equipment"), srdList("magic-items")]).then(
    ([weapons, armor, equipment, magic]) => {
      const map = new Map<string, number>();
      const read = (items: typeof weapons, listOf: (item: (typeof weapons)[number]) => ItemList) => {
        for (const item of items) {
          const lb = pounds(item.weight);
          const ammunition = item["orcpub.dnd.e5.weapons/type"] === "ammunition" && typeof item["sell-qty"] === "number";
          if (lb !== null) map.set(itemIdentity(listOf(item), item.key), ammunition ? lb / (item["sell-qty"] as number) : lb);
        }
      };
      read(weapons, () => "weapons");
      read(armor, () => "armor");
      read(equipment, () => "equipment");
      read(magic, magicListOf);
      return map;
    },
    (error) => {
      weights = undefined;
      throw error;
    },
  );
  return weights;
}
