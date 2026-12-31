// The texts of a stat block (docs/design/wild-shape.md "The stat block").
import { beforeAll, expect, test } from "vitest";
import { LANTERN_MOTH } from "../components/stat-block-gallery.tsx";
import { engine2014, type MonsterRecord2014 } from "./engine-2014.ts";
import { loadMonsters } from "./monsters.ts";
import { abilityTexts, defenseFacts, entryName, kindLine, otherFacts } from "./stat-block.ts";

beforeAll(() => loadMonsters());

const srd = (key: string) => engine2014().getRecord("monsters", key) as MonsterRecord2014;
const challengeOf = (monster: MonsterRecord2014) => Object.fromEntries(otherFacts(monster)).Challenge;
const sensesOf = (monster: MonsterRecord2014) => Object.fromEntries(otherFacts(monster)).Senses;

test("the line of the kind has the size, the type, the subtypes and the alignment, and leaves out a missing part", () => {
  expect(kindLine(srd("wolf"))).toBe("Medium beast, unaligned");
  expect(kindLine(srd("quasit"))).toBe("Tiny fiend (demon, shapechanger), chaotic evil");
  expect(kindLine(srd("swarm-of-bats"))).toBe("Medium swarm of tiny beasts, unaligned");
  expect(kindLine(LANTERN_MOTH)).toBe("Small beast");
  expect(kindLine({ ...srd("wolf"), absent: ["size"] })).toBe("Beast, unaligned");
  expect(kindLine({ ...srd("wolf"), alignment: "", absent: ["size", "type"] })).toBe("");
});

test("the facts have the order of the SRD", () => {
  const dragon = srd("adult-red-dragon");
  expect(defenseFacts(dragon)).toEqual([
    ["Armor Class", "19 (natural armor)"],
    ["Hit points", "256 (19d12 + 133)"],
    ["Speed", "40 ft., climb 40 ft., fly 80 ft."],
  ]);
  expect(abilityTexts(dragon).slice(0, 2)).toEqual([
    ["str", "27 (+8)"],
    ["dex", "10 (+0)"],
  ]);
  expect(otherFacts(dragon)).toEqual([
    ["Saving throws", "Dex +6, Con +13, Wis +7, Cha +11"],
    ["Skills", "Perception +13, Stealth +6"],
    ["Damage immunities", "fire"],
    ["Senses", "blindsight 60 ft., darkvision 120 ft., passive Perception 23"],
    ["Languages", "Common, Draconic"],
    ["Challenge", "17 (18,000 XP)"],
  ]);
});

test("the challenge has its XP of the SRD table", () => {
  const wolf = srd("wolf");
  expect([0, 0.125, 0.25, 0.5, 30].map((challenge) => challengeOf({ ...wolf, challenge }))).toEqual([
    "0 (10 XP)",
    "1/8 (25 XP)",
    "1/4 (50 XP)",
    "1/2 (100 XP)",
    "30 (155,000 XP)",
  ]);
  expect(challengeOf({ ...wolf, challenge: 0.75 })).toBe("0.75");
});

test("a missing part of a homebrew creature has no line", () => {
  expect(defenseFacts(LANTERN_MOTH)).toEqual([
    ["Hit points", "9"],
    ["Speed", "10 ft., fly 40 ft."],
  ]);
  expect(defenseFacts({ ...LANTERN_MOTH, speed: "", absent: ["armorClass", "hitPoints"] })).toEqual([]);
  expect(abilityTexts(LANTERN_MOTH).map(([ability]) => ability)).toEqual(["str", "dex", "con", "int", "wis"]);
  expect(otherFacts(LANTERN_MOTH)).toEqual([["Senses", "passive Perception 11"]]);
});

test("missing senses give the passive Perception from the Perception bonus or the Wisdom", () => {
  expect(sensesOf({ ...LANTERN_MOTH, skills: { perception: 5 } })).toBe("passive Perception 15");
  expect(sensesOf({ ...LANTERN_MOTH, abilities: { ...LANTERN_MOTH.abilities, wis: 8 } })).toBe("passive Perception 9");
  expect(sensesOf({ ...LANTERN_MOTH, absent: ["wis"] })).toBeUndefined();
});

test("a negative modifier has a true minus sign, and a skill has its name", () => {
  expect(defenseFacts({ ...srd("wolf"), hitPoints: { mean: 1, dieCount: 1, die: 4, modifier: -1 } })[1]).toEqual(["Hit points", "1 (1d4 − 1)"]);
  expect(abilityTexts(srd("wolf")).at(-1)).toEqual(["cha", "6 (−2)"]);
  expect(otherFacts({ ...srd("wolf"), skills: { "sleight-of-hand": 4 } })[0]).toEqual(["Skills", "Sleight of Hand +4"]);
});

test("the name of an entry has its notes and one period", () => {
  expect(entryName({ name: "Bite", description: "", notes: "Bear Form Only" })).toBe("Bite (Bear Form Only).");
  expect(entryName({ name: "Rampage.", description: "" })).toBe("Rampage.");
});
