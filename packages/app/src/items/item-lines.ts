// The text of the facts of the item view (ORC-555, docs/design/inventory.md "The item view"): the line of an item and
// the values of its facts, from its record of the 2014 engine. The stored record of a homebrew magic item gives the same
// facts (homebrew-magic-items.ts), and the functions of this module make the text of both. A fact that the item does not
// have gives undefined, and the view shows no line for it.

import { type ArmorRecord2014, type EquipmentRecord2014, engine2014, type MagicItemRecord2014, type WeaponRecord2014 } from "../engine/engine-2014.ts";
import { capitalized } from "../engine/sheet-text.ts";
import { outsideSrd } from "./compendium-items.ts";

// Weight and cost.

const POUNDS = new Intl.NumberFormat("en-US", { maximumFractionDigits: 3 });
const COINS = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
const SMALL_COINS = new Intl.NumberFormat("en-US", { maximumSignificantDigits: 3 });

/** The number of a weight in lb., with no unit: "65", "0.05", "1,200". */
export const poundsNumber = (pounds: number) => POUNDS.format(pounds);

/** A weight in lb., as the inventory shows it: "65 lb.", "0.05 lb." */
export const weightText = (pounds: number) => `${poundsNumber(pounds)} lb.`;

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
export const weaponSubtype = ({ category, melee }: Pick<WeaponRecord2014, "category" | "melee">) => `${capitalized(category)} ${melee ? "melee" : "ranged"}`;

/** The line of a weapon: "Martial melee weapon", "Simple ranged weapon". */
export const weaponLine = (record: WeaponRecord2014) => `${weaponSubtype(record)} weapon`;

/** The damage of a weapon. A homebrew weapon can have no damage type. */
export interface WeaponDamage {
  count: number;
  die: number;
  type?: string;
}

/** The facts of a weapon that the texts of its damage and its properties read. */
export interface WeaponFacts {
  damage?: WeaponDamage;
  /** The dice in two hands. */
  versatile?: { count: number; die: number };
  /** The keys of its properties, without `range`. */
  properties: readonly string[];
  /** The normal and the long range, and those of a melee weapon that the user throws. */
  range?: readonly [number, number];
  thrownRange?: readonly [number, number];
}

const rangeOf = ({ range, thrownRange }: WeaponFacts) => range ?? thrownRange;

const dice = ({ count, die }: { count: number; die: number }) => `${count}d${die}`;

/** The damage of a weapon: "1d8 slashing", "1 piercing" for the blowgun; undefined for the net. */
export function damageText({ damage }: WeaponFacts): string | undefined {
  if (damage === undefined) return undefined;
  const amount = damage.die === 1 ? String(damage.count) : dice(damage);
  return damage.type === undefined ? amount : `${amount} ${damage.type}`;
}

/** The weapon properties, as the keys of their records, in the order of the SRD. */
export const PROPERTY_KEYS = ["ammunition", "finesse", "heavy", "light", "loading", "range", "reach", "special", "thrown", "two-handed", "versatile"] as const;
export type PropertyKey = (typeof PROPERTY_KEYS)[number];

/** The properties of a weapon, in the order of the SRD. Range is a property of each weapon with a range, and a record does not name it. */
export const weaponProperties = (weapon: WeaponFacts): PropertyKey[] =>
  PROPERTY_KEYS.filter((key) => (key === "range" ? rangeOf(weapon) !== undefined : weapon.properties.includes(key)));

/**
 * The fact Properties: "Thrown (range 20/60), Versatile (1d8)"; undefined for a weapon with none. The SRD puts the range in
 * parentheses after Ammunition or Thrown. Only a homebrew weapon can have a range with neither: "Range (20/60)", or be
 * versatile with no dice yet.
 */
export function propertiesText(weapon: WeaponFacts): string | undefined {
  const { versatile } = weapon;
  const range = rangeOf(weapon);
  const properties = weaponProperties(weapon);
  const words = properties.flatMap((key) => {
    if (key === "range") return properties.includes("ammunition") || properties.includes("thrown") || !range ? [] : [`Range (${range[0]}/${range[1]})`];
    const name = capitalized(key);
    if ((key === "ammunition" || key === "thrown") && range) return [`${name} (range ${range[0]}/${range[1]})`];
    return key === "versatile" && versatile ? [`${name} (${dice(versatile)})`] : [name];
  });
  return words.length > 0 ? words.join(", ") : undefined;
}

// Armor.

/** The subtype of an armor: "Light", "Medium", "Heavy" or "Shield". */
export const armorSubtype = ({ category }: ArmorRecord2014) => capitalized(category);

/** The line of an armor: "Medium armor", or "Shield". */
export const armorLine = (record: ArmorRecord2014) => (record.category === "shield" ? armorSubtype(record) : `${armorSubtype(record)} armor`);

/** The fact Armor Class: "11 + Dex modifier", "14 + Dex modifier (max 2)", "16", or "+2" for a shield. */
export function armorClassText({ category, baseAc, dexLimit }: ArmorRecord2014): string {
  if (category === "shield") return `+${baseAc}`;
  if (category === "light") return `${baseAc} + Dex modifier`;
  if (category === "medium") return `${baseAc} + Dex modifier (max ${dexLimit ?? 2})`;
  return String(baseAc);
}

/** The fact Strength: "Str 13"; undefined for an armor with no Strength score. */
export const strengthText = ({ strength }: ArmorRecord2014): string | undefined => (strength ? `Str ${strength}` : undefined);

/** The fact Stealth: "Disadvantage"; undefined for an armor with no disadvantage. */
export const stealthText = ({ stealthDisadvantage }: ArmorRecord2014): string | undefined => (stealthDisadvantage ? "Disadvantage" : undefined);

// Gear.

type GearCategory = EquipmentRecord2014["category"];

const CATEGORY_NAMES: Record<GearCategory, string> = {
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
export const gearCategoryName = (category: GearCategory): string => CATEGORY_NAMES[category];

// Magic items.

/** The facts of a magic item that its line and the lists read. A homebrew item can have no type or no rarity: "". */
export interface MagicFacts {
  /** The word of the type, such as "wondrous-item". */
  type: string;
  /** The word of the rarity, such as "very-rare". */
  rarity: string;
  /** What the item requires, such as "requires attunement by a spellcaster"; undefined for an item with no attunement. */
  attunement?: string;
}

const MAGIC_TYPES: Record<string, string> = { "wondrous-item": "Wondrous item" };

/** The words of a list: "a", "a or b", "a, b, or c". */
const orList = (words: readonly string[]) => (words.length <= 2 ? words.join(" or ") : `${words.slice(0, -1).join(", ")}, or ${words.at(-1)}`);
const article = (word: string) => (/^[aeiou]/.test(word) ? `an ${word}` : `a ${word}`);

/** The words of an alignment that attunes an item: "creature of good alignment". */
export const ofAlignment = (alignment: string) => `creature of ${alignment} alignment`;

/** What an item requires of the ones that can attune to it, with one article, as the SRD writes it: "requires attunement by a sorcerer, warlock, or wizard". */
export const attunementBy = (who: readonly string[]) => `requires attunement${who.length === 0 ? "" : ` by ${article(orList(who))}`}`;

/** The facts of an SRD magic item, from its record. */
export function magicFacts({ type, rarity, attunement, attunementRequirement, prerequisites = [] }: MagicItemRecord2014): MagicFacts {
  const facts = { type: type ?? "", rarity: rarity ?? "" };
  if (!attunement) return facts;
  const who = prerequisites.flatMap((prerequisite) => {
    if (prerequisite.kind === "class") return prerequisite.classes;
    if (prerequisite.kind === "race") return prerequisite.races;
    if (prerequisite.kind === "alignment") return prerequisite.alignments.map(ofAlignment);
    return prerequisite.kind === "spellcaster" ? ["spellcaster"] : [];
  });
  // An item with a requirement of another kind has it in its own words: "requires attunement outdoors at night".
  return { ...facts, attunement: who.length === 0 && attunementRequirement ? attunementRequirement : attunementBy(who) };
}

/** The name of a type of magic item: "Wondrous item", "Wand". */
export const magicTypeName = (type: string): string => MAGIC_TYPES[type] ?? capitalized(type.replaceAll("-", " "));

/** The name of a rarity: "Very rare". */
export const rarityName = (rarity: string): string => capitalized(rarity.replaceAll("-", " "));

/** The rarities of the SRD magic items, in their order. The magic item form has the same rarities. */
export const RARITIES = ["common", "uncommon", "rare", "very-rare", "legendary", "varies"] as const;

/**
 * The SRD line of a magic item, from the parts that it has: "Wondrous item, rare (requires attunement by a
 * spellcaster)", "Rare (requires attunement)", "Requires attunement". A homebrew item can have no type or no rarity.
 */
export function magicItemLine({ type, rarity, attunement }: MagicFacts): string | undefined {
  const rarityText = rarity === "varies" ? "rarity varies" : rarity.replaceAll("-", " ");
  const head = capitalized([type && magicTypeName(type), rarityText].filter((part) => part !== "").join(", "));
  if (attunement === undefined) return head || undefined;
  return head === "" ? capitalized(attunement) : `${head} (${attunement})`;
}

/** An SRD magic item under its name, with the name of its base item when it has one. */
export interface MagicOption {
  record: MagicItemRecord2014;
  base?: string;
}

let magicNames: { options: Map<string, MagicOption[]>; nameOf: Map<string, string> } | undefined;

/** The SRD magic items by the name without the base item: "Flame Tongue" for "Flame Tongue, Greatsword", and "Weapon, +1" for "Longsword +1". */
function srdMagicNames() {
  if (magicNames === undefined) {
    const { contentFor2014, listRecords, magicItemFamily } = engine2014();
    const content = contentFor2014();
    magicNames = { options: new Map(), nameOf: new Map() };
    for (const { key, record } of listRecords("magicItems")) {
      const { name, base } = magicItemFamily(content, record);
      magicNames.options.set(name, [...(magicNames.options.get(name) ?? []), { record, base }]);
      magicNames.nameOf.set(key, name);
    }
  }
  return magicNames;
}

/** The names of the SRD magic items, in the order of the records, each with its options. */
export const srdMagicItems = (): ReadonlyMap<string, readonly MagicOption[]> => srdMagicNames().options;

/** True for the key of a base item outside SRD 5.1. A base is a weapon, an armor, or ammunition, which is gear. */
export const baseOutsideSrd = (key: string): boolean => outsideSrd("weapons", key) || outsideSrd("armor", key) || outsideSrd("gear", key);

/** The options of the name of an SRD magic item, without the options whose base is outside SRD 5.1. */
export function magicItemOptions({ key }: MagicItemRecord2014): readonly MagicOption[] {
  const options = srdMagicNames().options.get(srdMagicNames().nameOf.get(key) ?? "") ?? [];
  return options.filter(({ record }) => !baseOutsideSrd(record.baseArmor ?? record.baseWeapon ?? ""));
}

/** The names of the base items as one text. A name can have a comma ("Crossbow, light"); then semicolons divide the names. */
export const baseItemsList = (names: readonly string[]): string => names.join(names.some((name) => name.includes(",")) ? "; " : ", ");

/** The fact Base items of an SRD magic item: the base item of each option of its name, when there is more than one: "Chain shirt, Scale mail". */
export function baseItemsText(record: MagicItemRecord2014): string | undefined {
  const bases = magicItemOptions(record).flatMap(({ base }) => base ?? []);
  return bases.length > 1 ? baseItemsList(bases) : undefined;
}
