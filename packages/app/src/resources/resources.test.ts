// The amount rule and the resources of a character, with sheets made by hand (ORC-468, docs/design/features-and-traits.md,
// "The parts of a resource", "The new amounts of a plain use" and "A resource or an option that is not there").
// srd-resources.test.ts checks the SRD data with the engine.
import { describe, expect, test } from "vitest";
import type { FeatureSource, SheetFeatureGroup } from "../engine/feature-identity.ts";
import type { SheetFeature } from "../engine/sheet.ts";
import { type AmountNumbers, type ResourceAmount, resourceAmountAt, type Scaling, scaleResource, stepAt, UNLIMITED } from "./amount.ts";
import { characterResources, DEFAULT_RESOURCE_UNIT, type ResourceData, type ResourceSheet } from "./resources.ts";
import type { SrdResourceRecord } from "./srd-resources.ts";

const numbers = (level: number): AmountNumbers => ({ level, proficiencyBonus: 3, abilityModifier: (a) => (a === "cha" ? -1 : 4) });

describe("the amount rule", () => {
  test("a number, an ability modifier with a minimum, a level times a number, the proficiency bonus times a number", () => {
    expect(resourceAmountAt({ kind: "number", value: 1 }, numbers(5))).toBe(1);
    expect(resourceAmountAt({ kind: "ability", ability: "wis" }, numbers(5))).toBe(4);
    expect(resourceAmountAt({ kind: "ability", ability: "cha", min: 1 }, numbers(5))).toBe(1);
    expect(resourceAmountAt({ kind: "level" }, numbers(7))).toBe(7);
    expect(resourceAmountAt({ kind: "level", times: 5 }, numbers(7))).toBe(35);
    expect(resourceAmountAt({ kind: "proficiency", times: 2 }, numbers(7))).toBe(6);
    expect(resourceAmountAt({ kind: "proficiency", plus: -9, min: 0 }, numbers(7))).toBe(0);
  });

  test("a table by level: the value of the last step at the level, Unlimited, and 0 below the first step", () => {
    const table: ResourceAmount = {
      kind: "table",
      steps: [
        { from: 2, value: 2 },
        { from: 6, value: 4 },
        { from: 20, value: UNLIMITED },
      ],
    };
    expect([1, 2, 5, 6, 19, 20].map((level) => resourceAmountAt(table, numbers(level)))).toEqual([0, 2, 2, 4, 4, "unlimited"]);
    expect(stepAt([], 3)).toBeUndefined();
  });

  test("the die, the facts and the rest rules at a level", () => {
    const resource: Scaling = {
      amount: { kind: "level" },
      rest: [
        { rest: "long", amount: "all" },
        { rest: "short", amount: 4, from: 20 },
      ],
      die: [
        { from: 1, value: 6 },
        { from: 5, value: 8 },
      ],
      facts: [
        {
          label: "Max CR",
          steps: [
            { from: 2, value: "1/4" },
            { from: 4, value: "1/2" },
          ],
        },
      ],
    };
    const at = (level: number) => scaleResource(resource, numbers(level));
    expect(at(1)).toEqual({ amount: 1, rest: [{ rest: "long", amount: "all" }], die: 6, facts: [] });
    expect(at(20)).toEqual({ amount: 20, rest: resource.rest, die: 8, facts: [{ label: "Max CR", value: "1/2" }] });
    expect(scaleResource({ amount: { kind: "number", value: 2 }, rest: [] }, numbers(1))).toEqual({ amount: 2, rest: [], facts: [] });
  });
});

const monk: FeatureSource = { kind: "class", key: "monk" };
const feature = (name: string, source: FeatureSource = monk, group?: SheetFeatureGroup): SheetFeature => ({
  id: `class/${source.kind === "class" ? source.key : ""}/${name}`,
  source,
  level: 2,
  type: "none",
  name,
  text: `${name} text.`,
  ...(group ? { group } : {}),
});
const flurry = feature("Flurry of Blows");
const perfect = feature("Perfect Self");
const kiFeature = feature("Ki");
const pick = (name: string) => feature(name, monk, { kind: "pick", id: "pick/monk/techniques", key: "techniques", name: "Techniques" });

const sheet = (traits: SheetFeature[], level = 5): ResourceSheet => ({
  features: { actions: [], bonusActions: [], reactions: [], traits },
  classes: [{ key: "monk", name: "Monk", level, hitDie: 8, subclass: null }],
  abilities: [],
  proficiencyBonus: 3,
});
const ki: SrdResourceRecord = {
  key: "ki",
  class: "monk",
  level: 2,
  amount: { kind: "level" },
  rest: [{ rest: "short", amount: "all" }],
  replaces: { source: monk, name: "Ki" },
  options: [
    { feature: { source: monk, name: "Flurry of Blows" }, cost: { kind: "fixed", amount: 1 } },
    { feature: { source: monk, name: "Stunning Strike" }, cost: { kind: "fixed", amount: 1 } },
    { feature: { source: monk, name: "Perfect Self" } },
    { selection: "techniques", costs: { "Wave Fist": { kind: "chosen" } } },
  ],
};
const data = (record: SrdResourceRecord = ki): ResourceData => ({ resources: [record], slotCosts: [] });
const KI_GROUP: SheetFeatureGroup = { kind: "resource", id: "resource/monk/ki", key: "ki", name: "Ki" };

describe("the resources of a character", () => {
  test("a resource: its id, count, unit and rest rules, the options that the character has with their group and cost, and the replaced feature", () => {
    const result = characterResources(sheet([kiFeature, flurry, perfect, pick("Wave Fist"), pick("Still Palm")]), data());
    expect(result.resources).toEqual([
      {
        id: "resource/monk/ki",
        key: "ki",
        classKey: "monk",
        group: KI_GROUP,
        name: "Ki",
        text: "Ki text.",
        type: "none",
        replaces: "class/monk/Ki",
        gained: kiFeature.level ?? 0,
        level: 5,
        unit: DEFAULT_RESOURCE_UNIT,
        count: { id: "resource/monk/ki", amount: 5, resources: ["resource/monk/ki"] },
        rest: [{ rest: "short", amount: "all" }],
        facts: [],
        options: ["class/monk/Flurry of Blows", "class/monk/Perfect Self", "class/monk/Wave Fist", "class/monk/Still Palm"],
      },
    ]);
    expect(result.replaced).toEqual(["class/monk/Ki"]);
    const byName = new Map(result.features.traits.map((f) => [f.name, f]));
    expect(byName.get("Flurry of Blows")).toEqual({ ...flurry, group: KI_GROUP, cost: { kind: "fixed", amount: 1 } });
    // An option with no cost spends nothing; a pick of a listed selection loses its pick group.
    expect(byName.get("Perfect Self")).toEqual({ ...perfect, group: KI_GROUP });
    expect(byName.get("Wave Fist")).toEqual({ ...pick("Wave Fist"), group: KI_GROUP, cost: { kind: "chosen" } });
    expect(byName.get("Still Palm")).toEqual({ ...pick("Still Palm"), group: KI_GROUP });
    expect(byName.get("Ki")).toEqual(kiFeature);
  });

  test("without the replaced feature, no resource: each option stays a plain entry, and a pick keeps its pick group", () => {
    const traits = [flurry, perfect, pick("Wave Fist")];
    const result = characterResources(sheet(traits), data());
    expect(result).toEqual({ resources: [], counts: [], features: sheet(traits).features, replaced: [] });
  });

  test("a resource of a higher level than the class: no resource, and its options stay plain entries", () => {
    const result = characterResources(sheet([kiFeature, flurry], 3), data({ ...ki, level: 5 }));
    expect(result.resources).toEqual([]);
    expect(result.features.traits).toEqual([kiFeature, flurry]);
  });

  test("an option of another class or subclass, or with another name, is not an option", () => {
    const fighterFlurry = feature("Flurry of Blows", { kind: "class", key: "fighter" });
    const subclassFlurry = feature("Flurry of Blows", { kind: "class", key: "monk", subclass: "way-of-the-open-hand" });
    const result = characterResources(sheet([kiFeature, fighterFlurry, subclassFlurry]), data());
    expect(result.resources[0].options).toEqual([]);
    expect(result.features.traits).toEqual([kiFeature, fighterFlurry, subclassFlurry]);
  });

  test("a shared count: one count with the larger amount, Unlimited the largest, and a group for each resource", () => {
    const record = (classKey: string, amount: SrdResourceRecord["amount"]): SrdResourceRecord => ({
      key: "channel",
      class: classKey,
      level: 1,
      amount,
      rest: [],
      shared: "channel",
      replaces: { source: { kind: "class", key: classKey }, name: "Channel" },
      options: [],
    });
    const two: ResourceSheet = {
      features: {
        actions: [feature("Channel", { kind: "class", key: "a" }), feature("Channel", { kind: "class", key: "b" })],
        bonusActions: [],
        reactions: [],
        traits: [],
      },
      classes: [
        { key: "a", name: "A", level: 2, hitDie: 8, subclass: null },
        { key: "b", name: "B", level: 9, hitDie: 8, subclass: null },
      ],
      abilities: [],
      proficiencyBonus: 4,
    };
    const counts = (b: SrdResourceRecord["amount"]) =>
      characterResources(two, { resources: [record("a", { kind: "number", value: 3 }), record("b", b)], slotCosts: [] }).counts;
    expect(counts({ kind: "number", value: 1 })).toEqual([
      { id: "shared/channel", amount: 3, shared: "channel", resources: ["resource/a/channel", "resource/b/channel"] },
    ]);
    expect(counts({ kind: "table", steps: [{ from: 9, value: UNLIMITED }] })[0].amount).toBe(UNLIMITED);
    const { resources } = characterResources(two, { resources: [record("a", { kind: "level" }), record("b", { kind: "level" })], slotCosts: [] });
    expect(resources.map((r) => [r.group.id, r.count.id, r.count.amount])).toEqual([
      ["resource/a/channel", "shared/channel", 9],
      ["resource/b/channel", "shared/channel", 9],
    ]);
  });

  test("a feature with a slot cost has the cost and keeps its group", () => {
    const smite = pick("Smite");
    const result = characterResources(sheet([smite]), { resources: [], slotCosts: [{ source: monk, name: "Smite" }] });
    expect(result.features.traits).toEqual([{ ...smite, cost: { kind: "slot" } }]);
  });
});
