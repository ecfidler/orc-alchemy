// The content data that the 2014 sheet shows and the built character does not have (ORC-105): the name of each item
// and language, and the damage dice of each weapon. The SRD part is from the engine's content lists (srd-lists.ts).
// The custom magic items and the languages of the loaded packs give the rest, and the resource data of the packs
// (ORC-476).
import type { Built2014, ContentItem } from "@pubdoor/dmv";
import { useEffect, useState } from "react";
import { itemIdentity } from "../items/identity.ts";
import { engineMagicIds, magicItemList } from "../items/item-lines.ts";
import { type PackResources, readPackResources } from "../resources/pack-resources.ts";
import { isMap, LANGUAGE_TYPE, MAGIC_ITEM_NS, magicItemKey, magicItemName, nameToKw, packItems, untag, WEAPON_NS } from "./content.ts";
import type { Content } from "./engine.ts";
import { bonusStr, capitalized, keyToName } from "./sheet-text.ts";
import { type SrdListName, srdList } from "./srd-lists.ts";

/** The damage dice of a weapon: "1d8 slashing", and "1d10" in two hands. */
export interface WeaponDice {
  count: number;
  die: number;
  /** The damage type, such as "slashing", or null when the weapon names none. */
  type: string | null;
  /** The dice of a versatile weapon in two hands, or null. */
  versatile: { count: number; die: number } | null;
}

/** What toSheet reads besides the built character and its entity. A key that is not in a map shows as a name made from the key. */
export interface SheetContent {
  /** The name of each weapon, armor, piece of equipment, tool, treasure and magic item, by key: "crossbow-light" to "Crossbow, light". */
  itemNames: ReadonlyMap<string, string>;
  /** The name of each language, by key. */
  languageNames: ReadonlyMap<string, string>;
  /** The damage dice of each weapon and magic weapon that has a damage die, by key. */
  weaponDice: ReadonlyMap<string, WeaponDice>;
  /** The resource data of the loaded packs (resources/pack-resources.ts, ORC-476). Content with no pack has none. */
  packResources?: PackResources;
}

/** The SRD part of the sheet content, with the base items that a custom magic item can name. */
interface SrdContent extends SheetContent {
  /** The weapons and the ammunition: the bases of a custom magic weapon. */
  baseWeapons: ContentItem[];
  baseArmor: ContentItem[];
  /** The identities of the engine's own magic items: a custom magic item with such an option key does not change its name and its dice. */
  engineMagic: ReadonlySet<string>;
}

const W = WEAPON_NS;

const positive = (value: unknown): value is number => typeof value === "number" && value > 0;

/**
 * The damage dice in the weapon fields of an item, or null for an item with no damage die, such as the Net or a ring.
 * `field` reads a weapon field by its name, such as "damage-die". `magicalType` is the magical damage type of a magic
 * weapon, such as the radiant of the Sun Blade; as in the old app, it shows in the place of the type of the weapon.
 */
function diceOf(field: (name: string) => unknown, magicalType?: unknown): WeaponDice | null {
  const die = field("damage-die");
  if (!positive(die)) return null;
  const count = field("damage-die-count");
  const type = untag(magicalType) || untag(field("damage-type"));
  const versatile = field("versatile");
  const versatileDie = isMap(versatile) ? (versatile[`${W}damage-die`] ?? versatile[`~:${W}damage-die`]) : undefined;
  const versatileCount = isMap(versatile) ? (versatile[`${W}damage-die-count`] ?? versatile[`~:${W}damage-die-count`]) : undefined;
  return {
    count: positive(count) ? count : 1,
    die,
    type: type === "" ? null : type,
    versatile: positive(versatileDie) ? { count: positive(versatileCount) ? versatileCount : 1, die: versatileDie } : null,
  };
}

/** The SRD lists of the sheet content. The magic items are apart, because their list is large. */
const BASE_LISTS = ["weapons", "armor", "equipment", "treasure", "languages"] as const satisfies readonly SrdListName[];

function srdContent(lists: Record<(typeof BASE_LISTS)[number], ContentItem[]>, magicItems: ContentItem[]): SrdContent {
  const items = [...lists.weapons, ...lists.armor, ...lists.equipment, ...lists.treasure, ...magicItems];
  const weaponDice = new Map<string, WeaponDice>();
  for (const item of [...lists.weapons, ...magicItems]) {
    const dice = diceOf((name) => item[W + name], item[`${MAGIC_ITEM_NS}magical-damage-type`]);
    if (dice !== null) weaponDice.set(item.key, dice);
  }
  return {
    itemNames: new Map(items.map((item) => [item.key, item.name])),
    languageNames: new Map(lists.languages.map((item) => [item.key, item.name])),
    weaponDice,
    baseWeapons: [...lists.weapons, ...lists.equipment.filter((item) => item[`${W}type`] === "ammunition")],
    baseArmor: lists.armor,
    engineMagic: engineMagicIds(magicItems),
  };
}

// The SRD content, without and with the magic item list: the loads that run or are done, and their results.
type SrdKind = "base" | "withMagicItems";
const pendingLoads = new Map<SrdKind, Promise<SrdContent>>();
const loadedContent = new Map<SrdKind, SrdContent>();

/**
 * Loads the SRD part of the sheet content, one time for each kind. The magic item list is
 * 734 KB, so it loads only for a character that carries a magic item. A load that fails is not kept, so the next
 * call tries again.
 */
function loadSrdContent(kind: SrdKind): Promise<SrdContent> {
  let load = pendingLoads.get(kind);
  if (load === undefined) {
    load = Promise.all([Promise.all(BASE_LISTS.map((name) => srdList(name))), kind === "withMagicItems" ? srdList("magic-items") : []]).then(
      ([lists, magicItems]) => {
        const content = srdContent(Object.fromEntries(BASE_LISTS.map((name, i) => [name, lists[i]])) as Parameters<typeof srdContent>[0], magicItems);
        loadedContent.set(kind, content);
        return content;
      },
      (error) => {
        pendingLoads.delete(kind);
        throw error;
      },
    );
    pendingLoads.set(kind, load);
  }
  return load;
}

/**
 * The weapon subtypes that a custom magic weapon can name for a group of base weapons, as the engine's weapon-subtypes
 * has them; another subtype is the key of one base. The magic item form offers only two of them.
 */
const WEAPON_SUBTYPES = ["axe", "sword", "staff"];

/**
 * The base weapons of a custom magic weapon, as the engine's expand-weapon finds them from its subtypes: all of
 * them for "all", the weapons of a subtype such as "sword", and the weapons whose key is a subtype. None for a
 * weapon of its own kind ("other") and for one with no subtype.
 */
function baseWeaponsOf(item: Record<string, unknown>, srd: SrdContent): ContentItem[] {
  const raw = item[`~:${MAGIC_ITEM_NS}subtypes`];
  const subtypes = (Array.isArray(raw) ? raw : []).map(untag);
  if (subtypes.length === 0 || subtypes.includes("other")) return [];
  if (subtypes.includes("all")) return srd.baseWeapons;
  return srd.baseWeapons.filter((base) => {
    const subtype = String(base[`${W}subtype`] ?? "");
    return (WEAPON_SUBTYPES.includes(subtype) && subtypes.includes(subtype)) || subtypes.includes(base.key);
  });
}

/**
 * The name and the dice of a custom magic item, added to the maps. The engine keys an item by its name. It makes
 * a weapon or an armor with more than one base item into one item for each base, named "<item>, <base>" and keyed by
 * that name, such as "Emberbrand, Longsword" and "emberbrand-longsword"; a weapon with one base keeps its own name
 * and key. A custom weapon has the dice of its base, with its own magical damage type. A custom weapon of its own
 * kind has its dice in its own weapon fields. The engine gives its own item for an option key that both have, so that
 * item keeps its name and its dice (docs/design/compendium.md, "Two items with the same key").
 */
function addCustomItem(item: Record<string, unknown>, srd: SrdContent, itemNames: Map<string, string>, weaponDice: Map<string, WeaponDice>) {
  const name = magicItemName(item);
  if (name === "") return;
  const key = magicItemKey(item);
  const magicalType = untag(item[`~:${MAGIC_ITEM_NS}magical-damage-type`]);
  const list = magicItemList(item);
  const isEngines = (option: string) => srd.engineMagic.has(itemIdentity(list, option));
  if (!isEngines(key)) itemNames.set(key, name);
  const ownDice = diceOf((field) => item[`~:${W}${field}`], magicalType);
  if (ownDice !== null && !isEngines(key)) weaponDice.set(key, ownDice);
  const type = untag(item[`~:${MAGIC_ITEM_NS}type`]);
  // For armor, a name for each base is enough: a name that the engine does not make is not read.
  const bases = type === "weapon" ? baseWeaponsOf(item, srd) : type === "armor" ? srd.baseArmor : [];
  const oneWeapon = type === "weapon" && bases.length === 1;
  for (const base of bases) {
    const baseName = `${name}, ${base.name}`;
    const baseKey = oneWeapon ? key : nameToKw(baseName);
    if (isEngines(baseKey)) continue;
    if (!oneWeapon) itemNames.set(baseKey, baseName);
    const baseDice = srd.weaponDice.get(base.key);
    if (baseDice !== undefined) weaponDice.set(baseKey, magicalType === "" ? baseDice : { ...baseDice, type: magicalType });
  }
}

/**
 * The SRD sheet content with the custom magic items, the pack languages and the pack resource data of the content.
 * Content that has no pack and no custom magic item gives the SRD content itself.
 */
function withCustom(srd: SrdContent, { homebrew, magicItems }: Content): SheetContent {
  const packs = isMap(homebrew) ? Object.entries(homebrew) : [];
  if (packs.length === 0 && !(Array.isArray(magicItems) && magicItems.length > 0)) return srd;
  const itemNames = new Map(srd.itemNames);
  const languageNames = new Map(srd.languageNames);
  const weaponDice = new Map(srd.weaponDice);
  for (const item of Array.isArray(magicItems) ? magicItems : []) {
    if (isMap(item)) addCustomItem(item, srd, itemNames, weaponDice);
  }
  for (const [pack, plugin] of packs) {
    if (isMap(plugin)) for (const language of packItems(pack, plugin, LANGUAGE_TYPE)) languageNames.set(language.key, language.name);
  }
  return { itemNames, languageNames, weaponDice, ...(packs.length === 0 ? {} : { packResources: readPackResources(homebrew) }) };
}

// The last results of sheetContent, the newest first. Each component that reads a character asks for the same one. Two
// are kept: the one of the open character, and the one of a draft with other custom content beside it (ORC-598).
let memo: { srd: SrdContent; homebrew: Content["homebrew"]; magicItems: Content["magicItems"]; result: SheetContent }[] = [];

function sheetContent(srd: SrdContent, content: Content): SheetContent {
  const { homebrew, magicItems } = content;
  const kept = memo.find((m) => m.srd === srd && m.homebrew === homebrew && m.magicItems === magicItems);
  const entry = kept ?? { srd, homebrew, magicItems, result: withCustom(srd, content) };
  if (memo[0] !== entry) memo = [entry, ...memo.filter((m) => m !== entry)].slice(0, 2);
  return entry.result;
}

/**
 * Loads the SRD sheet content without the magic items, so that the first sheet of a page has its names and dice at
 * its first render (EngineGate waits for it). It does not reject: after a failed load, the sheet shows the names
 * made from the keys, and useSheetContent tries the load again.
 */
export const preloadSheetContent = (): Promise<void> =>
  loadSrdContent("base").then(
    () => undefined,
    (error) => console.error(error),
  );

/** The name of an SRD item that is not a magic item, by its key, from the loaded lists; before they load, the name made from the key. */
export const itemName = (key: string): string => loadedContent.get("base")?.itemNames.get(key) ?? keyToName(key);

/** The SRD content that the character needs: with the magic item list when it carries a magic weapon, magic armor or another magic item. */
const srdKindOf = (built: Built2014): SrdKind =>
  [built["magic-weapons"], built["magic-armor"], built["magic-items"]].some((inventory) => Object.keys(inventory ?? {}).length > 0) ? "withMagicItems" : "base";

/** Loads the sheet content of a built character and its content. Rejects when a content list does not load. */
export async function loadSheetContent(built: Built2014, content: Content = { homebrew: undefined }): Promise<SheetContent> {
  return sheetContent(await loadSrdContent(srdKindOf(built)), content);
}

/**
 * The sheet content of the built character; null with no character, and until the content lists load. While the
 * magic item list loads, it is the content without the magic items. If a load fails, for example offline, the
 * content stays as it is: the sheet then shows the names made from the keys and no damage dice for what it lacks,
 * and the next mount tries the load again.
 */
export function useSheetContent(built: Built2014 | null, content: Content): SheetContent | null {
  const kind = built === null ? null : srdKindOf(built);
  const [, setLoads] = useState(0);
  useEffect(() => {
    if (kind === null || loadedContent.has(kind)) return;
    let live = true;
    loadSrdContent(kind).then(
      () => live && setLoads((n) => n + 1),
      (error) => console.error(error),
    );
    return () => {
      live = false;
    };
  }, [kind]);
  const srd = kind === null ? undefined : (loadedContent.get(kind) ?? loadedContent.get("base"));
  return srd === undefined ? null : sheetContent(srd, content);
}

/** The damage of a weapon attack: "1d8+3 Slashing", and "1d8 Slashing" for the modifier 0. */
const damageText = (count: number, die: number, modifier: number, type: string | null) =>
  `${count}d${die}${modifier === 0 ? "" : bonusStr(modifier)}${type === null ? "" : ` ${capitalized(type)}`}`;

/**
 * The damage texts of a weapon with a damage modifier: the damage, and the damage in two hands for a versatile
 * weapon, and the damage in the off hand ("1d6", "1d6+2") for a weapon with an off-hand modifier (ORC-485). Null for a
 * weapon with no dice in the content, such as the Net or a key that the content does not have.
 */
export function weaponDamage(
  dice: WeaponDice | undefined,
  modifier: number,
  offHandModifier: number | null = null,
): { damage: string; versatileDamage: string | null; offHandDamage: string | null } | null {
  if (dice === undefined) return null;
  return {
    damage: damageText(dice.count, dice.die, modifier, dice.type),
    versatileDamage: dice.versatile === null ? null : damageText(dice.versatile.count, dice.versatile.die, modifier, null),
    offHandDamage: offHandModifier === null ? null : damageText(dice.count, dice.die, offHandModifier, null),
  };
}
