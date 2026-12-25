import { describe, expect, it } from "vitest";
import type { AmountNumbers2014 } from "../rules2014/index.ts";
import { evaluateStoredFeatures, readStoredFeatures } from "./form-features.ts";
import type { StoredMap } from "./stored.ts";

const LONG = "~:orcpub.dnd.e5.units/long-rest";
const numbers = (level: number): AmountNumbers2014 => ({
  level,
  proficiencyBonus: 3,
  abilityModifiers: { str: 3, dex: 3, con: 3, int: 3, wis: 3, cha: 3 },
});

const STRIKE: StoredMap = { "~:name": "Kettle Strike", "~:type": "~:action", "~:orc-alchemy.content/cost": { "~:resource": "~:steam", "~:amount": 2 } };
const TIDE: StoredMap = { "~:name": "Tide", "~:frequency": { "~:units": LONG, "~:amount": { "~:level": true, "~:times": 5 } } };
const STEAM: StoredMap = { "~:key": "~:steam", "~:level": 2, "~:amount": { "~:kind": "~:proficiency", "~:times": 2 } };
const ITEM: StoredMap = {
  "~:traits": [STRIKE, TIDE, TIDE],
  "~:orc-alchemy.content/resources": [STEAM, { "~:key": "~:no-amount", "~:level": 1 }],
  "~:orc-alchemy.content/pick-costs": [{ "~:selection": "~:gadgets", "~:resource": "~:steam", "~:amount": 1 }],
};

describe("the features of a stored item for a form", () => {
  it("are the records of the converter, and a value that it cannot read is left out", () => {
    const { features = [], resources = [] } = readStoredFeatures(ITEM);
    expect(features.map(({ name }) => name)).toEqual(["Kettle Strike", "Tide", "Tide"]);
    expect(resources.map(({ key, name }) => [key, name])).toEqual([["steam", "steam"]]);
  });

  it("have their uses at the level, with no class", () => {
    const { features, resources } = evaluateStoredFeatures({ "~:traits": [TIDE, TIDE] }, { numbers: numbers(5) });
    expect(features.map(({ id, uses }) => [id, uses])).toEqual([
      ["other/tide", { amount: 25, recharge: "long-rest" }],
      ["other/tide-2", { amount: 25, recharge: "long-rest" }],
    ]);
    expect(resources).toEqual([]);
  });

  it("are options of the resources of the class from the level of the resource, with the picks", () => {
    const picks = [{ selectionKey: "gadgets", name: "Hook", text: "A hook." }];
    const at = (level: number) => evaluateStoredFeatures(ITEM, { numbers: numbers(level), classKey: "tinker", subclassKey: "boiler", picks }).resources;
    expect(at(1)).toEqual([]);
    expect(at(2)).toMatchObject([
      {
        id: "resource/tinker/steam",
        max: 6,
        options: [
          { featureId: "subclass/tinker/boiler/kettle-strike", cost: { kind: "fixed", amount: 2 } },
          { featureId: "subclass/tinker/boiler/gadgets/hook", cost: { kind: "fixed", amount: 1 } },
        ],
      },
    ]);
  });
});
