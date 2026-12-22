// Tests of the Inventory model (ORC-556, docs/design/inventory.md "The Inventory", "The order of the items" and "The
// count"): the rows, the groups of the list, the header values and the link rule, from a saved character.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, expect, test } from "vitest";
import { loadSrd, makeIndex } from "../compendium/index.ts";
import { entryPath } from "../compendium/list.ts";
import { magicItem, subtypes } from "../compendium/test-magic-items.ts";
import { engine, loadEngine, type StrictEntity } from "../engine/engine.ts";
import { addNamedCustomItem, itemWeights, setCarried, setStoredQuantity } from "../engine/equipment.ts";
import { loadSheetContent } from "../engine/sheet-content.ts";
import { keyToName } from "../engine/sheet-text.ts";
import { setSpentCounts } from "../engine/spent.ts";
import { srdList } from "../engine/srd-lists.ts";
import { loadWeightRules, type WeightRules } from "../engine/weight-rules.ts";
import { type ItemInfoOf, itemInfoOf } from "./equipped.ts";
import { changeItemFacts, customElements, customIdOf } from "./facts.ts";
import type { ItemList } from "./identity.ts";
import { compendiumLink, countReading, countText, type InventoryData, inventoryGroups, inventoryOf } from "./inventory.ts";
import { setItemNotes } from "./item-changes.ts";
import { loadItemData } from "./item-data.ts";
import { magicItemBaseName, magicItemList, type Rec } from "./item-lines.ts";

let info: ItemInfoOf;
let engineWeights: Map<string, number>;
let rules: WeightRules;
beforeAll(async () => {
  rules = await loadWeightRules();
  await loadEngine();
  await loadItemData();
  info = itemInfoOf(await srdList("armor"), await srdList("magic-items"));
  engineWeights = await itemWeights();
});

const readJson = (file: string) => JSON.parse(readFileSync(join(import.meta.dirname, "../../../../fixtures/characters", file), "utf8"));
/** fighter-20: plate and a shield worn, a +1 longsword, an attuned Amulet of Health; a longsword, a handaxe and chain mail from the picks. */
const fighter = (): StrictEntity => readJson("fighter-20.strict.json");
const data = (): InventoryData => ({ info, itemName: keyToName, engineWeights, rules });
const inventory = (entity: StrictEntity, extra: Partial<InventoryData> = {}) => inventoryOf(entity, engine().evaluate(entity).built, { ...data(), ...extra });

/** Adds an item to a stored list, as the Equipment step does. */
function withItem(entity: StrictEntity, list: ItemList, key: string, quantity = 1) {
  const e = engine();
  // The engine adds an item as equipped; the user takes it out of use.
  const added = setCarried(e.addInventoryItem(entity, list, key) as StrictEntity, list, key, false);
  return quantity === 1 ? added : setStoredQuantity(added, list, key, quantity);
}

test("the groups: Equipped first in the order of the box, then the types, with no empty group", () => {
  const groups = inventoryGroups(inventory(fighter()).items);
  // The chain mail of the pick is not worn: it is in Armor.
  expect(groups.map((group) => group.heading)).toEqual(["Equipped", "Armor", "Gear"]);
  const equipped = groups[0].items.map((item) => item.identity);
  // Weapons, then armor and shield, then magic items; by name in each type.
  expect(equipped.indexOf("weapons/longsword")).toBeLessThan(equipped.indexOf("armor/plate"));
  expect(equipped.indexOf("armor/plate")).toBeLessThan(equipped.indexOf("other-magic-items/amulet-of-health"));
});

test("a Longsword that is equipped is in Equipped, a Dagger that is not is in Weapons", () => {
  const entity = withItem(fighter(), "weapons", "dagger", 2);
  const groups = inventoryGroups(inventory(entity).items);
  const group = (identity: string) => groups.find((g) => g.items.some((item) => item.identity === identity))?.heading;
  expect(group("weapons/longsword")).toBe("Equipped");
  expect(group("weapons/dagger")).toBe("Weapons");
  expect(groups.find((g) => g.heading === "Weapons")?.items[0]).toMatchObject({ name: "Dagger", quantity: 2 });
});

test("the search keeps the items whose name has the text, in their groups", () => {
  const entity = withItem(fighter(), "weapons", "dagger", 2);
  const groups = inventoryGroups(inventory(entity).items, "dag");
  expect(groups.map((g) => [g.heading, g.items.map((item) => item.name)])).toEqual([["Weapons", ["Dagger"]]]);
  expect(inventoryGroups(inventory(entity).items, "zzz")).toEqual([]);
});

test("the coins are the five counts, not rows, and a gem stays a row of Treasure; the total counts the coins one time (ORC-564)", () => {
  const inv = inventory(withItem(fighter(), "treasure", "gem-50-gp"));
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
  const weights = (extra: Partial<InventoryData>) => {
    const { items } = inventory(entity, extra);
    return ["equipment", "other-magic-items"].map((list) => items.find((item) => item.identity === `${list}/potion-of-healing`)?.weight);
  };
  expect(weights({})).toEqual([0.5, undefined]);
  expect(weights({ engineWeights: new Map([["other-magic-items/potion-of-healing", 7]]) })).toEqual([0.5, 7]);
});

test("given a Dice set, which has no weight, the row has no weight and the total does not change", () => {
  const before = inventory(fighter()).weight.total;
  const inv = inventory(withItem(fighter(), "equipment", "dice-set"));
  expect(inv.items.find((item) => item.identity === "equipment/dice-set")?.weight).toBeUndefined();
  expect(inv.weight.total).toBe(before);
});

test("with no size choice stored, the size of the race applies", () => {
  // fighter-20 is a human, Strength 20.
  expect(inventory(fighter(), { raceSize: (race) => (race === "human" ? "large" : undefined) }).weight.capacity).toBe(600);
  expect(inventory(fighter(), { raceSize: () => undefined }).weight.capacity).toBe(300);
});

test("a homebrew magic weapon or armor has the weight of its base item", async () => {
  const magicItems: Rec[] = [
    magicItem("Frost Fang", "weapon", subtypes("longsword")),
    magicItem("Twin Edge", "weapon", subtypes("longsword", "greataxe")),
    magicItem("Emberplate", "armor", subtypes("chain-mail", "plate")),
    magicItem("Frost Shield", "armor", subtypes("shield")),
  ];
  const content = { homebrew: undefined, magicItems };
  const e = engine();
  let entity = fighter();
  for (const [list, key] of [
    ["magic-weapons", "frost-fang"],
    ["magic-weapons", "twin-edge-greataxe"],
    ["magic-armor", "emberplate-chain-mail"],
    ["magic-armor", "frost-shield"],
  ]) {
    entity = e.addInventoryItem(entity, list, key) as StrictEntity;
  }
  const built = e.evaluate(entity, content).built;
  const names = (await loadSheetContent(built, content)).itemNames;
  const homebrew = new Map([
    ["frost-fang", magicItems[0]],
    ["twin-edge", magicItems[1]],
    ["emberplate", magicItems[2]],
    ["frost-shield", magicItems[3]],
  ]);
  const { items } = inventoryOf(entity, built, { ...data(), homebrew, itemName: (key) => names.get(key) ?? keyToName(key) });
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
  const inv = inventory(fighter());
  expect(inv.attunement).toMatchObject({ count: 1, over: false });
  expect(inv.items.filter((item) => item.attuned).map((item) => item.identity)).toEqual(["other-magic-items/amulet-of-health"]);
});

test("the checkbox of the panel: Equipped for a weapon, an armor, a shield and a magic item, Attuned for an item that needs attunement, none for gear, treasure and a custom item (ORC-557)", () => {
  let entity = withItem(withItem(fighter(), "weapons", "dagger"), "other-magic-items", "wand-of-web");
  entity = addNamedCustomItem(
    engine(),
    withItem(withItem(entity, "treasure", "gem-50-gp"), "other-magic-items", "bag-of-holding"),
    "custom-equipment",
    "New Custom Item",
    1,
  ).entity;
  const controls = Object.fromEntries(inventory(entity).items.map((item) => [item.identity.startsWith("custom/") ? "custom" : item.identity, item.control]));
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
    inventory(entity)
      .items.filter((item) => item.type === "gear" || item.type === "treasure")
      .every((item) => item.control === null),
  ).toBe(true);
});

test("the count of a row: the amount times the quantity, less the spent uses; it reads in words", () => {
  const e = engine();
  let entity = withItem(fighter(), "other-magic-items", "wand-of-magic-missiles", 2);
  entity = setSpentCounts(e, entity, new Map([["item/other-magic-items/wand-of-magic-missiles", 4]]));
  const wand = inventory(entity).items.find((item) => item.identity === "other-magic-items/wand-of-magic-missiles");
  expect(wand?.count).toMatchObject({ left: 10, count: 14, unit: "charge" });
  expect(countText(wand!.count!)).toBe("10 / 14");
  expect(countReading(wand!.count!)).toBe("10 of 14 charges left");
  expect(wand?.count?.comesBack).toMatch(/^Dawn/);
});

test("a stored magic item that the content does not have is left out: no equip, no uses, no link", () => {
  // As a saved character keeps a homebrew wand after the user turned its pack off.
  const entity = fighter() as Record<string, { "~:orcpub.entity.strict/key": string; "~:orcpub.entity.strict/options": object[] }[]>;
  entity["~:orcpub.entity.strict/selections"]
    .find((selection) => selection["~:orcpub.entity.strict/key"] === "~:other-magic-items")
    ?.["~:orcpub.entity.strict/options"].push({ "~:orcpub.entity.strict/key": "~:wand-of-embers" });
  const { items } = inventory(entity);
  const wand = items.find((item) => item.identity === "other-magic-items/wand-of-embers");
  expect(wand).toMatchObject({ leftOut: true, equipped: false, attuned: false, control: null, homebrew: true, type: "magic-item" });
  expect(wand?.count).toBeUndefined();
  expect(wand?.link).toBeUndefined();
  expect(inventoryGroups(items).find((g) => g.items.includes(wand!))?.heading).toBe("Magic items");
});

test("a custom item: its type, its facts and its notes", () => {
  const e = engine();
  let entity = addNamedCustomItem(e, fighter(), "custom-equipment", "New Custom Item", 1).entity;
  const [, id] = JSON.stringify(entity).match(/"~:orc-alchemy.items\/id":"(\w+)"/) ?? [];
  entity = changeItemFacts(e, entity, `custom/${id}`, { weight: 0.5, notes: "From the shrine." });
  const custom = inventory(entity).items.find((item) => item.identity === `custom/${id}`);
  expect(custom).toMatchObject({ type: "gear", weight: 0.5, notes: "From the shrine.", lineKey: "custom-equipment:0" });
  expect(custom?.view).toEqual({ custom: "gear", facts: { weight: 0.5, notes: "From the shrine." } });
});

test("two custom items with the same stored id have two identities: the copy has its planned id, which its first write gives it", () => {
  const e = engine();
  let entity: StrictEntity = addNamedCustomItem(e, fighter(), "custom-equipment", "New Custom Item", 1).entity;
  const [element] = customElements(entity, "custom-equipment");
  entity = e.setValue(entity, "custom-equipment", [element, element]) as StrictEntity;
  const id = customIdOf(element!);
  const identities = inventory(entity)
    .items.filter((item) => item.identity.startsWith("custom/"))
    .map((item) => item.identity);
  expect(identities).toHaveLength(2);
  expect(identities[0]).toBe(`custom/${id}`);
  expect(identities[1]).not.toBe(identities[0]);
  // A write of the copy gives it the planned id: its row keeps its identity and gets the notes; the first has none.
  entity = setItemNotes(e, entity, identities[1]!, "The second flask.");
  expect(customElements(entity, "custom-equipment").map((el) => customIdOf(el))).toEqual([id, identities[1]!.slice("custom/".length)]);
  const rows = inventory(entity).items.filter((item) => item.identity.startsWith("custom/"));
  expect(rows.map((item) => [item.identity, item.notes])).toEqual([
    [identities[0], undefined],
    [identities[1], "The second flask."],
  ]);
});

test("the link of an SRD magic item opens its entry in the Compendium, for each engine option of each name (ORC-567)", async () => {
  const index = makeIndex(await loadSrd(), undefined);
  const paths = new Set(index.items("magic-items").map(entryPath));
  const reached = new Set<string>();
  for (const record of (await srdList("magic-items")) as Rec[]) {
    const entry = magicItemBaseName(record);
    const link = compendiumLink(magicItemList(record), String(record.key), String(record.name), entry === record.name ? undefined : entry);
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
