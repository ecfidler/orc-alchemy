// The fixed starting equipment and the coins of the first class and the background (ORC-619,
// docs/design/2014-engine.md § Entity lifecycle and tree mutations). The mutations store them one time, each with a mark,
// so the user can change or remove them. A build adds none. The items of a starting equipment pick are not here: the
// build adds those.

import { type ChoiceTree, chosenOptions, optionsAt, type StrictOption, type StrictSelection } from "../core/entity.ts";
import { MutationError } from "../core/mutations.ts";
import type { EquipmentGrant2014 } from "../format/srd51-schema.ts";
import type { Entity2014, EntityValues2014 } from "./built.ts";
import { COIN_KEYS } from "./constants.ts";
import { type Content2014, findRecord2014 } from "./content.ts";
import { customIdentity2014, itemIdentity2014, readItemValue2014 } from "./item-facts.ts";
import { ITEM_LISTS_2014, type ItemFactsMap2014, type ItemList2014, type ItemValue2014, type StartingOwner2014 } from "./item-types.ts";

const OWNERS = ["class", "background"] as const satisfies readonly StartingOwner2014[];

/** The record that gives the starting equipment: the first class, or the background. */
const ownerKey = (entity: ChoiceTree, owner: StartingOwner2014): string | undefined => optionsAt(entity, [owner])[0]?.key;

const isItemList = (key: string): key is ItemList2014 => (ITEM_LISTS_2014 as readonly string[]).includes(key);

const markOf = (option: StrictOption): StartingOwner2014 | undefined => readItemValue2014(option.value).starting;

/** The fixed items and the coins of an owner, with the quantities of one item added up. */
function grantsOf(content: Content2014, owner: StartingOwner2014, key: string): EquipmentGrant2014[] {
  if (owner === "class") return findRecord2014(content, "classes", key)?.fixedStartingEquipment ?? [];
  const record = findRecord2014(content, "backgrounds", key);
  const coins = COIN_KEYS.flatMap((coin): EquipmentGrant2014[] => {
    const quantity = record?.coins?.[coin];
    return quantity ? [{ list: "treasure", key: coin, quantity }] : [];
  });
  return [...(record?.fixedStartingEquipment ?? []), ...coins];
}

/** Adds an option at the end of a list of the entity. */
function withItem(selections: readonly StrictSelection[], list: string, option: StrictOption): StrictSelection[] {
  const at = selections.findIndex((selection) => selection.key === list);
  if (at < 0) return [...selections, { key: list, options: [option] }];
  return selections.with(at, { key: list, options: [...chosenOptions(selections[at]), option] });
}

/** Stores the grants. An item that the character has already stays as it is, and one that no content has is left out. */
function withGrants<E extends ChoiceTree>(entity: E, content: Content2014, owner: StartingOwner2014, grants: readonly EquipmentGrant2014[]): E {
  const quantities = new Map<string, { grant: EquipmentGrant2014; quantity: number }>();
  for (const grant of grants) {
    const identity = itemIdentity2014(grant.list, grant.key);
    quantities.set(identity, { grant, quantity: (quantities.get(identity)?.quantity ?? 0) + (grant.quantity ?? 1) });
  }
  let selections = entity.selections;
  for (const { grant, quantity } of quantities.values()) {
    if (!findRecord2014(content, grant.list, grant.key)) continue;
    if (optionsAt({ selections }, [grant.list]).some((option) => option.key === grant.key)) continue;
    selections = withItem(selections, grant.list, { key: grant.key, value: { quantity, equipped: true, starting: owner } });
  }
  return { ...entity, selections };
}

/** Removes each item of the entity with the mark of `owner`. A saved character can hold an item twice, and the unmarked one stays. */
function withoutMarked<E extends ChoiceTree>(entity: E, owner: StartingOwner2014): E {
  const selections = entity.selections.flatMap((selection) => {
    if (!isItemList(selection.key)) return [selection];
    const options = chosenOptions(selection);
    const kept = options.filter((option) => markOf(option) !== owner);
    if (kept.length === options.length) return [selection];
    return kept.length > 0 ? [{ key: selection.key, options: kept }] : [];
  });
  return { ...entity, selections };
}

/**
 * Moves the fixed starting equipment from `before` to `after`: when the first class or the background is another one, the
 * marked items of the old one go, and those of the new one come.
 */
export function moveStartingEquipment2014<E extends ChoiceTree>(content: Content2014, before: ChoiceTree, after: E): E {
  let next = after;
  for (const owner of OWNERS) {
    const key = ownerKey(after, owner);
    if (key === ownerKey(before, owner)) continue;
    next = withoutMarked(next, owner);
    if (key !== undefined) next = withGrants(next, content, owner, grantsOf(content, owner, key));
  }
  return next;
}

/** The grants as one text, the same for two lists that give the same items. */
const grantsText = (grants: readonly EquipmentGrant2014[]) => {
  const totals = new Map<string, number>();
  for (const { list, key, quantity = 1 } of grants) {
    const identity = itemIdentity2014(list, key);
    totals.set(identity, (totals.get(identity) ?? 0) + quantity);
  }
  return [...totals]
    .map(([identity, quantity]) => `${identity} ${quantity}`)
    .sort()
    .join();
};

/**
 * Moves the fixed starting equipment when a copy takes the place of the background: only when the items or the coins of
 * the two are different, so the other changes of the Inventory stay. Each side has the content of its record.
 */
export function moveCopiedEquipment2014(before: { entity: Entity2014; content: Content2014 }, after: { entity: Entity2014; content: Content2014 }): Entity2014 {
  const [old, next] = [before, after].map(({ entity, content }) => {
    const key = ownerKey(entity, "background");
    return key === undefined ? [] : grantsOf(content, "background", key);
  });
  if (grantsText(old) === grantsText(next)) return after.entity;
  const moved = withGrants(withoutMarked(after.entity, "background"), after.content, "background", next);
  const values = valuesAfterMove2014(before.entity, moved, ["background"]);
  return { ...moved, ...(values ? { values } : {}) };
}

/**
 * The marked items of `before` that went, by list and key: those of an owner in `changed`, and those that `after` does
 * not have. An item with an unmarked copy in `after` did not go.
 */
function lostItems(before: ChoiceTree, after: ChoiceTree, changed: readonly StartingOwner2014[]): { list: string; key: string }[] {
  return before.selections.flatMap((selection) => {
    if (!isItemList(selection.key)) return [];
    const kept = optionsAt(after, [selection.key]);
    return chosenOptions(selection).flatMap((option) => {
      const mark = markOf(option);
      if (!mark) return [];
      const stays = kept.some((other) => other.key === option.key && !(changed.includes(mark) && markOf(other)));
      return stays ? [] : [{ list: selection.key, key: option.key }];
    });
  });
}

function withoutFacts(facts: ItemFactsMap2014, identities: ReadonlySet<string>): ItemFactsMap2014 {
  return Object.fromEntries(Object.entries(facts).filter(([identity]) => !identities.has(identity)));
}

/**
 * The values after a mutation that took starting items away (docs/design/inventory.md "Remove an item"): the facts of
 * each one go, and a slot of the worn pair that names one is empty. When the new owner gives armor, the slot is not set, so
 * the best pair applies. The marked custom items of an old owner, which only an import gives, go too.
 */
export function valuesAfterMove2014(
  before: Entity2014,
  after: ChoiceTree,
  changed: readonly StartingOwner2014[] = OWNERS.filter((owner) => ownerKey(before, owner) !== ownerKey(after, owner)),
): Partial<EntityValues2014> | undefined {
  const values = before.values;
  if (!values) return values;
  const lostCustom = (values.customItems ?? []).filter((item) => item.starting && changed.includes(item.starting));
  const lost = lostItems(before, after, changed);
  if (lost.length === 0 && lostCustom.length === 0) return values;

  const identities = new Set([
    ...lost.map((item) => itemIdentity2014(item.list, item.key)),
    ...lostCustom.flatMap((item) => (item.id ? [customIdentity2014(item.id)] : [])),
  ]);
  const armor = new Set(lost.flatMap((item) => (item.list === "armor" ? [item.key] : [])));
  const givesArmor = optionsAt(after, ["armor"]).some((option) => changed.some((owner) => markOf(option) === owner));
  const emptySlot = givesArmor ? undefined : null;
  const isLost = (key: string | null | undefined) => typeof key === "string" && armor.has(key);
  return {
    ...values,
    ...(values.itemFacts ? { itemFacts: withoutFacts(values.itemFacts, identities) } : {}),
    ...(values["orc-alchemy.items/facts"] ? { "orc-alchemy.items/facts": withoutFacts(values["orc-alchemy.items/facts"], identities) } : {}),
    ...(lostCustom.length > 0 ? { customItems: values.customItems?.filter((item) => !lostCustom.includes(item)) } : {}),
    ...(isLost(values.wornArmor) ? { wornArmor: emptySlot } : {}),
    ...(isLost(values.wieldedShield) ? { wieldedShield: emptySlot } : {}),
  };
}

/**
 * Sets the quantity of a stored item. A new quantity takes the starting mark off, so the item stays when its class or
 * background goes (docs/design/character-builder.md "The starting equipment"). The equipped flag stays. When the
 * character holds the item twice, a new quantity makes it one item.
 */
export function setItemQuantity(entity: Entity2014, list: ItemList2014, key: string, quantity: number): Entity2014 {
  if (!Number.isInteger(quantity) || quantity < 0) throw new MutationError(`The quantity of "${key}" must be a whole number of 0 or more, got ${quantity}`);
  const [first, ...copies] = optionsAt(entity, [list]).filter((option) => option.key === key);
  if (!first) throw new MutationError(`"${key}" is not in "${list}"`);
  if (storedQuantity2014(entity, list, key) === quantity) return entity;
  const { starting: _mark, ...value } = readItemValue2014(first.value);
  // No flag means equipped, so a copy with no flag counts as equipped too.
  const isEquipped = copies.some((copy) => readItemValue2014(copy.value).equipped !== false);
  const next: ItemValue2014 = { ...value, ...(value.equipped === false && isEquipped ? { equipped: true } : {}), quantity };
  const selections = entity.selections.map((selection) =>
    selection.key === list
      ? {
          key: list,
          options: chosenOptions(selection).flatMap((option) => (option === first ? [{ ...option, value: next }] : option.key === key ? [] : [option])),
        }
      : selection,
  );
  return { ...entity, selections };
}

/** The stored quantity of an item. A saved character can hold an item twice, and a build adds the quantities up. */
export function storedQuantity2014(entity: ChoiceTree, list: ItemList2014, key: string): number {
  return optionsAt(entity, [list]).reduce((sum, option) => (option.key === key ? sum + readItemValue2014(option.value).quantity : sum), 0);
}

/** Sets the quantity of an item, and stores the item when the entity does not have it. */
export function putItemQuantity(entity: Entity2014, list: ItemList2014, key: string, quantity: number): Entity2014 {
  const has = optionsAt(entity, [list]).some((option) => option.key === key);
  return setItemQuantity(has ? entity : { ...entity, selections: withItem(entity.selections, list, { key }) }, list, key, quantity);
}
