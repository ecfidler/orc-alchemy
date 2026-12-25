// The changes of one item from its panel (ORC-558, ORC-560, docs/design/inventory.md "The quantity", "Item notes", "The
// uses form" and "Remove an item"): the values that a field saves, and the texts of a remove. The writes are in the engine.
import { type Entity2014, engine2014 } from "../engine/engine-2014.ts";
import type { ItemFacts } from "./facts.ts";
import type { InventoryItem } from "./inventory.ts";

/** True for a whole number of 0 or more: a quantity that the field saves (inventory.md "The quantity"). */
export const isQuantity = (value: number | null): value is number => value !== null && Number.isInteger(value) && value >= 0;

/** The notes as the record keeps them: blank notes are none. */
export const notesToWrite = (notes: string | undefined) => (notes?.trim() ? notes : undefined);

/** Writes the Notes of an item (inventory.md "Item notes"). */
export const setItemNotes = (entity: Entity2014, identity: string, notes: string): Entity2014 =>
  engine2014().changeItemFacts(entity, identity, { notes: notesToWrite(notes) });

/** The uses and Consumable by hand of an item: what the uses form writes, and what the back link takes away and Undo gives back. */
export type UsesByHand = Pick<ItemFacts, "uses" | "consumable">;

/**
 * Writes the uses and Consumable of an item by hand (inventory.md "The uses form"). They take the place of the uses of
 * the source as a whole. A part with the value undefined goes: both undefined is the way back to the source. The other
 * facts stay. For a custom item they are the uses fields.
 */
export const setUsesByHand = (entity: Entity2014, identity: string, { uses, consumable }: UsesByHand): Entity2014 =>
  engine2014().changeItemFacts(entity, identity, { uses, consumable });

/** What the remove of an item asks about first (inventory.md "Remove an item"): the parts of the user that go with it. */
export const REMOVE_NOTES = "The notes";
export const REMOVE_USES = "The interactivity that you set by hand";

/** The parts of the user that go with the item; an item with none goes at once. */
export const removedParts = (item: Pick<InventoryItem, "notes" | "usesByHand">): string[] => [
  ...(item.notes?.trim() ? [REMOVE_NOTES] : []),
  ...(item.usesByHand ? [REMOVE_USES] : []),
];

/** The toast of a remove: "Shrine water removed." */
export const removedToast = (name: string) => `${name} removed.`;
