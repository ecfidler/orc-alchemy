// Tests of the Inventory model (ORC-556, docs/design/inventory.md "The Inventory", "The order of the items" and "The
// count"): the rows, the groups of the list, the header values and the link rule, from a saved character.

import { expect, test } from "vitest";
import { loadSrd, makeIndex } from "../compendium/index.ts";
import { entryPath } from "../compendium/list.ts";
import { magicItem, subtypes } from "../compendium/test-magic-items.ts";
import {
  changed,
  fighter,
  fromStrict,
  inventoryFor,
  inventoryTestHooks,
  oldFighter,
  withCustomItem,
  withLeftOutWand,
  withItem as withListItem,
  withQuantity,
} from "../components/test-inventory.tsx";
import { characterOf, type SavedCharacter } from "../engine/character-2014.ts";
import { engine2014 } from "../engine/engine-2014.ts";
import { customItems } from "../engine/equipment.ts";
import { buildCharacter, withOldValues } from "../engine/test-characters.ts";
import { withSpent } from "../engine/test-play.ts";
import type { Rec } from "./homebrew-magic-items.ts";
import { type ItemList, itemIdentity } from "./identity.ts";
import { compendiumLink, countReading, countText, inventoryGroups, inventoryOf } from "./inventory.ts";
import { setItemNotes } from "./item-changes.ts";

inventoryTestHooks();

/** The character with `quantity` of an item in a stored list, out of use. */
function withItem(character: SavedCharacter, list: ItemList, key: string, quantity = 1) {
  const added = withListItem(character, list, key);
  return quantity === 1 ? added : withQuantity(added, itemIdentity(list, key), quantity);
}

test("the groups: Equipped first in the order of the box, then the types, with no empty group", () => {
  const groups = inventoryGroups(inventoryFor(fighter()).items);
  // The chain mail of the pick is not worn: it is in Armor.
  expect(groups.map((group) => group.heading)).toEqual(["Equipped", "Armor", "Gear"]);
  const equipped = groups[0].items.map((item) => item.identity);
  // Weapons, then armor and shield, then magic items; by name in each type.
  expect(equipped.indexOf("weapons/longsword")).toBeLessThan(equipped.indexOf("armor/plate"));
  expect(equipped.indexOf("armor/plate")).toBeLessThan(equipped.indexOf("other-magic-items/amulet-of-health"));
});

test("a pack of a starting pick shows its contents and not the pack (ORC-510); a pack that the user added has its row", () => {
  const gear = (character: SavedCharacter) => inventoryFor(character).items.flatMap((item) => (item.type === "gear" ? [item.identity] : []));
  expect(gear(fighter())).toContain("equipment/torch");
  expect(gear(fighter()).filter((identity) => identity.endsWith("-pack"))).toEqual([]);
  expect(gear(withItem(fighter(), "equipment", "explorers-pack"))).toContain("equipment/explorers-pack");
});

test("a Longsword that is equipped is in Equipped, a Dagger that is not is in Weapons", () => {
  const entity = withItem(fighter(), "weapons", "dagger", 2);
  const groups = inventoryGroups(inventoryFor(entity).items);
  const group = (identity: string) => groups.find((g) => g.items.some((item) => item.identity === identity))?.heading;
  expect(group("weapons/longsword")).toBe("Equipped");
  expect(group("weapons/dagger")).toBe("Weapons");
  expect(groups.find((g) => g.heading === "Weapons")?.items[0]).toMatchObject({ name: "Dagger", quantity: 2 });
});

test("the search keeps the items whose name has the text, in their groups", () => {
  const entity = withItem(fighter(), "weapons", "dagger", 2);
  const groups = inventoryGroups(inventoryFor(entity).items, "dag");
  expect(groups.map((g) => [g.heading, g.items.map((item) => item.name)])).toEqual([["Weapons", ["Dagger"]]]);
  expect(inventoryGroups(inventoryFor(entity).items, "zzz")).toEqual([]);
});

test("the coins are the five counts, not rows, and a gem stays a row of Treasure; the total counts the coins one time (ORC-564)", () => {
  const inv = inventoryFor(withItem(fighter(), "treasure", "gem-50-gp"));
  expect(inv.coins).toEqual({ cp: 0, sp: 0, ep: 0, gp: 15, pp: 0 });
  expect(inv.items.filter((item) => item.type === "treasure").map((item) => item.identity)).toEqual(["treasure/gem-50-gp"]);
  expect(inv.gold).toBe(15);
  // Strength 20, Medium: 300 lb.
  expect(inv.weight.capacity).toBe(300);
  expect(inv.weight.mark).toBeNull();
  const items = inv.items.reduce((sum, item) => sum + (item.weight ?? 0) * item.quantity, 0);
  expect(inv.weight.total).toBeCloseTo(items + 15 / 50, 2);
  expect(inv.weight).toMatchObject({ coins: 0.3, reason: "Strength 20 × 15 lb." });
  expect(inv.weight.items).toBeCloseTo(items, 2);
});

test("a key in two lists has the weight of its own list (ORC-564)", () => {
  // The Potion of Healing is gear, with a weight, and a magic item, with none.
  const entity = withItem(withItem(fighter(), "equipment", "potion-of-healing"), "other-magic-items", "potion-of-healing");
  const { items } = inventoryFor(entity);
  const weights = ["equipment", "other-magic-items"].map((list) => items.find((item) => item.identity === `${list}/potion-of-healing`)?.weight);
  expect(weights).toEqual([0.5, undefined]);
});

test("given a Dice set, which has no weight, the row has no weight and the total does not change", () => {
  const before = inventoryFor(fighter()).weight.total;
  const inv = inventoryFor(withItem(fighter(), "equipment", "dice-set"));
  expect(inv.items.find((item) => item.identity === "equipment/dice-set")?.weight).toBeUndefined();
  expect(inv.weight.total).toBe(before);
});

test("with no size choice stored, the size of the race applies", () => {
  // Strength 15: 225 lb. for Medium, and twice that for a Large race.
  const giant = { "~:key": "~:giantkin", "~:name": "Giantkin", "~:size": "~:large", "~:speed": 30, "~:option-pack": "Test" };
  const content = { homebrew: { Test: { "~:orcpub.dnd.e5/races": { "~:giantkin": giant } } } };
  expect(inventoryOf(characterOf(buildCharacter([], [[["race"], "giantkin"]], undefined, content), content), content).weight.capacity).toBe(450);
  expect(inventoryFor(buildCharacter([])).weight.capacity).toBe(225);
});

test("a homebrew magic weapon or armor has the weight of its base item", () => {
  const magicItems: Rec[] = [
    magicItem("Frost Fang", "weapon", subtypes("longsword")),
    magicItem("Twin Edge", "weapon", subtypes("longsword", "greataxe")),
    magicItem("Emberplate", "armor", subtypes("chain-mail", "plate")),
    magicItem("Frost Shield", "armor", subtypes("shield")),
  ];
  const content = { homebrew: undefined, magicItems };
  let entity = fighter();
  for (const [list, key] of [
    ["magic-weapons", "frost-fang"],
    ["magic-weapons", "twin-edge-greataxe"],
    ["magic-armor", "emberplate-chain-mail"],
    ["magic-armor", "frost-shield"],
  ]) {
    entity = withListItem(entity, list, key, true, content);
  }
  const { items } = inventoryFor(entity, magicItems);
  const row = (identity: string) => items.find((item) => item.identity === identity);
  expect(row("magic-weapons/frost-fang")).toMatchObject({ name: "Frost Fang", homebrew: true, leftOut: false, weight: 3 });
  expect(row("magic-weapons/twin-edge-greataxe")).toMatchObject({ name: "Twin Edge, Greataxe", homebrew: true, weight: 7 });
  // The link opens the homebrew entry, which is that of the item and not of the base item (ORC-567).
  expect(row("magic-weapons/twin-edge-greataxe")?.link).toEqual({
    to: "/compendium/magic-items/homebrew/twin-edge",
    text: 'Open "Twin Edge" in the Compendium',
  });
  expect(row("magic-weapons/frost-fang")?.link).toEqual({ to: "/compendium/magic-items/homebrew/frost-fang", text: "Open in the Compendium" });
  expect(row("magic-armor/emberplate-chain-mail")).toMatchObject({ name: "Emberplate, Chain mail", homebrew: true, leftOut: false, weight: 55 });
  // The Shield has its weight from the item data.
  expect(row("magic-armor/frost-shield")).toMatchObject({ name: "Frost Shield", homebrew: true, leftOut: false, weight: 6 });
});

test("the Attuned count, and the tag Attuned on the attuned item only", () => {
  const inv = inventoryFor(fighter());
  expect(inv.attunement).toMatchObject({ count: 1, over: false });
  expect(inv.items.filter((item) => item.attuned).map((item) => item.identity)).toEqual(["other-magic-items/amulet-of-health"]);
});

test("the checkbox of the panel: Equipped for a weapon, an armor, a shield and a magic item, Attuned for an item that needs attunement, none for gear, treasure and a custom item (ORC-557)", () => {
  const held = withItem(withItem(fighter(), "weapons", "dagger"), "other-magic-items", "wand-of-web");
  const more = withItem(withItem(held, "treasure", "gem-50-gp"), "other-magic-items", "bag-of-holding");
  const { character: entity } = withCustomItem(more, { name: "New Custom Item", type: "gear", quantity: 1 });
  const controls = Object.fromEntries(inventoryFor(entity).items.map((item) => [item.identity.startsWith("custom/") ? "custom" : item.identity, item.control]));
  expect(controls).toMatchObject({
    "weapons/dagger": "Equipped",
    "weapons/longsword": "Equipped",
    "armor/plate": "Equipped",
    "armor/shield": "Equipped",
    "magic-weapons/longsword-1": "Equipped",
    "other-magic-items/bag-of-holding": "Equipped",
    "other-magic-items/amulet-of-health": "Attuned",
    "other-magic-items/wand-of-web": "Attuned",
    "treasure/gem-50-gp": null,
    custom: null,
  });
  expect(
    inventoryFor(entity)
      .items.filter((item) => item.type === "gear" || item.type === "treasure")
      .every((item) => item.control === null),
  ).toBe(true);
});

test("the count of a row: the amount times the quantity, less the spent uses; it reads in words", () => {
  const wands = withItem(fighter(), "other-magic-items", "wand-of-magic-missiles", 2);
  const entity = withSpent(wands, ["item/other-magic-items/wand-of-magic-missiles", 4]);
  const wand = inventoryFor(entity).items.find((item) => item.identity === "other-magic-items/wand-of-magic-missiles");
  expect(wand?.count).toMatchObject({ left: 10, count: 14, unit: "charge" });
  expect(countText(wand!.count!)).toBe("10 / 14");
  expect(countReading(wand!.count!)).toBe("10 of 14 charges left");
  expect(wand?.count?.comesBack).toMatch(/^Dawn/);
});

test("a stored magic item that the content does not have is left out: no equip, no uses, no link", () => {
  // As a saved character keeps a homebrew wand after the user turned its pack off.
  const entity = withLeftOutWand(fighter());
  const { items } = inventoryFor(entity);
  const wand = items.find((item) => item.identity === "other-magic-items/wand-of-embers");
  expect(wand).toMatchObject({ leftOut: true, equipped: false, attuned: false, control: null, homebrew: true, type: "magic-item" });
  expect(wand?.count).toBeUndefined();
  expect(wand?.link).toBeUndefined();
  expect(inventoryGroups(items).find((g) => g.items.includes(wand!))?.heading).toBe("Magic items");
});

test("a custom item: its type, its facts and its notes", () => {
  const fields = { name: "New Custom Item", type: "gear", quantity: 1, weight: 0.5, notes: "From the shrine." } as const;
  const { character, identity } = withCustomItem(fighter(), fields);
  const custom = inventoryFor(character).items.find((item) => item.identity === identity);
  expect(custom).toMatchObject({ type: "gear", weight: 0.5, notes: "From the shrine." });
  expect(custom?.view).toEqual({ custom: "gear", facts: { weight: 0.5, notes: "From the shrine." } });
});

test("two custom items with the same stored id have two identities: the copy has its planned id, which its first write gives it", () => {
  const element = { "~:orcpub.dnd.e5.character.equipment/name": "Shrine water", "~:orc-alchemy.items/id": "k3f9x2ab" };
  let entity = fromStrict(withOldValues(oldFighter(), { "orcpub.dnd.e5.character/custom-equipment": [element, element] }));
  const identities = inventoryFor(entity)
    .items.filter((item) => item.identity.startsWith("custom/"))
    .map((item) => item.identity);
  expect(identities).toHaveLength(2);
  expect(identities[0]).toBe("custom/k3f9x2ab");
  expect(identities[1]).not.toBe(identities[0]);
  // A write of the copy gives it the planned id: its row keeps its identity and gets the notes; the first has none.
  entity = changed(entity, (now) => setItemNotes(now, identities[1]!, "The second flask."));
  expect(customItems(entity.entity).map((item) => `custom/${item.id}`)).toEqual(identities);
  const rows = inventoryFor(entity).items.filter((item) => item.identity.startsWith("custom/"));
  expect(rows.map((item) => [item.identity, item.notes])).toEqual([
    [identities[0], undefined],
    [identities[1], "The second flask."],
  ]);
});

test("the link of an SRD magic item opens its entry in the Compendium, for each engine option of each name (ORC-567)", async () => {
  const index = makeIndex(await loadSrd(), undefined);
  const paths = new Set(index.items("magic-items").map(entryPath));
  const reached = new Set<string>();
  const { contentFor2014, listRecords, magicItemFamily } = engine2014();
  for (const { key, record } of listRecords("magicItems")) {
    const entry = magicItemFamily(contentFor2014(), record).name;
    const link = compendiumLink(record.list, key, record.name, entry === record.name ? undefined : entry);
    if (link === undefined) continue;
    expect(paths, link.to).toContain(link.to);
    reached.add(link.to);
  }
  // Each entry has a link, and only the names outside SRD 5.1 have none.
  expect(reached.size).toBe(327);
});

test("the link: the name of the entry when it is not the name of the item, and none for treasure and for an item outside SRD 5.1", () => {
  expect(compendiumLink("weapons", "longsword", "Longsword")).toEqual({ to: "/compendium/weapons/srd/longsword", text: "Open in the Compendium" });
  expect(compendiumLink("magic-weapons", "longsword-1", "Longsword +1", "Weapon, +1")).toEqual({
    to: "/compendium/magic-items/srd/weapon-1",
    text: 'Open "Weapon, +1" in the Compendium',
  });
  expect(compendiumLink("equipment", "torch", "Torch")?.to).toBe("/compendium/gear/srd/torch");
  // An item outside SRD 5.1 has no entry (ORC-566), also a magic item by the key of its name.
  expect(compendiumLink("equipment", "purse", "Purse")).toBeUndefined();
  expect(compendiumLink("armor", "spiked-armor", "Spiked Armor")).toBeUndefined();
  expect(compendiumLink("magic-weapons", "weapon-of-warning-club", "Weapon of Warning, Club", "Weapon of Warning")).toBeUndefined();
  expect(compendiumLink("treasure", "moonstone", "Moonstone")).toBeUndefined();
});
