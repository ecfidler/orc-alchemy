// The base weapons and armors of a custom magic item. One stored item gives
// one item for each base.
// Spec: docs/design/2014-engine.md ("Legacy DMV character and magic-item
// import/export"). Port of expand-weapon and expand-armor of
// magic_items.cljc.

import type { ArmorRecord2014, MagicItemRecord2014, WeaponRecord2014 } from "../../format/srd51-schema.ts";
import { type Content2014, recordsOf2014 } from "../../rules2014/content.ts";
import { isNothing, type StoredValue, tag } from "../stored.ts";
import { asKey, asMap, given, intFrom, readAt, report, type StoredItem } from "./item.ts";
import { itemField, keysIn } from "./magic-item-fields.ts";

type WeaponDetails = NonNullable<MagicItemRecord2014["weapon"]>;
type ArmorDetails = NonNullable<MagicItemRecord2014["armor"]>;

/** What a record has from its base. */
export interface MagicItemBase {
  /** The name of the base, for the name of the item. Undefined when the item has one base alone, or none. */
  suffix?: string;
  fields: Pick<MagicItemRecord2014, "baseWeapon" | "baseArmor" | "baseKey" | "weapon" | "armor">;
}

/** The subtype that means each base, and the one for a weapon with its own details. */
const ALL = "all";
const OWN_DETAILS = "other";

const WEAPON_GROUPS = new Set(["axe", "sword", "staff"]);
const ARMOR_GROUPS = new Set(["light", "medium", "heavy", "shield"]);

interface Base<T> {
  key: string;
  name: string;
  /** The group of the base, such as "sword" or "heavy". */
  group: string | undefined;
  details: T;
}

/** The bases that the subtypes name: by their group, or by their key. */
function basesOf<T>(bases: readonly Base<T>[], groups: ReadonlySet<string>, subtypes: readonly string[]): readonly Base<T>[] {
  if (subtypes.includes(ALL)) return bases;
  return bases.filter(({ key, group }) => subtypes.some((subtype) => (groups.has(subtype) ? subtype === group : subtype === key)));
}

function weaponDetails({ key: _key, name: _name, weight: _weight, cost: _cost, text: _text, ...details }: WeaponRecord2014): WeaponDetails {
  return details;
}

function armorDetails({ key: _key, name: _name, weight: _weight, cost: _cost, srdName: _srdName, text: _text, ...details }: ArmorRecord2014): ArmorDetails {
  return details;
}

/** The weapons, and then the ammunition, which can be the base of a magic weapon too. */
function weaponBases(srd: Content2014): Base<WeaponDetails>[] {
  const weapons = recordsOf2014(srd, "weapons").map(({ key, record }) => ({ key, name: record.name, group: record.subtype, details: weaponDetails(record) }));
  const ammunition = recordsOf2014(srd, "equipment")
    .filter(({ record }) => record.category === "ammunition")
    .map(({ key, record }) => ({
      key,
      name: record.name,
      group: undefined,
      details: { category: "ammunition" as const, melee: false, ranged: false, properties: [] },
    }));
  return [...weapons, ...ammunition];
}

const armorBases = (srd: Content2014): Base<ArmorDetails>[] =>
  recordsOf2014(srd, "armor").map(({ key, record }) => ({ key, name: record.name, group: record.category, details: armorDetails(record) }));

// The details that the item itself has.

const weaponField = (field: string): string => tag(`orcpub.dnd.e5.weapons/${field}`);

/** The stored flags of each property. The old form and the old weapon list do not have the same flag for two of them. */
const PROPERTY_FLAGS: Readonly<Record<string, readonly string[]>> = {
  ammunition: ["ammunition?"],
  finesse: ["finesse?"],
  heavy: ["heavy?"],
  light: ["light?"],
  loading: ["loading?"],
  reach: ["reach?", "reach"],
  special: ["special?"],
  thrown: ["thrown?", "thrown"],
  "two-handed": ["two-handed?"],
};

/** The first of the flags that the item has, or undefined when it has none of them. */
function flagOf({ data }: StoredItem, flags: readonly string[]): boolean | undefined {
  const value = flags.map((flag) => data[weaponField(flag)]).find((stored) => stored !== undefined);
  return value === undefined ? undefined : !isNothing(value);
}

const asWeaponCategory = (value: StoredValue) => {
  const key = asKey(value);
  return key === "simple" || key === "martial" || key === "ammunition" ? key : undefined;
};

function damageOf(item: StoredItem, base: WeaponDetails["damage"]): WeaponDetails["damage"] {
  const count = readAt(item, [weaponField("damage-die-count")], "a number of dice", intFrom(1)) ?? base?.count;
  const die = readAt(item, [weaponField("damage-die")], "a die", intFrom(1)) ?? base?.die;
  const type = readAt(item, [weaponField("damage-type")], "a damage type", asKey) ?? base?.type;
  if (count !== undefined && die !== undefined && type !== undefined) return { count, die, type };
  if (count ?? die ?? type) report(item, [], "has only a part of its damage, so it is left out");
  return undefined;
}

/** The dice of a versatile weapon in two hands. The old form can store a map with no dice. */
function versatileOf(item: StoredItem): WeaponDetails["versatile"] {
  const field = weaponField("versatile");
  if (readAt(item, [field], "a map", asMap) === undefined) return undefined;
  const die = readAt(item, [field, weaponField("damage-die")], "a die", intFrom(1));
  return die === undefined ? undefined : { count: readAt(item, [field, weaponField("damage-die-count")], "a number of dice", intFrom(1)) ?? 1, die };
}

function rangeOf(item: StoredItem): [number, number] | undefined {
  const field = weaponField("range");
  if (readAt(item, [field], "a map", asMap) === undefined) return undefined;
  const [min, max] = ["min", "max"].map((end) => readAt(item, [field, weaponField(end)], "a distance", intFrom(0)));
  return min === undefined || max === undefined ? undefined : [min, max];
}

function propertiesOf(item: StoredItem, base: readonly string[], versatile: boolean): string[] {
  const own = Object.entries(PROPERTY_FLAGS).map(([property, flags]) => [property, flagOf(item, flags)] as const);
  const has = new Set(base);
  for (const [property, on] of own) {
    if (on) has.add(property);
    else if (on === false) has.delete(property);
  }
  if (versatile) has.add("versatile");
  return [...has];
}

/** The details of a weapon: those of its base, with those of the item in their place. */
function withOwnDetails(item: StoredItem, base: WeaponDetails): WeaponDetails {
  const versatile = versatileOf(item) ?? base.versatile;
  const properties = propertiesOf(item, base.properties, versatile !== undefined);
  const ranged = flagOf(item, ["ranged?"]) ?? base.ranged;
  const range = rangeOf(item) ?? base.range ?? base.thrownRange;
  return {
    ...given("category", readAt(item, [weaponField("type")], "simple or martial", asWeaponCategory) ?? base.category),
    melee: flagOf(item, ["melee?"]) ?? base.melee,
    ranged,
    properties,
    ...given("damage", damageOf(item, base.damage)),
    ...given("versatile", versatile),
    ...(ranged && range ? { range } : {}),
    ...(properties.includes("thrown") && range ? { thrownRange: range } : {}),
    ...given("subtype", base.subtype),
  };
}

const NO_BASE: WeaponDetails = { melee: false, ranged: false, properties: [] };

/** The subtypes of the item. The old engine reads the single subtype of an SRD item too. */
function subtypesOf(item: StoredItem): string[] {
  const single = readAt(item, [itemField("item-subtype")], "a key", asKey);
  return [...keysIn(item, "subtypes"), ...(single === undefined ? [] : [single])];
}

/** The bases with the names that the item needs. No base is an issue, because the item gives nothing. */
function named<T>(
  item: StoredItem,
  subtypes: readonly string[],
  bases: readonly Base<T>[],
  fieldsOf: (base: Base<T>) => MagicItemBase["fields"],
): MagicItemBase[] {
  if (bases.length === 0) {
    const names = subtypes.map((subtype) => `"${subtype}"`).join(", ");
    report(item, [itemField("subtypes")], `is for the base ${names}, which is not in the SRD 5.1 rules, so it is left out`, { reference: subtypes[0] });
  }
  return bases.map((base) => ({ ...(bases.length > 1 ? { suffix: base.name } : {}), fields: fieldsOf(base) }));
}

function weaponsOf(item: StoredItem, srd: Content2014): MagicItemBase[] {
  const subtypes = subtypesOf(item);
  if (subtypes.length === 0 || subtypes.includes(OWN_DETAILS)) return [{ fields: { weapon: withOwnDetails(item, NO_BASE) } }];
  return named(item, subtypes, basesOf(weaponBases(srd), WEAPON_GROUPS, subtypes), ({ key, details }) => ({
    baseWeapon: key,
    baseKey: key,
    weapon: withOwnDetails(item, details),
  }));
}

function armorsOf(item: StoredItem, srd: Content2014): MagicItemBase[] {
  const subtypes = subtypesOf(item);
  if (subtypes.length === 0) {
    report(item, [itemField("subtypes")], "has no base armor, and the engine gives it no Armor Class");
    return [{ fields: {} }];
  }
  return named(item, subtypes, basesOf(armorBases(srd), ARMOR_GROUPS, subtypes), ({ key, details }) => ({ baseArmor: key, armor: details }));
}

/** The bases of an item in its list. An item that is not a weapon or an armor has one, with no fields. */
export function magicItemBases(item: StoredItem, list: MagicItemRecord2014["list"], srd: Content2014): MagicItemBase[] {
  if (list === "magic-weapons") return weaponsOf(item, srd);
  if (list === "magic-armor") return armorsOf(item, srd);
  return [{ fields: {} }];
}
