// The items on the sheet (ORC-562, docs/design/inventory.md "The Items tab" and "The entries of an item"): the rows of the
// items with uses. A pure module: the sheet page (routes.tsx) applies it
// one time, and gives the same sheet to the box "Features & traits", to the play handlers and to the rests.
import type { Sheet } from "../engine/sheet.ts";
import type { Inventory, InventoryItem } from "./inventory.ts";

/** True for an item with a row in the Items tab: it has a count or options, or it is consumable. */
const hasRow = (item: InventoryItem) => item.count !== undefined || (item.options?.length ?? 0) > 0 || item.consumable === true;

/**
 * The sheet with the item rows of the Inventory (`items`, by name). The engine gives no feature for an item whose uses
 * are in this row. Without an Inventory, as while it loads and on a sheet with no Inventory (the 2024 sheet), the
 * sheet does not change.
 */
export function sheetWithItems(sheet: Sheet, inventory: Inventory | null | undefined): Sheet {
  if (!inventory) return sheet;
  return {
    ...sheet,
    items: inventory.items.filter(hasRow).sort((a, b) => a.name.localeCompare(b.name)),
  };
}
