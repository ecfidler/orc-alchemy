// Which engine items have an entry in the Compendium (ORC-566, docs/design/compendium.md "The item types"): the type
// word of each engine list, and the 20 engine names that SRD 5.1 does not have. The index of the Compendium, the link
// "Open in the Compendium", the fact "Base items" and the mark script use this one list of the names.

import type { ItemList } from "./identity.ts";

/** The item types of the Compendium, by the word of each in an address, in the order of the Scope table of the spec. */
export const ITEM_WORDS = ["weapons", "armor", "gear", "magic-items"] as const;

export type ItemWord = (typeof ITEM_WORDS)[number];

const LIST_WORDS: Partial<Record<ItemList, ItemWord>> = {
  weapons: "weapons",
  armor: "armor",
  equipment: "gear",
  "magic-weapons": "magic-items",
  "magic-armor": "magic-items",
  "other-magic-items": "magic-items",
};

/** The type word of the items of an engine list. Treasure has no type in the Compendium. */
export const itemWord = (list: ItemList): ItemWord | undefined => LIST_WORDS[list];

/**
 * The keys of the 20 engine names outside SRD 5.1, by type. A magic item has the key of its name (nameToKw), not the
 * key of an engine option.
 */
export const KEYS_OUTSIDE_SRD: Readonly<Record<ItemWord, readonly string[]>> = {
  weapons: ["firearm-hand", "firearm-burst", "firearm-long"],
  armor: ["spiked-armor"],
  gear: ["monster-hunters-pack", "firearm-bullet", "wooden-stake", "dragonchess-set", "three-dragon-ante-set", "purse"],
  "magic-items": [
    "alchemy-jug",
    "cap-of-water-breathing",
    "cloak-of-invisibility",
    "driftglobe",
    "gloves-of-thievery",
    "rod-of-the-pact-keeper-1",
    "rod-of-the-pact-keeper-2",
    "rod-of-the-pact-keeper-3",
    "sending-stones",
    "weapon-of-warning",
  ],
};

/** True for an engine name that SRD 5.1 does not have. */
export const outsideSrd = (word: ItemWord, key: string): boolean => KEYS_OUTSIDE_SRD[word].includes(key);
