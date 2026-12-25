// Tests of the display helpers of the features of a sheet (sheet-features.ts). sheet-features-2014.test.ts tests the features of a character.
import { expect, test } from "vitest";
import { recharge, usesDisplay } from "./sheet-features.ts";

test("uses show as circles up to 8, a pool above 8, and plain text for none or 0 or fewer", () => {
  expect(usesDisplay(undefined)).toEqual({ kind: "plain" });
  expect(usesDisplay(null)).toEqual({ kind: "plain" });
  expect(usesDisplay({ amount: 0 })).toEqual({ kind: "plain" });
  expect(usesDisplay({ amount: -1 })).toEqual({ kind: "plain" });
  // A unit with no amount is 1 use.
  expect(usesDisplay({})).toEqual({ kind: "circles", count: 1 });
  expect(usesDisplay({ amount: null })).toEqual({ kind: "circles", count: 1 });
  expect(usesDisplay({ amount: 8 })).toEqual({ kind: "circles", count: 8 });
  expect(usesDisplay({ amount: 9 })).toEqual({ kind: "pool", max: 9 });
  expect(usesDisplay({ amount: 20 })).toEqual({ kind: "pool", max: 20 });
  // A turn has no circles, also with more than 8 uses (ORC-316).
  expect(usesDisplay({ amount: 1, units: "orcpub.dnd.e5.units/turn" })).toEqual({ kind: "turn" });
  expect(usesDisplay({ amount: 12, units: "~:orcpub.dnd.e5.units/turn" })).toEqual({ kind: "turn" });
  expect(usesDisplay({ amount: 0, units: "orcpub.dnd.e5.units/turn" })).toEqual({ kind: "plain" });
});

// ORC-316 (sheet-interactivity.md, "Feature uses"): the tag of a turn, of the unit day, and of round, minute and hour.
test("a turn says how many; day is Dawn; round, minute and hour keep their words", () => {
  const tagOf = (unit: string, amount = 1) => recharge(`orcpub.dnd.e5.units/${unit}`, amount);
  expect([tagOf("turn"), tagOf("turn", 2), tagOf("day"), tagOf("round"), tagOf("hour"), tagOf("rest"), tagOf("long-rest")]).toEqual([
    "Once per turn",
    "2 per turn",
    "Dawn",
    "Each round",
    "Each hour",
    "Short rest",
    "Long rest",
  ]);
});
