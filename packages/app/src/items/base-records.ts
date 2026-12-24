// The engine records that can be the base item of a homebrew magic weapon or armor (ORC-567). The item view shows their
// names, and the index of the Compendium makes the option keys of a homebrew item from them.

import { srdList } from "../engine/srd-lists.ts";
import type { ItemList } from "./identity.ts";
import type { Rec } from "./item-lines.ts";
import { isAmmunition } from "./weight-cost.ts";

/**
 * Loads the base records of a magic item list; none for the other magic items. The engine makes a magic weapon also of
 * ammunition, which is gear. A base outside SRD 5.1 is one of the records.
 */
export async function loadBaseRecords(list: ItemList): Promise<readonly Rec[]> {
  if (list === "magic-armor") return (await srdList("armor")) as Rec[];
  if (list !== "magic-weapons") return [];
  const [weapons, gear] = (await Promise.all([srdList("weapons"), srdList("equipment")])) as [Rec[], Rec[]];
  return [...weapons, ...gear.filter(isAmmunition)];
}
