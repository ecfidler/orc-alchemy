// The handlers of the item controls (ORC-564): the Equipment box, the Inventory popup and the menu of the Armor Class
// box. Each one writes one sheet change (item-changes.ts) and gives the text of its toast to the page. The page owns
// the toast, thus a page other than the sheet can use the same handlers.
import type { Content } from "../engine/engine.ts";
import type { SheetPlay } from "../engine/sheet-play.ts";
import type { Inventory } from "../items/inventory.ts";
import {
  addCustomInventoryItem,
  addInventoryOption,
  changeCoinCount,
  changeCustomInventoryItem,
  changeEquipped,
  changeItemUses,
  changeNotes,
  changeQuantity,
  changeWornPair,
  itemUsesBack,
  removeInventoryItem,
  spendConsumable,
  undoItemRemove,
} from "./item-changes.ts";

/** What the toast of an item change keeps: the undo, as one sheet change, and the identity of an added item, for "Open". */
export interface ItemToastParts {
  itemUndo?: () => void;
  item?: string;
}

/** The toast of the page. */
export interface ItemToast {
  /** Shows the text of a change; "" takes the text of the last change away. */
  say: (text: string, parts?: ItemToastParts) => void;
  /** Shows a refusal: a change that did not apply. */
  refuse: (text: string) => void;
}

/** The handlers of the items, as the sheet takes them. */
export type ItemHandlers = Pick<
  SheetPlay,
  | "onAcPick"
  | "onEquip"
  | "onQuantity"
  | "onCoin"
  | "onNotes"
  | "onRemove"
  | "onUseItem"
  | "onItemUses"
  | "onItemUsesBack"
  | "onAddItem"
  | "onAddCustom"
  | "onChangeCustom"
>;

/** The handlers of the items of the open character. `inventory` is null until it loads. */
export function itemHandlers(content: Content, inventory: Inventory | null, { say, refuse }: ItemToast): ItemHandlers {
  return {
    // The writes of the worn items need the info of the Inventory: until it loads, the Armor Class box is not a button.
    // The toast is the toast of an armor swap, or none (inventory.md "Equip and Attune").
    onAcPick: inventory ? (pick) => say(changeWornPair(content, inventory, pick)) : undefined,
    onEquip: inventory ? (item, on) => say(changeEquipped(content, inventory, item, on)) : undefined,
    // The quantity, the coins and the notes have no toast; a remove says so, with Undo (inventory.md "Remove an item").
    onQuantity: (item, quantity) => {
      changeQuantity(item, quantity);
      say("");
    },
    onCoin: (coin, text) => {
      const refusal = changeCoinCount(content, coin, text);
      if (refusal === null) say("");
      else refuse(refusal);
    },
    onNotes: (item, notes) => {
      changeNotes(item, notes);
      say("");
    },
    onRemove: (item) => {
      const removed = removeInventoryItem(content, item);
      if (removed) say(removed.status, { itemUndo: () => undoItemRemove(removed.undo) });
    },
    // A Use and the way back to the source say so, with Undo; a save of the uses form says so (inventory.md "The uses form").
    onUseItem: (item) => {
      const used = spendConsumable(item);
      if (used) say(used.status, { itemUndo: used.undo });
    },
    onItemUses: (item, change) => say(changeItemUses(item, change)),
    onItemUsesBack: (item) => {
      const back = itemUsesBack(item);
      say(back.status, { itemUndo: back.undo });
    },
    // An add says so; the toast of a custom item has "Open" (inventory.md "Add an item").
    onAddItem: (option, had) => say(addInventoryOption(content, option, had)),
    onAddCustom: (fields) => {
      const added = addCustomInventoryItem(fields);
      say(added.status, { item: added.identity });
    },
    onChangeCustom: (item, fields) => {
      changeCustomInventoryItem(item, fields);
      say("");
    },
  };
}
