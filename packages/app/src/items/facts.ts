// The facts that the user added to the items of a character (ORC-551, docs/design/inventory.md "The record"), in the
// shape that the item controls show, the size for the carrying capacity and the switch of the variant encumbrance. The
// engine reads and writes them (`itemFacts` of the values of the entity).
import { type Entity2014, engine2014, type ItemOptionForm2014, type ItemUsesFacts2014, type Size2014 } from "../engine/engine-2014.ts";

/** The recharge of the uses: a rest, each turn, none, or another string, which is the text of Other ("7 days"). */
export type Recharge = "short-rest" | "long-rest" | "dawn" | "turn" | "none" | (string & {});
/** What comes back at the recharge: all, a number, or a string, which is a roll that the user types ("1d6 + 4"). */
export type Recover = "all" | number | (string & {});

/** A named ability below the count of an item: it costs uses of the item, or has its own uses. */
export interface ItemOption {
  name: string;
  /** Spends from the count of the item; "choice" is a cost that the player chooses. */
  cost?: number | "choice";
  /** Its own uses, in place of a cost. */
  uses?: { amount: number; recharge?: Recharge; recover?: Recover };
  /** The form that it gives at once (ORC-666). Uses by hand have none. */
  form?: ItemOptionForm2014;
}

/** The uses of an item (inventory.md "The parts of the uses"). An item with only options has no amount. */
export interface ItemUses {
  /** The name of one unit, such as "charge"; none is "use". */
  unit?: string;
  /** The uses of one copy. */
  amount?: number;
  recharge?: Recharge;
  recover?: Recover;
  options?: ItemOption[];
}

/** The facts of one item that a control shows. */
export interface ItemFacts {
  notes?: string;
  /** By hand; takes the place of the uses of the source. */
  uses?: ItemUses;
  /** By hand. */
  consumable?: boolean;
  /** The lb of one item; a custom item only. */
  weight?: number;
  /** In gp; a custom item only. */
  cost?: number;
}

/** The sizes for the carrying capacity. */
export const SIZES = ["tiny", "small", "medium", "large", "huge", "gargantuan"] as const satisfies readonly Size2014[];
export type Size = Size2014;

/** The object without its undefined values; undefined when none stays. */
export function compact<T extends object>(value: T): T | undefined {
  const kept = Object.fromEntries(Object.entries(value).filter(([, part]) => part !== undefined));
  return Object.keys(kept).length > 0 ? (kept as T) : undefined;
}

/** The uses of an item as the engine has them: by hand, or of the item data, where an option can give a form. */
type UsesOfItem = Omit<ItemUsesFacts2014, "options"> & { options?: readonly (NonNullable<ItemUsesFacts2014["options"]>[number] & Pick<ItemOption, "form">)[] };

/**
 * The uses of the engine in the shape of the controls. The limits of a cost range stay text (inventory.md "What stays
 * text"), thus a range is a cost that the player chooses.
 */
export function shownUses({ unit, amount, recharge, recover, options }: UsesOfItem): ItemUses | undefined {
  const shown = (options ?? []).map(
    ({ name, cost, uses, form }): ItemOption => ({
      name,
      ...(cost !== undefined && { cost: typeof cost === "number" ? cost : "choice" }),
      ...(uses && { uses: { ...uses } }),
      ...(form && { form }),
    }),
  );
  return compact({ unit, amount, recharge, recover, options: shown.length > 0 ? shown : undefined });
}

/** The size for the capacity; null for none, which is the size of the race. */
export const itemSize = ({ values = {} }: Entity2014): Size | null => engine2014().readItemValues(values).size ?? null;

/** Writes the size for the capacity; null removes it. */
export const setItemSize = (entity: Entity2014, size: Size | null): Entity2014 => {
  const { setValue } = engine2014();
  return setValue(setValue(entity, "orc-alchemy.items/size", undefined), "carryingSizeOverride", size ?? undefined);
};

/** True when the switch of the variant encumbrance is on. */
export const variantEncumbrance = ({ values = {} }: Entity2014): boolean => engine2014().readItemValues(values).variantEncumbrance === true;

/** Writes the switch of the variant encumbrance: on is true, off removes the value. */
export const setVariantEncumbrance = (entity: Entity2014, on: boolean): Entity2014 => {
  const { setValue } = engine2014();
  return setValue(setValue(entity, "orc-alchemy.items/variant-encumbrance", undefined), "variantEncumbrance", on ? true : undefined);
};
