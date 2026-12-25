// The facts of a homebrew magic item (ORC-567, docs/design/compendium.md "The item types"), from its record as the store has
// it, a Transit map. An item that the engine cannot convert, such as one with no type, shows its facts too. item-lines.ts
// makes the text of the facts.

import { isStoredMap, MAGIC_ITEM_NAMESPACE, nameToKey, untag } from "@orc-alchemy/engine/2014/stored";
import { listOf, magicItemName, WEAPON_NS } from "../engine/content.ts";
import { type ArmorRecord2014, type EquipmentRecord2014, engine2014, type StoredMap, type WeaponRecord2014 } from "../engine/engine-2014.ts";
import { bonusStr } from "../engine/sheet-text.ts";
import type { ItemList } from "./identity.ts";
import { attunementBy, baseOutsideSrd, type MagicFacts, ofAlignment, type WeaponFacts } from "./item-lines.ts";

export type Rec = StoredMap;

const weapon = (record: Rec, name: string) => record[`~:${WEAPON_NS}${name}`];
const magic = (record: Rec, name: string) => record[`~:${MAGIC_ITEM_NAMESPACE}${name}`];
const positive = (value: unknown): value is number => typeof value === "number" && value > 0;

/** The keywords of a field: the items of a vector or a set. */
const keywords = (value: unknown): string[] =>
  listOf(value)
    .map(untag)
    .filter((word) => word !== "");

const typeOf = (record: Rec): string => untag(magic(record, "type"));

function attunementOf(record: Rec): string | undefined {
  const details = magic(record, "attunement-details");
  if (typeof details === "string" && details.trim() !== "") return details.trim();
  const values = keywords(magic(record, "attunement"));
  if (values.length === 0) return magic(record, "attunement") === true ? attunementBy([]) : undefined;
  return attunementBy(values.includes("any") ? [] : values.map((value) => (value === "good" || value === "evil" ? ofAlignment(value) : value)));
}

/** The type, the rarity and the attunement. */
export const homebrewFacts = (record: Rec): MagicFacts => ({
  type: typeOf(record),
  rarity: untag(magic(record, "rarity")),
  attunement: attunementOf(record),
});

/** The item list of a homebrew magic item, by its type. */
export function homebrewList(record: Rec): ItemList {
  const type = typeOf(record);
  return type === "weapon" ? "magic-weapons" : type === "armor" ? "magic-armor" : "other-magic-items";
}

/** The description. */
export function homebrewText(record: Rec): string | undefined {
  const text = magic(record, "description");
  return typeof text === "string" && text.trim() !== "" ? text : undefined;
}

/** A bonus as text, "+1"; undefined for none, and for 0. */
export function homebrewBonus(record: Rec, name: "magical-attack-bonus" | "magical-damage-bonus" | "magical-ac-bonus"): string | undefined {
  const bonus = magic(record, name);
  return typeof bonus === "number" && bonus !== 0 ? bonusStr(bonus) : undefined;
}

/** The dice of a map with the fields `damage-die` and `damage-die-count`. */
function diceOf(record: Rec) {
  const [die, count] = [weapon(record, "damage-die"), weapon(record, "damage-die-count")];
  return positive(die) ? { count: positive(count) ? count : 1, die } : undefined;
}

/** The key of each property that a new weapon can have, by the name of its flag in the record. */
const PROPERTY_FLAGS = {
  "ammunition?": "ammunition",
  "finesse?": "finesse",
  "heavy?": "heavy",
  "light?": "light",
  "loading?": "loading",
  "reach?": "reach",
  "special?": "special",
  "thrown?": "thrown",
  "two-handed?": "two-handed",
};

/**
 * The facts of a homebrew weapon made as a "New weapon" (the subtype `other`); undefined for another item. The form
 * shows a range only for a ranged weapon, and a record can keep the range after a change to melee.
 */
export function newWeaponOf(record: Rec): WeaponFacts | undefined {
  if (typeOf(record) !== "weapon" || !keywords(magic(record, "subtypes")).includes("other")) return undefined;
  const isRanged = weapon(record, "melee?") !== true && weapon(record, "ranged?") === true;
  const [range, versatile, dice] = [weapon(record, "range"), weapon(record, "versatile"), diceOf(record)];
  const [min, max] = isStoredMap(range) ? [weapon(range, "min"), weapon(range, "max")] : [];
  const flags = Object.entries(PROPERTY_FLAGS).flatMap(([flag, key]) => (weapon(record, flag) === true ? [key] : []));
  return {
    damage: dice && { ...dice, type: untag(weapon(record, "damage-type")) || undefined },
    versatile: isStoredMap(versatile) ? diceOf(versatile) : undefined,
    properties: isStoredMap(versatile) ? [...flags, "versatile"] : flags,
    range: isRanged && positive(min) && positive(max) ? [min, max] : undefined,
  };
}

/** The subtypes that name a kind of base item, by the type of the magic item. Another subtype is the key of a base item. */
const BASE_KINDS: Record<string, readonly string[]> = { weapon: ["axe", "sword", "staff"], armor: ["light", "medium", "heavy", "shield"] };

type BaseItem = WeaponRecord2014 | ArmorRecord2014 | EquipmentRecord2014;

/** The items that can be the base of a homebrew magic item of the type. A magic weapon can be made of ammunition too, which is gear. */
function basesOfType(type: string): BaseItem[] {
  const { listRecords } = engine2014();
  const records = <T extends "weapons" | "armor" | "equipment">(list: T) => listRecords(list).map(({ record }) => record);
  if (type === "armor") return records("armor");
  return [...records("weapons"), ...records("equipment").filter(({ category }) => category === "ammunition")];
}

/**
 * The base items of a homebrew magic weapon or armor, as the engine expands its subtypes: `all`, a kind such as `sword`, or
 * the key of an item. A base outside SRD 5.1 is one of them. Undefined for an item that the engine does not expand: a new
 * weapon (`other`), a weapon or an armor with no subtype, and an item of another type.
 */
function expandedBases(record: Rec): BaseItem[] | undefined {
  const type = typeOf(record);
  const subtypes = keywords(magic(record, "subtypes"));
  if (!Object.hasOwn(BASE_KINDS, type) || subtypes.length === 0 || (type === "weapon" && subtypes.includes("other"))) return undefined;
  const kindOf = (base: BaseItem) => ("subtype" in base ? base.subtype : base.category);
  const agrees = (base: BaseItem) =>
    subtypes.includes("all") || subtypes.some((subtype) => (BASE_KINDS[type].includes(subtype) ? kindOf(base) === subtype : base.key === subtype));
  return basesOfType(type).filter(agrees);
}

/** The names of the base items of a homebrew magic weapon or armor, without a base outside SRD 5.1. */
export const homebrewBaseItems = (record: Rec): string[] => (expandedBases(record) ?? []).filter((base) => !baseOutsideSrd(base.key)).map(({ name }) => name);

/**
 * The keys of the options of a homebrew magic item. The engine makes a key from the name of the option: the name of the
 * item, or "<item>, <base>" when the item has more than one base.
 */
export function homebrewOptionKeys(record: Rec): string[] {
  const name = magicItemName(record);
  const bases = expandedBases(record);
  if (bases === undefined || bases.length === 1) return [nameToKey(name)];
  return bases.map((base) => nameToKey(`${name}, ${base.name}`));
}
