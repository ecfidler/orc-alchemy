// The items on the sheet (ORC-562, docs/design/inventory.md "The Items tab" and "The entries of an item"): the rows of the
// items with uses, and the engine entries that these items replace. A pure module: the sheet page (routes.tsx) applies it
// one time, and gives the same sheet to the box "Features & traits", to the play handlers and to the rests.
import type { Sheet, SheetFeature } from "../engine/sheet.ts";
import { parseIdentity } from "./identity.ts";
import type { Inventory, InventoryItem } from "./inventory.ts";
import { itemData } from "./item-data.ts";

/** True for an item with a row in the Items tab: it has a count or options, or it is consumable. */
const hasRow = (item: InventoryItem) => item.count !== undefined || (item.options?.length ?? 0) > 0 || item.consumable === true;

/**
 * True for an engine entry that an item with a count replaces: an entry with a count, of an item whose data has
 * `replacesEngineFeatures`. Each of the 15 items has one such entry. It reads the item of the source, not the id: the
 * entries of two Dragon Scale Mails have one id. It does not compare the names: the data has the names of the port, and
 * the engine has other names for 11 of the 15 ("Dragon Scale Mail" for Dragon Sense, "Cloak of Arachnidia").
 */
function isReplaced({ source, uses }: SheetFeature): boolean {
  if (source.kind !== "item" || uses === undefined) return false;
  const item = parseIdentity(source.key);
  if (item === null || !("list" in item)) return false;
  return (itemData(item.list, item.key)?.replacesEngineFeatures?.length ?? 0) > 0;
}

/** The four feature lists without the replaced entries. */
function withoutReplaced({ actions, bonusActions, reactions, traits }: Sheet["features"]): Sheet["features"] {
  const kept = (features: SheetFeature[]) => features.filter((feature) => !isReplaced(feature));
  return { actions: kept(actions), bonusActions: kept(bonusActions), reactions: kept(reactions), traits: kept(traits) };
}

/**
 * The sheet with the item rows of the Inventory (`items`, by name) and without the engine entries that an item
 * replaces. An entry goes also when the user set the uses of the item by hand to none: the app reads no count of an
 * item from the engine. Without an Inventory, as while it loads and on a sheet with no Inventory (the 2024 sheet), the
 * sheet does not change.
 */
export function sheetWithItems(sheet: Sheet, inventory: Inventory | null | undefined): Sheet {
  if (!inventory) return sheet;
  return {
    ...sheet,
    features: withoutReplaced(sheet.features),
    ...(sheet.resources && { resources: { ...sheet.resources, features: withoutReplaced(sheet.resources.features) } }),
    items: inventory.items.filter(hasRow).sort((a, b) => a.name.localeCompare(b.name)),
  };
}
