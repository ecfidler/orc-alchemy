// What the entity stores of its items: the option values, the facts by identity, the custom items, and the uses that
// follow from them (ORC-527, ORC-571, docs/design/inventory.md "The identity of an item", "The source of the uses" and
// "The record").

import { chosenOptions } from "../core/entity.ts";
import { nameToKey } from "../core/template.ts";
import type { ItemUses } from "../format/srd51-schema.ts";
import type { Entity2014, EntityValues2014 } from "./built.ts";
import { CARRY_SIZE_FACTORS, type Size2014 } from "./constants.ts";
import {
  type CustomItemInput2014,
  type InventoryItem2014,
  ITEM_LISTS_2014,
  type ItemFacts2014,
  type ItemFactsMap2014,
  type ItemUsesEntry2014,
  type ItemUsesFacts2014,
  type ItemUsesSource2014,
  type StartingOwner2014,
} from "./item-types.ts";

/** The identity of an item of a list: `weapons/longsword`. */
export function itemIdentity2014(list: string, key: string): string {
  return `${list}/${key}`;
}

/** The identity of an inventory row, also before the build sets it. */
export function identityOf(row: InventoryItem2014): string {
  return row.identity ?? itemIdentity2014(row.list, row.key);
}

/** The identity of a custom item: `custom/k3f9x2ab`. */
export function customIdentity2014(id: string): string {
  return itemIdentity2014("custom", id);
}

/** Stable spent-count ID for an item by its identity: `item/<identity>`. */
export const itemCountId2014 = (identity: string) => `item/${identity}`;
const optionCountIdOf = (identity: string, optionName: string) => `${itemCountId2014(identity)}/${nameToKey(optionName)}`;

/** Stable spent-count ID for an item: `item/<list>/<key>`. The list of a custom item is "custom", and its key is its id. */
export function itemSpentId(list: string, key: string): string {
  return itemCountId2014(itemIdentity2014(list, key));
}

/** Stable spent-count ID for one named item action/option: `item/<list>/<key>/<option>`. */
export function itemOptionSpentId(list: string, key: string, optionName: string): string {
  return optionCountIdOf(itemIdentity2014(list, key), optionName);
}

const isCount = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value) && value >= 0;

/**
 * Reads the option value of an item (`ItemValue2014`). A quantity that is not a whole number of 0 or more is 1.
 * `equipped` is undefined for a value with no flag, which means equipped.
 */
export function readItemValue2014(value: unknown): { quantity: number; equipped?: boolean; starting?: StartingOwner2014 } {
  if (typeof value !== "object" || value === null) return { quantity: isCount(value) ? value : 1 };
  const { quantity, equipped, starting } = value as { quantity?: unknown; equipped?: unknown; starting?: unknown };
  return {
    quantity: isCount(quantity) ? quantity : 1,
    ...(typeof equipped === "boolean" ? { equipped } : {}),
    ...(starting === "class" || starting === "background" ? { starting } : {}),
  };
}

/** The items that the entity stores in its item lists: the equipped flag by identity, undefined for no flag. */
export function storedItemFlags2014(entity: Pick<Entity2014, "selections">): ReadonlyMap<string, boolean | undefined> {
  const flags = new Map<string, boolean | undefined>();
  for (const selection of entity.selections) {
    if (!(ITEM_LISTS_2014 as readonly string[]).includes(selection.key)) continue;
    for (const option of chosenOptions(selection)) flags.set(itemIdentity2014(selection.key, option.key), readItemValue2014(option.value).equipped);
  }
  return flags;
}

/** The item values of an entity, each from its plain name, else from its key of the character record. */
export function readItemValues2014(values: Partial<EntityValues2014>): {
  facts: ItemFactsMap2014;
  size: Size2014 | null | undefined;
  variantEncumbrance: boolean | undefined;
} {
  const size = values.carryingSizeOverride === undefined ? values["orc-alchemy.items/size"] : values.carryingSizeOverride;
  return {
    facts: { ...values["orc-alchemy.items/facts"], ...values.itemFacts },
    size: size && !Object.hasOwn(CARRY_SIZE_FACTORS, size) ? undefined : size,
    variantEncumbrance: values.variantEncumbrance ?? values["orc-alchemy.items/variant-encumbrance"],
  };
}

/** The row of one custom item. `id` is undefined for an item with no id of its own, which has no facts. */
function customItemRow(item: CustomItemInput2014, key: string, identity: string, id: string | undefined, facts: ItemFacts2014): InventoryItem2014 {
  const weight = facts.weight ?? item.weight;
  return {
    identity,
    key,
    name: item.name,
    list: item.list ?? "custom",
    quantity: item.quantity,
    ...(weight !== undefined ? { weight } : {}),
    ...(facts.cost !== undefined ? { cost: facts.cost } : {}),
    ...(item.equipped !== undefined ? { equipped: item.equipped } : {}),
    ...(item.uses ? { uses: item.uses } : {}),
    ...(item.consumed !== undefined ? { consumed: item.consumed } : {}),
    ...(facts.notes ? { notes: facts.notes } : {}),
    ...(id ? { id } : {}),
    ...(item.starting ? { starting: item.starting } : {}),
    type: item.type ?? "gear",
    custom: true,
  };
}

/**
 * The inventory rows of the custom items. An item with no id, and the second of two items with one id, has no facts, and
 * it gets an identity from its name that no other custom item has.
 */
export function customItemRows2014(items: readonly CustomItemInput2014[], facts: ItemFactsMap2014): InventoryItem2014[] {
  const taken = new Set(items.flatMap((item) => (item.id ? [item.id] : [])));
  const seen = new Set<string>();
  const freeId = (key: string) => {
    let id = key || "item";
    for (let n = 2; taken.has(id); n += 1) id = `${key || "item"}-${n}`;
    taken.add(id);
    return id;
  };
  return items.map((item) => {
    const key = item.key ?? nameToKey(item.name);
    const id = item.id && !seen.has(item.id) ? item.id : undefined;
    if (id) seen.add(id);
    const identity = customIdentity2014(id ?? freeId(key));
    return customItemRow(item, key, identity, id, id ? (facts[identity] ?? {}) : {});
  });
}

// The uses.

/** The uses by hand in the shape of the content. Undefined for uses with no amount and no options: the item has no uses. */
function usesByHand(uses: ItemUsesFacts2014): ItemUses | undefined {
  const { unit, amount, recharge, recover } = uses;
  const options = (uses.options ?? []).map(({ name, cost, uses: own }) => ({
    name,
    ...(cost !== undefined ? { cost: cost === "choice" ? ("chosen" as const) : cost } : {}),
    ...(own ? { uses: { amount: own.amount, recharge: own.recharge ?? "none", recover: own.recover ?? "all" } } : {}),
  }));
  if (amount === undefined && options.length === 0) return undefined;
  const count =
    amount === undefined
      ? { ...(unit ? { unit } : {}), ...(recharge ? { recharge } : {}), ...(recover !== undefined ? { recover } : {}) }
      : { unit: unit || "use", amount, recharge: recharge || "none", recover: recover ?? "all" };
  return { ...count, ...(options.length > 0 ? { options } : {}) };
}

function baseUsesSource(item: InventoryItem2014): ItemUsesSource2014 {
  if (item.custom) return "custom";
  if (item.layer && item.layer !== "built-in") return "homebrew";
  return "srd";
}

/**
 * Resolves `ItemUsesEntry2014` rows across all inventory items. The first source that has a value wins, as a whole
 * (ORC-527):
 * 1. The item facts of the character (`itemFacts` / `orc-alchemy.items/facts`)
 * 2. Custom item fields
 * 3. Homebrew magic item keys (`orc-alchemy.items/uses` / record uses)
 * 4. Built-in SRD 5.1 data
 */
export function resolveItemUses(inventory: readonly InventoryItem2014[], facts: ItemFactsMap2014 = {}): ItemUsesEntry2014[] {
  const entries: ItemUsesEntry2014[] = [];
  const seen = new Set<string>();

  for (const item of inventory) {
    const identity = identityOf(item);
    if (seen.has(identity)) continue;

    const own: ItemFacts2014 = item.custom && !item.id ? {} : (facts[identity] ?? {});
    const byHand = own.uses !== undefined || own.consumable !== undefined;
    const uses = own.uses ? usesByHand(own.uses) : item.uses;
    const consumed = own.consumable ?? item.consumed ?? false;

    if (uses === undefined && !consumed) continue;
    seen.add(identity);

    entries.push({
      id: itemCountId2014(identity),
      list: item.list,
      key: item.key,
      name: item.name,
      ...(uses !== undefined ? { uses } : {}),
      consumed,
      source: byHand ? "manual" : baseUsesSource(item),
      optionIds: (uses?.options ?? []).map((option) => optionCountIdOf(identity, option.name)),
    });
  }

  return entries;
}
