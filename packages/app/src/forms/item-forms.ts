// A form from an item (ORC-666, docs/design/wild-shape.md "The Cloak of the Bat"): the option of an item that gives the form
// of one creature at once, with no popup. Why its button is disabled, the cast that can ask first, and the sheet change.
import type { CastAction } from "../engine/cast.ts";
import { engine2014 } from "../engine/engine-2014.ts";
import { sentences, transformedText } from "../engine/form-end.ts";
import type { PlayAction } from "../engine/play-change.ts";
import type { Sheet } from "../engine/sheet.ts";
import { keyToName } from "../engine/sheet-text.ts";
import type { InventoryItem } from "../items/inventory.ts";
import type { ItemCount, ItemOptionView } from "../items/item-uses.ts";
import { AT_ZERO } from "./source.ts";
import { oldFormEnded } from "./spell-forms.ts";

/** An option that gives a form, with the count that its cost spends from. */
export interface ItemFormOption {
  /** The name of the item, for the note. */
  item: string;
  count: Pick<ItemCount, "id" | "count">;
  cost: number;
  form: NonNullable<ItemOptionView["form"]>;
}

/** What the button needs of the sheet page. */
export interface ItemFormPlay {
  /** Why no item can give a form now, as a sentence; null when one can. */
  refusal: string | null;
  /** The key of the spell of the concentration mark: the button asks before another one ends. */
  concentration: string | null;
  onStart: (option: ItemFormOption) => void;
}

/** The option of an item as one that gives a form, or null for one that does not, or that has no fixed cost. */
export function itemFormOf({ name, count }: Pick<InventoryItem, "name" | "count">, { cost, form }: ItemOptionView): ItemFormOption | null {
  return form && count && typeof cost === "number" ? { item: name, count, cost, form } : null;
}

/** Why the character cannot take a form from an item now, or null: at 0 hit points, and in a form that cannot cast. */
export function itemFormRefusal({ form, currentHitPoints }: Pick<Sheet, "form" | "currentHitPoints">): string | null {
  if (form) return form.noCasting;
  return currentHitPoints === 0 ? AT_ZERO : null;
}

/** The cast of the option, for the question before another concentration ends. Only the question reads it, so it has no spell level. */
export const itemFormCast = ({ item, count, form }: ItemFormOption): CastAction => ({
  kind: "uses",
  key: form.spell,
  name: keyToName(form.spell),
  level: 0,
  feature: count.id,
  label: item,
  pact: false,
  concentration: true,
});

/**
 * A click on the option: the use, the concentration and the form, as one change. Needs the monsters loaded. It changes
 * nothing when no use is left. The wearer does not know the spell, so it is not a cast of the engine.
 */
export const itemFormChange =
  ({ item, count, cost, form }: ItemFormOption): PlayAction =>
  (play, character) => {
    const { getRecord, setConcentration, spendUses, startForm, usesLeft } = engine2014();
    const pool = { id: count.id, amount: count.count };
    const creature = getRecord("monsters", form.creature, character.options);
    const paid = spendUses(play, pool, cost);
    if (!creature || !paid) return { play, status: "" };
    const next = startForm(setConcentration(paid, form.spell), { source: form.spell, creature, ownCast: true, keeps: form.keeps });
    return {
      play: next,
      status: sentences(transformedText({ creature }), `${item} −${cost} (${usesLeft(next, pool)} left).`, oldFormEnded(play, next, character)),
      undo: { text: `${keyToName(form.spell)} undone.`, play },
    };
  };
