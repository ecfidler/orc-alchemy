// The item types of a 2014 character: what the entity stores of an item, and the rows that the build gives
// (ORC-527, ORC-571, docs/design/inventory.md).

import { type ItemRecharge, type ItemRecover, type ItemUseCost, type ItemUses, MAGIC_ITEM_LISTS_2014 } from "../format/srd51-schema.ts";
import type { Size2014 } from "./constants.ts";

/** The selections of a stored entity that hold items. */
export const ITEM_LISTS_2014 = ["armor", "weapons", "equipment", "treasure", ...MAGIC_ITEM_LISTS_2014] as const;
export type ItemList2014 = (typeof ITEM_LISTS_2014)[number];
export type MagicItemList2014 = (typeof MAGIC_ITEM_LISTS_2014)[number];

/**
 * The option value of an item in one of the item lists: its quantity, or its quantity, the equipped flag and the starting
 * mark. A plain number, and a value with no flag, mean equipped. For an item that needs attunement, `true` means attuned.
 */
export type ItemValue2014 = number | { quantity: number; equipped?: boolean; starting?: StartingOwner2014 };

/** The starting mark of an item: the fixed starting equipment of the first class, or of the background, gave it (ORC-619). */
export type StartingOwner2014 = "class" | "background";

/** One option of the uses by hand. "choice" and "chosen" are both a cost that the player chooses. */
export interface ItemOptionFacts2014 {
  name: string;
  cost?: ItemUseCost | "choice";
  uses?: { amount: number; recharge?: ItemRecharge; recover?: ItemRecover };
}

/** The uses that the user sets by hand. They replace the uses of the source as a whole. */
export interface ItemUsesFacts2014 {
  /** None is "use". */
  unit?: string;
  /** The uses of one copy. Uses with only options have none. */
  amount?: number;
  /** None is "none". */
  recharge?: ItemRecharge;
  /** None is "all". */
  recover?: ItemRecover;
  options?: readonly ItemOptionFacts2014[];
}

/** What the user changed of an item from a starting equipment pick, which the entity does not store. */
export interface PickedFacts2014 {
  quantity?: number;
  equipped?: boolean;
  removed?: boolean;
}

/** The facts that the user added to one item. */
export interface ItemFacts2014 {
  notes?: string;
  uses?: ItemUsesFacts2014;
  consumable?: boolean;
  /** The lb. of one item; read for a custom item only. */
  weight?: number;
  /** In gp; read for a custom item only. */
  cost?: number;
  picked?: PickedFacts2014;
}

/** The item facts by the identity of the item: `weapons/longsword`, or `custom/<id>`. */
export type ItemFactsMap2014 = Readonly<Record<string, ItemFacts2014>>;

/** Gear, or Treasure: DMV's custom-equipment and custom-treasure. */
export type CustomItemType2014 = "gear" | "treasure";

/** Custom inventory item entered directly on a character entity. */
export interface CustomItemInput2014 {
  /** Its identity is `custom/<id>`. An item with no id has no facts. */
  id?: string;
  /** None is "gear". */
  type?: CustomItemType2014;
  key?: string;
  name: string;
  quantity: number;
  equipped?: boolean;
  weight?: number;
  uses?: ItemUses;
  consumed?: boolean;
  list?: string;
  /** An old character can have custom items in its starting equipment. The mutations give none. */
  starting?: StartingOwner2014;
}

/** An armor and a shield by their keys; null for none. */
export interface WornPair2014 {
  armor: string | null;
  shield: string | null;
}

/**
 * The values of the entity about its items. The size, the variant encumbrance and the facts have a plain name and an
 * `orc-alchemy.items/*` key of the character record: the plain name wins. The engine does not read the two hands.
 */
export interface ItemEntityValues2014 {
  carryingSizeOverride?: Size2014 | null;
  "orc-alchemy.items/size"?: Size2014 | null;
  variantEncumbrance?: boolean;
  "orc-alchemy.items/variant-encumbrance"?: boolean;
  customItems?: readonly CustomItemInput2014[];
  itemFacts?: ItemFactsMap2014;
  "orc-alchemy.items/facts"?: ItemFactsMap2014;
  /** The worn armor, null for none. With this or `wieldedShield` stored, a missing one is none. */
  wornArmor?: string | null;
  wieldedShield?: string | null;
  /** The old pick of an AC. It gives the worn pair when neither `wornArmor` nor `wieldedShield` is stored. */
  acPick?: WornPair2014;
  /** Stored, and never read: the rules have no hands (ORC-571). */
  mainHandWeapon?: string | null;
  /** Stored, and never read: the rules have no hands (ORC-571). */
  offHandWeapon?: string | null;
  attunedItems?: readonly string[];
}

/** One inventory row carried by the character. */
export interface InventoryItem2014 {
  /** `<list>/<key>`, or `custom/<id>`. The build sets it on each row. */
  identity?: string;
  key: string;
  name: string;
  list: string;
  quantity: number;
  weight?: number;
  /** In gp; a custom item only. */
  cost?: number;
  /** For an armor and a shield: one of the worn pair. */
  equipped?: boolean;
  isPackContainer?: boolean;
  custom?: boolean;
  /** The id of a custom item. */
  id?: string;
  /** The type of a custom item. */
  type?: CustomItemType2014;
  notes?: string;
  uses?: ItemUses;
  consumed?: boolean;
  /** The pack that holds the item. */
  source?: string;
  /** From the starting equipment: stored with the mark of its owner, or given by a pick on each build. */
  starting?: StartingOwner2014 | "pick";
  /** The build gives the item, or a part of its quantity: a starting equipment pick or a stored pack. Its `picked` facts apply. */
  given?: true;
  /** Content layer that supplied this item (for 4-level item-uses precedence). */
  layer?: "built-in" | "pack" | "characterCustom";
}

/** Precedence source that supplied a resolved `ItemUsesEntry2014`. */
export type ItemUsesSource2014 = "manual" | "custom" | "homebrew" | "srd";

/** Resolved item uses or consumed record with stable spent IDs (ORC-527). */
export interface ItemUsesEntry2014 {
  /** `item/<identity>`. */
  id: string;
  list: string;
  key: string;
  name: string;
  uses?: ItemUses;
  consumed: boolean;
  source: ItemUsesSource2014;
  /** `item/<identity>/<option key>`, in the order of the options. */
  optionIds: readonly string[];
}
