// The converter of the custom magic items of the old app to a content pack
// of the 2014 engine.
// Spec: docs/design/2014-engine.md ("Legacy DMV character and magic-item
// import/export"). Port of expand-magic-items of magic_items.cljc.

import { nameToKey } from "../../core/template.ts";
import { MAGIC_ITEM_RARITIES_2014, MAGIC_ITEM_TYPES_2014, type MagicItemRecord2014, type Pack2014 } from "../../format/srd51-schema.ts";
import { getBuiltIn2014 } from "../../rules2014/built-in.ts";
import { type Content2014, findRecord2014 } from "../../rules2014/content.ts";
import { MAGIC_ITEMS } from "../content.ts";
import { isStoredMap, type StoredMap } from "../stored.ts";
import { emptyPack } from "./index.ts";
import { asKey, asText, type ConvertIssue, given, oneOf, readAt, report, type StoredItem } from "./item.ts";
import { attunementOf } from "./magic-item-attunement.ts";
import { type MagicItemBase, magicItemBases } from "./magic-item-bases.ts";
import { bonusAt, itemField } from "./magic-item-fields.ts";
import { magicItemModifiers } from "./magic-item-modifiers.ts";
import { magicItemUses } from "./magic-item-uses.ts";

/** The id of the pack of the custom magic items. */
const MAGIC_ITEMS_PACK_2014 = "custom-magic-items";

/** The content pack of the custom magic items, and what the converter could not read. */
export interface ConvertedMagicItems {
  pack: Pack2014;
  issues: ConvertIssue[];
}

const asType = oneOf(MAGIC_ITEM_TYPES_2014);
const asRarity = oneOf(MAGIC_ITEM_RARITIES_2014);

const listOf = (type: MagicItemRecord2014["type"]): MagicItemRecord2014["list"] =>
  type === "weapon" ? "magic-weapons" : type === "armor" ? "magic-armor" : "other-magic-items";

/** The bonuses and the damage type that count in the list of the item. The old engine reads no other one. */
function bonusesOf(item: StoredItem, list: MagicItemRecord2014["list"], base: MagicItemBase): Partial<MagicItemRecord2014> {
  if (list === "magic-weapons") {
    return {
      ...given("magicalAttackBonus", bonusAt(item, "magical-attack-bonus")),
      ...given("magicalDamageBonus", bonusAt(item, "magical-damage-bonus")),
      ...given("magicalDamageType", readAt(item, [itemField("magical-damage-type")], "a damage type", asKey)),
    };
  }
  // An armor with no base has no Armor Class to add to.
  return list === "magic-armor" && !base.fields.armor ? {} : given("magicalAcBonus", bonusAt(item, "magical-ac-bonus"));
}

/** The records of an item: one for each of its bases, with the name of the base when there is more than one. */
function recordsOfItem(item: StoredItem, srd: Content2014): MagicItemRecord2014[] {
  const type = readAt(item, [itemField("type")], "a type of magic item", asType) ?? "other";
  const list = listOf(type);
  const shared = {
    list,
    type,
    ...given("rarity", readAt(item, [itemField("rarity")], "a rarity", asRarity)),
    ...attunementOf(item, srd),
    ...given("description", asText(item.data[itemField("description")])),
    ...given("summary", asText(item.data[itemField("summary")])),
    ...magicItemUses(item),
    ...given("modifiers", magicItemModifiers(item)),
  };
  return magicItemBases(item, list, srd).map((base) => {
    const name = base.suffix === undefined ? item.name : `${item.name}, ${base.suffix}`;
    return { key: nameToKey(name), name, ...shared, ...base.fields, ...bonusesOf(item, list, base) };
  });
}

/** A stored item with its place, or undefined for one with no name, which has no key. */
function readItem(data: StoredMap, index: number, issues: ConvertIssue[]): StoredItem | undefined {
  const name = isStoredMap(data) ? asText(data[itemField("name")]) : undefined;
  const place = { pack: MAGIC_ITEMS_PACK_2014, packName: MAGIC_ITEMS_PACK_2014, type: MAGIC_ITEMS, issues } as const;
  if (name === undefined) {
    const number = String(index + 1);
    report({ ...place, storedKey: number, name: number }, [itemField("name")], "has no name, and the engine leaves it out");
    return undefined;
  }
  const key = nameToKey(name);
  return { ...place, storedKey: key, key, name, data };
}

function convert(items: readonly StoredMap[]): ConvertedMagicItems {
  const srd = getBuiltIn2014();
  const issues: ConvertIssue[] = [];
  const records = new Map<string, MagicItemRecord2014>();
  for (const [index, data] of items.entries()) {
    const item = readItem(data, index, issues);
    for (const record of item ? recordsOfItem(item, srd) : []) {
      const { key } = record;
      const same = { kind: "duplicate-key", reference: key } as const;
      if (findRecord2014(srd, "magicItems", key)) {
        report(item as StoredItem, [], `has the key "${key}" of an SRD item, which a character gets in its place`, same);
        continue;
      }
      if (records.has(key)) report(item as StoredItem, [], `has the key "${key}", as another custom item before it, and takes its place`, same);
      records.set(key, record);
    }
  }
  return { pack: { ...emptyPack({ id: MAGIC_ITEMS_PACK_2014 }), magicItems: [...records.values()] }, issues };
}

const converted = new WeakMap<readonly StoredMap[], ConvertedMagicItems>();

/**
 * The content pack of the custom magic items, as readServerEdn gives them, for the `packs` of the 2014 options. A weapon
 * or an armor gives one record for each of its bases, such as "emberbrand-longsword". The converter does not throw for
 * bad content: it leaves out a value that it cannot read, with an issue. The same array gives the same pack, so the
 * engine keeps its template, and a caller must not change the array after the call. In the browser, await loadSrd51()
 * before the call.
 */
export function convertMagicItems(items: readonly StoredMap[]): ConvertedMagicItems {
  const known = converted.get(items);
  if (known) return known;
  const result = convert(items);
  converted.set(items, result);
  return result;
}
