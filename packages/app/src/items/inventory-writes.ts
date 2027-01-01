// The writes of the Inventory to the open character (ORC-557, ORC-558, ORC-559): each one applies a change of the items as
// one sheet change, which saves at once. item-handlers.ts gives them to the page.
import { evaluationOf } from "../engine/character-2014.ts";
import { type Content, type Entity2014, engine2014, type RemovedItem2014 } from "../engine/engine-2014.ts";
import { withItemMerged } from "../engine/form-play.ts";
import type { AcPick } from "../engine/play.ts";
import { useCharacter } from "../state/character.ts";
import { changeWith, changeWithStatus } from "../state/sheet-change.ts";
import { type Coin, changeCoin } from "./coins.ts";
import { equipItem, equipPair } from "./equipped.ts";
import type { InventoryItem } from "./inventory.ts";
import { type AddOption, addCustom, addedToast, type CustomFields, changeCustom } from "./item-adds.ts";
import { removedToast, setItemNotes, setUsesByHand, type UsesByHand } from "./item-changes.ts";
import { backToast, removedInteractivityToast, setByHandToast, usedToast } from "./item-uses.ts";

/** One sheet change of the choices of the open character. */
const change = (apply: (entity: Entity2014) => Entity2014) => useCharacter.getState().sheetChange(({ entity }) => ({ entity: apply(entity) }));

const inventoryOf = (entity: Entity2014, content: Content) => evaluationOf(entity, content).built.inventory;

/**
 * Checks or clears the checkbox "Equipped" or "Attuned" of an item, as one sheet change: it saves at once (ORC-557).
 * Returns the text of the status toast: the toast of an armor swap, or "". An item that the player equips in the form of a
 * creature starts merged (ORC-662).
 */
export const changeEquipped = (content: Content, item: InventoryItem, on: boolean): string =>
  changeWithStatus(({ entity, play }) => ({ ...equipItem(evaluationOf(entity, content), item.identity, on), play: withItemMerged(play, item.identity) }))
    .status;

/** Equips the pair of a row of the menu "Show AC for", as one sheet change (ORC-557). Returns the text of the status toast. */
export const changeWornPair = (content: Content, pick: AcPick): string =>
  changeWithStatus(({ entity }) => equipPair(evaluationOf(entity, content), pick)).status;

/** Writes the quantity of an item, as one sheet change (ORC-558). The change has no toast. */
export const changeQuantity = (content: Content, item: InventoryItem, quantity: number) =>
  change((entity) => engine2014().setInventoryQuantity(entity, inventoryOf(entity, content), item.identity, quantity));

/**
 * Applies the typed text of a field of the coin popup to the count that the character has now, as one sheet change
 * (ORC-564). A count that does not change writes nothing. Returns the text of the refusal; null when the text applies.
 */
export function changeCoinCount(content: Content, coin: Coin, text: string): string | null {
  const { entity, sheetChange } = useCharacter.getState();
  if (entity === null) return null;
  const changed = changeCoin(evaluationOf(entity, content), coin, text);
  if ("refusal" in changed) return changed.refusal;
  if (changed.entity !== entity) sheetChange(() => changed);
  return null;
}

/** Writes the Notes of an item, as one sheet change (ORC-558). The change has no toast. */
export const changeNotes = (item: InventoryItem, notes: string) => change((entity) => setItemNotes(entity, item.identity, notes));

/**
 * Removes an item, as one sheet change (ORC-558). Its spent uses stay in the play state, for the Undo. Returns the text of the toast, "Shrine water removed.", with what its
 * Undo button needs; null when the character does not have the item.
 */
export function removeInventoryItem(content: Content, item: InventoryItem): { status: string; undo: RemovedItem2014 } | null {
  const result = changeWith(({ entity }): { entity: Entity2014; removed: RemovedItem2014 | null } => {
    const removed = engine2014().removeInventoryItem(entity, inventoryOf(entity, content), item.identity);
    return removed ?? { entity, removed: null };
  });
  return result?.removed ? { status: removedToast(item.name), undo: result.removed } : null;
}

/** Undo of a remove, as one sheet change: the item comes back with its facts and its worn slot (ORC-558). */
export const undoItemRemove = (undo: RemovedItem2014) => change((entity) => engine2014().restoreInventoryItem(entity, undo));

/**
 * Adds one of an item from the list to add from, as one sheet change (ORC-559). Returns the text of the toast: "Rope,
 * hempen added." or "Dagger added. The character has 3.".
 */
export function addInventoryOption(content: Content, option: AddOption, had: number): string {
  change((entity) => engine2014().addInventoryItem(entity, evaluationOf(entity, content).built, option.list, option.key));
  return addedToast(option.name, had);
}

/** Adds a custom item, as one sheet change (ORC-559). Returns the text of the toast and the identity of the new item, for "Open". */
export function addCustomInventoryItem(fields: CustomFields): { status: string; identity: string } {
  const added = changeWith(({ entity }) => addCustom(entity, fields));
  return { status: addedToast(fields.name.trim(), 0), identity: added?.identity ?? "" };
}

/** A change with the text of its toast and its Undo, which applies one sheet change. */
export interface UndoableChange {
  status: string;
  undo: () => void;
}

/** Writes the uses and Consumable by hand of an item, as one sheet change. */
const writeUsesByHand = (identity: string, uses: UsesByHand) => change((entity) => setUsesByHand(entity, identity, uses));

/**
 * Takes 1 from the quantity of a consumable item, as one sheet change (ORC-560). Returns the toast, "Potion of Healing:
 * 1 used, 2 left.", with its Undo, which writes the quantity before the Use; null at a quantity of 0.
 */
export function spendConsumable(content: Content, item: InventoryItem): UndoableChange | null {
  if (item.quantity <= 0) return null;
  changeQuantity(content, item, item.quantity - 1);
  return { status: usedToast(item.name, item.quantity - 1), undo: () => changeQuantity(content, item, item.quantity) };
}

/** Saves the uses form of an item, as one sheet change (ORC-560). Returns the toast: "Staff of Fire: the interactivity is set by hand." */
export function changeItemUses(item: InventoryItem, uses: UsesByHand): string {
  writeUsesByHand(item.identity, uses);
  return setByHandToast(item.name);
}

/**
 * Removes the uses and Consumable by hand of an item, as one sheet change (ORC-560): back to the source, or for a custom
 * item no interactivity. Returns the toast with its Undo, which writes them again.
 */
export function itemUsesBack(item: InventoryItem): UndoableChange {
  const { entity } = useCharacter.getState();
  const before = entity ? engine2014().itemFactsOf(entity, item.identity) : {};
  writeUsesByHand(item.identity, {});
  const status = "custom" in item.view ? removedInteractivityToast(item.name) : backToast(item.name, item.homebrew);
  return { status, undo: () => change((next) => engine2014().changeItemFacts(next, item.identity, { uses: before.uses, consumable: before.consumable })) };
}

/** Saves the form of a custom item, as one sheet change (ORC-559). The change has no toast. */
export const changeCustomInventoryItem = (item: InventoryItem, fields: CustomFields) => change((entity) => changeCustom(entity, item.identity, fields));
