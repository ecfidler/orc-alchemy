// The handlers of the controls of the Inventory popup on the sheet page (ORC-557, ORC-558): each one writes one sheet
// change, which saves at once. Out of routes.tsx so that the route file stays short.
import { type Content, engine, type StrictEntity } from "../engine/engine.ts";
import type { AcPick } from "../engine/play.ts";
import { equipPair, type ItemsContext } from "../items/equipped.ts";
import { equipInventoryItem, type Inventory, type InventoryItem, inventoryNameOf } from "../items/inventory.ts";
import { type RemoveUndo, removedToast, removeItem, setItemNotes, setItemQuantity, undoRemove } from "../items/item-changes.ts";
import { useCharacter } from "../state/character.ts";
import { changeWithStatus } from "./sheet-change.ts";

/** What the writes of the items need for the entity of a sheet change: its build with the content, and the info of the Inventory. */
const itemsContext = (entity: StrictEntity, content: Content, inventory: Inventory): ItemsContext => ({
  entity,
  built: engine().evaluate(entity, content).built,
  info: inventory.info,
});

/**
 * Checks or clears the checkbox "Equipped" or "Attuned" of an item, as one sheet change: it saves at once (ORC-557).
 * Returns the text of the status toast: the toast of an armor swap, or "".
 */
export function changeEquipped(content: Content, inventory: Inventory, item: InventoryItem, on: boolean): string {
  return changeWithStatus((entity) => equipInventoryItem(engine(), itemsContext(entity, content, inventory), inventory, item, on) ?? { entity, status: "" })
    .status;
}

/** Equips the pair of a row of the menu "Show AC for", as one sheet change (ORC-557). Returns the text of the status toast. */
export function changeWornPair(content: Content, inventory: Inventory, pick: AcPick): string {
  return changeWithStatus((entity) => equipPair(engine(), itemsContext(entity, content, inventory), pick, inventoryNameOf(inventory))).status;
}

/** Writes the quantity of an item, as one sheet change (ORC-558). The change has no toast. */
export function changeQuantity(item: InventoryItem, quantity: number) {
  useCharacter.getState().sheetChange((entity) => setItemQuantity(engine(), entity, item.identity, quantity));
}

/** Writes the Notes of an item, as one sheet change (ORC-558). The change has no toast. */
export function changeNotes(item: InventoryItem, notes: string) {
  useCharacter.getState().sheetChange((entity) => setItemNotes(engine(), entity, item.identity, notes));
}

/**
 * Removes an item, as one sheet change (ORC-558). Returns the text of the toast, "Shrine water removed.", with what its
 * Undo button needs; null when the character does not have the item.
 */
export function removeInventoryItem(content: Content, item: InventoryItem): { status: string; undo: RemoveUndo } | null {
  let undo: RemoveUndo | null = null;
  useCharacter.getState().sheetChange((entity) => {
    const removed = removeItem(engine(), entity, engine().evaluate(entity, content).built, item.identity);
    undo = removed?.undo ?? null;
    return removed?.entity ?? entity;
  });
  // The callback sets `undo`, which the type check does not follow.
  const found = undo as RemoveUndo | null;
  return found === null ? null : { status: removedToast(item.name), undo: found };
}

/** Undo of a remove, as one sheet change: the item comes back with its facts and its worn slot (ORC-558). */
export function undoItemRemove(undo: RemoveUndo) {
  useCharacter.getState().sheetChange((entity) => undoRemove(engine(), entity, undo));
}
