// The equipment lists of the 2014 sheet, from the inventory of the new engine (character-2014.ts).
import type { Character2014 } from "./character-2014.ts";
import { engine2014 } from "./engine-2014.ts";
import { isPickedPack } from "./equipment.ts";
import type { Sheet } from "./sheet.ts";
import { byName, UNNAMED_ITEM } from "./sheet-text.ts";

/** The items of each list of the box, by name. The coins are in the treasure. */
export function equipmentOf({ entity, built: { inventory, coins }, content }: Character2014): Sheet["equipment"] {
  const rows = [
    // The items that the user made are in the list of their type. Two of them can have one name, so the key has the place.
    ...inventory.flatMap((row, i) => {
      if (row.list !== "custom") return isPickedPack(entity, row) ? [] : [row];
      const list = row.type === "treasure" ? "treasure" : "equipment";
      return [{ ...row, list, key: `custom-${list}:${i}` }];
    }),
    ...Object.entries(coins).flatMap(([key, quantity]) =>
      quantity > 0 ? [{ list: "treasure", key, name: engine2014().findRecord2014(content, "treasure", key)?.name ?? key, quantity, equipped: false }] : [],
    ),
  ];
  const items = (...lists: string[]) =>
    byName(
      rows
        .filter(({ list }) => lists.includes(list))
        .map(({ key, name, quantity, equipped }) => ({ key, name: name.trim() || UNNAMED_ITEM, quantity, equipped: equipped === true })),
    );
  return {
    weapons: items("weapons"),
    armor: items("armor"),
    magicItems: items("magic-weapons", "magic-armor", "other-magic-items"),
    other: items("equipment"),
    treasure: items("treasure"),
  };
}
