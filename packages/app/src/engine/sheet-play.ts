// The play controls of the sheet: the handlers that change the play state, and
// the text of the status toast. Out of sheet.ts so that the sheet file stays
// short (ORC-486).

import type { ItemFormPlay } from "../forms/item-forms.ts";
import type { Coin } from "../items/coins.ts";
import type { InventoryItem } from "../items/inventory.ts";
import type { AddOption, CustomFields } from "../items/item-adds.ts";
import type { UsesByHand } from "../items/item-changes.ts";
import type { CostSpend } from "../resources/sheet-resources.ts";
import type { ConcentrationNote, ConditionAction } from "./conditions.ts";
import type { DeathSaves } from "./engine-2014.ts";
import type { FeaturesRecord } from "./features-record.ts";
import type { HitDiceAction } from "./hit-dice.ts";
import type { HitPointAction } from "./hit-points.ts";
import type { AcPick } from "./play.ts";

/** A note that stays, with its text, its Undo and its X: that of a new level (ORC-607), and that of a form that ended by itself (ORC-663). */
export interface UndoNote {
  text: string;
  onUndo: () => void;
  onDismiss: () => void;
}

/**
 * The play controls of the sheet (docs/design/sheet-interactivity.md): the handlers that change the play state, and the
 * text of the status toast. The sheet page gives it; without it, as in the builder preview, the sheet shows the play
 * state and cannot change it. Later tickets add a handler for each new control.
 */
export interface SheetPlay extends FeaturesRecord {
  /** The text of the last action for the status toast of the sheet (ORC-326): "" when the sheet opens. */
  status: string;
  /** Changes with each action, so that the toast also shows and reads out a text that is the same as the last one. */
  statusKey?: number;
  /** True when the text is a refusal, which shows on a red note (ORC-486). */
  statusRefused?: boolean;
  /**
   * Undoes the last cast or the last remove of an item, as one sheet change, after a click on the Undo button of its
   * toast (ORC-502, ORC-558). It is there only while the text is the text of a cast or of a remove: the next action, or
   * any other sheet change, takes it away.
   */
  onUndo?: () => void;
  /**
   * Shows a refusal in the toast, for example "Type a number of 0 or more." after Damage with an empty Amount field
   * (ORC-486). A popup or dialog has no note space of its own: a text that comes and goes shows in the toast.
   */
  onRefusal: (text: string) => void;
  /** Applies an action of the Hit points popup or the Temporary hit points popup, as one sheet change (ORC-314). */
  onHitPoints: (action: HitPointAction) => void;
  /** Applies an action of the Hit dice popup: Spend (also Roll for me) or Regain, as one sheet change (ORC-317). */
  onHitDice: (action: HitDiceAction) => void;
  /** Writes the death save counts after a click or an arrow key on the Death saves box, as one sheet change (ORC-315). */
  onDeathSaves: (saves: DeathSaves) => void;
  /**
   * Writes the spent uses of a feature, by its id, after a change of its use bubble, as one sheet change (ORC-316,
   * ORC-467). Each feature has its own count, also when another feature has the same name and unit.
   */
  onUses: (id: string, spent: number) => void;
  /**
   * Opens the popup that picks a form after a click on "Transform…" of Wild Shape (ORC-657), or on the cost button of a
   * feature of a druid circle that gives forms (ORC-660), then at the first creature of the feature.
   */
  onTransform?: (creature?: string) => void;
  /** Opens the popup of the forms from a spell of somebody else, after a pick of "Transformed by a spell" in the Add condition menu (ORC-665). */
  onSpellForm?: () => void;
  /** Opens the popup that picks another form for Shapechange or Animal Shapes, after a click on "Change form" (ORC-665). */
  onChangeForm?: () => void;
  /** Ends the concentration on an own True Polymorph and keeps the form, as one sheet change (ORC-665). */
  onKeepForm?: () => void;
  /** Counts the Transforms of the page: with a new one, the sheet opens the tab of the form (ORC-662). */
  formStarts?: number;
  /** Writes the spent circles of a limited action of the form, by the name of its entry (ORC-662). */
  onFormUses?: (name: string, spent: number) => void;
  /** Writes the identities of the items that the form wears, after a check in "Unmerged items" (ORC-662). */
  onFormItems?: (unmerged: readonly string[]) => void;
  /** Ends the form after a click on "Turn back", as one sheet change. Its toast has an Undo button (ORC-659). */
  onTurnBack?: () => void;
  /** Spends the cost of an option after a click on its cost button, as one sheet change, and shows its text (ORC-469). */
  onCost: (spend: CostSpend) => void;
  /** The options of items that give a form at once, such as the Cloak of the Bat (ORC-666). Without it, their button only spends the use. */
  itemForm?: ItemFormPlay;
  /** Applies an action of the Conditions and statuses box: add or remove a condition, or end the concentration mark (ORC-322). */
  onConditions: (action: ConditionAction) => void;
  /** Sets inspiration (true) or removes it (false) after a click on the Inspiration box, as one sheet change (ORC-324). */
  onInspiration: (on: boolean) => void;
  /**
   * Equips the armor and the shield of a row after a pick in the menu "Show AC for" of the Armor Class box, as one sheet
   * change (ORC-557). Without it, as before the info of the items loads, the box is not a button.
   */
  onAcPick?: (pick: AcPick) => void;
  /** Checks or clears the checkbox "Equipped" or "Attuned" of an item in the Inventory popup, as one sheet change (ORC-557). */
  onEquip?: (item: InventoryItem, on: boolean) => void;
  /** Writes the quantity of an item from the quantity field of the item panel, as one sheet change (ORC-558). */
  onQuantity?: (item: InventoryItem, quantity: number) => void;
  /**
   * Applies the text that the user typed in a field of the coin popup to the count of a coin, as one sheet change: a new
   * count, or + or - and an amount. A text that does not apply shows its reason as a refusal (ORC-564).
   */
  onCoin?: (coin: Coin, text: string) => void;
  /** Writes the Notes of an item when the field "Notes" of the item panel loses the focus, as one sheet change (ORC-558). */
  onNotes?: (item: InventoryItem, notes: string) => void;
  /** Removes an item after Remove in the item panel, as one sheet change. Its toast has an Undo button (ORC-558). */
  onRemove?: (item: InventoryItem) => void;
  /**
   * Adds one of an item from the list to add from, as one sheet change (ORC-559). `had` is the quantity that the
   * character has of it. The toast says "Dagger added." or "Dagger added. The character has 3.".
   */
  onAddItem?: (option: AddOption, had: number) => void;
  /** Adds a custom item, as one sheet change (ORC-559). Its toast has the button "Open", which opens it in the panel. */
  onAddCustom?: (fields: CustomFields) => void;
  /** Saves the form "Change Shrine water" of a custom item, as one sheet change (ORC-559). The change has no toast. */
  onChangeCustom?: (item: InventoryItem, fields: CustomFields) => void;
  /**
   * Takes 1 from the quantity of a consumable item after a click on its Use button, as one sheet change (ORC-560). The
   * toast says "Potion of Healing: 1 used, 2 left." and has an Undo button.
   */
  onUseItem?: (item: InventoryItem) => void;
  /**
   * Saves the uses form of an item: its uses and Consumable by hand, as one sheet change (ORC-560). The toast says
   * "Staff of Fire: the interactivity is set by hand.".
   */
  onItemUses?: (item: InventoryItem, change: UsesByHand) => void;
  /**
   * Removes the uses and Consumable by hand of an item, as one sheet change, after "Back to the SRD interactivity", or
   * "Remove the interactivity" of a custom item (ORC-560). The toast has an Undo button.
   */
  onItemUsesBack?: (item: InventoryItem) => void;
  /** The identity of the item that the button "Open" of the toast opens in the Inventory popup (ORC-559); none for no button. */
  statusItem?: string;
  /**
   * The concentration note after Damage with a concentration mark, or null (ORC-322). It shows in the status toast.
   * The next action removes it, and so does its X, which calls `onDismissNote`.
   */
  concentrationNote?: ConcentrationNote | null;
  /** Takes the concentration note away after a click on its X (ORC-326). */
  onDismissNote: () => void;
  /** The note of a new level, with its Undo and its X (ORC-607). It takes the place of the concentration note. */
  levelUpNote?: UndoNote | null;
  /** The note of a form that ended by itself, with its Undo and its X (ORC-663). It is under the concentration note. */
  formNote?: UndoNote | null;
}
