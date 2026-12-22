// The equipped state and the attunement of the items of a character (ORC-551, docs/design/inventory.md "Equipped",
// "Attuned" and "How the app reads a saved character"), read from the stored values of today, and the writes of the
// controls Equip and Attune as pure changes of the strict entity. No migration: the app reads each saved character as it is.
//
// * A weapon or a magic item is equipped when its stored flag equipped? is on. A weapon from a starting equipment pick
//   has no stored value, so it is equipped until the user changes it: then its picked facts (facts.ts) hold the state.
// * The armor and the shield are equipped when they are the worn pair: worn-armor and wielded-shield; with none of them
//   stored, the pair of orc-alchemy.play/ac-pick; with no such value, the best pair, as the Armor Class box shows it.
//   A write of the pair writes worn-armor and wielded-shield, and removes orc-alchemy.play/ac-pick. A stored magic armor
//   or magic shield is a magic item: its stored flag gives its equipped state, and each write keeps the flag the same
//   as the worn pair.
// * An item of a starting equipment pick with picked.removed is no longer one of the items: it is not equipped, and the
//   rows of the table "AC by armor" with it are left out.
// * The app never reads or writes main-hand-weapon and off-hand-weapon. Their stored values stay.
// * An item that needs attunement is attuned when its stored flag is on, also when attuned-magic-items does not name
//   it. The stored list follows the flags at each change. The engine applies the effects of a magic item only while its
//   flag is on, thus Attune sets the flag.
import type { AcRow } from "../engine/ac-pick.ts";
import { isMap, tag, untag } from "../engine/content.ts";
import type { Built2014, Engine, StrictEntity } from "../engine/engine.ts";
import { attunedItems, hand, pickedItems, setCarried, storedItems, withoutWorn, writeWornPair } from "../engine/equipment.ts";
import { type AcPick, acPick } from "../engine/play.ts";
import { changeItemFacts, itemFacts, type RemovedItem, setItemFacts, withCustomIds } from "./facts.ts";
import { type ItemList, itemIdentity, MAGIC_LISTS } from "./identity.ts";

/** The attunement limit. Attune always works; more attuned items than this are over the limit. */
export const ATTUNEMENT_LIMIT = 3;

/** What the equip controls need to know of an item from its content. */
export interface ItemInfo {
  /** The item needs attunement: it has the control Attune in place of Equip. */
  attunement: boolean;
  /** The item is a shield: it goes in the shield of the worn pair. */
  shield: boolean;
}

/** The info of an item by its list and key. */
export type ItemInfoOf = (list: ItemList, key: string) => ItemInfo;

/** A part of a content record, with the keys as the SRD lists have them or as Transit has them ("~:"). */
const part = (record: Record<string, unknown>, key: string) => record[key] ?? record[tag(key)];
/** The keyword of a part, without its tag; null for a part that is not a string. */
const keywordOf = (record: Record<string, unknown>, key: string) => {
  const value = part(record, key);
  return typeof value === "string" ? untag(value) : null;
};

/**
 * The info of an item from its content record: an SRD record of the engine lists (armor.json, magic-items.json), or a
 * homebrew magic item. An item needs attunement when its list `orcpub.dnd.e5.magic-items/attunement` has a value.
 */
export function itemInfo(record: Record<string, unknown>): ItemInfo {
  const attunement = part(record, "orcpub.dnd.e5.magic-items/attunement");
  const shield = ["type", "base-armor", "orcpub.dnd.e5.magic-items/item-subtype", "key"].some((key) => keywordOf(record, key) === "shield");
  return { attunement: Array.isArray(attunement) && attunement.length > 0, shield };
}

/**
 * The info of each item from the records of the engine lists: `armor` for the list armor, and `magicItems` for the
 * three magic lists. A homebrew record has no key, thus the Inventory finds it (inventoryOf) and reads it with
 * itemInfo. An item with no record needs no attunement, and only the key "shield" is a shield.
 */
export function itemInfoOf(armor: readonly Record<string, unknown>[], magicItems: readonly Record<string, unknown>[]): ItemInfoOf {
  const byKey = (records: readonly Record<string, unknown>[]) =>
    new Map(
      records.filter(isMap).flatMap((record) => {
        const key = keywordOf(record, "key");
        return key ? [[key, itemInfo(record)] as const] : [];
      }),
    );
  const armorInfo = byKey(armor);
  const magicInfo = byKey(magicItems);
  return (list, key) =>
    (list === "armor" ? armorInfo.get(key) : MAGIC_LISTS.includes(list) ? magicInfo.get(key) : undefined) ?? { attunement: false, shield: key === "shield" };
}

/** What the readers and the writers need: the character, its build, and the info of its items. */
export interface ItemsContext {
  entity: StrictEntity;
  built: Built2014;
  info: ItemInfoOf;
}

/** What the readers of the equipped state need: the character and its build, with no info of the items. */
type StateContext = Pick<ItemsContext, "entity" | "built">;

// The worn pair.

/** The worn pair: the equipped armor and shield, and where the pair comes from. */
export interface WornPair extends AcPick {
  from: "stored" | "ac-pick" | "best";
}

/**
 * True when the item is one that a starting equipment pick gives and the user removed it (picked.removed,
 * inventory.md "An item from a starting equipment pick"): it is no longer one of the items. A stored item is not.
 */
function isRemovedPick(entity: StrictEntity, list: ItemList, key: string) {
  return !storedItems(entity, list).some((item) => item.key === key) && itemFacts(entity, itemIdentity(list, key)).picked?.removed === true;
}

/** True when the armor or the shield of the key is a removed pick, in the list armor or magic-armor. */
const isRemovedArmor = (entity: StrictEntity, key: string | null) =>
  key !== null && (isRemovedPick(entity, "armor", key) || isRemovedPick(entity, "magic-armor", key));

/**
 * True when the key is a stored magic armor or magic shield with its flag off: the engine lists it in the table "AC by
 * armor" whatever its flag, but it is not equipped, thus it is not in the worn pair.
 */
const isUnflaggedMagic = (entity: StrictEntity, key: string | null) =>
  key !== null && storedItems(entity, "magic-armor").some((item) => item.key === key && !item.equipped);

const samePair = (a: AcPick, b: AcPick) => a.armor === b.armor && a.shield === b.shield;

/**
 * The rows of the table "AC by armor" and of the menu "Show AC for": the rows of the engine without the rows with a
 * removed armor or shield of a starting equipment pick (inventory.md "An item from a starting equipment pick").
 */
export const acTableRows = (entity: StrictEntity, built: Built2014): readonly AcRow[] =>
  (built["armor-class-with-armor"] ?? []).filter((row) => !isRemovedArmor(entity, row.armor) && !isRemovedArmor(entity, row.shield));

/**
 * The rows of the table that can be the worn pair: the rows of acTableRows without the rows with a stored magic armor
 * or shield whose flag is off. The rows are the same objects as the rows of acTableRows.
 */
export const wearableAcRows = (entity: StrictEntity, rows: readonly AcRow[]): readonly AcRow[] =>
  rows.filter((row) => !isUnflaggedMagic(entity, row.armor) && !isUnflaggedMagic(entity, row.shield));

/**
 * The worn pair (inventory.md "How the app reads a saved character"): worn-armor and wielded-shield, when one of them
 * is stored ("none" is no item); else the pair of orc-alchemy.play/ac-pick, when it names a row of the table "AC by
 * armor"; else the best pair, the first row with the best AC, as the Armor Class box shows it. The rows with a removed
 * armor or shield of a pick, or with a stored magic armor or shield whose flag is off, are left out before the choice.
 * A stored slot that names a stored magic armor or shield whose flag is off is empty.
 */
export function wornPair(entity: StrictEntity, built: Built2014): WornPair {
  const [armor, shield] = [hand(entity, "worn-armor"), hand(entity, "wielded-shield")];
  const slot = (key: string | null) => (key === "none" || isUnflaggedMagic(entity, key) ? null : key);
  if (armor !== null || shield !== null) return { armor: slot(armor), shield: slot(shield), from: "stored" };
  const rows = wearableAcRows(entity, acTableRows(entity, built));
  const pick = acPick(entity);
  if (pick !== null && rows.some((row) => samePair(row, pick))) return { ...pick, from: "ac-pick" };
  const best = Math.max(built["armor-class"], ...rows.map((row) => row.ac));
  const row = rows.find((r) => r.ac === best);
  return { armor: row?.armor ?? null, shield: row?.shield ?? null, from: "best" };
}

// The equipped state.

const isArmorList = (list: ItemList) => list === "armor" || list === "magic-armor";

/** The stored item of the list with the key, or undefined for an item that a starting equipment pick gives. */
const storedItem = (entity: StrictEntity, list: ItemList, key: string) => storedItems(entity, list).find((item) => item.key === key);

/**
 * True when the item is equipped. A weapon or a magic item, the magic armor and the magic shield too: its stored flag,
 * as the engine applies the effects of a magic item only while the flag is on; with no stored value (an item from a
 * starting equipment pick), its picked facts, and with none, equipped. An armor or a shield with no stored flag: it is
 * in the worn pair. A removed item of a pick and the items of Gear and Treasure, which have no equip control, are never
 * equipped.
 */
export function isEquipped(ctx: StateContext, list: ItemList, key: string, pair: AcPick = wornPair(ctx.entity, ctx.built)): boolean {
  if (list === "equipment" || list === "treasure" || isRemovedPick(ctx.entity, list, key)) return false;
  const item = storedItem(ctx.entity, list, key);
  if (list === "armor" || (list === "magic-armor" && !item)) return pair.armor === key || pair.shield === key;
  return item ? item.equipped : (itemFacts(ctx.entity, itemIdentity(list, key)).picked?.equipped ?? true);
}

/** The keys of the items of a list: the stored items, then the items that the starting equipment picks give, without the removed ones. */
const listKeys = (ctx: StateContext, list: ItemList) => [
  ...new Set([
    ...storedItems(ctx.entity, list).map((item) => item.key),
    ...pickedItems(ctx.built, ctx.entity, list).flatMap((item) => (isRemovedPick(ctx.entity, list, item.key) ? [] : [item.key])),
  ]),
];

/** The keys of the weapons and magic weapons in use: the Attacks table lists only these (inventory.md "Equipped"). */
export function weaponsInUse(ctx: StateContext): Set<string> {
  return new Set((["weapons", "magic-weapons"] as const).flatMap((list) => listKeys(ctx, list).filter((key) => isEquipped(ctx, list, key))));
}

// The attunement.

/** The attunement of the character: the attuned items, their count, and whether the count is over the limit. */
export interface Attunement {
  keys: string[];
  count: number;
  over: boolean;
}

/**
 * The attuned items: each magic item that needs attunement and is equipped, by its stored flag, also when
 * attuned-magic-items does not name it. The items that the stored list names come first, in its order.
 */
export function attunement(ctx: ItemsContext, pair: AcPick = wornPair(ctx.entity, ctx.built)): Attunement {
  const attuned = MAGIC_LISTS.flatMap((list) => listKeys(ctx, list).filter((key) => ctx.info(list, key).attunement && isEquipped(ctx, list, key, pair)));
  const listed = attunedItems(ctx.entity);
  const keys = [...new Set([...listed.filter((key) => attuned.includes(key)), ...attuned])];
  return { keys, count: keys.length, over: keys.length > ATTUNEMENT_LIMIT };
}

/** The text of the Attuned box: "4 / 3". */
export const attunedText = (count: number) => `${count} / ${ATTUNEMENT_LIMIT}`;

/** The mark of the Attuned box past the limit. */
export const OVER_THE_LIMIT = "Over the limit";

// The writes.

/** A change of the items: the new entity, and the item that an equip took off in place of the new one. */
export interface EquipChange {
  entity: StrictEntity;
  replaced: { list: ItemList; key: string } | null;
}

/** The toast of an armor or a shield swap: "Hide armor equipped in place of Leather armor." */
export const swapToast = (equippedName: string, replacedName: string) => `${equippedName} equipped in place of ${replacedName}.`;

/** The context with another entity. */
const withEntity = (ctx: ItemsContext, entity: StrictEntity): ItemsContext => ({ ...ctx, entity });

/** Writes attuned-magic-items from the flags, when it is not the same. */
function followFlags(e: Engine, ctx: ItemsContext, pair?: AcPick): StrictEntity {
  const { keys } = attunement(ctx, pair);
  const stored = attunedItems(ctx.entity);
  if (keys.length === stored.length && keys.every((key, i) => key === stored[i])) return ctx.entity;
  return e.setValue(ctx.entity, "attuned-magic-items", keys.map(tag));
}

/** Sets the stored flag of an item, when it is stored and the flag is not the same. */
function setFlag(entity: StrictEntity, list: ItemList, key: string, on: boolean) {
  const item = storedItem(entity, list, key);
  return item && item.equipped !== on ? setCarried(entity, list, key, on) : entity;
}

/** The list of an armor or a shield of the pair: magic-armor when the character has it there, else armor. */
const armorListOf = (ctx: ItemsContext, key: string): ItemList =>
  storedItem(ctx.entity, "magic-armor", key) || Object.hasOwn(ctx.built["magic-armor"] ?? {}, key) ? "magic-armor" : "armor";

/**
 * Equips a pair of armor and shield, as a pick in the menu "Show AC for" and the equip of an armor or a shield do:
 * writes worn-armor and wielded-shield ("none" for no item) and removes orc-alchemy.play/ac-pick. Each stored magic
 * armor and magic shield gets the flag of its equipped state, and the attunement list follows the flags. `replaced`
 * is the armor, or else the shield, that the pair takes off in place of another one.
 */
export function setWornPair(e: Engine, ctx: ItemsContext, pair: AcPick): EquipChange {
  const old = wornPair(ctx.entity, ctx.built);
  let entity = writeWornPair(e, withCustomIds(e, ctx.entity), pair);
  for (const item of storedItems(entity, "magic-armor")) entity = setFlag(entity, "magic-armor", item.key, item.key === pair.armor || item.key === pair.shield);
  entity = followFlags(e, withEntity(ctx, entity), pair);
  const swapped = (slot: "armor" | "shield") => old[slot] !== null && pair[slot] !== null && old[slot] !== pair[slot];
  const off = swapped("armor") ? old.armor : swapped("shield") ? old.shield : null;
  return { entity, replaced: off === null ? null : { list: armorListOf(ctx, off), key: off } };
}

/**
 * Equips or unequips an armor or a shield: it goes in or out of its slot of the worn pair (setWornPair). To unequip an
 * armor that is not in the pair does not change the pair; a magic armor flag that is on goes off.
 */
function equipArmor(e: Engine, ctx: ItemsContext, list: ItemList, key: string, on: boolean): EquipChange {
  const pair = wornPair(ctx.entity, ctx.built);
  const slot = ctx.info(list, key).shield ? "shield" : "armor";
  if (on || pair[slot] === key) return setWornPair(e, ctx, { armor: pair.armor, shield: pair.shield, [slot]: on ? key : null });
  const entity = setFlag(withCustomIds(e, ctx.entity), list, key, false);
  return { entity: followFlags(e, withEntity(ctx, entity), pair), replaced: null };
}

/**
 * Equips or unequips an item, as the control Equip. An armor or a shield changes the worn pair: one armor and one
 * shield at most, so to equip a second armor takes off the first, and `replaced` names it. A weapon or a magic item
 * sets its stored flag, or, with no stored value, its picked facts. An item that needs attunement attunes (setAttunedItem).
 * Gear and treasure do not change.
 */
export function setEquipped(e: Engine, ctx: ItemsContext, list: ItemList, key: string, on: boolean): EquipChange {
  if (MAGIC_LISTS.includes(list) && ctx.info(list, key).attunement) return setAttunedItem(e, ctx, list, key, on);
  if (isArmorList(list)) return equipArmor(e, ctx, list, key, on);
  let entity = withCustomIds(e, ctx.entity);
  if (list === "equipment" || list === "treasure") return { entity, replaced: null };
  if (storedItem(entity, list, key)) entity = setFlag(entity, list, key, on);
  else {
    // An item from a pick is equipped by default, so the facts hold only "not equipped".
    const picked = { ...itemFacts(entity, itemIdentity(list, key)).picked, equipped: on ? undefined : false };
    entity = changeItemFacts(e, entity, itemIdentity(list, key), { picked });
  }
  return { entity: followFlags(e, withEntity(ctx, entity)), replaced: null };
}

/**
 * Attunes or ends the attunement of an item, as the control Attune: sets or clears its stored flag, and the attunement
 * list follows the flags, thus it names the item or not. A magic armor or a magic shield goes in or out of the worn
 * pair. Attune always works, also past the limit (attunement gives `over`).
 */
export function setAttunedItem(e: Engine, ctx: ItemsContext, list: ItemList, key: string, on: boolean): EquipChange {
  if (isArmorList(list)) return equipArmor(e, ctx, list, key, on);
  const entity = setFlag(withCustomIds(e, ctx.entity), list, key, on);
  return { entity: followFlags(e, withEntity(ctx, entity)), replaced: null };
}

/** The name of an item by its list and key, as the toast names it. */
export type ItemNameOf = (list: ItemList, key: string) => string;

/** A change of the items with the text of its toast: the toast of an armor swap, or "" for none. */
export interface EquipResult extends EquipChange {
  status: string;
}

/** The text of the toast of a change: the item of `equipped` in place of the replaced one, or "" when no item was replaced. */
const statusOf = (change: EquipChange, equipped: { list: ItemList; key: string } | null, nameOf: ItemNameOf) =>
  change.replaced && equipped ? swapToast(nameOf(equipped.list, equipped.key), nameOf(change.replaced.list, change.replaced.key)) : "";

/**
 * The checkbox "Equipped" or "Attuned" of the item panel (inventory.md "Equip and Attune"): equips, unequips, attunes or
 * ends the attunement of the item (setEquipped). The toast is the toast of an armor swap, or none.
 */
export function equipItem(e: Engine, ctx: ItemsContext, list: ItemList, key: string, on: boolean, nameOf: ItemNameOf): EquipResult {
  const change = setEquipped(e, ctx, list, key, on);
  return { ...change, status: statusOf(change, { list, key }, nameOf) };
}

/**
 * A pick in the menu "Show AC for" (sheet-interactivity.md "The Show AC for menu"): equips the armor and the shield of
 * the row (setWornPair). The toast of an armor swap names the item of the pair in the slot of the replaced item.
 */
export function equipPair(e: Engine, ctx: ItemsContext, pair: AcPick, nameOf: ItemNameOf): EquipResult {
  const change = setWornPair(e, ctx, pair);
  const { replaced } = change;
  const key = replaced === null ? null : ctx.info(replaced.list, replaced.key).shield ? pair.shield : pair.armor;
  return { ...change, status: statusOf(change, key === null ? null : { list: armorListOf(ctx, key), key }, nameOf) };
}

/**
 * Removes an item that a starting equipment pick gives (inventory.md "An item from a starting equipment pick" and
 * "Remove an item"): the engine adds it on each build, so its facts are only picked.removed. The other facts, the notes
 * too, go with the item. A slot of the stored worn pair that names it gets "none" (withoutWorn). The spent count of the
 * item stays. Undo gives `facts` back to setItemFacts with `identity`.
 */
export function removePickedItem(e: Engine, entity: StrictEntity, list: ItemList, key: string): RemovedItem {
  const identity = itemIdentity(list, key);
  const facts = itemFacts(entity, identity);
  const next = isArmorList(list) ? withoutWorn(e, entity, key) : entity;
  return { entity: setItemFacts(e, next, identity, { picked: { removed: true } }), identity, facts };
}
