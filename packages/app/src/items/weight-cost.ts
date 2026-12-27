// The weight and the cost of an SRD item, as text (ORC-555, ORC-566, docs/design/inventory.md "The item view"). The item
// view and the lists of the Compendium show the same text.

import { type ArmorRecord2014, type EquipmentRecord2014, engine2014, type MagicItemRecord2014, type WeaponRecord2014 } from "../engine/engine-2014.ts";
import { costText, weightText } from "./item-lines.ts";

/** The text of a fact that an item does not have, where the place of the fact stays: a dash. */
export const NO_VALUE = "—";

type ItemRecord = WeaponRecord2014 | ArmorRecord2014 | EquipmentRecord2014 | MagicItemRecord2014;

/** The gear that the record is a bundle of: itself, or the base of magic ammunition such as Arrow +1. */
function gearOf(record: ItemRecord): Pick<EquipmentRecord2014, "category" | "bundleQuantity"> | undefined {
  if ("bundleQuantity" in record) return record;
  return "baseKey" in record && record.baseKey !== undefined ? engine2014().getRecord("equipment", record.baseKey) : undefined;
}

/**
 * The weight and the cost of an item. An item sold in a bundle shows the cost of the bundle, as the SRD table gives it: "4
 * cp for 20". Ammunition shows the weight of the bundle too, from the weight of one piece in its record. Other bundled
 * gear, such as rope, has the weight of the bundle in the record: "10 lb. for 50". A fact that the item does not have is
 * absent.
 */
export function weightAndCost(record: ItemRecord): { weight?: string; cost?: string } {
  const { contentFor2014, resolveMagicItemWeight } = engine2014();
  const { category, bundleQuantity: bundle = 1 } = gearOf(record) ?? {};
  const forBundle = bundle > 1 ? ` for ${bundle.toLocaleString("en-US")}` : "";
  const weight = "rarity" in record ? resolveMagicItemWeight(contentFor2014(), record) : record.weight;
  return {
    ...(weight !== undefined && { weight: `${weightText(category === "ammunition" ? weight * bundle : weight)}${forBundle}` }),
    ...(record.cost !== undefined && { cost: `${costText(record.cost)}${forBundle}` }),
  };
}
