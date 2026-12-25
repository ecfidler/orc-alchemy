// Tests of the equipped state and the attunement (ORC-551, docs/design/inventory.md "Equipped", "Attuned", "How the app
// reads a saved character" and "An item from a starting equipment pick"), at the level of the model: the state that
// the stored values give, the writes of Equip and Attune, and the built sheet after them.
import { setWornPair } from "@orc-alchemy/engine/2014";
import { expect, test } from "vitest";
import { changed, fighter, fromStrict, inventoryFor, inventoryTestHooks, oldFighter, withFacts, withItem, withWorn } from "../components/test-inventory.tsx";
import { withAcPick } from "../components/test-sheet.ts";
import { acMenu } from "../engine/ac-pick.ts";
import { evaluationOf, type PlayedEntity, type SavedCharacter } from "../engine/character-2014.ts";
import { engine2014, type RemovedItem2014 } from "../engine/engine-2014.ts";
import { storedItem, storedItems } from "../engine/equipment.ts";
import { sheetOf } from "../engine/sheet.ts";
import { withOldValues } from "../engine/test-characters.ts";
import { withSpent } from "../engine/test-play.ts";
import { attunedText, equipItem, equipPair, OVER_THE_LIMIT, swapToast } from "./equipped.ts";

inventoryTestHooks();

/** fighter-20 with no worn armor and no wielded shield, as a character that the user never equipped. */
const unworn = () => withAcPick(fighter());
/** Each value of the record of the worn pair, the AC pick and the attunement. */
const valuesOf = ({ entity }: PlayedEntity) => entity.values ?? {};
const factsOf = ({ entity }: PlayedEntity, identity: string) => engine2014().itemFactsOf(entity, identity);
const isEquipped = (character: PlayedEntity, identity: string) => inventoryFor(character).items.find((item) => item.identity === identity)?.equipped === true;
const attunement = (character: PlayedEntity) => inventoryFor(character).attunement;
const wornPair = ({ entity }: PlayedEntity) => {
  const { wornArmor: armor, shield } = evaluationOf(entity).built;
  return { armor, shield };
};
/** The keys of the rows of the Attacks table: the sheet lists only the weapons in use (ORC-557). */
const attackKeys = (character: PlayedEntity) => sheetOf(character).weaponAttacks.map((attack) => attack.key);

/** Equips, unequips, attunes or ends the attunement of an item. */
function equip<T extends PlayedEntity>(character: T, identity: string, on: boolean): { character: T; status: string } {
  const { entity, status } = equipItem(evaluationOf(character.entity), identity, on);
  return { character: { ...character, entity }, status };
}

/** Removes an item; `undo` gives what its Undo needs. */
function remove<T extends PlayedEntity>(character: T, identity: string): { character: T; removed: RemovedItem2014 } {
  const { entity, removed } = engine2014().removeInventoryItem(character.entity, evaluationOf(character.entity).built.inventory, identity)!;
  return { character: { ...character, entity }, removed };
}
const undo = <T extends PlayedEntity>(character: T, removed: RemovedItem2014): T =>
  changed(character, (entity) => engine2014().restoreInventoryItem(entity, removed));

test("a weapon is equipped by its stored flag; the user takes a Dagger out of use and equips it again", () => {
  const character = withItem(fighter(), "weapons", "dagger", true);
  expect(isEquipped(character, "weapons/dagger")).toBe(true);
  expect(attackKeys(character)).toContain("dagger");
  const off = equip(character, "weapons/dagger", false);
  expect(off.status).toBe("");
  expect(isEquipped(off.character, "weapons/dagger")).toBe(false);
  expect(attackKeys(off.character)).not.toContain("dagger");
  expect(attackKeys(equip(off.character, "weapons/dagger", true).character)).toContain("dagger");
});

test("a weapon from a starting equipment pick is equipped until the user changes it; its facts hold the change", () => {
  const character = fighter();
  const LONGSWORD = "weapons/longsword";
  expect(storedItems(character.entity, "weapons")).toEqual([]);
  expect(isEquipped(character, LONGSWORD)).toBe(true);
  expect(attackKeys(character)).toEqual(expect.arrayContaining(["longsword", "handaxe", "longsword-1"]));
  const off = equip(character, LONGSWORD, false).character;
  expect(factsOf(off, LONGSWORD)).toEqual({ picked: { equipped: false } });
  expect(attackKeys(off)).not.toContain("longsword");
  const on = equip(off, LONGSWORD, true).character;
  expect(factsOf(on, LONGSWORD)).toEqual({});
  expect(isEquipped(on, LONGSWORD)).toBe(true);
});

test("the worn pair is the equipped armor and shield; to equip Hide armor takes off the Leather armor, and the change names it", () => {
  const held = withItem(withItem(fighter(), "armor", "leather"), "armor", "hide");
  const character = withWorn(held, { armor: "leather", shield: "shield" });
  expect(isEquipped(character, "armor/leather")).toBe(true);
  const change = equip(character, "armor/hide", true);
  expect(change.status).toBe(swapToast("Hide", "Leather"));
  expect(isEquipped(change.character, "armor/leather")).toBe(false);
  expect(isEquipped(change.character, "armor/hide")).toBe(true);
  // The shield stays: one armor and one shield at most.
  expect(wornPair(change.character)).toEqual({ armor: "hide", shield: "shield" });
  expect(swapToast("Hide armor", "Leather armor")).toBe("Hide armor equipped in place of Leather armor.");
  // To take off the shield writes "none", so the best pair does not come back.
  const bare = equip(change.character, "armor/shield", false);
  expect(bare.status).toBe("");
  expect(valuesOf(bare.character).wieldedShield).toBeNull();
  expect(wornPair(bare.character)).toEqual({ armor: "hide", shield: null });
  // To unequip an armor that is not worn changes nothing.
  expect(valuesOf(equip(bare.character, "armor/leather", false).character)).toEqual(valuesOf(bare.character));
});

test("a saved character with no worn armor and an AC pick of Chain mail and a Shield: the pair shows as equipped", () => {
  const character = withAcPick(fighter(), { armor: "chain-mail", shield: "shield" });
  expect(wornPair(character)).toEqual({ armor: "chain-mail", shield: "shield" });
  expect(["armor/chain-mail", "armor/shield", "armor/plate"].map((identity) => isEquipped(character, identity))).toEqual([true, true, false]);
});

test("given that character, to equip Scale mail writes the worn armor and removes the AC pick", () => {
  const character = withItem(withAcPick(fighter(), { armor: "chain-mail", shield: "shield" }), "armor", "scale-mail");
  const change = equip(character, "armor/scale-mail", true);
  expect(change.status).toBe("Scale mail equipped in place of Chain mail.");
  expect(valuesOf(change.character)).toMatchObject({ wornArmor: "scale-mail", wieldedShield: "shield" });
  expect(valuesOf(change.character)).not.toHaveProperty("acPick");
});

test("with no worn pair and no AC pick, or an AC pick that is not in the table, the best pair is equipped", () => {
  expect(wornPair(unworn())).toEqual({ armor: "plate", shield: "shield" });
  const stale = withAcPick(fighter(), { armor: "leather", shield: null });
  expect(wornPair(stale)).toEqual({ armor: "plate", shield: "shield" });
  expect(isEquipped(stale, "armor/plate")).toBe(true);
});

test("a saved character whose old record names a main-hand weapon: the equipped state does not read it", () => {
  const off = equip(fighter(), "magic-weapons/longsword-1", false).character;
  expect(isEquipped(off, "magic-weapons/longsword-1")).toBe(false);
  expect(isEquipped(withWorn(off, { armor: "chain-mail", shield: null }), "magic-weapons/longsword-1")).toBe(false);
});

const AOR = "armor-of-resistance-acid-leather";
const AOR_ID = `magic-armor/${AOR}`;

test("an Armor of Resistance that is not equipped gives no resistance; attuned, it is the worn armor and gives it", () => {
  // The armor rule keeps the stored flag of each magic armor the same as its equipped state.
  const character = equip(withItem(fighter(), "magic-armor", AOR, true), "armor/plate", true).character;
  expect(storedItem(character.entity, "magic-armor", AOR)?.equipped).toBe(false);
  expect(isEquipped(character, AOR_ID)).toBe(false);
  expect(sheetOf(character).resistances).toEqual([]);
  // It needs attunement, so Equip attunes it.
  const attuned = equip(character, AOR_ID, true);
  expect(attuned.status).toMatch(/^Armor of Resistance.* equipped in place of Plate\.$/);
  expect(valuesOf(attuned.character)).toMatchObject({ wornArmor: AOR, attunedItems: ["amulet-of-health", AOR] });
  expect(sheetOf(attuned.character).resistances).toEqual(["Acid"]);
  const ended = equip(attuned.character, AOR_ID, false).character;
  expect(valuesOf(ended)).toMatchObject({ wornArmor: null, attunedItems: ["amulet-of-health"] });
  expect(sheetOf(ended).resistances).toEqual([]);
});

test("a magic shield goes in the shield of the pair, and its flag follows its equipped state", () => {
  const SHIELD = "magic-armor/shield-1";
  const on = equip(withItem(fighter(), "magic-armor", "shield-1"), SHIELD, true);
  expect(on.status).toBe("Shield +1 equipped in place of Shield.");
  expect(wornPair(on.character)).toEqual({ armor: "plate", shield: "shield-1" });
  expect(storedItem(on.character.entity, "magic-armor", "shield-1")?.equipped).toBe(true);
  const off = equip(on.character, "armor/shield", true);
  expect(off.status).toBe("Shield equipped in place of Shield +1.");
  expect(storedItem(off.character.entity, "magic-armor", "shield-1")?.equipped).toBe(false);
});

test("a stored armor that the character does not carry is the worn armor, with a row of its own", () => {
  const sheet = sheetOf(changed(fighter(), (entity) => setWornPair(entity, { armor: "leather", shield: null })));
  expect(sheet.armorClassOptions.find((row) => row.shown)).toMatchObject({ armor: { key: "leather" }, shield: null, ac: sheet.armorClass, worn: true });
});

test("given 3 attuned items, the user attunes a Pearl of Power: it is attuned, and the count is 4 / 3, over the limit", () => {
  let character = equip(fighter(), "other-magic-items/amulet-of-health", false).character;
  for (const key of ["ring-of-protection", "cloak-of-protection", "pearl-of-power"]) character = withItem(character, "other-magic-items", key);
  expect(attunement(character)).toEqual({ keys: [], count: 0, over: false });
  for (const key of ["amulet-of-health", "ring-of-protection", "cloak-of-protection"]) character = equip(character, `other-magic-items/${key}`, true).character;
  expect(attunement(character)).toEqual({ keys: ["amulet-of-health", "ring-of-protection", "cloak-of-protection"], count: 3, over: false });
  character = equip(character, "other-magic-items/pearl-of-power", true).character;
  const four = attunement(character);
  expect(four).toEqual({ keys: ["amulet-of-health", "ring-of-protection", "cloak-of-protection", "pearl-of-power"], count: 4, over: true });
  expect([attunedText(four.count), OVER_THE_LIMIT]).toEqual(["4 / 3", "Over the limit"]);
  expect(isEquipped(character, "other-magic-items/pearl-of-power")).toBe(true);
  expect(valuesOf(character).attunedItems).toEqual(four.keys);
  // Given 4 attuned items, the user ends one attunement: 3 / 3 with no mark.
  character = equip(character, "other-magic-items/ring-of-protection", false).character;
  const three = attunement(character);
  expect([attunedText(three.count), three.over]).toEqual(["3 / 3", false]);
  expect(isEquipped(character, "other-magic-items/ring-of-protection")).toBe(false);
  expect(valuesOf(character).attunedItems).not.toContain("ring-of-protection");
});

test("a saved Ring of Protection with its flag on that the list does not name is attuned, the AC keeps its +1, and the list follows at the next change", () => {
  const character = withItem(fighter(), "other-magic-items", "ring-of-protection", true);
  expect(valuesOf(character).attunedItems).toEqual(["amulet-of-health"]);
  expect(attunement(character).keys).toEqual(["amulet-of-health", "ring-of-protection"]);
  expect(sheetOf(character).armorClass).toBe(sheetOf(fighter()).armorClass + 1);
  expect(valuesOf(equip(character, "weapons/longsword", false).character).attunedItems).toEqual(["amulet-of-health", "ring-of-protection"]);
});

test("gear has no equip control: to equip it changes nothing, and an old custom item keeps its identity", () => {
  const NAME = "~:orcpub.dnd.e5.character.equipment/name";
  const old = fromStrict(withOldValues(oldFighter(), { "orcpub.dnd.e5.character/custom-equipment": [{ [NAME]: "Rope" }] }));
  const rope = () => inventoryFor(old).items.filter((item) => item.name === "Rope");
  expect(rope()).toHaveLength(1);
  const gear = equip(old, "equipment/clothes-common", false).character;
  expect(isEquipped(gear, "equipment/clothes-common")).toBe(false);
  expect(storedItem(gear.entity, "equipment", "clothes-common")?.equipped).toBe(true);
  expect(inventoryFor(gear).items.map((item) => item.identity)).toContain(rope()[0]!.identity);
});

test("a saved Armor of Resistance with its flag on beside worn Plate is attuned and equipped, as the sheet; after another armor is equipped it is not", () => {
  const character = withItem(fighter(), "magic-armor", AOR, true);
  expect(wornPair(character)).toEqual({ armor: "plate", shield: "shield" });
  expect([isEquipped(character, AOR_ID), isEquipped(character, "armor/plate")]).toEqual([true, true]);
  expect(attunement(character).keys).toEqual(["amulet-of-health", AOR]);
  expect(sheetOf(character).resistances).toEqual(["Acid"]);
  // To equip Chain mail takes off the other armor, and the flag of the magic armor goes off.
  const swapped = equip(character, "armor/chain-mail", true);
  expect(swapped.status).toBe("Chain mail equipped in place of Plate.");
  expect(storedItem(swapped.character.entity, "magic-armor", AOR)).toMatchObject({ quantity: 1, equipped: false });
  expect(isEquipped(swapped.character, AOR_ID)).toBe(false);
  expect(attunement(swapped.character).keys).toEqual(["amulet-of-health"]);
  expect(valuesOf(swapped.character).attunedItems).toEqual(["amulet-of-health"]);
  expect(sheetOf(swapped.character).resistances).toEqual([]);
  // To end the attunement of the flagged armor that is not in the pair turns its flag off and keeps the pair.
  const ended = equip(character, AOR_ID, false);
  expect(ended.status).toBe("");
  expect(storedItem(ended.character.entity, "magic-armor", AOR)?.equipped).toBe(false);
  expect(valuesOf(ended.character)).toMatchObject({ wornArmor: "plate", attunedItems: ["amulet-of-health"] });
});

test("a removed weapon of a pick is not equipped and leaves the Attacks table; its notes go with it, its spent count stays, and Undo brings them back", () => {
  const HANDAXE = "weapons/handaxe";
  const noted = withFacts(equip(fighter(), HANDAXE, false).character, HANDAXE, { notes: "Thrown", consumable: true });
  const character: SavedCharacter = withSpent(noted, [`item/${HANDAXE}`, 1]);
  const facts = { notes: "Thrown", consumable: true, picked: { equipped: false } };
  expect(factsOf(character, HANDAXE)).toEqual(facts);
  const { character: without, removed } = remove(character, HANDAXE);
  expect(factsOf(without, HANDAXE)).toEqual({ picked: { removed: true } });
  expect(without.play.spent?.[`item/${HANDAXE}`]).toBe(1);
  expect(isEquipped(without, HANDAXE)).toBe(false);
  expect(attackKeys(without)).not.toContain("handaxe");
  const undone = undo(without, removed);
  expect(factsOf(undone, HANDAXE)).toEqual(facts);
  expect(undone.play.spent?.[`item/${HANDAXE}`]).toBe(1);
  // An equipped weapon of a pick, removed, also leaves the table.
  const longsword = remove(fighter(), "weapons/longsword").character;
  expect(isEquipped(longsword, "weapons/longsword")).toBe(false);
  expect(attackKeys(longsword)).not.toContain("longsword");
});

test("a removed armor of a pick leaves the best pair and the AC pick, and is not equipped", () => {
  // Without the stored Plate, the best pair is the Chain mail of the pick and the Shield.
  const noPlate = remove(unworn(), "armor/plate").character;
  expect(wornPair(noPlate)).toEqual({ armor: "chain-mail", shield: "shield" });
  const removed = remove(noPlate, "armor/chain-mail").character;
  expect(wornPair(removed)).toEqual({ armor: null, shield: "shield" });
  expect(isEquipped(removed, "armor/chain-mail")).toBe(false);
  // The removed armor leaves the table "AC by armor" and the menu "Show AC for".
  const rows = sheetOf(removed).armorClassOptions;
  expect(rows.some((row) => row.armor?.key === "chain-mail")).toBe(false);
  expect(acMenu(rows).entries.map((entry) => entry.value)).not.toContain("chain-mail/shield");
  expect(acMenu(rows).entries.map((entry) => entry.value)).toContain("/shield");
  // An AC pick that names the removed armor is not in the table, so the best pair applies.
  const picked = withAcPick(removed, { armor: "chain-mail", shield: "shield" });
  expect(wornPair(picked)).toEqual({ armor: null, shield: "shield" });
  expect(isEquipped(picked, "armor/chain-mail")).toBe(false);
});

test("the remove of an equipped armor of a pick clears its slot of the stored worn pair", () => {
  const worn = equip(remove(fighter(), "armor/plate").character, "armor/chain-mail", true).character;
  expect(wornPair(worn)).toEqual({ armor: "chain-mail", shield: "shield" });
  const removed = remove(worn, "armor/chain-mail").character;
  expect(wornPair(removed)).toEqual({ armor: null, shield: "shield" });
  expect(valuesOf(removed)).toMatchObject({ wornArmor: null, wieldedShield: "shield" });
  expect(isEquipped(removed, "armor/chain-mail")).toBe(false);
});

test("the remove of the stored worn Plate clears the armor of the worn pair; the Shield stays worn", () => {
  const removed = remove(fighter(), "armor/plate").character;
  expect(valuesOf(removed)).toMatchObject({ wornArmor: null, wieldedShield: "shield" });
  expect(wornPair(removed)).toEqual({ armor: null, shield: "shield" });
  expect(isEquipped(removed, "armor/plate")).toBe(false);
  // The remove of an item that the pair does not name keeps the pair.
  expect(valuesOf(remove(fighter(), "other-magic-items/amulet-of-health").character).wornArmor).toBe("plate");
});

test("a stored Shield +1 with its flag off is not in the worn pair: the best pair and the AC pick leave it out, and a stored slot that names it is empty", () => {
  const character = withItem(unworn(), "magic-armor", "shield-1");
  // The engine lists the Shield +1 whatever its flag.
  expect(evaluationOf(character.entity).built.armorClassOptions.some((row) => row.shield === "shield-1")).toBe(true);
  expect(wornPair(character)).toEqual({ armor: "plate", shield: "shield" });
  expect(isEquipped(character, "magic-armor/shield-1")).toBe(false);
  expect(wornPair(withAcPick(character, { armor: "plate", shield: "shield-1" }))).toEqual({ armor: "plate", shield: "shield" });
  const stored = changed(character, (entity) => engine2014().setValue(engine2014().setValue(entity, "wornArmor", "plate"), "wieldedShield", "shield-1"));
  expect(wornPair(stored)).toEqual({ armor: "plate", shield: null });
  expect(isEquipped(stored, "magic-armor/shield-1")).toBe(false);
});

test("with nothing stored, the Armor Class box shows the best pair that can be worn, and its armor and shield are the equipped ones", () => {
  const character = withItem(unworn(), "magic-armor", "shield-1");
  const sheet = sheetOf(character);
  const shown = sheet.armorClassOptions.filter((option) => option.shown);
  expect(shown.map((option) => [option.armor?.key, option.shield?.key, option.worn])).toEqual([["plate", "shield", false]]);
  const { armorClassOptions } = evaluationOf(character.entity).built;
  expect(sheet.armorClass).toBe(armorClassOptions.find((row) => row.armor === "plate" && row.shield === "shield")?.ac);
  const equipped = (items: { key: string; equipped: boolean }[]) => items.filter((item) => item.equipped).map((item) => item.key);
  expect(equipped(sheet.equipment.armor)).toEqual(["plate", "shield"]);
  expect(equipped(sheet.equipment.magicItems)).not.toContain("shield-1");
});

test("the sheet reads the equipped armor from the worn pair, not from the stored flag: a pick of Chain mail equips it on the sheet", () => {
  const character = fighter();
  const { entity } = equipPair(evaluationOf(character.entity), { armor: "chain-mail", shield: null });
  const { armor } = sheetOf({ ...character, entity }).equipment;
  expect(armor.filter((item) => item.equipped).map((item) => item.key)).toEqual(["chain-mail"]);
});

test("the remove of a stored magic item ends its attunement and takes its facts; its spent count stays, and Undo gives the facts back", () => {
  const identity = "other-magic-items/amulet-of-health";
  const character = withSpent(withFacts(fighter(), identity, { notes: "From the dragon" }), [`item/${identity}`, 1]);
  const { character: without, removed } = remove(character, identity);
  expect(storedItems(without.entity, "other-magic-items")).toEqual([]);
  expect(attunement(without).keys).toEqual([]);
  expect(factsOf(without, identity)).toEqual({});
  expect(without.play.spent?.[`item/${identity}`]).toBe(1);
  expect(factsOf(undo(without, removed), identity)).toEqual({ notes: "From the dragon" });
});
