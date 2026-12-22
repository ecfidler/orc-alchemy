// The weight and the cost of an SRD or homebrew item, as text (ORC-555, ORC-566, docs/design/inventory.md "The item
// view"). The item view and the lists of the Compendium show the same text. A caller awaits loadItemData() first.

import { untag, WEAPON_NS } from "../engine/content.ts";
import type { ItemList } from "./identity.ts";
import { itemCost, itemData, itemWeight } from "./item-data.ts";
import { costText, enginePounds, field, type Rec, weightText } from "./item-lines.ts";

/** The text of a fact that an item does not have, where the place of the fact stays: a dash. */
export const NO_VALUE = "—";

/** True for an engine record with the weapon type `ammunition`: ammunition, which is gear, and magic ammunition such as Arrow +1. */
export const isAmmunition = (record: Rec): boolean => untag(field(record, `${WEAPON_NS}type`)) === "ammunition";

/**
 * The weight and the cost of an item: the item data, else the engine fact. An item sold in a bundle (the engine
 * `sell-qty`) shows the cost of the bundle, as the SRD table gives it: "4 cp for 20". Ammunition shows the weight of the
 * bundle too, from the weight of one piece in the item data. Other bundled gear, such as rope, has the weight of the
 * bundle in the data: "10 lb. for 50". A fact that the item does not have is absent.
 */
export function weightAndCost(list: ItemList, key: string, record: Rec | undefined): { weight?: string; cost?: string } {
  const bundle = typeof record?.["sell-qty"] === "number" && record["sell-qty"] > 1 ? record["sell-qty"] : 1;
  // Magic ammunition has no category: its engine record has the weapon type.
  const ammunition = itemData(list, key)?.category === "ammunition" || (record !== undefined && isAmmunition(record));
  const forBundle = bundle > 1 ? ` for ${bundle.toLocaleString("en-US")}` : "";
  const enginePound = enginePounds(record?.weight);
  const weight = itemWeight(list, key, enginePound === undefined || !ammunition ? enginePound : enginePound / bundle);
  const cost = itemCost(list, key, record && field(record, "cost"));
  return {
    // The weight of ammunition is for one piece. The text gives it for the bundle, as the cost and the SRD table do.
    ...(weight !== undefined && { weight: `${weightText(ammunition ? weight * bundle : weight)}${forBundle}` }),
    ...(cost !== undefined && { cost: `${costText(cost)}${forBundle}` }),
  };
}
