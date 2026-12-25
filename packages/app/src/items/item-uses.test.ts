import { describe, expect, test } from "vitest";
import { rowCount, usesTag } from "./item-uses.ts";

describe("the count and its tag", () => {
  test("the count of a row is the amount times the quantity", () => {
    expect(rowCount(7, 2)).toBe(14);
    expect(rowCount(1, 2)).toBe(2);
    expect(rowCount(7, 0)).toBe(0);
    expect(rowCount(undefined, 2)).toBeUndefined();
  });

  test("the tag names the recharge and what comes back when it is not all", () => {
    expect(usesTag({ recharge: "long-rest", recover: "all" })).toBe("Long rest");
    expect(usesTag({ recharge: "short-rest", recover: 1 })).toBe("Short rest (1)");
    expect(usesTag({ recharge: "turn", amount: 1 })).toBe("Once per turn");
    expect(usesTag({ recharge: "7 days", recover: "all" })).toBe("7 days");
    expect(usesTag({ recharge: "none" })).toBeNull();
    expect(usesTag({})).toBeNull();
  });
});
