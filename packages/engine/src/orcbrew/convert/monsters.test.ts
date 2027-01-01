// The monsters of a stored pack: the values that the converter fills in, and their names in `absent`.
// Spec: docs/design/2014-engine.md ("Races, subraces, backgrounds, feats, invocations, boons, and monsters").

import { describe, expect, it } from "vitest";
import { MonsterRecord2014Schema } from "../../format/srd51-monster-schema.ts";
import { loadMonsters2014 } from "../../rules2014/built-in.ts";
import { withValidForm } from "../play-form.ts";
import type { StoredMap } from "../stored.ts";
import { convert } from "./testing.ts";

const ABILITIES = { "~:str": 6, "~:dex": 15, "~:con": 10, "~:int": 2, "~:wis": 13, "~:cha": 8 };
const WHOLE: StoredMap = {
  "~:name": "Lantern Moth",
  "~:size": "~:small",
  "~:type": "~:beast",
  "~:armor-class": 12,
  "~:hit-points": { "~:mean": 9, "~:die-count": 2, "~:die": 6, "~:modifier": 2 },
  ...ABILITIES,
  "~:challenge": 0,
};

function monsterOf(data: StoredMap) {
  const { packs } = convert({ "Marsh Beasts": { "~:orcpub.dnd.e5/monsters": { "~:lantern-moth": data } } });
  return MonsterRecord2014Schema.parse(packs[0].monsters[0]);
}

const without = (...fields: string[]): StoredMap => Object.fromEntries(Object.entries(WHOLE).filter(([field]) => !fields.includes(field)));

describe("the absent values of a monster", () => {
  it("has no list when the pack has each value, also for a challenge rating of 0", () => {
    expect(monsterOf(WHOLE)).not.toHaveProperty("absent");
  });

  it("names each value that the converter fills in", () => {
    const { absent, ...monster } = monsterOf({ "~:name": "Lantern Moth" });
    expect(absent).toEqual(["size", "type", "armorClass", "hitPoints", "str", "dex", "con", "int", "wis", "cha", "challenge"]);
    expect(monster).toMatchObject({ size: "medium", type: "humanoid", armorClass: 10, abilities: { str: 10 }, challenge: 0 });
  });

  it("names a value that it cannot read", () => {
    expect(monsterOf({ ...WHOLE, "~:size": "~:vast", "~:wis": 40, "~:challenge": "high" }).absent).toEqual(["size", "wis", "challenge"]);
  });

  it.each<[string, StoredMap, number, string[] | undefined]>([
    ["the dice alone", { "~:die-count": 2, "~:die": 6, "~:modifier": 2 }, 9, undefined],
    ["the mean alone", { "~:mean": 9 }, 9, ["hitDice"]],
    ["the mean and a part of the dice", { "~:mean": 9, "~:die": 6 }, 9, ["hitDice"]],
    ["a part of the dice", { "~:die": 6 }, 3, ["hitPoints"]],
  ])("reads the hit points from %s", (_, stored, mean, absent) => {
    const monster = monsterOf({ ...without("~:hit-points"), "~:hit-points": stored });
    expect([monster.hitPoints.mean, monster.absent]).toEqual([mean, absent]);
  });

  it("stays in the creature of a saved form", () => {
    const creature = monsterOf(without("~:challenge"));
    const form = { source: "wild-shape", creature, currentHp: null, hitDiceSpent: 0, unmerged: [], spent: {} };
    expect(withValidForm({ form }).form?.creature.absent).toEqual(["challenge"]);
  });

  it("is on no SRD monster", async () => {
    const { monsters } = await loadMonsters2014();
    expect(monsters.filter((monster) => "absent" in monster)).toEqual([]);
  });
});
