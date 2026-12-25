// The writes to the items of a 2014 character (docs/design/inventory.md "Equipped", "Attuned", "An item from a starting
// equipment pick", "Add an item" and "Remove an item"). Each one is pure and names an item by its identity.
//
// The entity stores an item in its item list, or in the custom items. An item that the build gives, from a starting
// equipment pick or from a stored pack (`given` on its row), has only `picked` facts. An item can be both.

import { optionsAt, type StrictOption } from "../core/entity.ts";
import { MutationError } from "../core/mutations.ts";
import { MAGIC_ITEM_LISTS_2014 } from "../format/srd51-schema.ts";
import type { Built2014, Entity2014, EntityValues2014 } from "./built.ts";
import { type Content2014, findRecord2014 } from "./content.ts";
import { evaluate2014 } from "./evaluate.ts";
import { customIdentity2014, customItemRows2014, identityOf, itemIdentity2014, readItemValue2014, readItemValues2014 } from "./item-facts.ts";
import {
  type CustomItemInput2014,
  type CustomItemType2014,
  type InventoryItem2014,
  ITEM_LISTS_2014,
  type ItemFacts2014,
  type ItemFactsMap2014,
  type ItemList2014,
  type WornPair2014,
} from "./item-types.ts";
import type { EvaluateOptions2014 } from "./options.ts";
import { putItemQuantity } from "./starting-equipment.ts";
import { setWornPair } from "./worn-pair.ts";

type Inventory = readonly InventoryItem2014[];

/** What an equip reads of the character: its build, and the records of its content. */
export interface EquipContext2014 {
  built: Pick<Built2014, "inventory" | "wornArmor" | "shield" | "carriedArmors">;
  content: Content2014;
}

const CUSTOM = "custom/";

/** The parts of an identity: the item list and the key, or the id of a custom item. Null for another text. */
export function parseItemIdentity2014(identity: string): { list: ItemList2014; key: string } | { id: string } | null {
  if (identity.startsWith(CUSTOM)) return identity === CUSTOM ? null : { id: identity.slice(CUSTOM.length) };
  const list = ITEM_LISTS_2014.find((name) => identity.startsWith(`${name}/`));
  const key = list && identity.slice(list.length + 1);
  return list && key ? { list, key } : null;
}

const rowOf = (inventory: Inventory, identity: string) => inventory.find((row) => identityOf(row) === identity);

const storedOptions = (entity: Entity2014, list: ItemList2014, key: string) => optionsAt(entity, [list]).filter((option) => option.key === key);

/** The entity with these values. An undefined value goes. */
function withValues(entity: Entity2014, change: Partial<EntityValues2014>): Entity2014 {
  const values = Object.fromEntries(Object.entries({ ...entity.values, ...change }).filter(([, value]) => value !== undefined));
  return { ...entity, values };
}

/** The entity with other options in an item list. A list with no option goes. */
function withOptions(entity: Entity2014, list: ItemList2014, options: StrictOption[]): Entity2014 {
  const at = entity.selections.findIndex((selection) => selection.key === list);
  const next = options.length > 0 ? [{ key: list, options }] : [];
  const selections = at < 0 ? [...entity.selections, ...next] : entity.selections.toSpliced(at, 1, ...next);
  return { ...entity, selections };
}

// The facts and the custom items.

/** An object without its undefined parts, or undefined when no part is left. */
function filled<T extends object>(parts: T): T | undefined {
  const kept = Object.entries(parts).filter(([, value]) => value !== undefined);
  return kept.length > 0 ? (Object.fromEntries(kept) as T) : undefined;
}

/** The facts of an item; {} for none. */
export const itemFactsOf2014 = (entity: Entity2014, identity: string): ItemFacts2014 => readItemValues2014(entity.values ?? {}).facts[identity] ?? {};

/** The facts by identity, also those with the key of an old record, without the items that have no part. */
function withFacts(entity: Entity2014, change: Readonly<Record<string, ItemFacts2014>>): Entity2014 {
  const { facts } = readItemValues2014(entity.values ?? {});
  const next: ItemFactsMap2014 = Object.fromEntries(
    Object.entries({ ...facts, ...change }).flatMap(([identity, parts]) => {
      const item = filled({ ...parts, picked: parts.picked && filled(parts.picked) });
      return item ? [[identity, item]] : [];
    }),
  );
  return withValues(entity, { itemFacts: filled(next), "orc-alchemy.items/facts": undefined });
}

/**
 * Gives an id to each custom item that has none, and to the second of two items with one id. It is the id in the identity
 * of its row, so the item keeps its identity.
 */
export function withCustomItemIds2014(entity: Entity2014): Entity2014 {
  const items = entity.values?.customItems ?? [];
  const rows = customItemRows2014(items, {});
  if (rows.every((row) => row.id !== undefined)) return entity;
  return withValues(entity, { customItems: items.map((item, at) => ({ ...item, id: identityOf(rows[at]).slice(CUSTOM.length) })) });
}

const isCustom = (identity: string) => identity.startsWith(CUSTOM);
const isMagicList = (list: ItemList2014) => (MAGIC_ITEM_LISTS_2014 as readonly string[]).includes(list);

/** Changes parts of the facts of an item. A part with the value undefined goes. */
export function changeItemFacts(entity: Entity2014, identity: string, change: Partial<ItemFacts2014>): Entity2014 {
  const next = isCustom(identity) ? withCustomItemIds2014(entity) : entity;
  return withFacts(next, { [identity]: { ...itemFactsOf2014(next, identity), ...change } });
}

const ID_LETTERS = "abcdefghijklmnopqrstuvwxyz0123456789";
const ID_LENGTH = 8;

function newCustomId(taken: ReadonlySet<string>): string {
  for (;;) {
    const id = Array.from({ length: ID_LENGTH }, () => ID_LETTERS[Math.floor(Math.random() * ID_LETTERS.length)]).join("");
    if (!taken.has(id)) return id;
  }
}

/** What the user types of a custom item, besides its facts. */
export interface CustomItemFields2014 {
  name: string;
  type: CustomItemType2014;
  quantity: number;
}

const customFields = ({ name, type, quantity }: CustomItemFields2014): CustomItemInput2014 => ({ ...(type === "treasure" ? { type } : {}), name, quantity });

/** Adds a custom item with an id of its own. Gives its identity too. */
export function addCustomItem(entity: Entity2014, fields: CustomItemFields2014, facts: ItemFacts2014 = {}): { entity: Entity2014; identity: string } {
  const next = withCustomItemIds2014(entity);
  const items = next.values?.customItems ?? [];
  const id = newCustomId(new Set(items.flatMap((item) => item.id ?? [])));
  const identity = customIdentity2014(id);
  return { entity: changeItemFacts(withValues(next, { customItems: [...items, { id, ...customFields(fields) }] }), identity, facts), identity };
}

/** Changes the custom item of an identity in its place. A new quantity or a new name takes the starting mark off. */
function withCustomItem(entity: Entity2014, identity: string, change: (item: CustomItemInput2014) => CustomItemInput2014): Entity2014 {
  const next = withCustomItemIds2014(entity);
  const items = next.values?.customItems ?? [];
  const customItems = items.map((item) => {
    if (customIdentity2014(item.id ?? "") !== identity) return item;
    const changed = change(item);
    if (changed.name === item.name && changed.quantity === item.quantity) return changed;
    const { starting: _mark, ...unmarked } = changed;
    return unmarked;
  });
  return withValues(next, { customItems });
}

/**
 * Writes a custom item and its facts, as a form with all its fields gives them. The weight and the uses that the item had
 * from an old record go, because the facts hold them.
 */
export function changeCustomItem(entity: Entity2014, identity: string, fields: CustomItemFields2014, facts: ItemFacts2014): Entity2014 {
  const next = withCustomItem(entity, identity, ({ type: _type, weight: _weight, uses: _uses, consumed: _consumed, ...item }) => ({
    ...item,
    ...customFields(fields),
  }));
  return changeItemFacts(next, identity, facts);
}

// The quantity, an add and a remove.

/**
 * Sets the quantity of an item of the inventory. A stored item has it in its value, and an item that the build gives in
 * its `picked` facts.
 */
export function setInventoryQuantity(entity: Entity2014, inventory: Inventory, identity: string, quantity: number): Entity2014 {
  const item = parseItemIdentity2014(identity);
  if (!Number.isInteger(quantity) || quantity < 0)
    throw new MutationError(`The quantity of "${identity}" must be a whole number of 0 or more, got ${quantity}`);
  if (item === null) return entity;
  if ("id" in item) return withCustomItem(entity, identity, (custom) => ({ ...custom, quantity }));
  const isStored = storedOptions(entity, item.list, item.key).length > 0;
  const next = isStored ? putItemQuantity(entity, item.list, item.key, quantity) : entity;
  if (!rowOf(inventory, identity)?.given) return next;
  return changeItemFacts(next, identity, { picked: { ...itemFactsOf2014(next, identity).picked, quantity } });
}

/**
 * Adds one of an item. An item that the character has takes 1 more. A new item is not equipped: a worn pair that is not
 * stored is stored first, so that a new armor is not the best pair. `built` is the build of `entity`.
 */
export function addInventoryItem(
  entity: Entity2014,
  built: Pick<Built2014, "inventory" | "wornArmor" | "shield">,
  list: ItemList2014,
  key: string,
): Entity2014 {
  const identity = itemIdentity2014(list, key);
  const row = rowOf(built.inventory, identity);
  if (row) return setInventoryQuantity(entity, built.inventory, identity, row.quantity + 1);
  const isPairStored = entity.values?.wornArmor !== undefined || entity.values?.wieldedShield !== undefined;
  const worn = list === "armor" && !isPairStored ? setWornPair(entity, { armor: built.wornArmor, shield: built.shield }) : entity;
  const added = withOptions(worn, list, [...optionsAt(worn, [list]), { key, value: { quantity: 1, equipped: false } }]);
  // The build gives the removed item again, with its own quantity, so the facts hold the quantity 1.
  return itemFactsOf2014(added, identity).picked?.removed ? changeItemFacts(added, identity, { picked: { quantity: 1 } }) : added;
}

/** The values that a remove changes besides the item: the worn pair and the attunement. */
const USE_VALUES = ["wornArmor", "wieldedShield", "acPick", "attunedItems"] as const satisfies readonly (keyof EntityValues2014)[];

/** What restoreInventoryItem needs of a removed item. */
export interface RemovedItem2014 {
  identity: string;
  facts: ItemFacts2014;
  values: Pick<Partial<EntityValues2014>, (typeof USE_VALUES)[number]>;
  /** The stored options of the item, or the custom item, with the place in its list, and the place of the list in the entity. None for an item that only the build gives. */
  stored?: { list: ItemList2014; listAt: number; at: number; options: readonly StrictOption[] } | { at: number; custom: CustomItemInput2014 };
}

/** The values without the item in the worn pair and in the attunement. */
function withoutUse(entity: Entity2014, list: ItemList2014, key: string): Entity2014 {
  const { wornArmor, wieldedShield, attunedItems } = entity.values ?? {};
  const isArmor = list === "armor" || list === "magic-armor";
  const isWorn = isArmor && (wornArmor === key || wieldedShield === key);
  const isListed = isMagicList(list) && attunedItems?.includes(key);
  return withValues(entity, {
    ...(isWorn && { wornArmor: wornArmor === key ? null : (wornArmor ?? null), wieldedShield: wieldedShield === key ? null : (wieldedShield ?? null) }),
    ...(isWorn && { acPick: undefined }),
    ...(isListed && { attunedItems: attunedItems?.filter((other) => other !== key) }),
  });
}

/**
 * Removes an item with its facts, and from the worn pair and the attunement. An item that the build gives gets the
 * `picked` fact `removed`. The spent uses are in the play state, and they stay. Null for an item that the character does
 * not have.
 */
export function removeInventoryItem(entity: Entity2014, inventory: Inventory, identity: string): { entity: Entity2014; removed: RemovedItem2014 } | null {
  const item = parseItemIdentity2014(identity);
  if (item === null) return null;
  const facts = itemFactsOf2014(entity, identity);
  if ("id" in item) {
    const before = withCustomItemIds2014(entity);
    const items = before.values?.customItems ?? [];
    const at = items.findIndex((custom) => custom.id === item.id);
    if (at < 0) return null;
    const customItems = items.toSpliced(at, 1);
    const next = withFacts(withValues(before, { customItems: customItems.length > 0 ? customItems : undefined }), { [identity]: {} });
    return { entity: next, removed: { identity, facts, values: {}, stored: { at, custom: items[at] } } };
  }
  const { list, key } = item;
  const options = storedOptions(entity, list, key);
  const isGiven = rowOf(inventory, identity)?.given === true;
  if (options.length === 0 && !isGiven) return null;
  const all = optionsAt(entity, [list]);
  const left =
    options.length > 0
      ? withOptions(
          entity,
          list,
          all.filter((option) => option.key !== key),
        )
      : entity;
  const unused = withoutUse(left, list, key);
  const values = Object.fromEntries(USE_VALUES.flatMap((name) => (unused.values?.[name] === entity.values?.[name] ? [] : [[name, entity.values?.[name]]])));
  return {
    entity: withFacts(unused, { [identity]: isGiven ? { picked: { removed: true } } : {} }),
    removed: {
      identity,
      facts,
      values,
      ...(options.length > 0
        ? { stored: { list, listAt: entity.selections.findIndex((selection) => selection.key === list), at: all.indexOf(options[0]), options } }
        : {}),
    },
  };
}

/** Undo of removeInventoryItem: the item is back in its place, with its facts, the worn pair and the attunement. */
export function restoreInventoryItem(entity: Entity2014, { identity, facts, values, stored }: RemovedItem2014): Entity2014 {
  let next = withValues(entity, values);
  if (stored && "custom" in stored) {
    const items = next.values?.customItems ?? [];
    if (!items.some((item) => item.id === stored.custom.id)) next = withValues(next, { customItems: items.toSpliced(stored.at, 0, stored.custom) });
  } else if (stored) {
    const options = optionsAt(next, [stored.list]);
    const isBack = options.some((option) => option.key === stored.options[0]?.key);
    if (!isBack && next.selections.every((selection) => selection.key !== stored.list))
      next = { ...next, selections: next.selections.toSpliced(stored.listAt, 0, { key: stored.list, options: [] }) };
    if (!isBack) next = withOptions(next, stored.list, options.toSpliced(stored.at, 0, ...stored.options));
  }
  return withFacts(next, { [identity]: facts });
}

/**
 * The entity without what lost items of the starting equipment leave: their `picked` facts, their uses by hand and their
 * place in the worn pair and in the attunement. The notes stay (docs/design/inventory.md "An item from a starting
 * equipment pick").
 */
export function forgetLostItems(entity: Entity2014, identities: readonly string[]): Entity2014 {
  const { facts } = readItemValues2014(entity.values ?? {});
  const change = Object.fromEntries(
    identities.flatMap((identity) => (facts[identity] ? [[identity, { ...facts[identity], picked: undefined, uses: undefined, consumable: undefined }]] : [])),
  );
  const next = Object.keys(change).length > 0 ? withFacts(entity, change) : entity;
  return identities.reduce((current, identity) => {
    const item = parseItemIdentity2014(identity);
    return item && "list" in item ? withoutUse(current, item.list, item.key) : current;
  }, next);
}

/** What a change of the starting equipment takes away: the character and its items before the change, and the lost ones. */
export interface LostItems2014 {
  before: Entity2014;
  /** The identities of the items that the character had before the change. */
  held: { has(identity: string): boolean };
  lost: ReadonlySet<string>;
}

/**
 * The entity after a change of the starting equipment with no lost armor and shield in the worn pair. The name of an item
 * that is gone would show no worn row, and would equip the item when it comes back. An armor or a shield that the
 * change gives takes the slot of the lost one: the one with the best Armor Class. With none, the slot is empty.
 */
export function forgetLostWorn2014(entity: Entity2014, { before, held, lost }: LostItems2014, options: EvaluateOptions2014 = {}): Entity2014 {
  const isLost = (key: string | null | undefined) =>
    key != null && (lost.has(itemIdentity2014("armor", key)) || lost.has(itemIdentity2014("magic-armor", key)));
  const { wornArmor, wieldedShield } = before.values ?? {};
  const slots = [...(isLost(wornArmor) ? (["armor"] as const) : []), ...(isLost(wieldedShield) ? (["shield"] as const) : [])];
  if (slots.length === 0) return entity;
  const { inventory, armorClassOptions } = evaluate2014(entity, options).built;
  const isNew = (key: string | null) =>
    key !== null && !held.has(itemIdentity2014("armor", key)) && rowOf(inventory, itemIdentity2014("armor", key)) !== undefined;
  const stored = (key: string | null | undefined) => (isLost(key) ? null : (key ?? null));
  const pair: WornPair2014 = { armor: stored(entity.values?.wornArmor), shield: stored(entity.values?.wieldedShield) };
  for (const slot of slots) {
    const other = slot === "armor" ? "shield" : "armor";
    const fit = armorClassOptions.filter((row) => isNew(row[slot]) && row[other] === pair[other]);
    pair[slot] = fit.reduce<(typeof fit)[number] | null>((best, row) => (best === null || row.ac > best.ac ? row : best), null)?.[slot] ?? null;
  }
  return setWornPair(entity, pair);
}

// Equip and attune.

/** An equip: the new entity, and the identity of the armor or the shield that it takes off in place of another one. */
export interface EquipChange2014 {
  entity: Entity2014;
  replaced: string | null;
}

/**
 * The attunement list after a change of the flags: each stored item that needs attunement and is in use. The items that
 * the list has come first, in its order.
 */
function withAttunementList(entity: Entity2014, content: Content2014): Entity2014 {
  const listed = entity.values?.attunedItems ?? [];
  const attuned = MAGIC_ITEM_LISTS_2014.flatMap((list) =>
    optionsAt(entity, [list]).flatMap((option) => {
      const { equipped = listed.includes(option.key) } = readItemValue2014(option.value);
      return equipped && findRecord2014(content, "magicItems", option.key)?.attunement ? [option.key] : [];
    }),
  );
  const next = [...new Set([...listed.filter((key) => attuned.includes(key)), ...attuned])];
  if (next.length === listed.length && next.every((key, at) => key === listed[at])) return entity;
  return withValues(entity, { attunedItems: next.length > 0 ? next : undefined });
}

const wornPairOf = ({ wornArmor, shield }: EquipContext2014["built"]): WornPair2014 => ({ armor: wornArmor, shield });

/** Equips a pair of armor and shield, as the row of a table of the Armor Class gives it (setWornPair). */
export function equipWornPair(entity: Entity2014, { built, content }: EquipContext2014, pair: WornPair2014): EquipChange2014 {
  const before = wornPairOf(built);
  const slot = (["armor", "shield"] as const).find((name) => before[name] !== null && pair[name] !== null && before[name] !== pair[name]);
  const key = slot ? before[slot] : null;
  const row = built.inventory.find((item) => item.key === key && (item.list === "armor" || item.list === "magic-armor"));
  return { entity: withAttunementList(setWornPair(entity, pair), content), replaced: row ? identityOf(row) : null };
}

/**
 * Equips an item, or takes it out of use. For an item that needs attunement it is the attunement. An armor or a shield
 * goes in or out of the worn pair. Gear, treasure and a custom item do not change. `built` is the build of `entity`.
 */
export function setInventoryEquipped(entity: Entity2014, context: EquipContext2014, identity: string, on: boolean): EquipChange2014 {
  const item = parseItemIdentity2014(identity);
  const none = { entity, replaced: null };
  if (item === null || "id" in item || item.list === "equipment" || item.list === "treasure") return none;
  const { list, key } = item;
  const armor = list === "armor" || list === "magic-armor" ? context.built.carriedArmors.findLast((carried) => carried.key === key) : undefined;
  if (armor) {
    const slot = armor.category === "shield" ? "shield" : "armor";
    const pair = wornPairOf(context.built);
    if (on || pair[slot] === key) return equipWornPair(entity, context, { ...pair, [slot]: on ? key : null });
    if (list === "armor") return none;
  }
  if (storedOptions(entity, list, key).length === 0) {
    // An item that the build gives is equipped with no fact.
    const picked = { ...itemFactsOf2014(entity, identity).picked, equipped: on ? undefined : false };
    if (!rowOf(context.built.inventory, identity)?.given) return none;
    return { ...none, entity: withAttunementList(changeItemFacts(entity, identity, { picked }), context.content) };
  }
  const options = optionsAt(entity, [list]).map((option) =>
    option.key === key ? { ...option, value: { ...readItemValue2014(option.value), equipped: on } } : option,
  );
  return { ...none, entity: withAttunementList(withOptions(entity, list, options), context.content) };
}
