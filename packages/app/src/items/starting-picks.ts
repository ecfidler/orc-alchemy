// The items of the starting equipment when a pick, the first class or the background changes (ORC-565,
// docs/design/character-builder.md "The starting equipment", docs/design/inventory.md "An item from a starting
// equipment pick"): the items that the character loses, the changes of the user that go with them, and the clean-up
// after the change. The mark "Removed" of a pick is in removed-mark.ts. Pure changes of a character.
//
// * Nothing links an item to its pick, so the module compares the items before and after the change. An item that
//   another pick, the new pick or the inventory still gives is not lost: it keeps its changes.
// * The item of a pick loses its picked facts, its uses and Consumable by hand, and its spent uses. Its notes stay in the
//   record. A fixed starting item is a stored item with a starting mark: the engine takes it away with all its facts.
// * A build takes time, so it is made only when the character has a change that can go.
import type { BuilderSelection } from "../engine/builder.ts";
import { type CharacterBuild, evaluationOf, type UnbuiltCharacter } from "../engine/character-2014.ts";
import type { Content } from "../engine/engine.ts";
import { type Entity2014, engine2014 } from "../engine/engine-2014.ts";
import { customItems, storedItem, storedItems } from "../engine/equipment.ts";
import type { AcPick } from "../engine/play.ts";
import { sameJson } from "../engine/same-json.ts";
import { itemNameOf } from "../engine/sheet-records.ts";
import { capitalized, UNNAMED_ITEM } from "../engine/sheet-text.ts";
import { shownUses } from "./facts.ts";
import { ITEM_LISTS, type ItemList, itemIdentity, MAGIC_LISTS } from "./identity.ts";
import { countOf, type ItemCount, itemCountId, optionViews, spentOf, unitOf } from "./item-uses.ts";

/** A character with the content that it builds against (characterContent). */
export interface Character extends UnbuiltCharacter {
  content?: Content;
}

/** True for a selection of the starting equipment of a class or a background, also one that a pick opens. */
export const isStartingSelection = (selection: Pick<BuilderSelection, "tags">) => selection.tags.includes("starting-equipment");

const buildOf = ({ entity, content }: Character): CharacterBuild => evaluationOf(entity, content);

/** The facts of each item, by identity. */
export const allItemFacts = ({ values = {} }: Entity2014) => engine2014().readItemValues(values).facts;

/** The character without what the user changed of the items of the picks: its build has each item that a pick gives. */
function withoutPickedFacts(character: Character): Character {
  const facts = Object.entries(allItemFacts(character.entity));
  if (!facts.some(([, { picked }]) => picked)) return character;
  const { changeItemFacts } = engine2014();
  return { ...character, entity: facts.reduce((entity, [identity]) => changeItemFacts(entity, identity, { picked: undefined }), character.entity) };
}

/** The items that the character has, stored or from a pick, also one that the user removed: the quantity by identity. */
function heldItems(character: Character): ReadonlyMap<string, number> {
  const { inventory } = buildOf(withoutPickedFacts(character)).built;
  return new Map([
    // The build has no row for an item that no content has.
    ...ITEM_LISTS.flatMap((list) => storedItems(character.entity, list).map(({ key, quantity }) => [itemIdentity(list, key), quantity] as const)),
    ...inventory.map(({ identity = "", quantity }) => [identity, quantity] as const),
  ]);
}

// The changes of the user.

const REMOVED = "removed";
const EQUIPPED = "equipped";
const NOT_EQUIPPED = "not equipped";
const SET_BY_HAND = "interactivity set by hand";

const spentItem = /^item\/([^/]+\/[^/]+)/;
const spentOfCharacter = ({ play }: Character) => play?.spent ?? {};

/** The identities of the items that have a change that a lost item takes with it. The notes alone are none. */
function changedIdentities(character: Character): Set<string> {
  const { wornArmor, wieldedShield, acPick, attunedItems = [] } = character.entity.values ?? {};
  const worn = [wornArmor, wieldedShield, acPick?.armor, acPick?.shield].filter((key) => key != null);
  return new Set([
    ...Object.entries(allItemFacts(character.entity)).flatMap(([identity, { picked, uses, consumable }]) =>
      picked || uses || consumable !== undefined ? [identity] : [],
    ),
    ...Object.keys(spentOfCharacter(character)).flatMap((id) => spentItem.exec(id)?.[1] ?? []),
    ...worn.flatMap((key) => [itemIdentity("armor", key), itemIdentity("magic-armor", key)]),
    ...attunedItems.flatMap((key) => MAGIC_LISTS.map((list) => itemIdentity(list, key))),
  ]);
}

/** The spent uses of an item as text, for each unit: "2 charges spent". A consumable item shows no count, so it has none. */
function spentTexts(character: Character, identity: string, quantity: number): string[] {
  const entry = buildOf(character).built.itemUses.find(({ id }) => id === itemCountId(identity));
  if (!entry?.uses || entry.consumed) return [];
  const uses = shownUses(entry.uses);
  const spent = spentOfCharacter(character);
  const counts = [countOf(uses, quantity, spent, itemCountId(identity)), ...optionViews(uses, identity, quantity, spent).map((option) => option.count)];
  const byUnit = new Map<string, number>();
  for (const count of counts.filter((count): count is ItemCount => count !== undefined)) byUnit.set(count.unit, (byUnit.get(count.unit) ?? 0) + spentOf(count));
  return [...byUnit].flatMap(([unit, n]) => (n > 0 ? [`${n} ${n === 1 ? unitOf(unit).one : unitOf(unit).many} spent`] : []));
}

/**
 * True when the user put the armor or the shield on: the worn pair has it, and the pair of a character with no stored
 * pair, the best one, does not.
 */
function wornByHand(character: Character, key: string): boolean {
  const isWorn = ({ built: { wornArmor, shield } }: CharacterBuild) => wornArmor === key || shield === key;
  if (!isWorn(buildOf(character))) return false;
  const { wornArmor: _armor, wieldedShield: _shield, acPick: _pick, ...values } = character.entity.values ?? {};
  return !isWorn(buildOf({ ...character, entity: { ...character.entity, values } }));
}

/** The changes from the Inventory of an item of a list, as the question names them; none for an item with no change. */
function changesOf(character: Character, held: ReadonlyMap<string, number>, list: ItemList, key: string): string[] {
  const { entity } = character;
  const identity = itemIdentity(list, key);
  const { picked, uses, consumable } = engine2014().itemFactsOf(entity, identity);
  const stored = storedItem(entity, list, key);
  if (!stored && picked?.removed) return [REMOVED];
  const given = held.get(identity) ?? 1;
  const quantity = picked?.quantity ?? given;
  const flagged = list === "weapons" || MAGIC_LISTS.includes(list);
  const off = flagged && (stored ? !stored.equipped : picked?.equipped === false);
  return [
    ...(quantity !== given ? [`quantity ${quantity}`] : []),
    ...(off ? [NOT_EQUIPPED] : []),
    ...((list === "armor" || list === "magic-armor") && wornByHand(character, key) ? [EQUIPPED] : []),
    ...(uses !== undefined || consumable !== undefined ? [SET_BY_HAND] : []),
    ...spentTexts(character, identity, quantity),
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
  after: Entity2014;
  /** The content that `after` builds against, when it is not that of `before`: the save of a custom copy changes it. */
  afterContent?: Content;
  /**
   * The character with the items that do not go, when it is not `after`: for a replaced class, the old character without
   * its picks, so that the same item of a pick of the old class is not taken for an item of the new one.
   */
  kept?: Entity2014;
}

/** The character after the change; with `entity`, one that builds against the same content. */
const afterChange = ({ before, after, afterContent = before.content }: Change, entity = after): Character => ({ entity, content: afterContent });

/** The identities with a change whose item the character loses. */
function lostIdentities(change: Change): string[] {
  const { before, after, kept = after } = change;
  const changed = changedIdentities(before);
  if (changed.size === 0) return [];
  const held = heldItems(before);
  const lost = [...changed].filter((identity) => held.has(identity));
  if (lost.length === 0) return [];
  const stays = heldItems(afterChange(change, kept));
  return lost.filter((identity) => !stays.has(identity));
}

/** The items of the picks that the change takes away, each with its changes. An item with no change is not in it. */
export function lostPickItems(change: Change): LostItem[] {
  const lost = lostIdentities(change);
  if (lost.length === 0) return [];
  const { before } = change;
  const held = heldItems(before);
  return lost.flatMap((identity) => {
    const item = engine2014().parseItemIdentity(identity);
    if (item === null || !("list" in item)) return [];
    const changes = changesOf(before, held, item.list, item.key);
    return changes.length === 0 ? [] : [{ identity, name: itemNameOf(buildOf(before), item.key), changes: capitalized(changes.join(", ")) }];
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

/** The fixed starting items that the change takes away: the items with a starting mark, and the custom ones, that the entity after the change does not have. */
export function lostFixedItems(before: Character, after: Entity2014): FixedItem[] {
  const { entity } = before;
  const { itemFactsOf } = engine2014();
  const items = ITEM_LISTS.flatMap((list) => {
    const left = new Set(storedItems(after, list).map((item) => item.key));
    return storedItems(entity, list)
      .filter((item) => item.starting && !left.has(item.key))
      .map(({ key, quantity }): FixedItem => {
        const identity = itemIdentity(list, key);
        const build = buildOf(before);
        const isCoin = list === "treasure" && Object.hasOwn(build.built.coins, key);
        return {
          identity,
          name: isCoin ? `${quantity} ${key}` : withQuantity(itemNameOf(build, key), quantity),
          changed: itemFactsOf(entity, identity).notes !== undefined || changesOf(before, heldItems(before), list, key).length > 0,
        };
      });
  });
  // Two items can have one name and no id: count each one that stays.
  const left = [...customItems(after)];
  const custom = customItems(entity).flatMap((item): FixedItem[] => {
    const at = left.findIndex((other) => sameJson(other, item));
    if (at >= 0) left.splice(at, 1);
    if (at >= 0 || !item.starting) return [];
    const identity = item.id ? `custom/${item.id}` : null;
    const changed = identity !== null && (Object.keys(itemFactsOf(entity, identity)).length > 0 || spentTexts(before, identity, item.quantity).length > 0);
    return [{ identity, name: withQuantity(item.name.trim() || UNNAMED_ITEM, item.quantity), changed }];
  });
  return [...items, ...custom];
}

// The clean-up.

/** The play state without the spent counts of the items: the count of the item and of its options. */
function withoutSpent(play: Character["play"], identities: readonly string[]): Character["play"] {
  if (play === undefined) return undefined;
  const ids = identities.map(itemCountId);
  const spent = Object.entries(play.spent);
  const kept = spent.filter(([id]) => !ids.some((item) => id === item || id.startsWith(`${item}/`)));
  return kept.length === spent.length ? play : { ...play, spent: Object.fromEntries(kept) };
}

/**
 * The worn pair after the lost armor and shield: a name of an item that is gone would show no worn row, and would equip
 * the item when it comes back. A new armor or shield of the change takes the slot, as it does with no stored pair; with
 * none, the slot is empty.
 */
function withoutLostWorn(before: Character, character: Character, lost: ReadonlySet<string>): Entity2014 {
  const { entity } = character;
  const { wornArmor, wieldedShield } = before.entity.values ?? {};
  const isLost = (key: string | null | undefined) => key != null && (lost.has(itemIdentity("armor", key)) || lost.has(itemIdentity("magic-armor", key)));
  const slots = [...(isLost(wornArmor) ? (["armor"] as const) : []), ...(isLost(wieldedShield) ? (["shield"] as const) : [])];
  if (slots.length === 0) return entity;
  const { built } = buildOf(character);
  const had = heldItems(before);
  const isNew = (key: string | null) =>
    key !== null && !had.has(itemIdentity("armor", key)) && built.inventory.some((row) => row.identity === itemIdentity("armor", key));
  const stored = (key: string | null | undefined) => (isLost(key) ? null : (key ?? null));
  const pair: AcPick = { armor: stored(entity.values?.wornArmor), shield: stored(entity.values?.wieldedShield) };
  for (const slot of slots) {
    const other = slot === "armor" ? "shield" : "armor";
    const fit = built.armorClassOptions.filter((row) => isNew(row[slot]) && row[other] === pair[other]);
    pair[slot] = fit.reduce<(typeof fit)[number] | null>((best, row) => (best === null || row.ac > best.ac ? row : best), null)?.[slot] ?? null;
  }
  return engine2014().setWornPair(entity, pair);
}

/**
 * The character after the change without what the lost items leave: the picked facts, the uses and Consumable by hand and
 * the spent uses, also for an item that the question did not name, and the spent uses of the `fixed` items. A name of a
 * lost item goes out of the worn pair and the attunement. The caller writes the entity and the play state together.
 */
export function withoutLostItems(change: Change, fixed: readonly FixedItem[] = []): UnbuiltCharacter {
  const { before, after } = change;
  const picked = lostIdentities(change);
  const gone = [...picked, ...fixed.flatMap(({ identity }) => identity ?? [])];
  const play = withoutSpent(before.play, gone);
  const result = (entity: Entity2014): UnbuiltCharacter => ({ entity, ...(play && { play }) });
  const changed = changedIdentities(before);
  if (picked.length === 0 && !gone.some((identity) => changed.has(identity))) return result(after);
  // An item that the new class gives too is still there, so its name in the worn pair stays.
  const still = heldItems(afterChange(change));
  const { changeItemFacts, forgetLostItems } = engine2014();
  const cleaned = picked
    .filter((identity) => still.has(identity) && allItemFacts(after)[identity])
    .reduce((entity, identity) => changeItemFacts(entity, identity, { picked: undefined, uses: undefined, consumable: undefined }), after);
  const lost = gone.filter((identity) => !still.has(identity));
  return result(withoutLostWorn(before, afterChange(change, forgetLostItems(cleaned, lost)), new Set(lost)));
}
