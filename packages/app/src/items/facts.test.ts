// Tests of the record of the item facts (ORC-551, docs/design/inventory.md "The record", "The custom item" and "Item
// notes"): an export, an import and a new class keep the record, a remove keeps the spent count, and the size and the
// variant encumbrance. The writes of the facts and of the custom items are tested in the engine (item-writes.test.ts).
import { expect, test } from "vitest";
import { changed, fighter, inventoryFor, inventoryTestHooks, withCustomItem, withFacts, withItem } from "../components/test-inventory.tsx";
import { evaluationOf, type SavedCharacter } from "../engine/character-2014.ts";
import { type Entity2014, engine2014 } from "../engine/engine-2014.ts";
import { customItems, storedItem } from "../engine/equipment.ts";
import { characterFile, exportBundle, readCharacterFile } from "../engine/import.ts";
import { fromStrict, strictCharacter, strictEntity, withOldValues } from "../engine/test-characters.ts";
import { withSpent } from "../engine/test-play.ts";
import { type ItemFacts, itemSize, setItemSize, setVariantEncumbrance, shownUses, variantEncumbrance } from "./facts.ts";

inventoryTestHooks();

const cleric = () => strictCharacter("cleric-6-paladin-4");
const factsOf = (entity: Entity2014, identity: string) => engine2014().itemFactsOf(entity, identity);
/** The character as a file or a bundle gives it back. */
const filesOf = (character: SavedCharacter) =>
  [characterFile(character), exportBundle([character], "test")].map((file) => readCharacterFile(JSON.stringify(file)).characters[0]!);

const FULL: ItemFacts = {
  notes: "^Blessed by the ~ shrine",
  uses: {
    unit: "~charge",
    amount: 7,
    recharge: "dawn",
    recover: "1d6 + 1",
    options: [
      { name: "Fireball", cost: 3 },
      { name: "Choice", cost: "choice" },
      { name: "Shield", uses: { amount: 1, recharge: "Dusk", recover: "all" } },
    ],
  },
  consumable: true,
  weight: 0.5,
  cost: 25,
};

test("a character with no facts has none; the facts read back as written, also through a file", () => {
  expect(cleric().entity.values).not.toHaveProperty("itemFacts");
  const written = withFacts(cleric(), "other-magic-items/wand-of-web", FULL);
  expect(factsOf(written.entity, "other-magic-items/wand-of-web")).toEqual(FULL);
  for (const { entity } of filesOf(written)) expect(factsOf(entity, "other-magic-items/wand-of-web")).toEqual(FULL);
  // The app shows the uses as the user typed them.
  expect(shownUses(factsOf(written.entity, "other-magic-items/wand-of-web").uses!)).toEqual(FULL.uses);
});

test("a custom item that the old app saved keeps its identity when the user adds notes, and the notes stay after a reload", () => {
  const NAME = "~:orcpub.dnd.e5.character.equipment/name";
  const old = fromStrict(withOldValues(strictEntity("cleric-6-paladin-4"), { "orcpub.dnd.e5.character/custom-equipment": [{ [NAME]: "Shrine water" }] }));
  const [row] = inventoryFor(old).items.filter((item) => item.name === "Shrine water");
  const noted = withFacts(old, row!.identity, { notes: "From the river" });
  for (const reloaded of filesOf(noted)) expect(inventoryFor(reloaded).items.find((item) => item.identity === row!.identity)?.notes).toBe("From the river");
});

test("a remove takes the facts of the item, and its spent count stays", () => {
  const identity = "other-magic-items/wand-of-web";
  const held = withSpent(withFacts(withItem(cleric(), "other-magic-items", "wand-of-web"), identity, { notes: "Sticky", uses: { amount: 7 } }), [
    `item/${identity}`,
    2,
  ]);
  const next = changed(held, (entity) => engine2014().removeInventoryItem(entity, evaluationOf(entity).built.inventory, identity)!.entity);
  expect(factsOf(next.entity, identity)).toEqual({});
  expect(next.play.spent?.[`item/${identity}`]).toBe(2);
});

test("a potion in Gear and a Potion of Healing in Magic items have two identities: to spend the magic potion does not change the gear potion", () => {
  const magic = "item/other-magic-items/potion-of-healing";
  const both = withItem(withItem(fighter(), "equipment", "potion-of-healing"), "other-magic-items", "potion-of-healing");
  const spent = withSpent({ ...both, play: { ...both.play, spent: {} } }, [magic, 1]);
  expect(storedItem(spent.entity, "equipment", "potion-of-healing")?.quantity).toBe(1);
  expect(spent.play.spent).toEqual({ [magic]: 1 });
});

test("the size and the variant encumbrance: none by default, and a write of none removes the key", () => {
  const { entity } = cleric();
  expect([itemSize(entity), variantEncumbrance(entity)]).toEqual([null, false]);
  const set = setVariantEncumbrance(setItemSize(entity, "large"), true);
  expect([itemSize(set), variantEncumbrance(set)]).toEqual(["large", true]);
  const unset = setVariantEncumbrance(setItemSize(set, null), false);
  expect(unset.values).toEqual(entity.values);
  expect(unset.values).not.toHaveProperty("carryingSizeOverride");
});

test("an export, an import and a new class keep a custom item with an id and the facts value", () => {
  const added = withCustomItem(cleric(), { name: "New Custom Item", type: "treasure", quantity: 1, notes: "^Odd", weight: 0.5, cost: 2 });
  const character = changed(withFacts(added.character, "weapons/mace", FULL), (entity) => setVariantEncumbrance(setItemSize(entity, "small"), true));
  const withClass = changed(character, (entity) => engine2014().addClass(entity, "wizard"));
  for (const { entity } of [...filesOf(character), withClass]) {
    expect(customItems(entity).map((item) => `custom/${item.id}`)).toEqual([added.identity]);
    expect(factsOf(entity, added.identity)).toMatchObject({ notes: "^Odd" });
    expect(inventoryFor({ entity, play: character.play }).items.find((item) => item.identity === added.identity)?.view).toEqual({
      custom: "treasure",
      facts: { notes: "^Odd", weight: 0.5, cost: 2 },
    });
    expect(factsOf(entity, "weapons/mace")).toEqual(FULL);
    expect([itemSize(entity), variantEncumbrance(entity)]).toEqual(["small", true]);
  }
  // The character still builds with the new class.
  expect(evaluationOf(withClass.entity).built.classes).toContain("wizard");
});
