// The six magic items that the old engine has and the SRD 5.1 does not. The
// 2014 engine has no rules for them, so an old character gets a custom item
// in place of each one.
// Spec: docs/design/2014-engine.md ("Magic item charges, uses, and
// attunement").

import { chosenOptions, type StrictSelection } from "../core/entity.ts";
import type { StoredPlay } from "../play/state.ts";
import type { CustomItemInput2014, Entity2014, EntityValues2014, ItemFacts2014 } from "../rules2014/built.ts";
import { itemSpentId, readItemValue2014 } from "../rules2014/item-facts.ts";
import { contentFor2014, type EvaluateOptions2014 } from "../rules2014/options.ts";

/** All six items are in this list. */
const LIST = "other-magic-items";

/** The key and the name of each item, and the name of its old feature with uses, by which an old record counts them. */
const ITEMS = [
  { key: "driftglobe", name: "Driftglobe", feature: "Driftglobe Emanation (daylight)" },
  { key: "sending-stones", name: "Sending Stones", feature: "Sending Stones" },
  { key: "cloak-of-invisibility", name: "Cloak of Invisibility", feature: "Cloak of Invisibility" },
  { key: "rod-of-the-pact-keeper-1", name: "Rod of the Pact Keeper +1", feature: "Rod of the Pact Keeper" },
  { key: "rod-of-the-pact-keeper-2", name: "Rod of the Pact Keeper +2", feature: "Rod of the Pact Keeper" },
  { key: "rod-of-the-pact-keeper-3", name: "Rod of the Pact Keeper +3", feature: "Rod of the Pact Keeper" },
] as const;

/** The items that only the old engine has, with the identity of each one. */
export const REMOVED_ITEMS = ITEMS.map((item) => ({ ...item, identity: `${LIST}/${item.key}` }));

/** An item that became a custom item. */
export interface ConvertedItem {
  key: string;
  name: string;
  /** The id of the custom item. Its identity is `custom/<id>`. */
  id: string;
}

/** A character whose removed items are custom items. */
export interface ConvertedItems {
  entity: Entity2014;
  play: StoredPlay;
  converted: ConvertedItem[];
}

/** The keys of the removed items that no pack brings back. */
function missingKeys(packs: EvaluateOptions2014["packs"]): Set<string> {
  const records = contentFor2014({ packs }).packs.flatMap((pack) => pack.magicItems);
  const supplied = new Set(records.filter(({ list }) => list === LIST).map(({ key }) => key));
  return new Set(ITEMS.map(({ key }) => key).filter((key) => !supplied.has(key)));
}

/** The key as the id, or with a number when a custom item has that id. */
function freeId(key: string, taken: Set<string>): string {
  let id = key;
  for (let n = 2; taken.has(id); n += 1) id = `${key}-${n}`;
  taken.add(id);
  return id;
}

/** The selections without the options, and without a list that has no option left. */
function withoutItems(selections: readonly StrictSelection[], keys: ReadonlySet<string>): StrictSelection[] {
  return selections.flatMap((selection) => {
    if (selection.key !== LIST) return [selection];
    const options = chosenOptions(selection).filter((option) => !keys.has(option.key));
    return options.length > 0 ? [{ key: LIST, options }] : [];
  });
}

/** The facts of the items with the ids of the custom items. A custom item is not from a starting pick. */
function movedFacts(facts: EntityValues2014["itemFacts"], converted: readonly ConvertedItem[]): Record<string, ItemFacts2014> {
  const moved: Record<string, ItemFacts2014> = { ...facts };
  for (const { key, id } of converted) {
    const { picked: _picked, ...own } = moved[`${LIST}/${key}`] ?? {};
    delete moved[`${LIST}/${key}`];
    if (Object.keys(own).length > 0) moved[`custom/${id}`] = own;
  }
  return moved;
}

/** The spent counts with the ids of the custom items, also those of the options of an item. */
function movedSpent(spent: StoredPlay["spent"], converted: readonly ConvertedItem[]): StoredPlay["spent"] {
  const newId = (countId: string) => {
    const item = converted.find(({ key }) => countId === itemSpentId(LIST, key) || countId.startsWith(`${itemSpentId(LIST, key)}/`));
    return item ? itemSpentId("custom", item.id) + countId.slice(itemSpentId(LIST, item.key).length) : countId;
  };
  return Object.fromEntries(Object.entries(spent).map(([id, count]) => [newId(id), count]));
}

/**
 * The character with a custom item in place of each item that is in the old engine and not in the SRD 5.1. The custom
 * item has the name, the quantity, the equipped state, the starting mark, the facts and the spent counts of the old one.
 * It has no attunement of its own: an old item that is attuned gives an equipped custom item. An item stays when a pack
 * of `packs` has a magic item with its key in its list. The entity and the play state are the same objects when the
 * character has none of the items. In the browser, await loadSrd51() before the call.
 */
export function convertRemovedItems(entity: Entity2014, play: StoredPlay, { packs }: Pick<EvaluateOptions2014, "packs"> = {}): ConvertedItems {
  const held = entity.selections.filter(({ key }) => key === LIST).flatMap(chosenOptions);
  const isRemoved = held.some(({ key }) => ITEMS.some((item) => item.key === key));
  const missing = isRemoved ? missingKeys(packs) : new Set<string>();
  // Two options can have one key (R9). They were one item.
  const options = new Map(held.filter(({ key }) => missing.has(key)).map((option) => [option.key, option]));
  if (options.size === 0) return { entity, play, converted: [] };

  const { attunedItems, customItems = [], itemFacts, ...values } = entity.values ?? {};
  const taken = new Set(customItems.flatMap(({ id }) => id ?? []));
  const converted = ITEMS.filter(({ key }) => options.has(key)).map(({ key, name }) => ({ key, name, id: freeId(key, taken) }));
  const added = converted.map(({ key, name, id }): CustomItemInput2014 => ({ id, name, equipped: true, ...readItemValue2014(options.get(key)?.value) }));
  const attuned = attunedItems?.filter((key) => !options.has(key)) ?? [];
  const facts = movedFacts(itemFacts, converted);
  return {
    entity: {
      ...entity,
      selections: withoutItems(entity.selections, new Set(options.keys())),
      values: {
        ...values,
        ...(attuned.length > 0 ? { attunedItems: attuned } : {}),
        customItems: [...customItems, ...added],
        ...(Object.keys(facts).length > 0 ? { itemFacts: facts } : {}),
      },
    },
    play: { ...play, spent: movedSpent(play.spent, converted) },
    converted,
  };
}
