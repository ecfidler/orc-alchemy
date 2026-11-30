// The content data that the 2014 sheet shows and the built character does not have (ORC-105): the name of each item
// and language, and the damage dice of each weapon. The SRD part is from the engine's content lists (srd-lists.ts).
// The custom magic items and the languages of the loaded packs give the rest.
import type { Built2014, ContentItem } from "@pubdoor/dmv";
import { useEffect, useState } from "react";
import { isMap, nameToKw, packItems, untag } from "./content.ts";
import type { Content } from "./engine.ts";
import { capitalized, modStr } from "./sheet-text.ts";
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
}

/** The SRD part of the sheet content, with the base weapons and armor that a custom magic item can name. */
interface SrdContent extends SheetContent {
  baseWeapons: ContentItem[];
  baseArmor: ContentItem[];
}

const W = "orcpub.dnd.e5.weapons/";
const MI = "orcpub.dnd.e5.magic-items/";

const positive = (value: unknown): value is number => typeof value === "number" && value > 0;

/**
 * The damage dice in the weapon fields of an item, or null for an item with no damage die, such as the Net or a ring.
 * `field` reads a weapon field by its name, such as "damage-die".
 */
function diceOf(field: (name: string) => unknown): WeaponDice | null {
  const die = field("damage-die");
  if (!positive(die)) return null;
  const count = field("damage-die-count");
  const type = untag(field("damage-type"));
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
    const dice = diceOf((name) => item[W + name]);
    if (dice !== null) weaponDice.set(item.key, dice);
  }
  return {
    itemNames: new Map(items.map((item) => [item.key, item.name])),
    languageNames: new Map(lists.languages.map((item) => [item.key, item.name])),
    weaponDice,
    baseWeapons: lists.weapons,
    baseArmor: lists.armor,
  };
}

const loads = new Map<boolean, Promise<SrdContent>>();
const loaded = new Map<boolean, SrdContent>();

/**
 * Loads the SRD part of the sheet content, one time for each value of `withMagicItems`. The magic item list is
 * 734 KB, so it loads only for a character that carries a magic item. A load that fails is not kept, so the next
 * call tries again.
 */
function loadSrdContent(withMagicItems: boolean): Promise<SrdContent> {
  let load = loads.get(withMagicItems);
  if (load === undefined) {
    load = Promise.all([Promise.all(BASE_LISTS.map((name) => srdList(name))), withMagicItems ? srdList("magic-items") : []]).then(
      ([lists, magicItems]) => {
        const content = srdContent(Object.fromEntries(BASE_LISTS.map((name, i) => [name, lists[i]])) as Parameters<typeof srdContent>[0], magicItems);
        loaded.set(withMagicItems, content);
        return content;
      },
      (error) => {
        loads.delete(withMagicItems);
        throw error;
      },
    );
    loads.set(withMagicItems, load);
  }
  return load;
}

/**
 * The names and the dice of the custom magic items, added to the maps. The engine keys an item by its name. It makes
 * a weapon or an armor with more than one base item into one item for each base, keyed "<item>-<base>" and named
 * "<item>, <base>", such as "emberbrand-longsword" and "Emberbrand, Longsword"; that item has the dice of its base. A
 * custom weapon of its own kind has its dice in its own weapon fields.
 */
function addCustomItems(magicItems: Content["magicItems"], srd: SrdContent, itemNames: Map<string, string>, weaponDice: Map<string, WeaponDice>) {
  if (!Array.isArray(magicItems)) return;
  for (const item of magicItems) {
    if (!isMap(item)) continue;
    const name = item[`~:${MI}name`];
    if (typeof name !== "string" || name === "") continue;
    const key = nameToKw(name);
    itemNames.set(key, name);
    const ownDice = diceOf((field) => item[`~:${W}${field}`]);
    if (ownDice !== null) weaponDice.set(key, ownDice);
    const type = untag(item[`~:${MI}type`]);
    for (const base of type === "weapon" ? srd.baseWeapons : type === "armor" ? srd.baseArmor : []) {
      itemNames.set(`${key}-${base.key}`, `${name}, ${base.name}`);
      const baseDice = srd.weaponDice.get(base.key);
      if (baseDice !== undefined) weaponDice.set(`${key}-${base.key}`, baseDice);
    }
  }
}

const LANGUAGES = "orcpub.dnd.e5/languages";

/** The SRD sheet content with the custom magic items and the pack languages of the content. Content that has neither gives the SRD content itself. */
function withCustom(srd: SrdContent, { homebrew, magicItems }: Content): SheetContent {
  const packs = isMap(homebrew) ? Object.entries(homebrew) : [];
  if (packs.length === 0 && !(Array.isArray(magicItems) && magicItems.length > 0)) return srd;
  const itemNames = new Map(srd.itemNames);
  const languageNames = new Map(srd.languageNames);
  const weaponDice = new Map(srd.weaponDice);
  addCustomItems(magicItems, srd, itemNames, weaponDice);
  for (const [pack, plugin] of packs) {
    if (isMap(plugin)) for (const language of packItems(pack, plugin, LANGUAGES)) languageNames.set(language.key, language.name);
  }
  return { itemNames, languageNames, weaponDice };
}

// The last result of sheetContent. Each component that reads the open character asks for the same one.
let memo: { srd: SrdContent; homebrew: Content["homebrew"]; magicItems: Content["magicItems"]; result: SheetContent } | null = null;

function sheetContent(srd: SrdContent, content: Content): SheetContent {
  if (memo === null || memo.srd !== srd || memo.homebrew !== content.homebrew || memo.magicItems !== content.magicItems)
    memo = { srd, homebrew: content.homebrew, magicItems: content.magicItems, result: withCustom(srd, content) };
  return memo.result;
}

/**
 * Loads the SRD sheet content without the magic items, so that the first sheet of a page has its names and dice at
 * its first render (EngineGate waits for it). It does not reject: after a failed load, the sheet shows the names
 * made from the keys, and useSheetContent tries the load again.
 */
export const preloadSheetContent = (): Promise<void> =>
  loadSrdContent(false).then(
    () => undefined,
    (error) => console.error(error),
  );

/** True when the character carries a magic weapon, magic armor or another magic item. */
const carriesMagicItems = (built: Built2014) =>
  [built["magic-weapons"], built["magic-armor"], built["magic-items"]].some((inventory) => Object.keys(inventory ?? {}).length > 0);

/** Loads the sheet content of a built character and its content. Rejects when a content list does not load. */
export async function loadSheetContent(built: Built2014, content: Content = { homebrew: undefined }): Promise<SheetContent> {
  return sheetContent(await loadSrdContent(carriesMagicItems(built)), content);
}

/**
 * The sheet content of the built character; null with no character, and until the content lists load. While the
 * magic item list loads, it is the content without the magic items. If a load fails, for example offline, the
 * content stays as it is: the sheet then shows the names made from the keys and no damage dice for what it lacks,
 * and the next mount tries the load again.
 */
export function useSheetContent(built: Built2014 | null, content: Content): SheetContent | null {
  const withMagicItems = built === null ? null : carriesMagicItems(built);
  const [, setLoads] = useState(0);
  useEffect(() => {
    if (withMagicItems === null || loaded.has(withMagicItems)) return;
    let live = true;
    loadSrdContent(withMagicItems).then(
      () => live && setLoads((n) => n + 1),
      (error) => console.error(error),
    );
    return () => {
      live = false;
    };
  }, [withMagicItems]);
  const srd = withMagicItems === null ? undefined : (loaded.get(withMagicItems) ?? loaded.get(false));
  return srd === undefined ? null : sheetContent(srd, content);
}

/** The damage of a weapon attack: "1d8+3 Slashing", and "1d8 Slashing" for the modifier 0. */
const damageText = (count: number, die: number, modifier: number, type: string | null) =>
  `${count}d${die}${modifier === 0 ? "" : modStr(modifier)}${type === null ? "" : ` ${capitalized(type)}`}`;

/**
 * The damage texts of a weapon with a damage modifier: the damage, and the damage in two hands for a versatile
 * weapon. Null for a weapon with no dice in the content, such as the Net or a key that the content does not have.
 */
export function weaponDamage(dice: WeaponDice | undefined, modifier: number): { damage: string; versatileDamage: string | null } | null {
  if (dice === undefined) return null;
  return {
    damage: damageText(dice.count, dice.die, modifier, dice.type),
    versatileDamage: dice.versatile === null ? null : damageText(dice.versatile.count, dice.versatile.die, modifier, null),
  };
}
