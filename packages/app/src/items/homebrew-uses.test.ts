// Tests of the uses in the record of a homebrew magic item (ORC-568, docs/design/inventory.md "The source of the uses"
// and "The record"): the read, the write, the schema of the port, and the source of a row of a character.

import { ItemUses as PortItemUses } from "@orc-alchemy/engine";
import { isStoredMap } from "@orc-alchemy/engine/2014/stored";
import { describe, expect, test } from "vitest";
import { MI, magicItem, subtypes } from "../compendium/test-magic-items.ts";
import { fighter, inventoryFor, inventoryTestHooks, withFacts, withItem as withListItem } from "../components/test-inventory.tsx";
import { evaluationOf, type SavedCharacter } from "../engine/character-2014.ts";
import type { StoredMap, StoredValue } from "../engine/engine-2014.ts";
import { sheetOf } from "../engine/sheet.ts";
import { withSpent } from "../engine/test-play.ts";
import type { ItemUses } from "./facts.ts";
import { homebrewConsumable, homebrewUses, withHomebrewUses } from "./homebrew-uses.ts";

inventoryTestHooks();

const USES = "~:orc-alchemy.items/uses";
const CONSUMED = "~:orc-alchemy.items/consumed";
const WAND: ItemUses = {
  unit: "charge",
  amount: 7,
  recharge: "dawn",
  recover: "1d6 + 1",
  options: [
    { name: "Fireball", cost: 3 },
    { name: "Bolt", cost: "choice" },
  ],
};
const wand = (uses: ItemUses | undefined = WAND, consumable = false) => withHomebrewUses(magicItem("Wand of Embers", "wand"), uses, consumable);

/** A stored value without the "~:" of its keys. */
const plain = (value: unknown): unknown =>
  Array.isArray(value)
    ? value.map(plain)
    : isStoredMap(value)
      ? Object.fromEntries(Object.entries(value).map(([key, part]) => [key.slice(2), plain(part)]))
      : value;

describe("the record", () => {
  test("the uses and Consumable read back as written, in the shape that the schema of the port accepts", () => {
    const record = wand(WAND, true);
    expect(homebrewUses(record)).toEqual(WAND);
    expect(homebrewConsumable(record)).toBe(true);
    expect(PortItemUses.parse(plain(record[USES])).options?.[1]).toEqual({ name: "Bolt", cost: "chosen" });
  });

  test("a count with only an amount gets the parts that the port needs, and reads back with no unit name", () => {
    const record = wand({ amount: 1, options: [{ name: "Wish", uses: { amount: 1 } }] });
    expect(PortItemUses.parse(plain(record[USES]))).toMatchObject({ unit: "use", amount: 1, recharge: "none", recover: "all" });
    expect(homebrewUses(record)).toEqual({ amount: 1, recharge: "none", recover: "all", options: [{ name: "Wish", uses: { amount: 1, recharge: "none" } }] });
  });

  test("no uses and no Consumable remove the keys; each other key stays", () => {
    const record = { ...wand(WAND, true), "~:my.app/color": "red" };
    expect(withHomebrewUses(record, undefined, false)).toEqual({ ...magicItem("Wand of Embers", "wand"), "~:my.app/color": "red" });
  });

  test("a write keeps the parts of the stored uses that the app does not know, and the range of a cost that the player chooses", () => {
    const stored: StoredMap = {
      ...magicItem("Wand of Embers", "wand"),
      "~:my.app/color": "red",
      [USES]: {
        "~:unit": "charge",
        "~:amount": 7,
        "~:recharge": "dawn",
        "~:recover": "all",
        "~:my.app/source": "p. 7",
        "~:options": [
          { "~:name": "Rats", "~:cost": { "~:min": 1, "~:max": 3 }, "~:note": "A swarm" },
          { "~:name": "Bolt", "~:cost": { "~:min": 1 } },
          { "~:name": "Wish", "~:uses": { "~:amount": 1, "~:recharge": "dawn", "~:my.app/by": "day" }, "~:note": "Once" },
          { "~:name": "Glow", "~:cost": 1, "~:note": "Goes with its option" },
        ],
      },
    };
    const next = withHomebrewUses(
      stored,
      {
        unit: "spark",
        amount: 5,
        options: [
          { name: "Wish", uses: { amount: 2, recharge: "long-rest" } },
          { name: "Bolt", cost: 2 },
          { name: "Rats", cost: "choice" },
          { name: "Dim", cost: "choice" },
        ],
      },
      false,
    );
    expect(next).toEqual({
      ...magicItem("Wand of Embers", "wand"),
      "~:my.app/color": "red",
      [USES]: {
        "~:unit": "spark",
        "~:amount": 5,
        "~:recharge": "none",
        "~:recover": "all",
        "~:my.app/source": "p. 7",
        "~:options": [
          { "~:name": "Wish", "~:uses": { "~:amount": 2, "~:recharge": "long-rest", "~:my.app/by": "day" }, "~:note": "Once" },
          { "~:name": "Bolt", "~:cost": 2 },
          { "~:name": "Rats", "~:cost": { "~:min": 1, "~:max": 3 }, "~:note": "A swarm" },
          { "~:name": "Dim", "~:cost": "chosen" },
        ],
      },
    });
  });

  test("a value that is not valid gives no uses, and a range of the port is a chosen cost", () => {
    for (const bad of ["7", null, [], 3, {}, { "~:amount": "many" }] as StoredValue[]) expect(homebrewUses({ [USES]: bad })).toBeUndefined();
    expect(homebrewConsumable({ [CONSUMED]: "yes" })).toBeUndefined();
    expect(homebrewUses({ [USES]: { "~:amount": 3, "~:options": [7, { "~:name": "Rats", "~:cost": { "~:min": 1, "~:max": 3 } }] } })).toEqual({
      amount: 3,
      options: [{ name: "Rats", cost: "choice" }],
    });
  });
});

describe("the row of a character", () => {
  const ID = "other-magic-items/wand-of-embers";
  type Stored = StoredMap;
  const contentWith = (record: Stored) => ({ homebrew: undefined, magicItems: [record] });
  /** The fighter with an item of the content with the record. */
  const withItem = (record: Stored, list: string, key: string, on = false) => withListItem(fighter(), list, key, on, contentWith(record));
  const withWand = () => withItem(wand(), "other-magic-items", "wand-of-embers");
  const rowOf = (entity: SavedCharacter, record: Stored, identity = ID) => inventoryFor(entity, [record]).items.find((item) => item.identity === identity);

  test("the record gives the count, the options and Consumable", () => {
    const row = rowOf(withWand(), wand());
    expect(row?.count).toMatchObject({ left: 7, count: 7, unit: "charge", comesBack: "Dawn (1d6 + 1)" });
    expect(row?.options?.map((option) => option.name)).toEqual(["Fireball", "Bolt"]);
    expect(row?.usesByHand).toBeUndefined();
    expect(rowOf(withWand(), wand(undefined, true))?.consumable).toBe(true);
  });

  test("one record serves each base item: the row of the key and the base has the count", () => {
    const blade = withHomebrewUses(magicItem("Emberbrand", "weapon", subtypes("longsword", "dagger")), WAND, false);
    const entity = withItem(blade, "magic-weapons", "emberbrand-longsword");
    expect(rowOf(entity, blade, "magic-weapons/emberbrand-longsword")?.count?.count).toBe(7);
  });

  /** The homebrew item sets Charisma to 27, which the SRD item does not do: the build shows which of the two the engine gives. */
  const charisma: StoredMap = {
    [`${MI}modifiers`]: [
      {
        "~:orcpub.modifiers/key": "~:ability-override",
        "~:orcpub.modifiers/args": [{ "~:orcpub.modifiers/keyword-arg": "~:orcpub.dnd.e5.character/cha" }, { "~:orcpub.modifiers/int-arg": 27 }],
      },
    ],
  };
  const charismaOf = ({ entity }: SavedCharacter, record: Stored) => evaluationOf(entity, contentWith(record)).built.abilities.cha;

  test("the engine gives the SRD item for a key that the SRD has, thus the row is the SRD item, with its name, view, link and uses", () => {
    for (const [list, key, record] of [
      ["other-magic-items", "wand-of-fireballs", magicItem("Wand Of Fireballs!", "wand", charisma)],
      // An option key "<key>-<base>" of the homebrew item is the key of an SRD item.
      ["magic-weapons", "giant-slayer-greataxe", magicItem("Giant Slayer", "weapon", { ...charisma, ...subtypes("greataxe", "dagger") })],
      // The key only starts with the key of a homebrew item.
      ["magic-weapons", "giant-slayer-greataxe", magicItem("Giant", "weapon", charisma)],
    ] as const) {
      const entity = withListItem(fighter(), list, key, true);
      const own = withHomebrewUses(record, WAND, true);
      expect(charismaOf(entity, own)).toBe(charismaOf(entity, magicItem("Dull Ring", "ring")));
      const row = rowOf(entity, own, `${list}/${key}`);
      const srd = inventoryFor(entity).items.find((item) => item.identity === `${list}/${key}`);
      expect(srd).toMatchObject({ homebrew: false, view: { list, key } });
      expect(srd?.link?.to).toContain("/srd/");
      expect(row).toEqual(srd);
    }
    // The sheet names the item as the SRD does too.
    const named = sheetOf(withListItem(fighter(), "other-magic-items", "wand-of-fireballs", true), contentWith(magicItem("Wand Of Fireballs!", "wand")));
    expect(named.equipment.magicItems.find((item) => item.key === "wand-of-fireballs")?.name).toBe("Wand of Fireballs");
    // The test sees a homebrew item that the engine does give.
    const wands = withHomebrewUses(magicItem("Wand of Embers", "wand", charisma), WAND, false);
    expect(charismaOf(withItem(wands, "other-magic-items", "wand-of-embers", true), wands)).toBe(27);
  });

  test("a homebrew item of another list is not the item of a row", () => {
    const blade = magicItem("Ember", "weapon", subtypes("longsword", "dagger"));
    const entity = withItem(blade, "magic-weapons", "ember-longsword");
    expect(rowOf(entity, withHomebrewUses(magicItem("Ember", "wand"), WAND, false), "magic-weapons/ember-longsword")).toMatchObject({
      view: { list: "magic-weapons", key: "ember-longsword" },
    });
    expect(rowOf(entity, withHomebrewUses(magicItem("Ember", "wand"), WAND, false), "magic-weapons/ember-longsword")?.view).not.toHaveProperty("record");
  });

  test("the uses by hand stay when the record changes, and the way back gives the uses of the record", () => {
    const byHand = withFacts(withWand(), ID, { uses: { amount: 2 } });
    expect(rowOf(byHand, wand({ ...WAND, amount: 9 }))).toMatchObject({ usesByHand: true, count: { count: 2 } });
    expect(rowOf(withFacts(byHand, ID, { uses: undefined }), wand({ ...WAND, amount: 9 }))?.count?.count).toBe(9);
  });

  test("a spent count above the new amount shows as all spent, and the stored count stays", () => {
    const entity = withSpent(withWand(), [`item/${ID}`, 6]);
    expect(rowOf(entity, wand({ ...WAND, amount: 4 }))?.count).toMatchObject({ left: 0, count: 4 });
    expect(entity.play.spent?.[`item/${ID}`]).toBe(6);
    expect(rowOf(entity, wand())?.count).toMatchObject({ left: 1, count: 7 });
  });
});
