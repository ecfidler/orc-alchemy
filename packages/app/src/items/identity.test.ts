// Tests of the item types, the identities and the order of the items (ORC-551, docs/design/inventory.md "The item
// types", "The identity of an item" and "The order of the items").
import { expect, test } from "vitest";
import { ITEM_LISTS, itemIdentity, listType, sortItems } from "./identity.ts";

test("each engine list has its item type", () => {
  expect(Object.fromEntries(ITEM_LISTS.map((list) => [list, listType(list)]))).toEqual({
    weapons: "weapon",
    armor: "armor",
    "magic-weapons": "magic-item",
    "magic-armor": "magic-item",
    "other-magic-items": "magic-item",
    equipment: "gear",
    treasure: "treasure",
  });
});

test("the list is a part of the identity, so one key in two lists has two identities", () => {
  expect(itemIdentity("weapons", "longsword")).toBe("weapons/longsword");
  expect(itemIdentity("equipment", "potion-of-healing")).not.toBe(itemIdentity("other-magic-items", "potion-of-healing"));
});

test("the order: the equipped weapons, armor and magic items, then the other items by type, then Gear and Treasure, each by name", () => {
  const items = [
    { type: "treasure", name: "Ruby", equipped: false },
    { type: "gear", name: "torch", equipped: false },
    { type: "gear", name: "Bedroll", equipped: true },
    { type: "magic-item", name: "Wand of Web", equipped: false },
    { type: "magic-item", name: "Amulet of Health", equipped: true },
    { type: "armor", name: "Shield", equipped: true },
    { type: "armor", name: "Leather", equipped: false },
    { type: "armor", name: "Chain mail", equipped: true },
    { type: "weapon", name: "dagger", equipped: false },
    { type: "weapon", name: "Mace", equipped: true },
    { type: "weapon", name: "Longsword", equipped: true },
  ] as const;
  expect(sortItems(items).map((item) => item.name)).toEqual([
    "Longsword",
    "Mace",
    "Chain mail",
    "Shield",
    "Amulet of Health",
    "dagger",
    "Leather",
    "Wand of Web",
    // Gear has no equip control, so a stored flag does not put it first.
    "Bedroll",
    "torch",
    "Ruby",
  ]);
  expect(items[0].name).toBe("Ruby");
});
