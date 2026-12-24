// The levels of the headings of the Inventory (ORC-565). The name of the item in the panel and the group headings of the
// lists have one level: 3 in the popup, whose title is an h2, and 4 in the Equipment step, where the part is under the h3
// "Inventory". The headings of the parts of an item, such as "Properties", are one level lower. The parts of the
// Compendium entries read that level too: on a Compendium page there is no Inventory, thus they keep their own levels.
import { createContext, useContext } from "react";

const ItemHeadingLevel = createContext<3 | 4 | null>(null);

/** Gives the level of the item name to the Inventory in it. */
export const ItemHeadingLevelProvider = ItemHeadingLevel.Provider;

/** The level of the item name and of the group headings: 3, or 4 under the h3 of the Equipment step. */
export const useItemHeadingLevel = () => useContext(ItemHeadingLevel) ?? 3;

/** The level of the headings under the item name, one lower than the name; null outside the Inventory. */
export function useItemPartLevel(): 4 | 5 | null {
  const level = useContext(ItemHeadingLevel);
  return level === null ? null : level === 3 ? 4 : 5;
}
