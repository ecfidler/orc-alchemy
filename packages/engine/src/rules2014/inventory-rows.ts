// The last step of the inventory of a 2014 character (ORC-571, docs/design/inventory.md "The identity of an item",
// "Equipped" and "An item from a starting equipment pick"). Each option pushes its own rows. This module makes one row
// for each identity, applies what the user changed of the items of the starting equipment, and sets the equipped state.

import type { Modifier } from "../core/modifiers.ts";
import { type Built2014, m2014 } from "./built.ts";
import { identityOf } from "./item-facts.ts";
import type { InventoryItem2014, ItemFactsMap2014 } from "./item-types.ts";

/** After each modifier that adds an item or an attunement. */
export const LATE_ORDER_2014 = 100;

const WEAPON_LISTS: ReadonlySet<string> = new Set(["weapons", "magic-weapons"]);

/** One row from the rows of one identity, and where it is from: stored, given by the build, or both. */
interface CombinedRow {
  row: InventoryItem2014;
  from: "stored" | "given" | "both";
}

/**
 * Makes one row from the rows of one identity. The quantity is that of the last row in the order of the entity, as DMV
 * keeps one entry for each key: two picks do not add up. The contents of a stored pack add to that quantity. A fixed
 * starting item counts only when no pick and no stored item gives its key, because the old app stores the fixed items: so
 * a stored pack also stands for the same fixed pack. The stored item gives the equipped state.
 */
function combineRows(rows: readonly InventoryItem2014[]): CombinedRow {
  const isContent = (row: InventoryItem2014) => row.source !== undefined && !row.starting;
  const contents = rows.filter(isContent);
  const packs = new Set(contents.map((row) => row.source));
  const single = rows.filter((row) => !isContent(row));
  const chosen = single.filter((row) => row.starting !== "fixed");
  const last = chosen.at(-1) ?? single.findLast((row) => row.source === undefined || !packs.has(row.source));
  const stored = chosen.findLast((row) => !row.starting);
  const row = stored ?? last ?? (contents.at(-1) as InventoryItem2014);
  const quantity = contents.reduce((sum, content) => sum + content.quantity, last?.quantity ?? 0);
  const given = contents.length > 0 || chosen.some((item) => item.starting);
  return { row: { ...row, quantity }, from: !stored ? "given" : given ? "both" : "stored" };
}

/** The row with the picked facts, or undefined for a removed item. A stored item keeps its own state. */
function withPickedFacts({ row, from }: CombinedRow, facts: ItemFactsMap2014, identity: string): InventoryItem2014 | undefined {
  const picked = facts[identity]?.picked;
  if (!picked || from === "stored") return row;
  if (from === "given" && picked.removed) return undefined;
  const quantity = picked.quantity === undefined ? row.quantity : Math.max(0, Math.trunc(picked.quantity));
  const equipped = from === "given" && row.equipped !== undefined ? (picked.equipped ?? row.equipped) : row.equipped;
  return { ...row, quantity, ...(equipped === undefined ? {} : { equipped }) };
}

function finishRows(
  rows: readonly InventoryItem2014[],
  facts: ItemFactsMap2014,
  worn: Pick<Built2014, "wornArmor" | "shield" | "carriedArmors">,
): InventoryItem2014[] {
  const byIdentity = new Map<string, InventoryItem2014[]>();
  for (const row of rows) {
    const identity = identityOf(row);
    byIdentity.set(identity, [...(byIdentity.get(identity) ?? []), row]);
  }
  const armorKeys = new Set(worn.carriedArmors.map((armor) => armor.key));
  return [...byIdentity].flatMap(([identity, group]) => {
    if (group[0].custom) return group;
    const row = withPickedFacts(combineRows(group), facts, identity);
    if (!row) return [];
    const isArmor = row.list === "armor" || (row.list === "magic-armor" && armorKeys.has(row.key));
    const notes = facts[identity]?.notes;
    return [
      {
        ...row,
        identity,
        ...(isArmor ? { equipped: row.key === worn.wornArmor || row.key === worn.shield } : {}),
        ...(notes ? { notes } : {}),
      },
    ];
  });
}

/** The keys of the armor and shields of the starting equipment that the user removed. `stored` has the identities that the entity stores. */
export function removedArmorKeys2014(facts: ItemFactsMap2014, stored: { has(identity: string): boolean }): ReadonlySet<string> {
  const armor = "armor/";
  return new Set(
    Object.entries(facts)
      .filter(([identity, item]) => identity.startsWith(armor) && item.picked?.removed && !stored.has(identity))
      .map(([identity]) => identity.slice(armor.length)),
  );
}

/** The late modifiers of the rows, the weapons and the carried armor. */
export function inventoryModifiers2014(facts: ItemFactsMap2014, removedArmor: ReadonlySet<string>): Modifier<Built2014>[] {
  const late = { order: LATE_ORDER_2014, name: "Inventory" };
  const modifiers = [
    m2014.update("inventory", (rows, q) => finishRows(rows, facts, { wornArmor: q("wornArmor"), shield: q("shield"), carriedArmors: q("carriedArmors") }), {
      ...late,
      deps: ["wornArmor", "shield", "carriedArmors"],
      when: (q) => q("inventory").length > 0,
    }),
  ];
  if (removedArmor.size > 0) {
    modifiers.push(
      m2014.update("carriedArmors", (armors) => armors.filter((armor) => !removedArmor.has(armor.key)), {
        ...late,
        when: (q) => q("carriedArmors").some((armor) => removedArmor.has(armor.key)),
      }),
    );
  }
  if (Object.values(facts).some((item) => item.picked?.removed)) {
    modifiers.push(
      m2014.update(
        "weapons",
        (weapons, q) => {
          const keys = new Set(q("inventory").flatMap((row) => (WEAPON_LISTS.has(row.list) ? [row.key] : [])));
          return weapons.filter((weapon) => keys.has(weapon.key));
        },
        { ...late, deps: ["inventory"] },
      ),
    );
  }
  return modifiers;
}

/** The keys of the carried weapons that are not equipped: the Attacks table does not list them. */
export function unequippedWeaponKeys2014(inventory: readonly InventoryItem2014[]): ReadonlySet<string> {
  const weapons = inventory.filter((row) => WEAPON_LISTS.has(row.list));
  const equipped = new Set(weapons.flatMap((row) => (row.equipped === false ? [] : [row.key])));
  return new Set(weapons.flatMap((row) => (equipped.has(row.key) ? [] : [row.key])));
}
