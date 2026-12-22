// The writes of the Inventory to the open character (ORC-557, ORC-558, ORC-559): each one applies a pure change of the items
// (item-changes.ts, item-adds.ts, coins.ts) as one sheet change, which saves at once. item-handlers.ts gives them to the page.
import { type Content, engine, type StrictEntity } from "../engine/engine.ts";
import type { AcPick } from "../engine/play.ts";
import { useCharacter } from "../state/character.ts";
import { changeWith, changeWithStatus } from "../state/sheet-change.ts";
import { type Coin, changeCoin } from "./coins.ts";
import { equipPair, type ItemsContext } from "./equipped.ts";
import { equipInventoryItem, type Inventory, type InventoryItem, inventoryNameOf } from "./inventory.ts";
import { type AddOption, addCustom, addedToast, addItem, type CustomFields, changeCustom } from "./item-adds.ts";
import {
  type RemoveUndo,
  removedToast,
  removeItem,
  setItemNotes,
  setItemQuantity,
  setUsesByHand,
  type UsesByHand,
  undoRemove,
  usesByHandOf,
} from "./item-changes.ts";
import { backToast, removedInteractivityToast, setByHandToast, usedToast } from "./item-uses.ts";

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

/**
 * Applies the typed text of a field of the coin popup to the count that the character has now, as one sheet change
 * (ORC-564). A count that does not change writes nothing. Returns the text of the refusal; null when the text applies.
 */
export function changeCoinCount(content: Content, coin: Coin, text: string): string | null {
  const { entity, sheetChange } = useCharacter.getState();
  if (entity === null) return null;
  const changed = changeCoin(engine(), entity, engine().evaluate(entity, content).built, coin, text);
  if ("refusal" in changed) return changed.refusal;
  if (changed.entity !== entity) sheetChange(() => changed.entity);
  return null;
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
  const removed = changeWith((entity) => removeItem(engine(), entity, engine().evaluate(entity, content).built, item.identity) ?? { entity, undo: null });
  return removed?.undo ? { status: removedToast(item.name), undo: removed.undo } : null;
}

/** Undo of a remove, as one sheet change: the item comes back with its facts and its worn slot (ORC-558). */
export function undoItemRemove(undo: RemoveUndo) {
  useCharacter.getState().sheetChange((entity) => undoRemove(engine(), entity, undo));
}

/**
 * Adds one of an item from the list to add from, as one sheet change (ORC-559). Returns the text of the toast: "Rope,
 * hempen added." or "Dagger added. The character has 3.".
 */
export function addInventoryOption(content: Content, option: AddOption, had: number): string {
  useCharacter.getState().sheetChange((entity) => addItem(engine(), entity, engine().evaluate(entity, content).built, option, had));
  return addedToast(option.name, had);
}

/** Adds a custom item, as one sheet change (ORC-559). Returns the text of the toast and the identity of the new item, for "Open". */
export function addCustomInventoryItem(fields: CustomFields): { status: string; identity: string } {
  const added = changeWith((entity) => addCustom(engine(), entity, fields));
  return { status: addedToast(fields.name.trim(), 0), identity: added?.identity ?? "" };
}

/** A change with the text of its toast and its Undo, which applies one sheet change. */
export interface UndoableChange {
  status: string;
  undo: () => void;
}

/** Writes the uses and Consumable by hand of an item, as one sheet change. */
const writeUsesByHand = (identity: string, change: UsesByHand) =>
  useCharacter.getState().sheetChange((entity) => setUsesByHand(engine(), entity, identity, change));

/**
 * Takes 1 from the quantity of a consumable item, as one sheet change (ORC-560). Returns the toast, "Potion of Healing:
 * 1 used, 2 left.", with its Undo, which writes the quantity before the Use; null at a quantity of 0.
 */
export function spendConsumable(item: InventoryItem): UndoableChange | null {
  if (item.quantity <= 0) return null;
  changeQuantity(item, item.quantity - 1);
  return { status: usedToast(item.name, item.quantity - 1), undo: () => changeQuantity(item, item.quantity) };
}

/** Saves the uses form of an item, as one sheet change (ORC-560). Returns the toast: "Staff of Fire: the interactivity is set by hand." */
export function changeItemUses(item: InventoryItem, change: UsesByHand): string {
  writeUsesByHand(item.identity, change);
  return setByHandToast(item.name);
}

/**
 * Removes the uses and Consumable by hand of an item, as one sheet change (ORC-560): back to the source, or for a custom
 * item no interactivity. Returns the toast with its Undo, which writes them again.
 */
export function itemUsesBack(item: InventoryItem): UndoableChange {
  const entity = useCharacter.getState().entity;
  const before = entity ? usesByHandOf(entity, item.identity) : {};
  writeUsesByHand(item.identity, {});
  const status = "custom" in item.view ? removedInteractivityToast(item.name) : backToast(item.name, item.homebrew);
  return { status, undo: () => writeUsesByHand(item.identity, before) };
}

/** Saves the form of a custom item, as one sheet change (ORC-559). The change has no toast. */
export function changeCustomInventoryItem(item: InventoryItem, fields: CustomFields) {
  useCharacter.getState().sheetChange((entity) => changeCustom(engine(), entity, item.identity, fields));
}
