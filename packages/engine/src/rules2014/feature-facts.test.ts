// Spec: docs/design/2014-engine.md ("The facts of a feature", "Uses for each turn", "Limited condition immunities").

import { describe, expect, it } from "vitest";
import { nameToKey } from "../core/template.ts";
import { listRecords } from "../facade.ts";
import { type ClassChoiceSpec2014, ResourceFact2014Schema } from "../format/srd51-class-parts-schema.ts";
import { conditionMenu } from "../play/conditions.ts";
import { playCounts } from "../play/counts.ts";
import { classCharacter2014, playedEntity, playOf } from "../play/testing.ts";
import { evaluate2014 } from "./evaluate.ts";
import { addClass2014, select2014, setClassLevel2014 } from "./lifecycle.ts";
import { scaleResource2014 } from "./resources.ts";
import { setAbilityScores } from "./template.ts";

const SCORES = { str: 16, dex: 14, con: 12, int: 8, wis: 16, cha: 6 };
type Pick = readonly [path: string, key: string];

const builtOf = (levels: Record<string, number>, picks: readonly Pick[] = []) =>
  evaluate2014(setAbilityScores(classCharacter2014(levels, picks), SCORES)).built;

/** The facts of the feature with the name, as "label value". */
const factsOf = (name: string, levels: Record<string, number>, picks?: readonly Pick[]) =>
  builtOf(levels, picks)
    .features.find((feature) => feature.name === name)
    ?.facts?.map(({ label, value }) => `${label} ${value}`);

describe("the facts of a feature", () => {
  it("follow the level of the class, not the level of the character", () => {
    expect(factsOf("Sneak Attack", { rogue: 11 })).toEqual(["Extra damage 6d6"]);
    expect(factsOf("Sneak Attack", { rogue: 1, fighter: 10 })).toEqual(["Extra damage 1d6"]);
  });

  it("read the proficiency bonus and an ability", () => {
    expect(factsOf("Channel Divinity: Turn Undead", { cleric: 5 })).toEqual(["Save DC 14"]);
    expect(factsOf("Jack of All Trades", { bard: 9 })).toEqual(["Ability check bonus +2"]);
  });

  it("give half of the class level, rounded up, and only the attacks that grow", () => {
    expect(factsOf("Arcane Recovery", { wizard: 5 })).toEqual(["Max slot levels to recover 3"]);
    expect(factsOf("Extra Attack", { fighter: 5 })).toEqual(["Attacks 2"]);
    expect(factsOf("Extra Attack", { barbarian: 5 })).toBeUndefined();
  });

  it("have a text without the number at a level", () => {
    expect(factsOf("Divine Intervention", { cleric: 11 })).toEqual(["Chance of success 11%"]);
    expect(factsOf("Divine Intervention", { cleric: 20 })).toEqual(["Chance of success 100%"]);
  });

  it("are not there for a feature with no number", () => {
    expect(builtOf({ rogue: 11 }).features.find(({ name }) => name === "Evasion")).not.toHaveProperty("facts");
  });

  it("give the ki save DC to the resource", () => {
    const ki = builtOf({ monk: 5 }).resources.find(({ name }) => /ki/i.test(name));
    expect(ki?.facts).toContainEqual({ label: "Save DC", value: "14" });
  });

  it("name the picks of the player", () => {
    const picked = (key: string, level: number, picks: readonly Pick[]) => {
      const start = setAbilityScores(setClassLevel2014(addClass2014({ selections: [] }, key), key, level), SCORES);
      const { features } = evaluate2014(picks.reduce((entity, [path, option]) => select2014(entity, path.split("/"), option), start)).built;
      return Object.fromEntries(features.map(({ name, facts }) => [name, facts]));
    };
    const ranger = picked("ranger", 6, [
      ["class/ranger/favored-enemy-1", "type"],
      ["class/ranger/favored-enemy-type", "dragon"],
      ["class/ranger/levels/level-6/favored-enemy-2", "two-humanoid-races"],
      ["class/ranger/favored-enemy-race", "orc"],
      ["class/ranger/favored-enemy-race", "gnoll"],
      ["class/ranger/favored-terrain", "forest"],
      ["class/ranger/favored-terrain", "coast"],
    ]);
    expect(ranger["Favored Enemy"]).toEqual([{ label: "Favored enemies", value: "Dragon, Orc, Gnoll" }]);
    expect(ranger["Natural Explorer"]).toEqual([{ label: "Favored terrains", value: "Forest, Coast" }]);
    expect(picked("ranger", 6, [])["Natural Explorer"]).toBeUndefined();
    const druid = picked("druid", 3, [
      ["class/druid/levels/level-2/druid-circle", "circle-of-the-land"],
      ["class/druid/levels/level-2/druid-circle/circle-of-the-land/land-type", "swamp"],
    ]);
    expect(druid["Circle Spells"]).toEqual([{ label: "Land", value: "Swamp" }]);
  });

  it("name the picks in a feature that the class or the subclass has", () => {
    const records = [...listRecords("classes", { rules: "2014" }), ...listRecords("subclasses", { rules: "2014" })];
    const featureOf = (choice: ClassChoiceSpec2014): string[] => [
      ...(choice.pickFact ? [choice.pickFact.feature] : []),
      ...(choice.options ?? []).flatMap((option) => (option.choices ?? []).flatMap(featureOf)),
    ];
    for (const {
      record: { choices = [], features = [] },
    } of records) {
      const keys = features.map(({ key, name }) => key ?? nameToKey(name));
      for (const feature of choices.flatMap(featureOf)) expect(keys).toContain(feature);
    }
  });
});

describe("the number of a fact", () => {
  const numbers = {
    level: 5,
    proficiencyBonus: 3,
    abilityModifiers: { str: 3, dex: 2, con: 1, int: -1, wis: 3, cha: -2 },
    abilities: SCORES,
  };
  const textOf = (value: string, number: object) => {
    const fact = ResourceFact2014Schema.parse({ label: "Bonus", steps: [{ from: 1, value }], number });
    return scaleResource2014({ amount: { kind: "number", value: 1 }, rest: [], facts: [fact] }, numbers).facts[0]?.value;
  };

  it("has its sign, with a true minus", () => {
    expect(textOf("1d8{+n}", { abilities: ["str"] })).toBe("1d8+3");
    expect(textOf("1d8{+n}", { abilities: ["cha"] })).toBe("1d8\u22122");
    expect(textOf("{n} ft.", { abilities: ["cha"] })).toBe("\u22122 ft.");
  });

  it("takes the highest ability, the score, the rounding and the minimum", () => {
    expect(textOf("{n}", { abilities: ["dex", "wis"] })).toBe("3");
    expect(textOf("{n}", { score: "str" })).toBe("16");
    expect(textOf("{n}", { proficiency: 0.5 })).toBe("1");
    expect(textOf("{n}", { proficiency: 0.5, roundUp: true })).toBe("2");
    expect(textOf("{n}", { abilities: ["cha"], min: 1 })).toBe("1");
  });

  it("must be in a step, and a step with a mark must have it", () => {
    const steps = (value: string) => ({ label: "Bonus", steps: [{ from: 1, value }] });
    expect(ResourceFact2014Schema.safeParse(steps("{n}")).success).toBe(false);
    expect(ResourceFact2014Schema.safeParse({ ...steps("1d6"), number: { plus: 1 } }).success).toBe(false);
    expect(ResourceFact2014Schema.safeParse(steps("1d6")).success).toBe(true);
  });
});

describe("the uses for each turn", () => {
  it("are on the feature and are not counted", () => {
    const character = playedEntity(classCharacter2014({ rogue: 1 }));
    const sneakAttack = character.built.features.find(({ name }) => name === "Sneak Attack");
    expect(sneakAttack?.uses).toEqual({ amount: 1, recharge: "turn" });
    expect(playCounts(character).map(({ id }) => id)).not.toContain(sneakAttack?.id);
  });
});

describe("the limited condition immunities", () => {
  it("of Nature's Ward are not immunities in the condition menu", () => {
    const character = playedEntity(classCharacter2014({ druid: 10 }));
    const { conditionImmunities, limitedConditionImmunities } = character.built;
    expect(limitedConditionImmunities).toEqual([
      { condition: "charmed", against: "elementals or fey" },
      { condition: "frightened", against: "elementals or fey" },
    ]);
    expect(conditionImmunities).not.toContain("charmed");
    const immune = conditionMenu(playOf(character), character).filter(({ notes }) => notes.includes("immune"));
    expect(immune.map(({ condition }) => condition)).not.toContain("charmed");
  });
});
