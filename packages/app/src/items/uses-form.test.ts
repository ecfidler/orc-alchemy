// Tests of the values of the uses form and of the count model of an item (ORC-560, docs/design/inventory.md "The uses
// form", "The count" and "The parts of the uses").
import { beforeAll, describe, expect, test } from "vitest";
import type { ItemUses } from "./facts.ts";
import { itemUses, loadItemData } from "./item-data.ts";
import { costSpend, countOf, optionCountId, optionViews } from "./item-uses.ts";
import { consumableToWrite, NO_USES, newOption, readUsesDraft, usesDraft, usesToWrite } from "./uses-form.ts";

beforeAll(loadItemData);

describe("the draft of the uses form", () => {
  test("the uses of the Staff of Fire make a draft that reads back as the same uses", () => {
    const uses = itemUses("magic-weapons", "staff-of-fire")!;
    const draft = usesDraft(uses, false);
    expect(draft).toMatchObject({ amount: "10", unit: "charge", recharge: "dawn", regains: "roll", roll: "1d6 + 4", consumable: false });
    expect(draft.options.map((row) => [row.name, row.kind, row.amount])).toEqual([
      ["Burning Hands", "cost", "1"],
      ["Fireball", "cost", "3"],
      ["Wall of Fire", "cost", "4"],
    ]);
    expect(readUsesDraft(draft)).toEqual({ uses, consumable: false, problems: {} });
  });

  test("a recharge Other keeps its text, a number comes back as a number, and a chosen cost and own uses read back", () => {
    const uses: ItemUses = {
      amount: 7,
      recharge: "7 days",
      recover: 2,
      options: [
        { name: "Wish", uses: { amount: 1, recharge: "dawn" } },
        { name: "Bolt", cost: "choice" },
      ],
    };
    const draft = usesDraft(uses, true);
    expect(draft).toMatchObject({ recharge: "other", other: "7 days", regains: "number", number: "2", consumable: true });
    expect(readUsesDraft(draft)).toEqual({ uses, consumable: true, problems: {} });
  });

  test("an empty form has no uses; an empty option row is left out", () => {
    const draft = { ...usesDraft(undefined, false), options: [newOption()] };
    expect(draft.recharge).toBeNull();
    expect(readUsesDraft(draft)).toEqual({ consumable: false, problems: {} });
  });

  test("each field with a problem lists it", () => {
    const draft = {
      ...usesDraft(undefined, false),
      amount: "-1",
      recharge: "other" as const,
      options: [
        { name: "", kind: "cost" as const, amount: "2" },
        { name: "Fireball", kind: "cost" as const, amount: "0" },
      ],
    };
    expect(readUsesDraft(draft).problems).toEqual({
      amount: "Type a number of 0 or more.",
      other: "Type when the uses come back.",
      "option-0-name": "Type a name for the option.",
      "option-1-amount": "Type a number of 1 or more.",
    });
    expect(readUsesDraft({ ...usesDraft(undefined, false), amount: "3", recharge: "dawn", regains: "roll" }).problems).toEqual({
      roll: "Type the roll, for example 1d6 + 4.",
    });
  });

  test("an empty form on an SRD item with uses writes the uses that give no count; on a custom item or a Lantern, none", () => {
    expect(usesToWrite("magic-weapons/staff-of-fire", undefined)).toEqual(NO_USES);
    expect(usesToWrite("equipment/lantern-hooded", undefined)).toBeUndefined();
    expect(usesToWrite("custom/abc", undefined)).toBeUndefined();
    expect(countOf(NO_USES, 1, new Map(), "item/x")).toBeUndefined();
  });

  test("a save writes Consumable only when it differs from the source: the item data, or false for a custom item", () => {
    expect(consumableToWrite("other-magic-items/potion-of-healing", true)).toBeUndefined();
    expect(consumableToWrite("other-magic-items/potion-of-healing", false)).toBe(false);
    expect(consumableToWrite("equipment/lantern-hooded", false)).toBeUndefined();
    expect(consumableToWrite("equipment/lantern-hooded", true)).toBe(true);
    expect(consumableToWrite("custom/abc", false)).toBeUndefined();
    expect(consumableToWrite("custom/abc", true)).toBe(true);
  });
});

describe("the count of an item", () => {
  test("the count is the amount times the quantity; the own uses of an option follow the same rule, under their own id", () => {
    const uses: ItemUses = { unit: "charge", amount: 7, recharge: "dawn", options: [{ name: "Luck's Wish", uses: { amount: 1 } }] };
    const spent = new Map([[optionCountId("x/y", "Luck's Wish"), 1]]);
    expect(countOf(uses, 2, spent, "item/x/y")).toMatchObject({ count: 14, left: 14, unit: "charge", comesBack: "Dawn" });
    expect(optionCountId("x/y", "Luck's Wish")).toBe("item/x/y/lucks-wish");
    expect(optionViews(uses, "x/y", 2, spent)).toEqual([
      { name: "Luck's Wish", count: { id: "item/x/y/lucks-wish", left: 1, count: 2, unit: "use", comesBack: null } },
    ]);
  });

  test("a cost spends from the count of the item, and the toast names the item and the option", () => {
    const count = countOf(itemUses("magic-weapons", "staff-of-fire"), 1, new Map([["item/s", 6]]), "item/s")!;
    expect(costSpend("Staff of Fire", "Fireball", count, 3)).toEqual({ id: "item/s", spent: 9, status: "Staff of Fire: Fireball: 3 charges spent, 1 left." });
  });
});
