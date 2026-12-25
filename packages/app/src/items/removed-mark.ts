// The mark "Removed" of a starting equipment pick whose items the Inventory does not have (ORC-565,
// docs/design/character-builder.md "The starting equipment"). Pure values of a character.
import { evaluationOf } from "../engine/character-2014.ts";
import type { Content } from "../engine/engine.ts";
import { type Entity2014, engine2014 } from "../engine/engine-2014.ts";
import { storedItems } from "../engine/equipment.ts";
import { ITEM_LISTS } from "./identity.ts";
import { allItemFacts, isStartingSelection } from "./starting-picks.ts";

/** The key of a pick in the set of removedPicks. */
export const pickKey = (selection: { actualPath: readonly string[] }, option: string) => [...selection.actualPath, option].join("/");

/** The character with only the origins and classes: no item list and no value, so the build has only the items of the picks. */
const withoutInventory = ({ selections }: Entity2014): Entity2014 => ({
  selections: selections.filter(({ key }) => ["class", "background", "race"].includes(key)),
});

/** True when the user removed the item of some pick, or set some quantity to 0: with none, no pick has the mark, and removedPicks is not necessary. */
export const hasGoneItem = (entity: Entity2014): boolean =>
  Object.values(allItemFacts(entity)).some(({ picked }) => picked?.removed || picked?.quantity === 0) ||
  ITEM_LISTS.some((list) => storedItems(entity, list).some((item) => item.quantity === 0));

/**
 * The picks (pickKey) of the starting equipment selections, and of the selections that they open, whose items are all
 * gone from the Inventory: the user removed them, or their quantity is 0. A pick that gives no item of its own, such as
 * "Simple Weapon", is not in it: the weapon that the user picked under it is. It makes a build or more for each pick:
 * call it after the paint, and only when hasGoneItem is true.
 */
export function removedPicks(entity: Entity2014, content?: Content): Set<string> {
  const { selections, built } = evaluationOf(entity, content);
  const paths = selections.filter(isStartingSelection).flatMap(({ actualPath, selected }) => selected.map((key) => [...actualPath, key]));
  const bare = withoutInventory(entity);
  const isUnder = (path: string[], top: string[]) => path.length > top.length && top.every((key, i) => path[i] === key);
  /** The identities of the items that the character gets with only these picks. */
  const itemsOf = (picks: string[][]) => {
    const kept = new Set(picks.map((path) => path.join("/")));
    const only = paths
      .filter((path) => !kept.has(path.join("/")))
      .reduce((next, path) => engine2014().removeOption(next, path.slice(0, -1), path.at(-1)!), bare);
    return evaluationOf(only, content).built.inventory.flatMap(({ identity = "", isPackContainer }) => (isPackContainer ? [] : [identity]));
  };
  const isGone = (identity: string) => !built.inventory.some((row) => row.identity === identity && row.quantity > 0);
  const gone = paths.filter((path) => {
    const above = paths.filter((other) => isUnder(path, other));
    const under = paths.filter((other) => isUnder(other, path));
    // The items of the picks above it, such as the Shield of "Martial Weapon and Shield", are not its items.
    const aboves = new Set(above.length > 0 ? itemsOf(above) : []);
    const own = itemsOf([...above, path]).filter((identity) => !aboves.has(identity));
    if (own.length === 0) return false;
    const all = under.length > 0 ? [...own, ...itemsOf([...above, path, ...under])].filter((identity) => !aboves.has(identity)) : own;
    return all.every(isGone);
  });
  return new Set(gone.map((path) => path.join("/")));
}
