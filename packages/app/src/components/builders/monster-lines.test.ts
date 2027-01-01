import { beforeAll, expect, test } from "vitest";
import { engine2014, loadEngine2014 } from "../../engine/engine-2014.ts";
import { attackLine, speedLine } from "./monster-lines.ts";

beforeAll(async () => {
  await loadEngine2014();
  await engine2014().loadMonsters();
});

const speed = (text: string) => speedLine(text).text;
const attack = (text: string) => attackLine(text).text;

test("the speed line has the values that the sheet reads, or the example", () => {
  expect(speed("40 ft., climb 30 ft.")).toBe("On the sheet: 40 ft., climb 30 ft.");
  expect(speed(" 0 Ft., Fly 60 ft. (hover), swim 30 ft. ")).toBe("On the sheet: 0 ft., fly 60 ft. (hover), swim 30 ft.");
  expect(speed("40")).toBe("Write the speed like this: 40 ft., climb 30 ft., swim 30 ft.");
  expect([speed(""), speed("  ")]).toEqual([undefined, undefined]);
  // The space is that of the longest result: each speed, with hover.
  expect(speed("120 ft., burrow 120 ft., climb 120 ft., fly 120 ft. (hover), swim 120 ft.")).toBe(speedLine("").reserve);
});

test.each([
  ["Melee Weapon Attack: +4 to hit, reach 5 ft., one target. Hit: 7 (2d4 + 2) piercing damage.", "+4 to hit, reach 5 ft., 7 (2d4 + 2) piercing."],
  ["Melee Weapon Attack: -1 to hit, Reach 5 ft., one target. Hit: 1 piercing damage.", "−1 to hit, reach 5 ft., 1 piercing."],
  ["Melee Weapon Attack: +2 to hit, reach 5 ft., one target. Hit: 1 (1d4 - 1) slashing damage.", "+2 to hit, reach 5 ft., 1 (1d4 − 1) slashing."],
  [
    "Ranged Weapon Attack: +5 to hit, range 30/120 ft., one target. Hit: 7 (2d4 + 2) piercing damage plus 3 (1d6) fire damage.",
    "+5 to hit, range 30/120 ft., 7 (2d4 + 2) piercing plus 3 (1d6) fire.",
  ],
])("a text that the sheet reads as an attack gives its numbers: %s", (text, line) => expect(attack(text)).toBe(`On the sheet: ${line}`));

test.each([
  "Claws. +5, 2d6 damage on a hit",
  "Claw attack +5, 2d6",
  "Claws (melee) +5, 2d6 damage",
  "Bite (reach 5 ft.) +5, 2d6 piercing",
  "Claws. +5 bonus to attack, 2d6 slashing",
  "Claws. +5 bonus, 2d6 slashing",
  "Melee Weapon Attack: 2d6 fire damage",
  "Ranged Spell Attack, 2d6 fire damage",
  "Five to hit, one target",
  "One target. Hit: 2d6 fire damage",
])("a text that looks like an attack roll has the example: %s", (text) => expect(attack(text)).toBe(attackLine("").reserve));

test.each([
  "",
  "The imp makes two attacks: one with its bite and one with its claws.",
  "The frog makes one bite attack against a target it is grappling",
  "Each creature takes 7 (2d4 + 2) fire damage, or 2d4 +2 cold damage.",
  "Its allies have a +2 bonus to AC and a speed of +10 ft.",
  "It has a +2 bonus to saving throws, and a −2 penalty to AC.",
  "Each creature takes (2d4) +2 cold damage, on a 5-6 or a 5–6.",
])("another text has no line: %s", (text) => expect(attack(text)).toBeUndefined());

test("each SRD action has the example only when it has an attack roll that the sheet cannot read", () => {
  const odd = engine2014()
    .listRecords("monsters")
    .flatMap(({ record }) => (record.actions ?? []).map((entry) => ({ id: `${record.key}: ${entry.name}`, description: entry.description })))
    .filter(({ description }) => attack(description) === attackLine("").reserve && !/^(melee|ranged)[^:]*attack:/i.test(description.trim()));
  expect(odd.map(({ id }) => id)).toEqual([]);
});
