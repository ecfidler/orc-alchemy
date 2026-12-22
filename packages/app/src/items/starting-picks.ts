// The items of the starting equipment when a pick, the first class or the background changes (ORC-565,
// docs/design/character-builder.md "The starting equipment", docs/design/inventory.md "An item from a starting
// equipment pick"): the items that the character loses, the changes of the user that go with them, and the clean-up
// after the change. The mark "Removed" of a pick is in removed-mark.ts. Pure changes of the strict entity.
//
// * Nothing links an item to its pick, so the module compares the items before and after the change. An item that
//   another pick, the new pick or the inventory still gives is not lost: it keeps its changes.
// * The item of a pick loses its picked facts, its uses and Consumable by hand, and its spent uses. Its notes stay in the
//   record. A fixed starting item is a stored item with a starting flag: it goes with all its facts.
// * The build is slow for a new entity, so it is made only when the character has a change that can go.
import type { AcRow } from "../engine/ac-pick.ts";
import type { BuilderSelection } from "../engine/builder.ts";
import type { Built2014, Content, Engine, StrictEntity } from "../engine/engine.ts";
import { attunedItems, customItems, hand, setAttuned, storedItems, writeWornPair } from "../engine/equipment.ts";
import { type AcPick, acPick, setAcPick } from "../engine/play.ts";
import { itemName } from "../engine/sheet-content.ts";
import { capitalized, UNNAMED_ITEM } from "../engine/sheet-text.ts";
import { setSpentCounts, spentCounts } from "../engine/spent.ts";
import { acTableRows, wearableAcRows, wornPair } from "./equipped.ts";
import { allItemFacts, type ItemFacts, itemFacts, removeItemFacts, withoutPickFacts } from "./facts.ts";
import { CUSTOM_LISTS, customIdentity, ITEM_LISTS, type ItemList, itemIdentity, MAGIC_LISTS, parseIdentity } from "./identity.ts";
import { builtKeys, builtQuantity, isCoin } from "./inventory.ts";
import { itemConsumable, itemUses } from "./item-data.ts";
import { countOf, type ItemCount, itemCountId, optionViews, spentOf, unitOf } from "./item-uses.ts";

/** A character with the content that it builds against. */
export interface Character {
  engine: Engine;
  entity: StrictEntity;
  content: Content;
}

/** True for a selection of the starting equipment of a class or a background, also one that a pick opens. */
export const isStartingSelection = (selection: Pick<BuilderSelection, "tags">) => selection.tags.includes("starting-equipment");

export const builtOf = ({ engine, entity, content }: Character): Built2014 => engine.evaluate(entity, content).built;

/** The identities of the items of an engine list that the character has: stored, or from a pick, also one that the user removed. */
function heldItems(entity: StrictEntity, built: Built2014): Set<string> {
  return new Set(
    ITEM_LISTS.flatMap((list) => [...storedItems(entity, list).map((item) => item.key), ...builtKeys(built, list)].map((key) => itemIdentity(list, key))),
  );
}

// The changes of the user.

const REMOVED = "removed";
const EQUIPPED = "equipped";
const NOT_EQUIPPED = "not equipped";
const SET_BY_HAND = "interactivity set by hand";

const spentItem = /^item\/([^/]+\/[^/]+)/;

/** The identities of the items that have a change that a lost item takes with it. The notes alone are none. */
function changedIdentities(entity: StrictEntity): Set<string> {
  const pick = acPick(entity);
  const worn = [hand(entity, "worn-armor"), hand(entity, "wielded-shield"), pick?.armor, pick?.shield].filter((key) => key && key !== "none");
  return new Set([
    ...[...allItemFacts(entity)].flatMap(([identity, facts]) => (facts.picked || facts.uses || facts.consumable !== undefined ? [identity] : [])),
    ...[...spentCounts(entity).keys()].flatMap((id) => spentItem.exec(id)?.[1] ?? []),
    ...worn.flatMap((key) => [itemIdentity("armor", key!), itemIdentity("magic-armor", key!)]),
    ...attunedItems(entity).flatMap((key) => MAGIC_LISTS.map((list) => itemIdentity(list, key))),
  ]);
}

/** The spent uses of an item as text, for each unit: "2 charges spent". A consumable item shows no count, so it has none. */
function spentTexts(entity: StrictEntity, identity: string, facts: ItemFacts, quantity: number): string[] {
  const parts = parseIdentity(identity);
  if (parts === null) return [];
  const list = "list" in parts ? parts : null;
  if (list ? itemConsumable(list.list, list.key, { byHand: facts.consumable }) : facts.consumable) return [];
  const uses = list ? itemUses(list.list, list.key, { byHand: facts.uses }) : facts.uses;
  const spent = spentCounts(entity);
  const counts = [countOf(uses, quantity, spent, itemCountId(identity)), ...optionViews(uses, identity, quantity, spent).map((option) => option.count)];
  const byUnit = new Map<string, number>();
  for (const count of counts.filter((count): count is ItemCount => count !== undefined)) byUnit.set(count.unit, (byUnit.get(count.unit) ?? 0) + spentOf(count));
  return [...byUnit].flatMap(([unit, n]) => (n > 0 ? [`${n} ${n === 1 ? unitOf(unit).one : unitOf(unit).many} spent`] : []));
}

/**
 * True when the user put the armor or the shield on: the stored worn pair has it, and the pair that the app takes with
 * no stored pair, the best one, does not.
 */
function wornByHand({ engine: e, entity }: Character, built: Built2014, key: string): boolean {
  const has = (pair: AcPick) => pair.armor === key || pair.shield === key;
  if (!has(wornPair(entity, built))) return false;
  const none = setAcPick(e, e.setValue(e.setValue(entity, "worn-armor", null), "wielded-shield", null), null);
  return !has(wornPair(none, built));
}

/** The changes from the Inventory of an item of an engine list, as the question names them; none for an item with no change. */
function changesOf(character: Character, built: Built2014, list: ItemList, key: string): string[] {
  const { entity } = character;
  const identity = itemIdentity(list, key);
  const facts = itemFacts(entity, identity);
  const stored = storedItems(entity, list).find((item) => item.key === key);
  if (!stored && facts.picked?.removed) return [REMOVED];
  const given = builtQuantity(built, list, key) ?? stored?.quantity ?? 1;
  const quantity = facts.picked?.quantity ?? given;
  const flagged = list === "weapons" || MAGIC_LISTS.includes(list);
  const off = flagged && (stored ? !stored.equipped : facts.picked?.equipped === false);
  return [
    ...(quantity !== given ? [`quantity ${quantity}`] : []),
    ...(off ? [NOT_EQUIPPED] : []),
    ...((list === "armor" || list === "magic-armor") && wornByHand(character, built, key) ? [EQUIPPED] : []),
    ...(facts.uses !== undefined || facts.consumable !== undefined ? [SET_BY_HAND] : []),
    ...spentTexts(entity, identity, facts, quantity),
  ];
}

// The items that go.

/** An item that goes, with its changes that go: a row of the question ("Mace", "Quantity 2, not equipped"). */
export interface LostItem {
  identity: string;
  name: string;
  /** "" for an item with no change. */
  changes: string;
}

/** The change of a pick, as the clean-up needs it: the character before and after it, and what gives the items that stay. */
interface Change {
  before: Character;
  after: StrictEntity;
  /** The content that `after` builds against, when it is not that of `before`: the save of a custom copy changes it. */
  afterContent?: Content;
  /**
   * The character with the items that do not go, when it is not `after`: for a replaced class, the old character without
   * its picks, so that the same item of a pick of the old class is not taken for an item of the new one.
   */
  kept?: StrictEntity;
}

/** The character after the change; with `entity`, one that builds against the same content. */
const afterChange = ({ before, after, afterContent = before.content }: Change, entity = after): Character => ({
  engine: before.engine,
  entity,
  content: afterContent,
});

/** The identities with a change whose item the character loses. */
function lostIdentities(change: Change): string[] {
  const { before, after, kept = after } = change;
  const changed = changedIdentities(before.entity);
  if (changed.size === 0) return [];
  const held = heldItems(before.entity, builtOf(before));
  const lost = [...changed].filter((identity) => held.has(identity));
  if (lost.length === 0) return [];
  const stays = heldItems(kept, builtOf(afterChange(change, kept)));
  return lost.filter((identity) => !stays.has(identity));
}

/** The items of the picks that the change takes away, each with its changes. An item with no change is not in it. */
export function lostPickItems(change: Change): LostItem[] {
  const lost = lostIdentities(change);
  if (lost.length === 0) return [];
  const built = builtOf(change.before);
  return lost.flatMap((identity) => {
    const parts = parseIdentity(identity);
    if (parts === null || !("list" in parts)) return [];
    const changes = changesOf(change.before, built, parts.list, parts.key);
    return changes.length === 0 ? [] : [{ identity, name: itemName(parts.key), changes: capitalized(changes.join(", ")) }];
  });
}

/** A fixed starting item that goes with its class or background. */
export interface FixedItem {
  /** Null for a custom item that has no id yet: it has no facts. */
  identity: string | null;
  /** As the lists show it: "Shield", "Incense ×5", and "15 gp" for a coin. */
  name: string;
  /** True when it has a change from the Inventory, its notes too, which go with it. */
  changed: boolean;
}

const withQuantity = (name: string, quantity: number) => (quantity === 1 ? name : `${name} ×${quantity}`);

/**
 * The fixed starting items that the change takes away: the stored items with a starting flag, and the custom ones, that
 * the entity after the change does not have.
 */
export function lostFixedItems(before: Character, after: StrictEntity): FixedItem[] {
  const { entity } = before;
  let built: Built2014 | undefined;
  const items = ITEM_LISTS.flatMap((list) => {
    const left = new Set(storedItems(after, list).map((item) => item.key));
    return storedItems(entity, list)
      .filter((item) => item.starting && !left.has(item.key))
      .map(({ key, quantity }): FixedItem => {
        const identity = itemIdentity(list, key);
        built ??= builtOf(before);
        const coin = isCoin(list, key);
        return {
          identity,
          name: coin ? `${quantity} ${key}` : withQuantity(itemName(key), quantity),
          changed: itemFacts(entity, identity).notes !== undefined || changesOf(before, built, list, key).length > 0,
        };
      });
  });
  const custom = CUSTOM_LISTS.flatMap((list) => {
    // Two items can have one name, and an item of the old app has no id: count each element that stays.
    const left = customItems(after, list).map((item) => JSON.stringify(item));
    return customItems(entity, list).flatMap((item): FixedItem[] => {
      const at = left.indexOf(JSON.stringify(item));
      if (at >= 0) left.splice(at, 1);
      if (at >= 0 || !item.starting) return [];
      const identity = item.id === null ? null : customIdentity(item.id);
      const facts = identity === null ? {} : itemFacts(entity, identity);
      const changed = identity !== null && (Object.keys(facts).length > 0 || spentTexts(entity, identity, facts, item.quantity).length > 0);
      return [{ identity, name: withQuantity(item.name.trim() || UNNAMED_ITEM, item.quantity), changed }];
    });
  });
  return [...items, ...custom];
}

// The clean-up.

/** The entity without the spent counts of the items: the count of the item and of its options. */
function withoutSpent(e: Engine, entity: StrictEntity, identities: readonly string[]): StrictEntity {
  const spent = spentCounts(entity);
  const ids = identities.map(itemCountId);
  const kept = new Map([...spent].filter(([id]) => !ids.some((item) => id === item || id.startsWith(`${item}/`))));
  return kept.size === spent.size ? entity : setSpentCounts(e, entity, kept);
}

/**
 * The stored worn pair without the lost armor and shield: a name of an item that is gone would show no worn row, and
 * would equip the item when it comes back. A new armor or shield of the change takes the slot, as it does with no stored
 * pair; with none, the slot gets "none".
 */
function withoutLostWorn(character: Character, lost: ReadonlySet<string>, had: ReadonlySet<string>): StrictEntity {
  const { engine: e, entity } = character;
  const isLost = (key: string | null | undefined) => key != null && (lost.has(itemIdentity("armor", key)) || lost.has(itemIdentity("magic-armor", key)));
  const pick = acPick(entity);
  const next = isLost(pick?.armor) || isLost(pick?.shield) ? setAcPick(e, entity, null) : entity;
  const item = (key: string | null) => (key === "none" ? null : key);
  const pair: AcPick = { armor: item(hand(next, "worn-armor")), shield: item(hand(next, "wielded-shield")) };
  const slots = (["armor", "shield"] as const).filter((slot) => isLost(pair[slot]));
  if (slots.length === 0) return next;
  const built = builtOf({ ...character, entity: next });
  const rows = wearableAcRows(next, acTableRows(next, built));
  const isNew = (key: string | null) => key !== null && Object.hasOwn(built.armor ?? {}, key) && !had.has(itemIdentity("armor", key));
  for (const slot of slots) pair[slot] = null;
  for (const slot of slots) {
    const other = slot === "armor" ? "shield" : "armor";
    const fit = rows.filter((row) => isNew(row[slot]) && row[other] === pair[other]);
    pair[slot] = fit.reduce<AcRow | null>((best, row) => (best === null || row.ac > best.ac ? row : best), null)?.[slot] ?? null;
  }
  return writeWornPair(e, next, pair);
}

/**
 * The entity after the change without what the lost items leave: the picked facts, the uses and Consumable by hand and
 * the spent uses, also for an item that the question did not name, and each fact of the `fixed` items. A name of a lost
 * item goes out of the worn pair and the attunement. With nothing to clean, `after` itself.
 */
export function withoutLostItems(change: Change, fixed: readonly FixedItem[] = []): StrictEntity {
  const { before, after } = change;
  const { engine: e } = before;
  const picked = lostIdentities(change);
  const gone = fixed.flatMap(({ identity }) => identity ?? []);
  if (picked.length === 0 && gone.length === 0) return after;
  let next = after;
  const facts = allItemFacts(after);
  if (picked.some((identity) => facts.has(identity))) next = withoutPickFacts(e, next, picked);
  for (const identity of gone) if (facts.has(identity)) next = removeItemFacts(e, next, identity).entity;
  next = withoutSpent(e, next, [...picked, ...gone]);
  // An item that the new class gives too is still there, so its name in the worn pair stays.
  const changed = changedIdentities(after);
  if (![...picked, ...gone].some((identity) => changed.has(identity))) return next;
  const still = heldItems(after, builtOf(afterChange(change)));
  const lost = new Set([...picked, ...gone].filter((identity) => !still.has(identity)));
  for (const key of attunedItems(next)) if (MAGIC_LISTS.some((list) => lost.has(itemIdentity(list, key)))) next = setAttuned(e, next, key, false);
  return withoutLostWorn(afterChange(change, next), lost, heldItems(before.entity, builtOf(before)));
}
