// The writes of the quantity, the notes and Remove of the item panel (ORC-558, docs/design/inventory.md "The quantity",
// "Item notes", "Remove an item" and "An item from a starting equipment pick"), as pure changes of the strict entity.
//
// * A stored item writes its stored quantity. An item from a starting equipment pick has no stored value, so its
//   quantity and its removal go in its picked facts. A custom item writes the quantity of its element.
// * A remove gives what Undo needs: the item (its stored value, or its custom element and place), its facts, and the
//   character values that the remove changed: the worn pair, the AC pick and the attunement list. Undo puts all of
//   them back as one change. The spent count of the item stays in the record.
import type { Built2014, Engine, StrictEntity } from "../engine/engine.ts";
import {
  changeCustomItem,
  pickedItems,
  removeCustomItem,
  removeStoredItem,
  restoreCustomItem,
  restoreStoredItem,
  setStoredQuantity,
  storedItemValue,
} from "../engine/equipment.ts";
import { stored } from "../engine/play.ts";
import { removePickedItem } from "./equipped.ts";
import { changeItemFacts, customElements, customIdOf, type ItemFacts, itemFacts, setItemFacts, withCustomIds } from "./facts.ts";
import { type CustomList, customIdentity, type ItemList, itemIdentity, parseIdentity } from "./identity.ts";
import { builtQuantity, type InventoryItem } from "./inventory.ts";

/** An item as the writers name it: an item of an engine list, or a custom item by its id or, with no id yet, its place. */
type ItemRef = { list: ItemList; key: string } | { custom: CustomList; ref: string | number };

const CUSTOM_LISTS: readonly CustomList[] = ["custom-equipment", "custom-treasure"];
/** The identity of a custom item that the old app saved with no id (inventory.ts): `custom/<vector>:<place>`. */
const NO_ID = /^(custom-equipment|custom-treasure):(\d+)$/;

function refOf(entity: StrictEntity, identity: string): ItemRef | null {
  const parts = parseIdentity(identity);
  if (parts === null) return null;
  if ("list" in parts) return parts;
  const old = NO_ID.exec(parts.id);
  if (old) return { custom: old[1] as CustomList, ref: Number(old[2]) };
  const custom = CUSTOM_LISTS.find((list) => customElements(entity, list).some((element) => customIdOf(element) === parts.id));
  return custom ? { custom, ref: parts.id } : null;
}

/** The place of a custom item in its vector, in an entity whose custom items have ids; -1 for none. */
const placeOf = (entity: StrictEntity, custom: CustomList, ref: string | number) =>
  typeof ref === "number" ? (ref < customElements(entity, custom).length ? ref : -1) : customElements(entity, custom).findIndex((el) => customIdOf(el) === ref);

/** The identity of the facts of an item, in an entity whose custom items have ids; "" for none. */
function factsIdentity(entity: StrictEntity, ref: ItemRef): string {
  if ("list" in ref) return itemIdentity(ref.list, ref.key);
  const id = customIdOf(customElements(entity, ref.custom)[placeOf(entity, ref.custom, ref.ref)] ?? {});
  return id === null ? "" : customIdentity(id);
}

/** True for a whole number of 0 or more: a quantity that the field saves (inventory.md "The quantity"). */
export const isQuantity = (value: number | null): value is number => value !== null && Number.isInteger(value) && value >= 0;

/**
 * Writes the quantity of an item (inventory.md "The quantity"). A quantity of 0 keeps the row. A stored item that a
 * starting equipment pick also gives has the quantity of the pick in the build, thus the quantity goes in its picked
 * facts too, which the row reads first (inventory.md "An item from a starting equipment pick").
 */
export function setItemQuantity(e: Engine, entity: StrictEntity, identity: string, quantity: number): StrictEntity {
  const ref = refOf(entity, identity);
  if (ref === null) return entity;
  if ("custom" in ref) return changeCustomItem(e, entity, ref.custom, ref.ref, { quantity });
  const next = withCustomIds(e, entity);
  const id = itemIdentity(ref.list, ref.key);
  const picked = itemFacts(next, id).picked;
  if (storedItemValue(next, ref.list, ref.key)) {
    const written = setStoredQuantity(e, next, ref.list, ref.key, quantity);
    const built = builtQuantity(e.evaluate(written).built, ref.list, ref.key);
    if (picked?.quantity === undefined && (built === undefined || built === quantity)) return written;
    return changeItemFacts(e, written, id, { picked: { ...picked, quantity } });
  }
  return changeItemFacts(e, next, id, { picked: { ...picked, quantity } });
}

/** Writes the Notes of an item (inventory.md "Item notes"). Empty notes remove the part. The facts writer escapes a "^". */
export function setItemNotes(e: Engine, entity: StrictEntity, identity: string, notes: string): StrictEntity {
  const ref = refOf(entity, identity);
  if (ref === null) return entity;
  const next = withCustomIds(e, entity);
  const id = factsIdentity(next, ref);
  return id === "" ? next : changeItemFacts(e, next, id, { notes: notes.trim() === "" ? undefined : notes });
}

/** What the remove of an item asks about first (inventory.md "Remove an item"): the parts of the user that go with it. */
export const REMOVE_NOTES = "The notes";
export const REMOVE_USES = "The uses that you set by hand";

/** The parts of the user that go with the item; an item with none goes at once. */
export const removedParts = (item: Pick<InventoryItem, "notes" | "usesByHand">): string[] => [
  ...(item.notes?.trim() ? [REMOVE_NOTES] : []),
  ...(item.usesByHand ? [REMOVE_USES] : []),
];

/** The toast of a remove: "Shrine water removed." */
export const removedToast = (name: string) => `${name} removed.`;

/** The character values that a remove can change: the worn pair, the AC pick and the attunement list. */
const REMOVE_VALUES = [
  "orcpub.dnd.e5.character/worn-armor",
  "orcpub.dnd.e5.character/wielded-shield",
  "orcpub.dnd.e5.character/attuned-magic-items",
  "orc-alchemy.play/ac-pick",
];

/** What Undo of a remove needs. */
export interface RemoveUndo {
  identity: string;
  facts: ItemFacts;
  /** Each value of REMOVE_VALUES that the remove changed, with its stored value before the remove (undefined for none). */
  values: [key: string, value: unknown][];
  item: { list: ItemList; key: string; value: Record<string, unknown> } | { custom: CustomList; place: number; element: Record<string, unknown> } | null;
}

/** The result of a remove: the new entity and its Undo. */
export interface ItemRemove {
  entity: StrictEntity;
  undo: RemoveUndo;
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Removes an item (inventory.md "Remove an item"): a stored item, a custom item, or the item of a starting equipment
 * pick. Its facts go with it, and a slot of the worn pair that names it gets "none". Null for an item that the
 * character does not have. `built` is the build of `entity`.
 */
export function removeItem(e: Engine, entity: StrictEntity, built: Built2014, identity: string): ItemRemove | null {
  const ref = refOf(entity, identity);
  if (ref === null) return null;
  const before = withCustomIds(e, entity);
  let removed: { entity: StrictEntity; identity: string; facts: ItemFacts };
  let item: RemoveUndo["item"] = null;
  if ("custom" in ref) {
    const place = placeOf(before, ref.custom, ref.ref);
    if (place < 0) return null;
    item = { custom: ref.custom, place, element: customElements(before, ref.custom)[place]! };
    removed = removeCustomItem(e, before, ref.custom, place);
  } else {
    const value = storedItemValue(before, ref.list, ref.key);
    if (value === undefined) removed = removePickedItem(e, before, ref.list, ref.key);
    else {
      item = { list: ref.list, key: ref.key, value };
      removed = removeStoredItem(e, before, ref.list, ref.key);
      // A stored item and the item of a pick with the same key are one row: the pick goes too.
      if (pickedItems(built, entity, ref.list).some((picked) => picked.key === ref.key))
        removed = { ...removed, entity: setItemFacts(e, removed.entity, removed.identity, { picked: { removed: true } }) };
    }
  }
  const values = REMOVE_VALUES.flatMap((key): [string, unknown][] =>
    same(stored(before, key), stored(removed.entity, key)) ? [] : [[key, stored(before, key)]],
  );
  return { entity: removed.entity, undo: { identity: removed.identity, facts: removed.facts, values, item } };
}

/** Undo of a remove, as one change: the item comes back with its facts, and the worn pair and the attunement as they were. */
export function undoRemove(e: Engine, entity: StrictEntity, undo: RemoveUndo): StrictEntity {
  let next = withCustomIds(e, entity);
  const { item } = undo;
  if (item && "list" in item && storedItemValue(next, item.list, item.key) === undefined) next = restoreStoredItem(e, next, item.list, item.key, item.value);
  if (item && "custom" in item && !customElements(next, item.custom).some((element) => same(element, item.element))) {
    const place = Math.min(item.place, customElements(next, item.custom).length);
    next = restoreCustomItem(e, next, item.custom, place, item.element);
  }
  for (const [key, value] of undo.values) next = e.setValue(next, key, (value ?? null) as Parameters<Engine["setValue"]>[2]);
  return setItemFacts(e, next, undo.identity, undo.facts);
}
