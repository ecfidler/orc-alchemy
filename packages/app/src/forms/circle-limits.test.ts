// The stored Wild Shape limits of a circle (docs/design/homebrew-forms.md, "Wild Shape limits"; ORC-658): the reader leaves
// out each value that is not valid, and the writer gives what the reader reads.
import { beforeAll, expect, test } from "vitest";
import { loadEngine2014, type StoredMap, type StoredValue } from "../engine/engine-2014.ts";
import { readCircleLimits, withCircleLimits } from "./circle-limits.ts";

beforeAll(() => loadEngine2014());
const PART = "~:orc-alchemy.content/wild-shape";

test("a subclass with no part has none, and a part that is not a map has empty lists", () => {
  expect(readCircleLimits({ "~:name": "Circle of the Weathervane" })).toBeUndefined();
  const parts: StoredValue[] = [{}, null, 3, "x", [1], { "~:limits": 4, "~:other-forms": "x", "~:features": {} }];
  for (const part of parts) expect(readCircleLimits({ [PART]: part })).toEqual({ limits: [], otherForms: [], features: [] });
});

test("a value that is not valid is left out by itself, and the limits are in the order of the levels", () => {
  const step = (from: StoredValue, value: StoredValue) => ({ "~:from": from, "~:value": value }) as StoredMap;
  const form = (key: StoredValue, from: StoredValue, uses: StoredValue, more = {}) => ({ "~:key": key, "~:from": from, "~:uses": uses, ...more }) as StoredMap;
  expect(
    readCircleLimits({
      [PART]: {
        "~:limits": [step(9, 3), step(2, 0.5), step(0, 1), step(21, 1), step(3.5, 1), step(4, 0.3), step(5, "2"), step(9, 4), "x"],
        "~:other-forms": [
          form("~:air-elemental", 10, 2, { "~:name": "Air Elemental", "~:feature": "Storm Forms" }),
          form("~:mist-hound", 6, 1),
          form("~:wolf", 0, 1),
          form("~:bat", 2, 0),
          form("~:elk", 2, 1.5),
          form(null, 2, 1),
          form(7, 2, 1),
          form("~:air-elemental", 12, 1),
          null,
        ],
        "~:features": ["Drift Form", 3, "", "Gale Form"],
      },
    }),
  ).toEqual({
    limits: [
      { from: 2, value: 0.5 },
      { from: 9, value: 3 },
    ],
    otherForms: [
      { key: "air-elemental", name: "Air Elemental", from: 10, uses: 2, feature: "Storm Forms" },
      { key: "mist-hound", name: "Mist Hound", from: 6, uses: 1 },
    ],
    features: ["Drift Form", "Gale Form"],
  });
});

test("the writer gives what the reader reads, and keeps a key that the app does not have", () => {
  const limits = {
    limits: [{ from: 2, value: 0.125 }],
    otherForms: [{ key: "air-elemental", name: "Air Elemental", from: 10, uses: 2, feature: "Storm Forms" }],
    features: ["Drift Form"],
  };
  const item = withCircleLimits({ "~:name": "Circle", [PART]: { "~:later": 1, "~:features": ["Old"] } }, limits);
  expect(item).toMatchObject({ "~:name": "Circle", [PART]: { "~:later": 1 } });
  expect(readCircleLimits(item)).toEqual(limits);
  expect(withCircleLimits(item, { limits: [], otherForms: [], features: [] })[PART]).toEqual({ "~:later": 1, "~:limits": [], "~:other-forms": [] });
});
