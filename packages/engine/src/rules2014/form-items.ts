// The items of a character in the form of a creature (docs/design/wild-shape.md "Merged items"). An item that merged has
// no effect on the form, so the build in the form gets an entity in which it is out of use.

import { chosenOptions } from "../core/entity.ts";
import { MAGIC_ITEM_LISTS_2014 } from "../format/srd51-schema.ts";
import type { Entity2014 } from "./built.ts";
import { identityOf, itemIdentity2014, readItemValue2014, readItemValues2014 } from "./item-facts.ts";
import { type InventoryItem2014, ITEM_LISTS_2014, type ItemFactsMap2014 } from "./item-types.ts";

/** The identities of the items that the form wears: the unmerged ones that the character still has equipped. */
export function itemsOfForm2014(inventory: readonly InventoryItem2014[], unmerged: readonly string[]): ReadonlySet<string> {
  const equipped = new Set(inventory.filter((row) => row.equipped !== false).map(identityOf));
  return new Set(unmerged.filter((identity) => equipped.has(identity)));
}

/** The key of the worn item of one slot, or null when it merged. */
function slotOfForm(key: string | null, worn: ReadonlySet<string>): string | null {
  return key !== null && ["armor", "magic-armor"].some((list) => worn.has(itemIdentity2014(list, key))) ? key : null;
}

/** The entity with each item that is not in `worn` out of use. `normal` is what the entity builds with no form. */
export function entityOfForm2014(
  entity: Entity2014,
  normal: { inventory: readonly InventoryItem2014[]; wornArmor: string | null; shield: string | null },
  worn: ReadonlySet<string>,
): Entity2014 {
  const selections = entity.selections.map((selection) => {
    if (!(ITEM_LISTS_2014 as readonly string[]).includes(selection.key)) return selection;
    const options = chosenOptions(selection).map((option) => ({
      ...option,
      value: { ...readItemValue2014(option.value), equipped: worn.has(itemIdentity2014(selection.key, option.key)) },
    }));
    return { key: selection.key, options };
  });
  // An item of a starting equipment pick has no stored flag. Its picked facts have it.
  const { facts } = readItemValues2014(entity.values ?? {});
  const itemFacts: Record<string, ItemFactsMap2014[string]> = { ...facts };
  for (const row of normal.inventory) {
    const identity = identityOf(row);
    if (row.given && !worn.has(identity)) itemFacts[identity] = { ...facts[identity], picked: { ...facts[identity]?.picked, equipped: false } };
  }
  const attunedItems = entity.values?.attunedItems?.filter((key) => MAGIC_ITEM_LISTS_2014.some((list) => worn.has(itemIdentity2014(list, key))));
  return {
    selections,
    values: {
      ...entity.values,
      itemFacts,
      ...(attunedItems && { attunedItems }),
      // Without the two values, the build would pick the best pair of the carried armor.
      wornArmor: slotOfForm(normal.wornArmor, worn),
      wieldedShield: slotOfForm(normal.shield, worn),
    },
  };
}
