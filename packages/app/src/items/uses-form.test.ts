// Tests of the values of the uses form and of the count model of an item (ORC-560, docs/design/inventory.md "The uses
// form", "The count" and "The parts of the uses").
import { describe, expect, test } from "vitest";
import { fighter, inventoryFor, inventoryTestHooks, withItem } from "../components/test-inventory.tsx";
import { evaluationOf } from "../engine/character-2014.ts";
import { engine2014 } from "../engine/engine-2014.ts";
import { type ItemOption, type ItemUses, shownUses } from "./facts.ts";
import { costSpend, countOf, optionCountId, optionViews } from "./item-uses.ts";
import { consumableToWrite, NO_USES, newOption, readUsesDraft, type UsesDraft, usesDraft, usesToWrite } from "./uses-form.ts";

inventoryTestHooks();

/** What the record of an SRD item gives its row. */
const sourceOf = (list: string, key: string) => inventoryFor(withItem(fighter(), list, key)).items.find((item) => item.identity === `${list}/${key}`)?.source;
const staffUses = () => sourceOf("magic-weapons", "staff-of-fire")!.uses!;

describe("the draft of the uses form", () => {
  test("the uses of the Staff of Fire make a draft that reads back as the same uses", () => {
    const uses = staffUses();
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

  describe("the recharge of the own uses of an option", () => {
    const blink = (own: Omit<NonNullable<ItemOption["uses"]>, "amount"> = {}): ItemOption => ({ name: "Blink", uses: { amount: 1, ...own } });
    /** The own uses of each option after a change of the fields. */
    const ownAfter = (uses: ItemUses, change: Partial<UsesDraft>) =>
      readUsesDraft({ ...usesDraft(uses, false), ...change }).uses?.options?.map((option) => option.uses);

    test("follows the fields after a save, from a recharge and from none", () => {
      const long = { amount: 1, recharge: "long-rest", recover: "all" };
      for (const recharge of ["dawn", "none", undefined])
        for (const amount of [3, undefined]) expect(ownAfter({ amount, recharge, options: [blink({ recharge })] }, { recharge: "long-rest" })).toEqual([long]);
      // The two forms of a default are the same value.
      expect(ownAfter({ amount: 3, options: [blink({ recharge: "none", recover: "all" })] }, { recharge: "long-rest" })).toEqual([long]);
      expect(ownAfter({ amount: 3, recharge: "dawn", recover: "all", options: [blink({ recharge: "dawn" })] }, { regains: "number", number: "2" })).toEqual([
        { amount: 1, recharge: "dawn", recover: 2 },
      ]);
    });

    test("stays when it differs from that of the item", () => {
      const own = { amount: 1, recharge: "7 days" };
      expect(ownAfter({ amount: 3, recharge: "dawn", options: [{ name: "Blink", uses: own }] }, { recharge: "long-rest" })).toEqual([own]);
      expect(ownAfter({ amount: 3, recharge: "dawn", options: [blink()] }, { recharge: "long-rest" })).toEqual([{ amount: 1 }]);
      // Only what comes back differs: the recharge follows the fields.
      expect(
        ownAfter({ amount: 3, recharge: "dawn", recover: "1d4", options: [blink({ recharge: "dawn", recover: "all" })] }, { recharge: "long-rest" }),
      ).toEqual([{ amount: 1, recharge: "long-rest", recover: "all" }]);
    });

    test("an item with no amount and no recharge starts with that of its first option with own uses", () => {
      const other = { name: "Leap", uses: { amount: 2, recharge: "7 days" } };
      const uses = { options: [{ name: "Bolt", cost: 1 }, blink({ recharge: "dawn", recover: 1 }), other] };
      expect(usesDraft(uses, false)).toMatchObject({ amount: "", recharge: "dawn", regains: "number", number: "1" });
      expect(ownAfter(uses, { recharge: "long-rest" })).toEqual([undefined, { amount: 1, recharge: "long-rest", recover: 1 }, other.uses]);
      expect(usesDraft({ ...uses, recharge: "short-rest" }, false).recharge).toBe("short-rest");
      expect(usesDraft({ ...uses, amount: 3 }, false).recharge).toBeNull();
    });

    test("the options of each SRD item with own uses read back as they are", () => {
      const records = engine2014().recordsOf(evaluationOf(fighter().entity).content, "magicItems");
      const lists = records.map(({ record }) => record.uses && shownUses(record.uses));
      const withOwn = lists.flatMap((uses) => (uses?.options?.some((option) => option.uses) ? [uses] : []));
      expect(withOwn.length).toBeGreaterThan(5);
      for (const uses of withOwn) expect(readUsesDraft(usesDraft(uses, false)).uses?.options).toEqual(uses.options);
    });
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
    expect(usesToWrite(undefined, sourceOf("magic-weapons", "staff-of-fire"))).toEqual(NO_USES);
    expect(usesToWrite(undefined, sourceOf("equipment", "lantern-hooded"))).toBeUndefined();
    expect(usesToWrite(undefined)).toBeUndefined();
    expect(countOf(NO_USES, 1, {}, "item/x")).toBeUndefined();
  });

  test("a hidden field gives no value and no problem: a cleared amount leaves only the options and Consumable (ORC-568)", () => {
    const draft = { ...usesDraft({ unit: "charge", amount: 3, recharge: "dawn", options: [{ name: "Fireball", cost: 3 }] }, true), amount: "" };
    expect(readUsesDraft(draft)).toEqual({ uses: { options: [{ name: "Fireball", cost: 3 }] }, consumable: true, problems: {} });
    expect(readUsesDraft({ ...draft, recharge: "other", options: [] })).toEqual({ consumable: true, problems: {} });
  });

  test("the source of a homebrew item is its record: an emptied form writes no uses by hand, and an equal Consumable nothing (ORC-568)", () => {
    expect(usesToWrite(undefined, { uses: { amount: 7 } })).toEqual(NO_USES);
    expect(usesToWrite(undefined, {})).toBeUndefined();
    expect(consumableToWrite(true, { consumable: true })).toBeUndefined();
    expect(consumableToWrite(false, { consumable: true })).toBe(false);
    expect(consumableToWrite(false, {})).toBeUndefined();
  });

  test("a save writes Consumable only when it differs from the source: the item data, or false for a custom item", () => {
    const [potion, lantern] = [sourceOf("other-magic-items", "potion-of-healing"), sourceOf("equipment", "lantern-hooded")];
    expect(consumableToWrite(true, potion)).toBeUndefined();
    expect(consumableToWrite(false, potion)).toBe(false);
    expect(consumableToWrite(false, lantern)).toBeUndefined();
    expect(consumableToWrite(true, lantern)).toBe(true);
    expect(consumableToWrite(false)).toBeUndefined();
    expect(consumableToWrite(true)).toBe(true);
  });
});

describe("the count of an item", () => {
  test("the count is the amount times the quantity; the own uses of an option follow the same rule, under their own id", () => {
    const uses: ItemUses = { unit: "charge", amount: 7, recharge: "dawn", options: [{ name: "Luck's Wish", uses: { amount: 1 } }] };
    const spent = { [optionCountId("x/y", "Luck's Wish")]: 1 };
    expect(countOf(uses, 2, spent, "item/x/y")).toMatchObject({ count: 14, left: 14, unit: "charge", comesBack: "Dawn" });
    expect(optionCountId("x/y", "Luck's Wish")).toBe("item/x/y/lucks-wish");
    expect(optionViews(uses, "x/y", 2, spent)).toEqual([
      { name: "Luck's Wish", count: { id: "item/x/y/lucks-wish", left: 1, count: 2, unit: "use", comesBack: null } },
    ]);
  });

  test("a cost spends from the count of the item, and the toast names the item and the option", () => {
    const count = countOf(staffUses(), 1, { "item/s": 6 }, "item/s")!;
    expect(costSpend("Staff of Fire", "Fireball", count, 3)).toEqual({ id: "item/s", spent: 9, status: "Staff of Fire: Fireball: 3 charges spent, 1 left." });
  });
});
