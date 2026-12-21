// Tests of the equipped state and the attunement (ORC-551, docs/design/inventory.md "Equipped", "Attuned", "How the app
// reads a saved character" and "An item from a starting equipment pick"), at the level of the model: the state that
// the stored values give, the writes of Equip and Attune, and the built sheet after them.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, expect, test } from "vitest";
import { acMenu } from "../engine/ac-pick.ts";
import { engine, loadEngine, type StrictEntity } from "../engine/engine.ts";
import { addNamedCustomItem, attunedItems, customItems, hand, removeStoredItem, setCarried, storedItems, writeWornPair } from "../engine/equipment.ts";
import { acPick, setAcPick } from "../engine/play.ts";
import { toSheet } from "../engine/sheet.ts";
import { setFeatureSpent, spentCounts } from "../engine/spent.ts";
import { srdList } from "../engine/srd-lists.ts";
import {
  attunedText,
  attunement,
  type ItemInfoOf,
  type ItemsContext,
  isEquipped,
  itemInfo,
  itemInfoOf,
  OVER_THE_LIMIT,
  removePickedItem,
  setAttunedItem,
  setEquipped,
  setWornPair,
  swapToast,
  weaponsInUse,
  wornPair,
} from "./equipped.ts";
import { changeItemFacts, itemFacts, setItemFacts } from "./facts.ts";

let info: ItemInfoOf;
beforeAll(async () => {
  await loadEngine();
  info = itemInfoOf(await srdList("armor"), await srdList("magic-items"));
});

const VALUES = "~:orcpub.entity.strict/values";
const valuesOf = (entity: StrictEntity) => (JSON.parse(JSON.stringify(entity))[VALUES] ?? {}) as Record<string, unknown>;
const readJson = (file: string) => JSON.parse(readFileSync(join(import.meta.dirname, "../../../../fixtures/characters", file), "utf8"));
/** fighter-20: plate and a shield worn, a +1 longsword, an attuned Amulet of Health; a longsword, a handaxe and chain mail from the picks. */
const fighter = (): StrictEntity => readJson("fighter-20.strict.json");
/** fighter-20 with no worn armor and no wielded shield, as a character that the user never equipped. */
const unworn = (): StrictEntity => {
  const strict = fighter() as Record<string, Record<string, unknown>>;
  for (const key of ["worn-armor", "wielded-shield"]) delete strict[VALUES]![`~:orcpub.dnd.e5.character/${key}`];
  return strict;
};
const ctxOf = (entity: StrictEntity): ItemsContext => ({ entity, built: engine().evaluate(entity).built, info });
/** The keys of the rows of the Attacks table: the sheet lists only the weapons in use (ORC-557). */
const attackNames = (entity: StrictEntity) => {
  const ctx = ctxOf(entity);
  const keys = toSheet(ctx.built, entity).weaponAttacks.map((attack) => attack.key);
  expect(new Set(keys)).toEqual(weaponsInUse(ctx));
  return keys;
};

test("the info of an item: the attunement and the shield, from the SRD records and from a homebrew record", () => {
  expect(info("other-magic-items", "ring-of-protection")).toEqual({ attunement: true, shield: false });
  expect(info("other-magic-items", "potion-of-healing")).toEqual({ attunement: false, shield: false });
  expect(info("magic-armor", "shield-1")).toEqual({ attunement: false, shield: true });
  expect(info("armor", "shield")).toEqual({ attunement: false, shield: true });
  expect(info("armor", "plate")).toEqual({ attunement: false, shield: false });
  // An item of Gear needs no attunement, also with the key of a magic item.
  expect(info("equipment", "ring-of-protection").attunement).toBe(false);
  expect(itemInfo({ "~:key": "~:warden", "~:orcpub.dnd.e5.magic-items/attunement": ["~:any"], "~:type": "~:shield" })).toEqual({
    attunement: true,
    shield: true,
  });
});

test("a weapon is equipped by its stored flag; the user takes a Dagger out of use and equips it again", () => {
  const e = engine();
  const entity = e.addInventoryItem(fighter(), "weapons", "dagger");
  expect(isEquipped(ctxOf(entity), "weapons", "dagger")).toBe(true);
  expect(attackNames(entity)).toContain("dagger");
  const off = setEquipped(e, ctxOf(entity), "weapons", "dagger", false);
  expect(off.replaced).toBeNull();
  expect(isEquipped(ctxOf(off.entity), "weapons", "dagger")).toBe(false);
  expect(attackNames(off.entity)).not.toContain("dagger");
  const on = setEquipped(e, ctxOf(off.entity), "weapons", "dagger", true).entity;
  expect(attackNames(on)).toContain("dagger");
});

test("a weapon from a starting equipment pick is equipped until the user changes it; its picked facts hold the change", () => {
  const e = engine();
  const ctx = ctxOf(fighter());
  expect(storedItems(ctx.entity, "weapons")).toEqual([]);
  expect(isEquipped(ctx, "weapons", "longsword")).toBe(true);
  expect(attackNames(ctx.entity)).toEqual(expect.arrayContaining(["longsword", "handaxe", "longsword-1"]));
  const off = setEquipped(e, ctx, "weapons", "longsword", false).entity;
  expect(itemFacts(off, "weapons/longsword")).toEqual({ picked: { equipped: false } });
  expect(attackNames(off)).not.toContain("longsword");
  const on = setEquipped(e, ctxOf(off), "weapons", "longsword", true).entity;
  expect(itemFacts(on, "weapons/longsword")).toEqual({});
  expect(isEquipped(ctxOf(on), "weapons", "longsword")).toBe(true);
});

test("the worn pair is the equipped armor and shield; to equip Hide armor takes off the Leather armor, and the change names it", () => {
  const e = engine();
  let entity: StrictEntity = e.addInventoryItem(fighter(), "armor", "leather");
  entity = e.addInventoryItem(entity, "armor", "hide");
  entity = setWornPair(e, ctxOf(entity), { armor: "leather", shield: "shield" }).entity;
  expect(isEquipped(ctxOf(entity), "armor", "leather")).toBe(true);
  const change = setEquipped(e, ctxOf(entity), "armor", "hide", true);
  expect(change.replaced).toEqual({ list: "armor", key: "leather" });
  expect(isEquipped(ctxOf(change.entity), "armor", "leather")).toBe(false);
  expect(isEquipped(ctxOf(change.entity), "armor", "hide")).toBe(true);
  // The shield stays: one armor and one shield at most.
  expect(wornPair(change.entity, ctxOf(change.entity).built)).toEqual({ armor: "hide", shield: "shield", from: "stored" });
  expect(swapToast("Hide armor", "Leather armor")).toBe("Hide armor equipped in place of Leather armor.");
  // To take off the shield writes "none", so the best pair does not come back.
  const bare = setEquipped(e, ctxOf(change.entity), "armor", "shield", false);
  expect(bare.replaced).toBeNull();
  expect(hand(bare.entity, "wielded-shield")).toBe("none");
  expect(wornPair(bare.entity, ctxOf(bare.entity).built)).toEqual({ armor: "hide", shield: null, from: "stored" });
  // To unequip an armor that is not worn changes nothing.
  expect(valuesOf(setEquipped(e, ctxOf(bare.entity), "armor", "leather", false).entity)).toEqual(valuesOf(bare.entity));
});

test("a saved character with no worn armor and an AC pick of Chain mail and a Shield: the pair shows as equipped", () => {
  const e = engine();
  const entity = setAcPick(e, unworn(), { armor: "chain-mail", shield: "shield" });
  const ctx = ctxOf(entity);
  expect(wornPair(entity, ctx.built)).toEqual({ armor: "chain-mail", shield: "shield", from: "ac-pick" });
  expect(isEquipped(ctx, "armor", "chain-mail")).toBe(true);
  expect(isEquipped(ctx, "armor", "shield")).toBe(true);
  expect(isEquipped(ctx, "armor", "plate")).toBe(false);
});

test("given that character, to equip Scale mail writes worn-armor and removes the AC pick", () => {
  const e = engine();
  let entity: StrictEntity = setAcPick(e, unworn(), { armor: "chain-mail", shield: "shield" });
  entity = e.addInventoryItem(entity, "armor", "scale-mail");
  const change = setEquipped(e, ctxOf(entity), "armor", "scale-mail", true);
  expect(change.replaced).toEqual({ list: "armor", key: "chain-mail" });
  expect(hand(change.entity, "worn-armor")).toBe("scale-mail");
  expect(hand(change.entity, "wielded-shield")).toBe("shield");
  expect(acPick(change.entity)).toBeNull();
  expect("~:orc-alchemy.play/ac-pick" in valuesOf(change.entity)).toBe(false);
});

test("with no worn pair and no AC pick, or an AC pick that is not in the table, the best pair is equipped", () => {
  const e = engine();
  expect(wornPair(unworn(), ctxOf(unworn()).built)).toEqual({ armor: "plate", shield: "shield", from: "best" });
  const stale = setAcPick(e, unworn(), { armor: "leather", shield: null });
  expect(wornPair(stale, ctxOf(stale).built)).toEqual({ armor: "plate", shield: "shield", from: "best" });
  expect(isEquipped(ctxOf(stale), "armor", "plate")).toBe(true);
});

test("a saved character with main-hand-weapon set: the value stays in the record, and the equipped state does not read it", () => {
  const e = engine();
  const ctx = ctxOf(fighter());
  expect(hand(ctx.entity, "main-hand-weapon")).toBe("longsword-1");
  const off = setEquipped(e, ctx, "magic-weapons", "longsword-1", false).entity;
  expect(isEquipped(ctxOf(off), "magic-weapons", "longsword-1")).toBe(false);
  const swapped = setWornPair(e, ctxOf(off), { armor: "chain-mail", shield: null }).entity;
  expect(hand(swapped, "main-hand-weapon")).toBe("longsword-1");
  expect("~:orcpub.dnd.e5.character/off-hand-weapon" in valuesOf(swapped)).toBe(false);
});

test("an Armor of Resistance that is not equipped gives no resistance; attuned, it is the worn armor and gives it", () => {
  const e = engine();
  const AOR = "armor-of-resistance-acid-leather";
  let entity: StrictEntity = e.addInventoryItem(fighter(), "magic-armor", AOR);
  // The armor rule keeps the stored flag of each magic armor the same as its equipped state.
  entity = setEquipped(e, ctxOf(entity), "armor", "plate", true).entity;
  expect(storedItems(entity, "magic-armor")[0]!.equipped).toBe(false);
  expect(isEquipped(ctxOf(entity), "magic-armor", AOR)).toBe(false);
  expect(toSheet(ctxOf(entity).built, entity).resistances).toEqual([]);
  // It needs attunement, so Equip attunes it.
  const attuned = setEquipped(e, ctxOf(entity), "magic-armor", AOR, true);
  expect(attuned.replaced).toEqual({ list: "armor", key: "plate" });
  expect(hand(attuned.entity, "worn-armor")).toBe(AOR);
  expect(attunedItems(attuned.entity)).toEqual(["amulet-of-health", AOR]);
  expect(toSheet(ctxOf(attuned.entity).built, attuned.entity).resistances).toEqual(["Acid"]);
  const ended = setAttunedItem(e, ctxOf(attuned.entity), "magic-armor", AOR, false).entity;
  expect(hand(ended, "worn-armor")).toBe("none");
  expect(attunedItems(ended)).toEqual(["amulet-of-health"]);
  expect(toSheet(ctxOf(ended).built, ended).resistances).toEqual([]);
});

test("a magic shield goes in the shield of the pair, and its flag follows its equipped state", () => {
  const e = engine();
  const entity = e.addInventoryItem(fighter(), "magic-armor", "shield-1");
  const on = setEquipped(e, ctxOf(entity), "magic-armor", "shield-1", true);
  expect(on.replaced).toEqual({ list: "armor", key: "shield" });
  expect(wornPair(on.entity, ctxOf(on.entity).built)).toEqual({ armor: "plate", shield: "shield-1", from: "stored" });
  expect(storedItems(on.entity, "magic-armor")[0]!.equipped).toBe(true);
  const off = setEquipped(e, ctxOf(on.entity), "armor", "shield", true);
  expect(off.replaced).toEqual({ list: "magic-armor", key: "shield-1" });
  expect(storedItems(off.entity, "magic-armor")[0]!.equipped).toBe(false);
});

test("a stored pair that is not in the table shows the best AC of the rows that can be worn, not of a Shield +1 with its flag off", () => {
  const e = engine();
  const flagOff = setEquipped(e, ctxOf(e.addInventoryItem(fighter(), "magic-armor", "shield-1")), "armor", "shield", true).entity;
  expect(storedItems(flagOff, "magic-armor")[0]!.equipped).toBe(false);
  const stale = writeWornPair(e, flagOff, { armor: "leather", shield: null });
  const sheet = toSheet(ctxOf(stale).built, stale);
  const rowAc = (shield: string) => sheet.armorClassOptions.find((row) => row.armor?.key === "plate" && row.shield?.key === shield)!.ac;
  // The engine lists the Shield +1 whatever its flag; the box shows the best AC without it.
  expect(rowAc("shield-1")).toBeGreaterThan(rowAc("shield"));
  expect(sheet.armorClass).toBe(rowAc("shield"));
  expect(sheet.armorClassOptions.find((row) => row.shown)).toMatchObject({ armor: { key: "plate" }, shield: { key: "shield" }, worn: false });
});

/** fighter-20 with the magic items, each stored and not equipped. */
function withMagicItems(keys: string[]) {
  const e = engine();
  let entity: StrictEntity = fighter();
  for (const key of keys) entity = e.addInventoryItem(entity, "other-magic-items", key);
  return storedItems(entity, "other-magic-items").reduce((next, item) => setEquipped(e, ctxOf(next), "other-magic-items", item.key, false).entity, entity);
}

test("given 3 attuned items, the user attunes a Pearl of Power: it is attuned, and the count is 4 / 3, over the limit", () => {
  const e = engine();
  let entity: StrictEntity = withMagicItems(["ring-of-protection", "cloak-of-protection", "pearl-of-power"]);
  expect(attunement(ctxOf(entity))).toEqual({ keys: [], count: 0, over: false });
  for (const key of ["amulet-of-health", "ring-of-protection", "cloak-of-protection"])
    entity = setAttunedItem(e, ctxOf(entity), "other-magic-items", key, true).entity;
  expect(attunement(ctxOf(entity))).toEqual({ keys: ["amulet-of-health", "ring-of-protection", "cloak-of-protection"], count: 3, over: false });
  entity = setAttunedItem(e, ctxOf(entity), "other-magic-items", "pearl-of-power", true).entity;
  const four = attunement(ctxOf(entity));
  expect(four).toEqual({ keys: ["amulet-of-health", "ring-of-protection", "cloak-of-protection", "pearl-of-power"], count: 4, over: true });
  expect([attunedText(four.count), OVER_THE_LIMIT]).toEqual(["4 / 3", "Over the limit"]);
  expect(isEquipped(ctxOf(entity), "other-magic-items", "pearl-of-power")).toBe(true);
  expect(attunedItems(entity)).toEqual(four.keys);
  // Given 4 attuned items, the user ends one attunement: 3 / 3 with no mark.
  entity = setAttunedItem(e, ctxOf(entity), "other-magic-items", "ring-of-protection", false).entity;
  const three = attunement(ctxOf(entity));
  expect([attunedText(three.count), three.over]).toEqual(["3 / 3", false]);
  expect(isEquipped(ctxOf(entity), "other-magic-items", "ring-of-protection")).toBe(false);
  expect(attunedItems(entity)).not.toContain("ring-of-protection");
});

test("a saved Ring of Protection with its flag on that the list does not name is attuned, the AC keeps its +1, and the list follows at the next change", () => {
  const e = engine();
  // addInventoryItem stores the flag on, as the old app did, and does not touch the list.
  const entity = e.addInventoryItem(fighter(), "other-magic-items", "ring-of-protection");
  expect(attunedItems(entity)).toEqual(["amulet-of-health"]);
  const ctx = ctxOf(entity);
  expect(attunement(ctx).keys).toEqual(["amulet-of-health", "ring-of-protection"]);
  expect(toSheet(ctx.built, entity).armorClass).toBe(toSheet(ctxOf(fighter()).built, fighter()).armorClass + 1);
  const next = setEquipped(e, ctx, "weapons", "longsword", false).entity;
  expect(attunedItems(next)).toEqual(["amulet-of-health", "ring-of-protection"]);
});

test("gear and treasure have no equip control; a change of the items gives each old custom item its id", () => {
  const e = engine();
  const entity = e.setValue(fighter(), "custom-equipment", [{ "~:orcpub.dnd.e5.character.equipment/name": "Rope" }]);
  const gear = setEquipped(e, ctxOf(entity), "equipment", "clothes-common", false).entity;
  expect(isEquipped(ctxOf(gear), "equipment", "clothes-common")).toBe(false);
  expect(storedItems(gear, "equipment").find((item) => item.key === "clothes-common")!.equipped).toBe(true);
  expect(customItems(gear, "custom-equipment")[0]!.id).toMatch(/^[a-z0-9]{8}$/);
  expect(customItems(addNamedCustomItem(e, fighter(), "custom-equipment", "New Custom Item", 1).entity, "custom-equipment")[0]!.id).not.toBeNull();
});

test("a saved Armor of Resistance with its flag on beside worn Plate is attuned and equipped, as the sheet; after another armor is equipped it is not", () => {
  const e = engine();
  const AOR = "armor-of-resistance-acid-leather";
  // addInventoryItem stores the flag on, as the old app did; worn-armor stays Plate.
  const entity = e.addInventoryItem(fighter(), "magic-armor", AOR);
  const ctx = ctxOf(entity);
  expect(wornPair(entity, ctx.built)).toEqual({ armor: "plate", shield: "shield", from: "stored" });
  expect(isEquipped(ctx, "magic-armor", AOR)).toBe(true);
  expect(isEquipped(ctx, "armor", "plate")).toBe(true);
  expect(attunement(ctx).keys).toEqual(["amulet-of-health", AOR]);
  expect(toSheet(ctx.built, entity).resistances).toEqual(["Acid"]);
  // To equip Chain mail takes off the other armor, and the flag of the magic armor goes off.
  const swapped = setEquipped(e, ctx, "armor", "chain-mail", true);
  expect(swapped.replaced).toEqual({ list: "armor", key: "plate" });
  expect(storedItems(swapped.entity, "magic-armor")).toEqual([{ key: AOR, quantity: 1, equipped: false }]);
  expect(isEquipped(ctxOf(swapped.entity), "magic-armor", AOR)).toBe(false);
  expect(attunement(ctxOf(swapped.entity)).keys).toEqual(["amulet-of-health"]);
  expect(attunedItems(swapped.entity)).toEqual(["amulet-of-health"]);
  expect(toSheet(ctxOf(swapped.entity).built, swapped.entity).resistances).toEqual([]);
  // To end the attunement of the flagged armor that is not in the pair turns its flag off and keeps the pair.
  const ended = setAttunedItem(e, ctx, "magic-armor", AOR, false);
  expect(ended.replaced).toBeNull();
  expect(storedItems(ended.entity, "magic-armor")[0]!.equipped).toBe(false);
  expect(hand(ended.entity, "worn-armor")).toBe("plate");
  expect(attunedItems(ended.entity)).toEqual(["amulet-of-health"]);
});

test("a removed weapon of a pick is not equipped and leaves the Attacks table; its notes go with it, its spent count stays, and Undo brings them back", () => {
  const e = engine();
  let entity: StrictEntity = changeItemFacts(e, fighter(), "weapons/handaxe", { notes: "Thrown", consumable: true, picked: { equipped: false } });
  entity = setFeatureSpent(e, entity, [], "item/weapons/handaxe", 1);
  const removed = removePickedItem(e, entity, "weapons", "handaxe");
  expect(removed.identity).toBe("weapons/handaxe");
  expect(removed.facts).toEqual({ notes: "Thrown", consumable: true, picked: { equipped: false } });
  expect(itemFacts(removed.entity, "weapons/handaxe")).toEqual({ picked: { removed: true } });
  expect(spentCounts(removed.entity).get("item/weapons/handaxe")).toBe(1);
  expect(isEquipped(ctxOf(removed.entity), "weapons", "handaxe")).toBe(false);
  expect(weaponsInUse(ctxOf(removed.entity)).has("handaxe")).toBe(false);
  expect(attackNames(removed.entity)).not.toContain("handaxe");
  const undone = setItemFacts(e, removed.entity, removed.identity, removed.facts);
  expect(itemFacts(undone, "weapons/handaxe")).toEqual(removed.facts);
  expect(spentCounts(undone).get("item/weapons/handaxe")).toBe(1);
  // An equipped weapon of a pick, removed, also leaves the table.
  const longsword = removePickedItem(e, fighter(), "weapons", "longsword").entity;
  expect(isEquipped(ctxOf(longsword), "weapons", "longsword")).toBe(false);
  expect(attackNames(longsword)).not.toContain("longsword");
});

test("a removed armor of a pick leaves the best pair and the AC pick, and is not equipped", () => {
  const e = engine();
  // Without the stored Plate, the best pair is the Chain mail of the pick and the Shield.
  const noPlate = e.removeInventoryItem(unworn(), "armor", "plate");
  expect(wornPair(noPlate, ctxOf(noPlate).built)).toEqual({ armor: "chain-mail", shield: "shield", from: "best" });
  const removed = removePickedItem(e, noPlate, "armor", "chain-mail").entity;
  expect(wornPair(removed, ctxOf(removed).built)).toEqual({ armor: null, shield: "shield", from: "best" });
  expect(isEquipped(ctxOf(removed), "armor", "chain-mail")).toBe(false);
  // The removed armor leaves the table "AC by armor" and the menu "Show AC for".
  const rows = toSheet(ctxOf(removed).built, removed).armorClassOptions;
  expect(rows.some((row) => row.armor?.key === "chain-mail")).toBe(false);
  expect(acMenu(rows).entries.map((entry) => entry.value)).not.toContain("chain-mail/shield");
  expect(acMenu(rows).entries.map((entry) => entry.value)).toContain("/shield");
  // An AC pick that names the removed armor is not in the table, so the best pair applies.
  const picked = setAcPick(e, removed, { armor: "chain-mail", shield: "shield" });
  expect(wornPair(picked, ctxOf(picked).built)).toEqual({ armor: null, shield: "shield", from: "best" });
  expect(isEquipped(ctxOf(picked), "armor", "chain-mail")).toBe(false);
});

test("the remove of an equipped armor of a pick clears its slot of the stored worn pair and removes the AC pick", () => {
  const e = engine();
  const noPlate = e.removeInventoryItem(fighter(), "armor", "plate");
  const worn = setEquipped(e, ctxOf(noPlate), "armor", "chain-mail", true).entity;
  expect(wornPair(worn, ctxOf(worn).built)).toEqual({ armor: "chain-mail", shield: "shield", from: "stored" });
  const removed = removePickedItem(e, setAcPick(e, worn, { armor: "chain-mail", shield: "shield" }), "armor", "chain-mail");
  expect(wornPair(removed.entity, ctxOf(removed.entity).built)).toEqual({ armor: null, shield: "shield", from: "stored" });
  expect([hand(removed.entity, "worn-armor"), hand(removed.entity, "wielded-shield")]).toEqual(["none", "shield"]);
  expect(acPick(removed.entity)).toBeNull();
  expect(isEquipped(ctxOf(removed.entity), "armor", "chain-mail")).toBe(false);
});

test("the remove of the stored worn Plate clears the armor of the worn pair; the Shield stays worn", () => {
  const e = engine();
  const removed = removeStoredItem(e, fighter(), "armor", "plate");
  expect(removed.identity).toBe("armor/plate");
  expect([hand(removed.entity, "worn-armor"), hand(removed.entity, "wielded-shield")]).toEqual(["none", "shield"]);
  const ctx = ctxOf(removed.entity);
  expect(wornPair(removed.entity, ctx.built)).toEqual({ armor: null, shield: "shield", from: "stored" });
  expect(isEquipped(ctx, "armor", "plate")).toBe(false);
  // The remove of an item that the pair does not name keeps the pair.
  expect(hand(removeStoredItem(e, fighter(), "other-magic-items", "amulet-of-health").entity, "worn-armor")).toBe("plate");
});

test("a stored Shield +1 with its flag off is not in the worn pair: the best pair and the AC pick leave it out, and a stored slot that names it is empty", () => {
  const e = engine();
  const entity = setCarried(e.addInventoryItem(unworn(), "magic-armor", "shield-1"), "magic-armor", "shield-1", false);
  const ctx = ctxOf(entity);
  // The engine lists the Shield +1 whatever its flag, and its row has the best AC.
  expect(ctx.built["armor-class-with-armor"]?.some((row) => row.shield === "shield-1")).toBe(true);
  expect(wornPair(entity, ctx.built)).toEqual({ armor: "plate", shield: "shield", from: "best" });
  expect(isEquipped(ctx, "magic-armor", "shield-1")).toBe(false);
  const picked = setAcPick(e, entity, { armor: "plate", shield: "shield-1" });
  expect(wornPair(picked, ctxOf(picked).built)).toEqual({ armor: "plate", shield: "shield", from: "best" });
  const stored = e.setValue(e.setValue(entity, "worn-armor", "~:plate"), "wielded-shield", "~:shield-1");
  expect(wornPair(stored, ctxOf(stored).built)).toEqual({ armor: "plate", shield: null, from: "stored" });
  expect(isEquipped(ctxOf(stored), "magic-armor", "shield-1")).toBe(false);
});

test("with nothing stored, the Armor Class box shows the best pair that can be worn, and its armor and shield are the equipped ones", () => {
  const e = engine();
  const entity = setCarried(e.addInventoryItem(unworn(), "magic-armor", "shield-1"), "magic-armor", "shield-1", false);
  const ctx = ctxOf(entity);
  const sheet = toSheet(ctx.built, entity);
  const shown = sheet.armorClassOptions.filter((option) => option.shown);
  expect(shown.map((option) => [option.armor?.key, option.shield?.key, option.worn])).toEqual([["plate", "shield", false]]);
  const plateShield = ctx.built["armor-class-with-armor"]?.find((row) => row.armor === "plate" && row.shield === "shield");
  expect(sheet.armorClass).toBe(plateShield?.ac);
  const equipped = (items: { key: string; equipped: boolean }[]) => items.filter((item) => item.equipped).map((item) => item.key);
  expect(equipped(sheet.equipment.armor)).toEqual(["plate", "shield"]);
  expect(equipped(sheet.equipment.magicItems)).not.toContain("shield-1");
});

test("the sheet reads the equipped armor from the worn pair, not from the stored flag: a pick of Chain mail equips it on the sheet", () => {
  const e = engine();
  const entity = setWornPair(e, ctxOf(fighter()), { armor: "chain-mail", shield: null }).entity;
  const ctx = ctxOf(entity);
  const sheet = toSheet(ctx.built, entity);
  const equipped = sheet.equipment.armor.filter((item) => item.equipped).map((item) => item.key);
  expect(equipped).toEqual(["chain-mail"]);
});

test("the remove of a stored magic item ends its attunement and takes its facts; its spent count stays, and Undo gives the facts back", () => {
  const e = engine();
  const identity = "other-magic-items/amulet-of-health";
  let entity: StrictEntity = changeItemFacts(e, fighter(), identity, { notes: "From the dragon" });
  entity = setFeatureSpent(e, entity, [], `item/${identity}`, 1);
  const removed = removeStoredItem(e, entity, "other-magic-items", "amulet-of-health");
  expect(removed.facts).toEqual({ notes: "From the dragon" });
  expect(storedItems(removed.entity, "other-magic-items")).toEqual([]);
  expect(attunedItems(removed.entity)).toEqual([]);
  expect(itemFacts(removed.entity, identity)).toEqual({});
  expect(spentCounts(removed.entity).get(`item/${identity}`)).toBe(1);
  expect(itemFacts(setItemFacts(e, removed.entity, identity, removed.facts), identity)).toEqual({ notes: "From the dragon" });
});
