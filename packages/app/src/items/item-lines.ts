// The text of the facts of the item view (ORC-555, docs/design/inventory.md "The item view"): the line of an item and
// the values of its facts, from the record of the item in the engine lists. A record of the SRD lists has plain keys
// ("orcpub.dnd.e5.weapons/type"); a homebrew record has Transit keys ("~:orcpub.dnd.e5.weapons/type"). Each reader
// accepts both. A fact that the record does not have gives undefined, and the view shows no line for it.

import { isMap, MAGIC_ITEM_NS, magicItemName, nameToKw, untag, WEAPON_NS } from "../engine/content.ts";
import { capitalized } from "../engine/sheet-text.ts";
import type { EquipmentCategory2014 } from "../engine/srd51-items.ts";
import { outsideSrd } from "./compendium-items.ts";
import { type ItemList, itemIdentity } from "./identity.ts";

export type Rec = Record<string, unknown>;

/** A field of a record, by its plain key or its Transit key. */
export const field = (record: Rec, key: string): unknown => record[key] ?? record[`~:${key}`];

const weapon = (record: Rec, name: string) => field(record, WEAPON_NS + name);
const magic = (record: Rec, name: string) => field(record, MAGIC_ITEM_NS + name);
const positive = (value: unknown): value is number => typeof value === "number" && value > 0;

// Weight and cost.

const POUNDS = new Intl.NumberFormat("en-US", { maximumFractionDigits: 3 });
const COINS = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
const SMALL_COINS = new Intl.NumberFormat("en-US", { maximumSignificantDigits: 3 });

/** The number of a weight in lb., with no unit: "65", "0.05", "1,200". */
export const poundsNumber = (pounds: number) => POUNDS.format(pounds);

/** A weight in lb., as the inventory shows it: "65 lb.", "0.05 lb." */
export const weightText = (pounds: number) => `${poundsNumber(pounds)} lb.`;

/** The weight of an engine record: a number, or a text such as "1 lb."; undefined for none. */
export function enginePounds(value: unknown): number | undefined {
  if (typeof value === "number") return value >= 0 ? value : undefined;
  const lb = typeof value === "string" ? Number.parseFloat(value) : Number.NaN;
  return Number.isFinite(lb) && lb >= 0 ? lb : undefined;
}

/**
 * A cost in gp, in the coin of the SRD tables: whole gp as gp ("1,500 gp"), else whole sp as sp ("5 sp"), else cp
 * ("1 cp"). A value below 1 gp that is none of these shows in cp ("12.5 cp", "0.2 cp"), thus a value above 0 never
 * shows as 0.
 */
export function costText(gp: number): string {
  const whole = (value: number) => Math.abs(value - Math.round(value)) < 1e-9;
  if (whole(gp) || gp >= 1) return `${COINS.format(gp)} gp`;
  if (whole(gp * 10)) return `${Math.round(gp * 10)} sp`;
  if (whole(gp * 100)) return `${Math.round(gp * 100)} cp`;
  return `${SMALL_COINS.format(gp * 100)} cp`;
}

// Weapons.

/** The subtype of a weapon: "Martial melee", "Simple ranged". */
export function weaponSubtype(record: Rec): string | undefined {
  const category = untag(weapon(record, "type"));
  if (category !== "simple" && category !== "martial") return undefined;
  return `${capitalized(category)} ${weapon(record, "melee?") === true ? "melee" : "ranged"}`;
}

/** The line of a weapon: "Martial melee weapon", "Simple ranged weapon". */
export function weaponLine(record: Rec): string | undefined {
  const subtype = weaponSubtype(record);
  return subtype && `${subtype} weapon`;
}

/** The damage of a weapon: "1d8 slashing", "1 piercing" for the blowgun; undefined for the net. */
export function damageText(record: Rec): string | undefined {
  const die = weapon(record, "damage-die");
  if (!positive(die)) return undefined;
  const count = weapon(record, "damage-die-count");
  const dice = die === 1 ? String(positive(count) ? count : 1) : `${positive(count) ? count : 1}d${die}`;
  const type = untag(weapon(record, "damage-type"));
  return type === "" ? dice : `${dice} ${type}`;
}

/** The weapon properties, as the keys of weapon-properties.json, in the order of the SRD. */
export const PROPERTY_KEYS = ["ammunition", "finesse", "heavy", "light", "loading", "range", "reach", "special", "thrown", "two-handed", "versatile"] as const;
export type PropertyKey = (typeof PROPERTY_KEYS)[number];

/** The range of a weapon: [normal, long], or undefined. */
function rangeOf(record: Rec): [number, number] | undefined {
  const range = weapon(record, "range");
  if (!isMap(range)) return undefined;
  const min = field(range, `${WEAPON_NS}min`);
  const max = field(range, `${WEAPON_NS}max`);
  return positive(min) && positive(max) ? [min, max] : undefined;
}

/** The dice of a versatile weapon in two hands: "1d10". */
function versatileDice(record: Rec): string | undefined {
  const versatile = weapon(record, "versatile");
  if (!isMap(versatile)) return undefined;
  const die = field(versatile, `${WEAPON_NS}damage-die`);
  const count = field(versatile, `${WEAPON_NS}damage-die-count`);
  return positive(die) ? `${positive(count) ? count : 1}d${die}` : undefined;
}

/**
 * The properties of a weapon, in the order of the SRD. Range is a property of each weapon with a range, which the SRD
 * puts in parentheses after Ammunition or Thrown.
 */
export function weaponProperties(record: Rec): PropertyKey[] {
  const has: Record<PropertyKey, boolean> = {
    ammunition: weapon(record, "ammunition?") === true,
    finesse: weapon(record, "finesse?") === true,
    heavy: weapon(record, "heavy?") === true,
    light: weapon(record, "light?") === true,
    loading: weapon(record, "loading?") === true,
    range: rangeOf(record) !== undefined,
    reach: weapon(record, "reach") === true,
    special: weapon(record, "special?") === true,
    thrown: weapon(record, "thrown") === true,
    "two-handed": weapon(record, "two-handed?") === true,
    versatile: isMap(weapon(record, "versatile")),
  };
  return PROPERTY_KEYS.filter((key) => has[key]);
}

/**
 * The fact Properties: "Thrown (range 20/60), Versatile (1d8)"; undefined for a weapon with none. Only a homebrew weapon can
 * have a range with no Ammunition and no Thrown: "Range (20/60)", or be versatile with no dice yet.
 */
export function propertiesText(record: Rec): string | undefined {
  const range = rangeOf(record);
  const properties = weaponProperties(record);
  const words = properties.flatMap((key) => {
    if (key === "range") return properties.includes("ammunition") || properties.includes("thrown") || !range ? [] : [`Range (${range[0]}/${range[1]})`];
    const name = capitalized(key);
    if ((key === "ammunition" || key === "thrown") && range) return [`${name} (range ${range[0]}/${range[1]})`];
    const twoHands = key === "versatile" ? versatileDice(record) : undefined;
    if (twoHands) return [`${name} (${twoHands})`];
    return [name];
  });
  return words.length > 0 ? words.join(", ") : undefined;
}

// Armor.

/** The subtype of an armor: "Light", "Medium", "Heavy" or "Shield". */
export function armorSubtype(record: Rec): string | undefined {
  const type = untag(field(record, "type"));
  return type === "light" || type === "medium" || type === "heavy" || type === "shield" ? capitalized(type) : undefined;
}

/** The line of an armor: "Medium armor", or "Shield". */
export function armorLine(record: Rec): string | undefined {
  const subtype = armorSubtype(record);
  return subtype === undefined || subtype === "Shield" ? subtype : `${subtype} armor`;
}

/** The SRD bonus of a shield to the Armor Class. The engine list gives no base AC for the Shield. */
const SHIELD_AC = 2;

/** The fact Armor Class: "11 + Dex modifier", "14 + Dex modifier (max 2)", "16", or "+2" for a shield. */
export function armorClassText(record: Rec): string | undefined {
  const type = untag(field(record, "type"));
  const base = field(record, "base-ac");
  if (type === "shield") return `+${positive(base) ? base : SHIELD_AC}`;
  if (!positive(base)) return undefined;
  if (type === "light") return `${base} + Dex modifier`;
  if (type === "medium") {
    const max = field(record, "max-dex-mod");
    return `${base} + Dex modifier (max ${typeof max === "number" ? max : 2})`;
  }
  return String(base);
}

/** The fact Strength: "Str 13"; undefined for an armor with no Strength score. */
export function strengthText(record: Rec): string | undefined {
  const score = field(record, "min-str");
  return positive(score) ? `Str ${score}` : undefined;
}

/** The fact Stealth: "Disadvantage"; undefined for an armor with no disadvantage. */
export const stealthText = (record: Rec): string | undefined => (field(record, "stealth-disadvantage?") === true ? "Disadvantage" : undefined);

// Gear.

const CATEGORY_NAMES: Record<EquipmentCategory2014, string> = {
  "adventuring-gear": "Adventuring gear",
  ammunition: "Ammunition",
  "arcane-focus": "Arcane focus",
  "druidic-focus": "Druidic focus",
  "holy-symbol": "Holy symbol",
  "artisans-tools": "Artisan’s tools",
  "musical-instrument": "Musical instrument",
  "gaming-set": "Gaming set",
  "misc-tool": "Tool",
  tool: "Tool",
  vehicle: "Vehicle",
  clothes: "Clothes",
  mount: "Mount",
  pack: "Equipment pack",
};

/** The line of a gear item: the name of its category, such as "Musical instrument". */
export const gearCategoryName = (category: EquipmentCategory2014 | undefined): string | undefined =>
  category === undefined ? undefined : (CATEGORY_NAMES[category] ?? capitalized(category.replaceAll("-", " ")));

// Magic items.

const MAGIC_TYPES: Record<string, string> = { "wondrous-item": "Wondrous item" };

/** The words of a list: "a", "a or b", "a, b, or c". */
const orList = (words: string[]) => (words.length <= 2 ? words.join(" or ") : `${words.slice(0, -1).join(", ")}, or ${words.at(-1)}`);
const article = (word: string) => (/^[aeiou]/.test(word) ? `an ${word}` : `a ${word}`);

/** The keywords of a field: an array, or a Transit set. */
function keywords(value: unknown): string[] {
  const list = Array.isArray(value) ? value : isMap(value) && Array.isArray(value["~#set"]) ? value["~#set"] : [];
  return list.map(untag).filter((word) => word !== "");
}

/** The attunement part of the line: "(requires attunement by a spellcaster)", or undefined. */
function attunementText(record: Rec): string | undefined {
  const details = magic(record, "attunement-details");
  if (typeof details === "string" && details.trim() !== "") return `(${details.trim()})`;
  const values = keywords(magic(record, "attunement"));
  if (values.length === 0) return magic(record, "attunement") === true ? "(requires attunement)" : undefined;
  if (values.includes("any")) return "(requires attunement)";
  const who = values.map((value) => (value === "good" || value === "evil" ? `creature of ${value} alignment` : value));
  // One article, as the SRD writes it: "by a sorcerer, warlock, or wizard".
  return `(requires attunement by ${article(orList(who))})`;
}

/** The word of the type of a magic item, such as "wondrous-item", and of its rarity, such as "very-rare"; "" for none. */
export const magicItemType = (record: Rec): string => untag(magic(record, "type"));
export const magicItemRarity = (record: Rec): string => untag(magic(record, "rarity"));

/** The name of a type of magic item: "Wondrous item", "Wand". */
export const magicTypeName = (type: string): string => MAGIC_TYPES[type] ?? capitalized(type.replaceAll("-", " "));

/** The name of a rarity: "Very rare". */
export const rarityName = (rarity: string): string => capitalized(rarity.replaceAll("-", " "));

/** True for a magic item that needs attunement. */
export const needsAttunement = (record: Rec): boolean => attunementText(record) !== undefined;

/** The rarities of the SRD magic items, in their order. The magic item form has the same rarities. */
export const RARITIES = ["common", "uncommon", "rare", "very-rare", "legendary", "varies"] as const;

/** The engine list of a magic item, by its type. */
export function magicItemList(record: Rec): ItemList {
  const type = magicItemType(record);
  return type === "weapon" ? "magic-weapons" : type === "armor" ? "magic-armor" : "other-magic-items";
}

/**
 * The identities of the engine's own magic items, one for each engine option, from the engine list magic-items. A
 * character has such an item also when a homebrew magic item has the same option key (compendium.md "Two items with the
 * same key").
 */
export const engineMagicIds = (records: readonly Rec[]): Set<string> =>
  new Set(records.map((record) => itemIdentity(magicItemList(record), String(record.key))));

/**
 * The SRD line of a magic item, from the parts that the record has: "Wondrous item, rare (requires attunement by a
 * spellcaster)", "Rare (requires attunement)", "Requires attunement". A homebrew record can have no type or no rarity.
 */
export function magicItemLine(record: Rec): string | undefined {
  const type = magicItemType(record);
  const rarity = magicItemRarity(record);
  const rarityText = rarity === "varies" ? "rarity varies" : rarity.replaceAll("-", " ");
  const head = capitalized([type && magicTypeName(type), rarityText].filter((part) => part !== "").join(", "));
  const attunement = attunementText(record);
  if (attunement === undefined) return head || undefined;
  return head === "" ? capitalized(attunement.slice(1, -1)) : `${head} ${attunement}`;
}

/** The name of a magic item without its base item: "Flame Tongue" for "Flame Tongue, Greatsword". */
export const magicItemBaseName = (record: Rec): string => {
  const name = magic(record, "name");
  return typeof name === "string" && name !== "" ? name : String(record.name ?? "");
};

/** True for the key of a base item outside SRD 5.1. A base is a weapon, an armor, or ammunition, which is gear. */
const baseOutsideSrd = (key: string): boolean => outsideSrd("weapons", key) || outsideSrd("armor", key) || outsideSrd("gear", key);

/** The engine options of the magic item name of the record, without the options whose base is outside SRD 5.1. */
export function magicItemOptions(record: Rec, list: readonly Rec[]): Rec[] {
  const name = magicItemBaseName(record);
  return list.filter((other) => magicItemBaseName(other) === name && !baseOutsideSrd(String(other["base-key"] ?? other["base-armor"] ?? "")));
}

/**
 * The name of the base item in the name of an engine option: "Chain shirt" of "Adamantine Armor, Chain shirt", and
 * "Longsword" of "Longsword +1", which is an option of "Weapon, +1".
 */
function baseItemName(option: Rec): string | undefined {
  const name = magicItemBaseName(option);
  const full = String(option.name ?? "");
  if (full.startsWith(`${name}, `)) return full.slice(name.length + 2);
  const bonus = /, (\+\d+)$/.exec(name)?.[1];
  return bonus !== undefined && full.endsWith(` ${bonus}`) ? full.slice(0, -bonus.length - 1) : undefined;
}

/** The names of the base items as one text. A name can have a comma ("Crossbow, light"); then semicolons divide the names. */
export const baseItemsList = (names: readonly string[]): string => names.join(names.some((name) => name.includes(",")) ? "; " : ", ");

/**
 * The fact Base items: the base item of each record of the list with the same magic item name, when there is more than
 * one: "Chain shirt, Scale mail". The engine makes one record for each base. A base outside SRD 5.1 is not in the list.
 */
export function baseItemsText(record: Rec, list: readonly Rec[]): string | undefined {
  const bases = magicItemOptions(record, list).flatMap((option) => baseItemName(option) ?? []);
  return bases.length > 1 ? baseItemsList(bases) : undefined;
}

/** The subtypes of a homebrew magic item that name a kind of base item, by its type. Another subtype is the key of a base item. */
const BASE_KINDS: Record<string, readonly string[]> = { weapon: ["axe", "sword", "staff"], armor: ["light", "medium", "heavy", "shield"] };

/**
 * The base items of a homebrew magic weapon or armor, as the engine expands its subtypes (magic_items.cljc expand-weapon,
 * expand-armor): `all`, a kind such as `sword`, or the key of an item. `bases` are the engine records of loadBaseRecords,
 * and a base outside SRD 5.1 is one of them. Undefined for an item that the engine does not expand: a new weapon
 * (`other`), a weapon or an armor with no subtype, and an item of another type.
 */
function expandedBases(record: Rec, bases: readonly Rec[]): Rec[] | undefined {
  const type = magicItemType(record);
  const subtypes = keywords(magic(record, "subtypes"));
  if (!Object.hasOwn(BASE_KINDS, type) || subtypes.length === 0 || (type === "weapon" && subtypes.includes("other"))) return undefined;
  const kindOf = (base: Rec) => untag(type === "weapon" ? weapon(base, "subtype") : field(base, "type"));
  const agrees = (base: Rec) =>
    subtypes.includes("all") || subtypes.some((subtype) => (BASE_KINDS[type]!.includes(subtype) ? kindOf(base) === subtype : base.key === subtype));
  return bases.filter(agrees);
}

const baseName = (base: Rec) => String(base.name ?? base.key);

/**
 * The weapon record of a homebrew weapon made as a "New weapon" (the subtype `other`), for damageText and propertiesText;
 * undefined for another item. The form writes `reach?` and `thrown?`, where the engine list has `reach` and `thrown`. It
 * shows a range only for a ranged weapon, and a record can keep the range after a change to melee.
 */
export function newWeaponOf(record: Rec): Rec | undefined {
  if (magicItemType(record) !== "weapon" || !keywords(magic(record, "subtypes")).includes("other")) return undefined;
  const ranged = weapon(record, "melee?") !== true && weapon(record, "ranged?") === true;
  return {
    ...Object.fromEntries(Object.entries(record).filter(([key]) => ranged || untag(key) !== `${WEAPON_NS}range`)),
    [`${WEAPON_NS}reach`]: weapon(record, "reach?"),
    [`${WEAPON_NS}thrown`]: weapon(record, "thrown?"),
  };
}

/** The names of the base items of a homebrew magic weapon or armor, without a base outside SRD 5.1. */
export const homebrewBaseItems = (record: Rec, bases: readonly Rec[]): string[] =>
  (expandedBases(record, bases) ?? []).filter((base) => !baseOutsideSrd(String(base.key))).map(baseName);

/**
 * The keys of the engine options of a homebrew magic item. The engine makes a key from the name of the option: the name
 * of the item, or "<item>, <base>" when the item has more than one base.
 */
export function homebrewOptionKeys(record: Rec, bases: readonly Rec[]): string[] {
  const name = magicItemName(record);
  const expanded = expandedBases(record, bases);
  if (expanded === undefined || expanded.length === 1) return [nameToKw(name)];
  return expanded.map((base) => nameToKw(`${name}, ${baseName(base)}`));
}

/** A bonus of a homebrew magic item as text, "+1"; undefined for none, and for 0. */
export function magicBonusText(record: Rec, name: "magical-attack-bonus" | "magical-damage-bonus" | "magical-ac-bonus"): string | undefined {
  const bonus = magic(record, name);
  return typeof bonus === "number" && bonus !== 0 ? (bonus < 0 ? `−${-bonus}` : `+${bonus}`) : undefined;
}

/** The text of a magic item from the engine. */
export const magicItemText = (record: Rec): string | undefined => {
  // Three engine records have the key with a typo, "decription".
  const text = magic(record, "description") ?? magic(record, "decription");
  return typeof text === "string" && text.trim() !== "" ? text : undefined;
};
