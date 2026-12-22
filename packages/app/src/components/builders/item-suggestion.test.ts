// Tests of the reading of the text of a magic item (ORC-568, docs/design/homebrew-forms.md "Suggested uses").
import { expect, test } from "vitest";
import { readItemText } from "./item-suggestion.ts";

const WAND =
  "This wand is warm. The wand has 7 charges. Spend them to cast fireball (3 charges) or wall of fire (4 charges). It glows. It regains 1d6 + 1 expended charges daily at dawn.";

test("the suggestion has the fields, the options, the words, and the sentences with … where they are apart", () => {
  const reading = readItemText(WAND);
  expect(reading).toMatchObject({
    kind: "suggestion",
    text: "7 charges, dawn, regains 1d6 + 1, 2 options",
    quote: "The wand has 7 charges. Spend them to cast fireball (3 charges) or wall of fire (4 charges). … It regains 1d6 + 1 expended charges daily at dawn.",
    draft: { amount: "7", unit: "charge", recharge: "dawn", regains: "roll", roll: "1d6 + 1", consumable: false },
  });
  expect(reading?.kind === "suggestion" && reading.draft.options.map((row) => [row.name, row.kind, row.amount])).toEqual([
    ["Fireball", "cost", "3"],
    ["Wall of Fire", "cost", "4"],
  ]);
  const first = reading!.matches[0].phrase;
  expect(WAND.slice(first.start, first.end)).toBe("has 7 charges");
});

test("the words of one use, of a recharge with days, and of charges that do not come back", () => {
  const words = (text: string) => {
    const reading = readItemText(text);
    return reading?.kind === "suggestion" ? reading.text : null;
  };
  expect(words("Once used, it can't be used again until the next dawn.")).toBe("1 use, dawn");
  expect(words("Once used, it can't be used again until you finish a long rest.")).toBe("1 use, long rest");
  expect(words("Once used, it can't be used again until seven days have passed.")).toBe("1 use, 7 days");
  expect(words("It has 3 charges. You can spend 1 or more of its charges to cast the web spell.")).toBe("3 charges, 1 option");
  expect(readItemText("Once used, it can't be used again until the next dawn.")).toMatchObject({ draft: { amount: "1", unit: "" } });
});

test("a text with no clear amount is a hint, and a text with no uses is nothing", () => {
  expect(readItemText("It is old. It has a number of charges.")).toMatchObject({ kind: "hint", quote: "It has a number of charges." });
  expect(readItemText("A plain ring.")).toBeNull();
});
