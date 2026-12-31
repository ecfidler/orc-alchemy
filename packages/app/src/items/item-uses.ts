// The interactivity of an item on the sheet (ORC-560, docs/design/inventory.md "The count", "Consumable", "The uses in
// the panel" and "The uses form"): the count of a row and of the own uses of its options, their spent ids, a spend of a
// cost, a Use of a consumable item, and the user texts. A pure model: the Inventory (inventory.ts) builds the counts,
// and the sheet page writes the spends with the play handlers of the features (onUses, onCost).
//
// The user word for what an item does on the sheet is "interactivity"; "use" stays the unit of a count (ui-text.md,
// "One word for one concept"). Each text is a constant, so that a new text of the owner changes one line.
import { nameToKey } from "@orc-alchemy/engine/2014/stored";
import type { PlayState } from "../engine/engine-2014.ts";
import { recharge as rechargeName } from "../engine/sheet-features.ts";
import { type CountSpend, costStatus } from "../resources/sheet-resources.ts";
import type { ItemOption, ItemUses, Recharge, Recover } from "./facts.ts";

/** The spent uses by the id of their count. */
type SpentCounts = PlayState["spent"];

/** The count of the uses of a row: its spent id, what is left of the count, the unit, and when the uses come back. */
export interface ItemCount {
  /** The id of its spent count in the play state: `item/<identity>`, or `item/<identity>/<option key>`. */
  id: string;
  left: number;
  count: number;
  /** The name of one unit: "charge"; "use" when the item names none. */
  unit: string;
  /** When the uses come back: "Dawn (1d6 + 4)"; null for no recharge. */
  comesBack: string | null;
  /** The recharge and what comes back, as the uses have them: the engine reads them at a rest. */
  recharge?: ItemUses["recharge"];
  recover?: ItemUses["recover"];
}

/** An option of an item, below its count: a cost that spends from the count of the item, or its own count. */
export interface ItemOptionView {
  name: string;
  cost?: ItemOption["cost"];
  /** Its own uses: a count that no cost spends. */
  count?: ItemCount;
  /** The form that its cost gives at once. */
  form?: ItemOption["form"];
}

/** The spent id of the count of an item (inventory.md "The count", the record). */
export const itemCountId = (identity: string) => `item/${identity}`;

/** The spent id of the own uses of an option: the name of the option as a key, "item/<identity>/wish". */
export const optionCountId = (identity: string, name: string) => `${itemCountId(identity)}/${nameToKey(name)}`;

/** The count of a row: the amount of one copy times the quantity. Two wands of 7 charges give 14. Also for the own uses of an option. */
export const rowCount = (amount: number | undefined, quantity: number): number | undefined =>
  amount === undefined ? undefined : amount * Math.max(0, Math.trunc(quantity));

/** The words of each standard recharge, as the units of a feature (sheet-features.ts). */
const RECHARGE_UNITS: Record<string, string> = { "short-rest": "short-rest", "long-rest": "long-rest", dawn: "day", turn: "turn" };

/**
 * The tag of a count: when the uses come back, with what comes back when it is not all, as the tag of a resource:
 * "Dawn (1d6 + 4)", "Long rest", "Short rest (1)". A recharge Other shows its text: "7 days". The recharge "none" and no
 * recharge give no tag. The tag shows in capitals ("DAWN (1D6 + 4)") by its style.
 */
export function usesTag(uses: { amount?: number; recharge?: Recharge; recover?: Recover }): string | null {
  const { recharge, recover } = uses;
  if (recharge === undefined || recharge === "none") return null;
  const unit = RECHARGE_UNITS[recharge];
  const name = unit === undefined ? recharge : rechargeName(unit, uses.amount ?? 1);
  if (name === null) return null;
  return recover === undefined || recover === "all" ? name : `${name} (${recover})`;
}

/** The count of uses with the quantity of the row and the spent count of its id; undefined for no amount or a count of 0. */
export function countOf(
  uses: Pick<ItemUses, "unit" | "amount" | "recharge" | "recover"> | undefined,
  quantity: number,
  spent: SpentCounts,
  id: string,
): ItemCount | undefined {
  const count = rowCount(uses?.amount, quantity);
  if (uses === undefined || count === undefined || count <= 0) return undefined;
  const { recharge, recover } = uses;
  return { id, left: Math.max(0, count - (spent[id] ?? 0)), count, unit: uses.unit?.trim() || "use", comesBack: usesTag(uses), recharge, recover };
}

/** The options of an item: each with its cost, or with its own count of uses, which follows the count rule of the item. */
export function optionViews(uses: ItemUses | undefined, identity: string, quantity: number, spent: SpentCounts): ItemOptionView[] {
  return (uses?.options ?? []).map((option) => {
    const own = option.uses && countOf(option.uses, quantity, spent, optionCountId(identity, option.name));
    return {
      name: option.name,
      ...(option.cost !== undefined && { cost: option.cost }),
      ...(own && { count: own }),
      ...(option.form && { form: option.form }),
    };
  });
}

/** The spent uses of a count, from 0 to the count. */
export const spentOf = (count: ItemCount) => count.count - count.left;

/** The unit of a count for one and for more: "charge", "charges". */
export const unitOf = (unit: string) => ({ one: unit, many: `${unit}s` });

/**
 * The spend of a cost from the count of an item, with its toast (features-and-traits.md "The status toast"): the name
 * of the item first, then the option. "Staff of Fire: Fireball: 3 charges spent, 1 left."
 */
export function costSpend(itemName: string, optionName: string, count: ItemCount, amount: number): CountSpend {
  const spent = Math.min(spentOf(count) + amount, count.count);
  return { id: count.id, spent, status: costStatus(`${itemName}: ${optionName}`, amount, unitOf(count.unit), count.count - spent) };
}

// The texts of the user (ui-text.md, "One word for one concept").

/** The link under the count of an item with interactivity. */
export const CHANGE_INTERACTIVITY = "Change interactivity";
/** The link under the count of an item with none. */
export const ADD_INTERACTIVITY = "Add interactivity";
/** The link that removes the interactivity of a custom item. */
export const REMOVE_INTERACTIVITY = "Remove the interactivity";
/** The button of a consumable item. */
export const USE = "Use";

/** The link back to the source, when the interactivity is set by hand: "Back to the SRD interactivity". */
export const backLink = (homebrew: boolean) => `Back to the ${homebrew ? "homebrew" : "SRD"} interactivity`;
/** The toast of a save of the uses form: "Staff of Fire: the interactivity is set by hand." */
export const setByHandToast = (name: string) => `${name}: the interactivity is set by hand.`;
/** The toast of the back link: "Staff of Fire: back to the SRD interactivity." */
export const backToast = (name: string, homebrew: boolean) => `${name}: back to the ${homebrew ? "homebrew" : "SRD"} interactivity.`;
/** The toast of the remove of the interactivity of a custom item: "Shrine water: the interactivity is removed." */
export const removedInteractivityToast = (name: string) => `${name}: the interactivity is removed.`;
/** The toast of a Use: "Potion of Healing: 1 used, 2 left." The verb stays "used" (inventory.md "Consumable"). */
export const usedToast = (name: string, left: number) => `${name}: 1 used, ${left} left.`;
