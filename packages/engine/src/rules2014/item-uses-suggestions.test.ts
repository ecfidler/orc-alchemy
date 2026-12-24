// Tests of the reader of the uses in the text of an item (ORC-568, docs/design/homebrew-forms.md "Suggested uses"): the
// options with their costs, the places in the text and the hint. srd51-content.test.ts tests the amount and the
// recharge against the SRD records (suggestItemUses).
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { loadPack2014 } from "../format/srd51-load.ts";
import type { ItemUseCost, Pack2014 } from "../format/srd51-schema.ts";
import { type ItemUsesReading, readItemUses, suggestItemUses } from "./item-uses-suggestions.ts";

const SRD51 = loadPack2014(JSON.parse(readFileSync(resolve(import.meta.dirname, "../../content/srd51.json"), "utf8")) as unknown).pack as Pack2014;

const optionsOf = (reading: ItemUsesReading | null) =>
  reading?.kind === "suggestion" ? (reading.uses.options ?? []).map(({ name, cost }) => [name, cost]) : null;
const phrases = (text: string) => readItemUses(text)?.spans.map(({ start, end }) => text.slice(start, end));

describe("the options in the text", () => {
  it("reads the names and the costs of a list, with the names in title case", () => {
    const text = "The wand has 7 charges. Spend them to cast burning hands (1 charge), fireball (3 charges), or wall of fire (4 charges).";
    expect(optionsOf(readItemUses(text))).toEqual([
      ["Burning Hands", 1],
      ["Fireball", 3],
      ["Wall of Fire", 4],
    ]);
  });

  it("reads a chosen cost, and a cost per spell level as a chosen cost", () => {
    expect(optionsOf(readItemUses("It has 7 charges. You can spend 1 or more of its charges to cast the lightning bolt spell."))).toEqual([
      ["Lightning Bolt", "chosen"],
    ]);
    expect(optionsOf(readItemUses("It has 7 charges: cure wounds (1 charge per spell level, up to 4th)."))).toEqual([["Cure Wounds", "chosen"]]);
  });

  it("reads a list with bullets", () => {
    expect(optionsOf(readItemUses("It has 5 charges.\n• Gust of wind (2 charges)\n- Create or destroy water (one charge)"))).toEqual([
      ["Gust of Wind", 2],
      ["Create or Destroy Water", 1],
    ]);
  });

  it("gives no option for words that are not a name", () => {
    expect(optionsOf(readItemUses("It has 5 charges. If you use its power (2 charges), roll a d20."))).toEqual([]);
    expect(optionsOf(readItemUses("It has 5 charges. On a hit (1 charge), it burns. The next level (2 charges) is louder."))).toEqual([]);
    expect(optionsOf(readItemUses("It has 5 charges. On a failed save (1 charge), it burns."))).toEqual([]);
    expect(optionsOf(readItemUses("It has 5 charges. You can expend 1 or more of its charges to cast one of the following spells: light."))).toEqual([]);
  });

  it("gives each option of an SRD item as the record stores it", () => {
    const costOf = (cost: ItemUseCost | undefined) => (typeof cost === "object" ? "chosen" : cost);
    let agree = 0;
    let options = 0;
    const wrong: string[] = [];
    for (const item of SRD51.magicItems) {
      const found = optionsOf(readItemUses(item.description ?? "")) ?? [];
      if (found.length === 0) continue;
      const stored = new Map((item.uses?.options ?? []).map((option) => [option.name, costOf(option.cost)]));
      const bad = found.filter(([name, cost]) => stored.get(String(name)) !== cost);
      options += found.length;
      if (bad.length === 0) agree += 1;
      else wrong.push(`${item.key}: ${JSON.stringify(bad)}`);
    }
    expect(wrong).toEqual([]);
    expect(agree).toBe(12);
    // Each cost in parentheses of the 12 texts, and the chosen cost of three wands.
    expect(options).toBe(59);
  });
});

describe("the amount and the recharge", () => {
  const has7 = (regain: string) => `The wand has 7 charges and ${regain}.`;

  it.each([
    ["regains 1d6 + 1 charges daily at dawn", "dawn", "1d6 + 1"],
    ["regains all expended charges at dawn", "dawn", "all"],
    ["regains 1d6 + 1 expended charges each dawn", "dawn", "1d6 + 1"],
    ["regains one charge each day at dawn", "dawn", 1],
    ["regains all charges when you finish a long rest", "long-rest", "all"],
    ["regains 2 expended charges when you finish a short rest", "short-rest", 2],
    ["regains all of its charges when you finish a short or long rest", "short-rest", "all"],
    ["recovers 1d3 charges daily at dawn", "dawn", "1d3"],
  ])("reads when the charges come back: %s", (regain, recharge, recover) => {
    expect(readItemUses(has7(regain))).toMatchObject({ kind: "suggestion", uses: { unit: "charge", amount: 7, recharge, recover } });
    expect(phrases(has7(regain))).toEqual(["has 7 charges", regain]);
  });

  it.each([
    ["The wand has 3 charges. 1d3 expended charges are regained daily at dawn.", 3, "1d3"],
    ["The wand has 4 charges that recharge at dawn.", 4, "all"],
  ])("reads the other words for charges that come back: %s", (text, amount, recover) => {
    expect(suggestItemUses(text)).toEqual({ unit: "charge", amount, recharge: "dawn", recover });
  });

  it.each([
    "The wand has 3 charges and recovers 1d3 charges at midnight.",
    "The wand has 3 charges. 1d3 expended charges are regained at midnight.",
    "The wand has 4 charges that recharge at midnight.",
    "The wand has 4 charges and regains half of its spent charges at dawn.",
  ])("gives a hint for the words that the rules do not read in full: %s", (text) => {
    expect(readItemUses(text)?.kind).toBe("hint");
  });

  it("reads no return of charges from hit points that come back for a charge", () => {
    const text = "The staff has 3 charges. As an action, you regain 2d8 hit points by expending 1 charge.";
    expect(readItemUses(text)).toMatchObject({ kind: "suggestion", uses: { unit: "charge", amount: 3, recharge: "none" } });
    expect(phrases(text)).toEqual(["has 3 charges"]);
  });

  it("gives a hint for charges that come back at a time that the rules do not read", () => {
    const text = has7("regains 1d6 charges at midnight");
    expect(readItemUses(text)?.kind).toBe("hint");
    expect(phrases(text)).toEqual(["has 7 charges", "regains 1d6 charges"]);
    expect(suggestItemUses("The wand has 7 charges. It doesn't regain charges.")).toMatchObject({ amount: 7, recharge: "none" });
  });

  it("reads no amount from the charges that are left, and gives a hint for two different amounts", () => {
    expect(suggestItemUses("If the wand has 3 charges left, it glows. The wand has 7 charges.")?.amount).toBe(7);
    expect(suggestItemUses("If the wand has 3 charges remaining, it glows. The wand has 7 charges.")?.amount).toBe(7);
    expect(suggestItemUses("The wand has 7 charges. While it has 7 charges, it glows.")?.amount).toBe(7);
    const two = "The wand has 7 charges. The orb has 3 charges.";
    expect(readItemUses(two)?.kind).toBe("hint");
    expect(phrases(two)).toEqual(["has 7 charges", "has 3 charges"]);
  });

  it("reads a time in days only when it is about a use", () => {
    expect(suggestItemUses("The horn can't be used again until 7 days have passed.")).toMatchObject({ amount: 1, recharge: "7 days" });
    expect(suggestItemUses("The horn can't be blown again until 7 days have passed.")).toEqual({ unit: "use", amount: 1, recharge: "7 days", recover: "all" });
    expect(readItemUses("If you use this item, you are cursed until three days have passed.")).toBeNull();
    expect(readItemUses("You can't remove it until three days have passed.")).toBeNull();
    expect(readItemUses("Once used, it hums. You can't remove it until three days have passed.")).toBeNull();
    expect(readItemUses("You can use an action to curse a creature until three days have passed.")).toBeNull();
  });

  it.each([
    ["You can use this property three times, and it can't be used again until the next dawn.", 3, "dawn"],
    ["You can use this property once, and it can't be used again until the next dawn.", 1, "dawn"],
    ["The horn can be used twice, then it can't be used again until the next dawn.", 2, "dawn"],
    ["You can cast fly from it 4 times, and it can't be used again until you finish a long rest.", 4, "long-rest"],
    ["You can cast invisibility from it, targeting a creature up to 3 times your size, and it can't be used again until the next dawn.", 1, "dawn"],
    ["It can't be used again until you finish a short or long rest.", 1, "short-rest"],
    ["It can't be used again until you finish a long or short rest.", 1, "short-rest"],
    ["It can't be used again until you finish a long rest.", 1, "long-rest"],
    ["You can use it to jump. A creature that you hit three times falls. It can't be used again until the next dawn.", 1, "dawn"],
    ["You can use this property three times. It can't be used again until the next dawn.", 3, "dawn"],
    ["You can cast fly from it twice. The ring can't be used again until you finish a long rest.", 2, "long-rest"],
    ["You can use this property three times. It can't be used again until 7 days have passed.", 3, "7 days"],
    ["You can use the bell three times. It is loud. It can't be used again until the next dawn.", 1, "dawn"],
  ])("reads the number of uses in the sentence of the cooldown, or in the one before it: %s", (text, amount, recharge) => {
    expect(suggestItemUses(text)).toEqual({ unit: "use", amount, recharge, recover: "all" });
  });
});

describe("Markdown emphasis", () => {
  it.each(["**Fireball** (3 charges)", "*fireball* (3 charges)", "_fireball_ (3 charges)", "**Fireball (3 charges)**"])("reads the option of %s", (option) => {
    for (const before of ["It has 7 charges: ", "It has 7 charges for these spells\n", "It has 7 charges.\n* "])
      expect(optionsOf(readItemUses(before + option)), before).toEqual([["Fireball", 3]]);
  });

  it("counts the places in the original text", () => {
    expect(phrases("**Charges.** The wand has **7 charges**:\n* **Fireball** (3 charges)\n* _Wall of fire_ (4 charges)")).toEqual([
      "has **7 charges",
      "Fireball** (3 charges)",
      "Wall of fire_ (4 charges)",
    ]);
  });
});

describe("the places in the text", () => {
  it("counts in the original text, also with curly quotes and more than one space", () => {
    const text = "  It’s old.\n\nThe  wand has\n7 charges, and regains 1d6 + 1 expended charges daily at dawn.";
    expect(phrases(text)).toEqual(["has\n7 charges", "regains 1d6 + 1 expended charges daily at dawn"]);
    expect(phrases("Once used, it can’t be used again until the next dawn.")).toEqual(["can’t be used again until the next dawn"]);
  });
});

describe("the hint", () => {
  it.each([
    "The wand has a number of charges.",
    "The wand regains all expended charges daily at dawn.",
    "It regains its expended uses at dawn.",
    "You can expend 1 charge to cast light.",
    "You can cast fireball (3 charges) with it.",
  ])("shows for a text with no clear amount: %s", (text) => {
    expect(readItemUses(text)?.kind).toBe("hint");
    expect(suggestItemUses(text)).toBeNull();
  });

  it.each([
    "When you charge 20 feet, you hit harder.",
    "The knight leads the charge, free of charge.",
    "The town has charges against you.",
    "This tool has many uses. The caster uses it.",
    "The spell is expended without effect.",
    "",
  ])("does not show for: %s", (text) => {
    expect(readItemUses(text)).toBeNull();
  });

  it("does not show with a suggestion, nor for an SRD item with no uses", () => {
    expect(readItemUses("It has 3 charges. A number of charges come back.")?.kind).toBe("suggestion");
    expect(SRD51.magicItems.filter((item) => !item.uses && readItemUses(item.description ?? "") !== null).map((item) => item.key)).toEqual([]);
  });
});
