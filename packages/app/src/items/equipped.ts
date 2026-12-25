// The texts of the attunement, and the controls "Equipped", "Attuned" and "Show AC for" with their toasts (ORC-551,
// docs/design/inventory.md "Equipped" and "Attuned"). The rules of the worn pair and of the attunement are in the engine.
import type { CharacterBuild } from "../engine/character-2014.ts";
import { type Engine2014, type Entity2014, engine2014 } from "../engine/engine-2014.ts";
import type { AcPick } from "../engine/play.ts";

/** The attunement limit. Attune always works; more attuned items than this are over the limit. The type checks that it is the limit of the engine. */
export const ATTUNEMENT_LIMIT: Engine2014["MAX_ATTUNED_ITEMS"] = 3;

/** The attunement of the character: the attuned items, their count, and whether the count is over the limit. */
export interface Attunement {
  keys: readonly string[];
  count: number;
  over: boolean;
}

export const attunementOf = ({ built: { attunedItems: keys } }: Pick<CharacterBuild, "built">): Attunement => ({
  keys,
  count: keys.length,
  over: keys.length > ATTUNEMENT_LIMIT,
});

/** The text of the Attuned box: "4 / 3". */
export const attunedText = (count: number) => `${count} / ${ATTUNEMENT_LIMIT}`;

/** The mark of the Attuned box past the limit. */
export const OVER_THE_LIMIT = "Over the limit";

/** The toast of an armor or a shield swap: "Hide armor equipped in place of Leather armor." */
export const swapToast = (equippedName: string, replacedName: string) => `${equippedName} equipped in place of ${replacedName}.`;

/** A change of the items with the text of its toast: the toast of an armor swap, or "" for none. */
export interface EquipResult {
  entity: Entity2014;
  status: string;
}

const nameOf = ({ built }: CharacterBuild, identity: string) => built.inventory.find((row) => row.identity === identity)?.name ?? "";

/**
 * The checkbox "Equipped" or "Attuned" of the item panel (inventory.md "Equip and Attune"): equips, unequips, attunes or
 * ends the attunement of the item.
 */
export function equipItem(character: CharacterBuild, identity: string, on: boolean): EquipResult {
  const { entity, replaced } = engine2014().setInventoryEquipped(character.entity, character, identity, on);
  return { entity, status: replaced === null ? "" : swapToast(nameOf(character, identity), nameOf(character, replaced)) };
}

/**
 * A pick in the menu "Show AC for" (sheet-interactivity.md "The Show AC for menu"): equips the armor and the shield of
 * the row. The toast of an armor swap names the item of the pair in the slot of the replaced item.
 */
export function equipPair(character: CharacterBuild, pair: AcPick): EquipResult {
  const { built } = character;
  const { entity, replaced } = engine2014().equipWornPair(character.entity, character, pair);
  if (replaced === null) return { entity, status: "" };
  const isArmor = built.wornArmor !== null && pair.armor !== null && built.wornArmor !== pair.armor;
  const { armor, shield } = pair;
  const name = built.inventory.find(({ list, key }) => (list === "armor" || list === "magic-armor") && key === (isArmor ? armor : shield))?.name ?? "";
  return { entity, status: swapToast(name, nameOf(character, replaced)) };
}
