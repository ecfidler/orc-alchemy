import { beforeAll, expect, test } from "vitest";
import { loadEngine2014, type StoredMap } from "../../engine/engine-2014.ts";
import { AMOUNT_KEY } from "../../resources/pack-keys.ts";
import { writeAmount } from "../../resources/pack-writer.ts";
import { exampleNumbers, previewFeature, usesSentence } from "./uses-example.ts";

beforeAll(() => loadEngine2014());

const LONG = "~:orcpub.dnd.e5.units/long-rest";

test("the example character: proficiency bonus by level, and the modifier of the score", () => {
  const at = (level: number, score: number) => {
    const { proficiencyBonus, abilityModifiers } = exampleNumbers(level, score);
    return [proficiencyBonus, abilityModifiers.wis];
  };
  expect(at(1, 10)).toEqual([2, 0]);
  expect(at(5, 16)).toEqual([3, 3]);
  expect(at(9, 9)).toEqual([4, -1]);
  expect(at(20, 30)).toEqual([6, 10]);
});

test("previewFeature: the sheet section of the type, and the feature as the sheet shows it", () => {
  const preview = (feature: StoredMap) => previewFeature(feature, exampleNumbers(5, 16));
  const undertow = { "~:name": "Undertow", "~:description": "you pull", "~:frequency": { "~:units": LONG, "~:amount": { "~:prof-bonus": true } } };
  expect(preview({ ...undertow, "~:type": "~:reaction" })).toEqual({
    section: "reactions",
    feature: {
      id: "other/undertow",
      source: { kind: "other" },
      level: null,
      type: "reaction",
      name: "Undertow",
      text: "You pull.",
      uses: { amount: 3, recharge: "Long rest", units: "long-rest", name: "Undertow", spent: 0 },
    },
  });
  expect(["~:action", "~:b-action", "~:other", "~:legendary-action"].map((type) => preview({ ...undertow, "~:type": type }).section)).toEqual([
    "actions",
    "bonusActions",
    "traits",
    "traits",
  ]);
  expect(preview({})).toMatchObject({ section: "traits", feature: { type: "none", name: "Unnamed feature", text: "" } });
});

test("the uses of a preview: no unit gives no tag, no amount is 1 use, 0 or fewer is no use, and the app amount wins", () => {
  const usesOf = (frequency: StoredMap, more = {}, level = 5) =>
    previewFeature({ "~:name": "Tide", "~:frequency": frequency, ...more }, exampleNumbers(level, 16)).feature.uses;
  expect(usesOf({ "~:amount": 2 })).toEqual({ amount: 2, recharge: null, units: null, name: "Tide", spent: 0 });
  expect(usesOf({ "~:units": "~:orcpub.dnd.e5.units/day" })).toEqual({ amount: 1, recharge: "Dawn", units: "day", name: "Tide", spent: 0 });
  expect(usesOf({ "~:units": LONG, "~:amount": 0 })).toBeUndefined();
  expect(usesOf({ "~:units": LONG, "~:amount": -2 })).toBeUndefined();
  expect(usesOf({ "~:units": LONG, "~:amount": { "~:ability": "~:wis", "~:plus": -9 } })).toBeUndefined();
  const steps = [
    { from: 1, value: 2 },
    { from: 9, value: "unlimited" as const },
  ];
  const table = { [AMOUNT_KEY]: writeAmount({ kind: "table", steps }) };
  expect(usesOf({ "~:units": LONG, "~:amount": 1 }, table)?.amount).toBe(2);
  expect(usesOf({ "~:units": LONG, "~:amount": 1 }, table, 9)).toMatchObject({ amount: "unlimited", recharge: "Long rest" });
});

test("the one sentence of a scaled amount", () => {
  const sentence = (amount: StoredMap, levelName: string | null = null, level = 5, score = 16) =>
    usesSentence({ "~:frequency": { "~:units": LONG, "~:amount": amount } }, levelName, level, score);
  expect(sentence({ "~:level": true, "~:times": 5 }, "Paladin")).toBe("Uses equal 5 × your paladin level. A level 5 character gets 25.");
  expect(sentence({ "~:level": true })).toBe("Uses equal your character level. A level 5 character gets 5.");
  expect(sentence({ "~:ability": "~:wis", "~:min": 1 })).toBe("Uses equal your Wisdom modifier (minimum 1). A level 5 character with 16 Wisdom gets 3.");
  expect(sentence({ "~:ability": "~:orcpub.dnd.e5.character/int" }, null, 5, 8)).toBe(
    "Uses equal your Intelligence modifier. A level 5 character with 8 Intelligence gets -1.",
  );
  expect(sentence({ "~:prof-bonus": true, "~:plus": 2 })).toBe("Uses equal your proficiency bonus + 2. A level 5 character gets 5.");
  expect(sentence({ "~:prof-bonus": true, "~:plus": -1 }, null, 17)).toBe("Uses equal your proficiency bonus − 1. A level 17 character gets 5.");
  expect(sentence({ "~:plus": 3 })).toBe("Uses equal 3. A level 5 character gets 3.");
  // A minimum that is not a number does not apply, as in the engine.
  expect(sentence({ "~:level": true, "~:min": null })).toBe("Uses equal your character level. A level 5 character gets 5.");
});
