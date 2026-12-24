// The mark "Removed" of a starting equipment pick whose items the Inventory does not have (ORC-565,
// docs/design/character-builder.md "The starting equipment"). Pure values of the strict entity.
import { type BuilderSelection, treeNodes } from "../engine/builder.ts";
import type { StrictEntity } from "../engine/engine.ts";
import { storedItems } from "../engine/equipment.ts";
import { withoutOption } from "../engine/reconcile.ts";
import { keyOf, rootOf, SELECTIONS, selectionsOf, VALUES } from "../engine/strict.ts";
import { allItemFacts, itemFacts } from "./facts.ts";
import { ITEM_LISTS, type ItemList, itemIdentity } from "./identity.ts";
import { builtKeys } from "./inventory.ts";
import { builtOf, type Character, isStartingSelection } from "./starting-picks.ts";

/** The key of a pick in the set of removedPicks. */
export const pickKey = (selection: Pick<BuilderSelection, "actualPath">, option: string) => [...selection.actualPath, option].join("/");

/** The character with only the origins and classes: no inventory list and no value, so the build has only the items of the picks. */
function withoutInventory(entity: StrictEntity): StrictEntity {
  const { [VALUES]: _values, ...root } = rootOf(entity);
  return { ...root, [SELECTIONS]: selectionsOf(root).filter((selection) => ["class", "background", "race"].includes(keyOf(selection))) };
}

/** True when the Inventory has none of an item that a pick gives: the user removed it, or its quantity is 0. */
function isGone(entity: StrictEntity, list: ItemList, key: string): boolean {
  const picked = itemFacts(entity, itemIdentity(list, key)).picked;
  const stored = storedItems(entity, list).find((item) => item.key === key);
  if (!stored && picked?.removed) return true;
  return (picked?.quantity ?? stored?.quantity) === 0;
}

/** True when the user removed the item of some pick, or set some quantity to 0: with none, no pick has the mark, and removedPicks is not necessary. */
export const hasGoneItem = (entity: StrictEntity): boolean =>
  [...allItemFacts(entity).values()].some(({ picked }) => picked?.removed || picked?.quantity === 0) ||
  ITEM_LISTS.some((list) => storedItems(entity, list).some((item) => item.quantity === 0));

/**
 * The picks (pickKey) of the starting equipment selections, and of the selections that they open, whose items are all
 * gone from the Inventory. A pick that gives no item of its own, such as "Simple Weapon", is not in it: the weapon that
 * the user picked under it is. It makes a build or more for each pick, about 200 ms together: call it after the paint, and
 * only when hasGoneItem is true.
 */
export function removedPicks({ engine, entity, content }: Character, selections: BuilderSelection[]): Set<string> {
  const paths = treeNodes(selections, { picked: true })
    .filter(isStartingSelection)
    .flatMap((node) => node.selected.map((key) => [...node.actualPath, key]));
  const bare = withoutInventory(entity);
  const isUnder = (path: string[], top: string[]) => path.length > top.length && top.every((key, i) => path[i] === key);
  /** The items that the character gets with only these picks. */
  const itemsOf = (picks: string[][]) => {
    const kept = new Set(picks.map((path) => path.join("/")));
    const only = paths.filter((path) => !kept.has(path.join("/"))).reduce(withoutOption, bare);
    const built = builtOf({ engine, entity: only, content });
    return ITEM_LISTS.flatMap((list) => builtKeys(built, list).map((key) => ({ list, key })));
  };
  const gone = paths.filter((path) => {
    const above = paths.filter((other) => isUnder(path, other));
    const under = paths.filter((other) => isUnder(other, path));
    // The items of the picks above it, such as the Shield of "Martial Weapon and Shield", are not its items.
    const aboves = new Set((above.length > 0 ? itemsOf(above) : []).map(({ list, key }) => itemIdentity(list, key)));
    const own = itemsOf([...above, path]).filter(({ list, key }) => !aboves.has(itemIdentity(list, key)));
    if (own.length === 0) return false;
    const all = under.length > 0 ? [...own, ...itemsOf([...above, path, ...under])].filter(({ list, key }) => !aboves.has(itemIdentity(list, key))) : own;
    return all.every(({ list, key }) => isGone(entity, list, key));
  });
  return new Set(gone.map((path) => path.join("/")));
}
