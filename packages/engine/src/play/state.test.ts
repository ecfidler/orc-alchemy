import { expect, it } from "vitest";
import { evaluate, initialPlayState } from "../index.ts";
import { exportCharacter, importCharacter } from "../orcbrew/index.ts";
import { transitToEntity2014 } from "../orcbrew/strict-entity.ts";
import { EQUIPMENT, readStrict, withItems } from "../orcbrew/testing.ts";
import { withinLimits2014 } from "./limits.ts";
import type { PlayState } from "./state.ts";

const strict = readStrict("characters", "fighter-3-wizard-2");
const built = evaluate(transitToEntity2014(strict), { rules: "2014" }).built;

it("gives a rested character full hit points, and nothing spent", () => {
  expect(initialPlayState(built)).toEqual({
    currentHp: built.maxHitPoints,
    tempHp: 0,
    deathSaves: { successes: 0, failures: 0 },
    hitDiceSpent: {},
    spent: {},
    slotsSpent: { regular: {}, pact: 0 },
    concentration: null,
    conditions: [],
    exhaustion: 0,
    inspiration: false,
  });
});

it("keeps the spent count of an item through a file", () => {
  const wand = { [`${EQUIPMENT}quantity`]: 1, [`${EQUIPMENT}equipped?`]: true };
  const { entity } = importCharacter(withItems(strict, "other-magic-items", { "wand-of-magic-missiles": wand }));
  const play: PlayState = { ...initialPlayState(built), spent: { "item/other-magic-items/wand-of-magic-missiles": 2 } };
  expect(importCharacter(JSON.stringify(exportCharacter({ entity, play }))).play).toEqual(play);
});

it("limits each count to what the character has", () => {
  const play: PlayState = {
    ...initialPlayState(built),
    currentHp: 999,
    hitDiceSpent: { d10: 9, d6: 1, d12: 1 },
    spent: { a: 5, b: 5, c: 5 },
    slotsSpent: { regular: { 1: 9, 5: 1 }, pact: 2 },
  };
  const amounts = new Map<string, number | "unlimited">([
    ["a", 2],
    ["b", "unlimited"],
  ]);
  expect(withinLimits2014(play, { ...built, amounts })).toEqual({
    ...play,
    currentHp: built.maxHitPoints,
    hitDiceSpent: { d10: 3, d6: 1 },
    spent: { a: 2, c: 5 },
    slotsSpent: { regular: { 1: 3 }, pact: 0 },
  });
  expect(withinLimits2014({ ...play, exhaustion: 4 }, { ...built, amounts }).currentHp).toBe(Math.floor(built.maxHitPoints / 2));
});
