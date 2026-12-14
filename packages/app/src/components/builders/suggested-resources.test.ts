// The rules for a resource and an option (ORC-479; docs/design/homebrew-forms.md, "Rules for a resource and an
// option"), on the test pack, and the conversion of a suggestion to the stored keys.
import { describe, expect, test } from "vitest";
import { tag } from "../../engine/content.ts";
import { readAmount, readFeatureCost, readPickCosts, readResource } from "../../resources/pack-resources.ts";
import { featureCost, withFeatureCost, withPickCost } from "./cost-form.ts";
import { suggestedUsesValue, suggestItemResources, toResourceRecord } from "./suggested-resources.ts";
import { readFeatureText } from "./suggested-uses.ts";
import { RESOURCE_CASES, RESOURCE_PACK, type ResourcePackItem, resourcePackRecord } from "./test-suggestion-pack.ts";

const suggest = (item: ResourcePackItem) => suggestItemResources(resourcePackRecord(item), { ...item.context, selections: item.selections });

describe("the test pack", () => {
  describe.each(RESOURCE_PACK.map((item) => [item.name, item] as const))("%s", (_, item) => {
    const result = suggest(item);
    test.each(item.features.map((f, i) => [f.name, f, i] as const))("%s", (_name, feature, i) => {
      const resource = result.resources.find((r) => r.feature === i);
      if (feature.resource) expect(resource).toMatchObject({ name: feature.name, text: feature.description, ...feature.resource });
      else expect(resource).toBeUndefined();
      expect(result.options.find((o) => o.feature === i)?.cost ?? null).toEqual(feature.option);
    });

    test("the selections", () => {
      for (const [key, cost] of Object.entries(item.selectionCosts ?? {})) {
        const found = result.selections.find((s) => s.selection === key);
        if (cost === null) expect(found, key).toBeUndefined();
        else expect({ ...found?.cost, same: found?.same }, key).toEqual(cost);
      }
    });
  });

  test("has a feature or a selection for each case", () => {
    const covered = new Set(RESOURCE_PACK.flatMap((item) => [...(item.covers ?? []), ...item.features.flatMap((f) => f.covers)]));
    expect(RESOURCE_CASES.filter((c) => !covered.has(c))).toEqual([]);
  });
});

describe("the matches", () => {
  const tinker = RESOURCE_PACK[0];
  const result = suggest(tinker);

  test("a resource has the sentence of the pool, and the change of the die in the other feature", () => {
    const focus = result.resources.find((r) => r.key === "focus-reserve")!;
    expect(focus.match.quote).toBe("You have a number of focus dice equal to twice your proficiency bonus, and they are d6s.");
    expect(focus.changes).toEqual([{ feature: 2, match: expect.objectContaining({ quote: "Your focus dice become d8s." }) }]);
  });

  test("a change of the count in another feature of a higher level is a step of the count; another unit is not", () => {
    const cogs = suggest(RESOURCE_PACK.find((item) => item.name === "Clockwork Path (tinker)")!).resources;
    expect(cogs.map((r) => r.key)).toEqual(["cog-reserve"]);
    expect(cogs[0].changes.map((c) => [c.feature, c.match.quote])).toEqual([
      [1, "You gain one more cog charge."],
      [2, "At 15th level, you have 5 cog charges."],
    ]);
    const low = suggestItemResources(
      {
        "~:traits": [
          { "~:name": "Cogs", "~:level": 5, "~:description": "You have 2 cog charges." },
          { "~:name": "Early Cogs", "~:level": 3, "~:description": "You gain one more cog charge." },
        ],
      },
      { classKey: "tinker" },
    ).resources[0];
    expect([low.amount, low.changes]).toEqual([{ kind: "number", value: 2 }, []]);
  });

  test("an option has its cost sentence; a name prefix has none", () => {
    const vent = result.options.find((o) => o.name === "Vent")!;
    expect(vent.rule).toBe("cost");
    expect(tinker.features[vent.feature].description.slice(vent.match!.phrase.start, vent.match!.phrase.end)).toBe("spend up to 3 steam points");
    const whistle = result.options.find((o) => o.name === "Steam Engine: Whistle")!;
    expect(whistle.rule).toBe("prefix");
    expect(whistle.match).toBeUndefined();
    expect(result.options.find((o) => o.name === "Pressure Burst")?.rule).toBe("use");
  });

  test("once per rest, unless you expend: a plain use and a cost", () => {
    const quickFix = tinker.features.find((f) => f.name === "Quick Fix")!;
    expect(readFeatureText(quickFix.description)?.uses).toMatchObject({ kind: "suggestion", uses: { amount: { kind: "fixed", n: 1 }, unit: "long-rest" } });
  });

  test("a selection gives each pick with its cost sentence", () => {
    const tricks = result.selections.find((s) => s.selection === "tricks")!;
    expect(tricks.picks.map((p) => [p.name, p.amount, p.match.quote])).toEqual([
      ["Jab", 1, "You can spend 1 steam point to jab."],
      ["Puff", 1, "You can spend 1 steam point to puff."],
      ["Blast", 3, "You can spend 3 steam points to blast."],
    ]);
  });
});

describe("the rules that read a resource", () => {
  const one = (description: string, context = { classKey: "tinker" }, more: Record<string, unknown> = {}) =>
    suggestItemResources({ "~:traits": [{ "~:name": "Pool", "~:description": description, ...more }] }, context);

  test("you have n <unit>, an amount that the rules do not read, and a die by level in the text", () => {
    expect(one("You have 2 superiority dice, which are d8s. The die becomes a d10 at 10th level.").resources[0]).toMatchObject({
      unit: { one: "superiority die", many: "superiority dice" },
      amount: { kind: "number", value: 2 },
      die: [
        { from: 1, value: 8 },
        { from: 10, value: 10 },
      ],
    });
    const unread = one("You have a pool of focus points equal to half your level.").resources[0];
    expect(unread.amount).toBeUndefined();
    expect(unread.rest).toBeUndefined();
    expect(one("You have a number of luck points equal to your Wisdom modifier (minimum of 1) + 1. You regain them at dawn.").resources[0]).toMatchObject({
      amount: { kind: "ability", ability: "wis", plus: 1, min: 1 },
      rest: "dawn",
    });
  });

  test("hit points, temporary hit points and uses are not a pool", () => {
    expect(one("You have 10 temporary hit points.").resources).toEqual([]);
    expect(one("You have 2 hit dice of a different kind.").resources).toEqual([]);
    expect(one("You have two uses of this feature.").resources).toEqual([]);
    expect(one("You gain 10 extra hit points.").resources).toEqual([]);
    expect(one("You have 2 more hit dice.").resources).toEqual([]);
    expect(one("You get 5 bonus temporary points.").resources).toEqual([]);
  });

  test("a pool whose unit a resource of the class has is not a new resource; its costs name that resource", () => {
    const item = {
      "~:orc-alchemy.content/resources": [{ "~:key": "~:steam", "~:name": "Steam", "~:unit": { "~:one": "steam point", "~:many": "steam points" } }],
      "~:traits": [
        { "~:name": "Boiler", "~:description": "You have a pool of 4 steam points." },
        { "~:name": "Jet", "~:description": "You can spend 2 steam points to fly." },
      ],
    };
    const result = suggestItemResources(item, { classKey: "tinker" });
    expect(result.resources).toEqual([]);
    expect(result.options.map((o) => o.cost)).toEqual([{ kind: "resource", resource: "steam", amount: 2 }]);
  });

  test("a resource of the class from another item; an SRD resource only for its class; a key that is taken gets a number", () => {
    const classResources = [{ key: "steam", name: "Steam", unit: { one: "steam point", many: "steam points" } }];
    expect(one("You can spend 1 steam point to whistle.", { classKey: "tinker", classResources } as never).options[0].cost).toEqual({
      kind: "resource",
      resource: "steam",
      amount: 1,
    });
    expect(one("You can spend 2 ki points to run.", { classKey: "rogue" }).options).toEqual([]);
    expect(one("You can expend one use of your Bardic Inspiration to sing.", { classKey: "bard" }).options[0].cost).toMatchObject({
      resource: "bardic-inspiration",
    });
    expect(one("You can expend one use of Wild Shape to grow.", { classKey: "druid" }).options[0].cost).toMatchObject({ resource: "wild-shape" });
    expect(one("You can spend 3 sorcery points to fly.", { classKey: "sorcerer" }).options[0].cost).toMatchObject({ resource: "sorcery-points", amount: 3 });
    expect(one("You have a pool of 3 ki marks.", { classKey: "monk" }).resources).toEqual([]);
    expect(suggestItemResources({ "~:traits": [{ "~:name": "Ki", "~:description": "You have 3 wind points." }] }, { classKey: "monk" }).resources).toEqual([]);
    expect(
      suggestItemResources(
        { "~:traits": [{ "~:name": "Steam", "~:description": "You have 3 wind points." }] },
        {
          classKey: "tinker",
          classResources: [{ key: "steam", name: "Steamworks" }],
        },
      ).resources[0].key,
    ).toBe("steam-2");
  });

  test("a feature with a stored cost gets no option", () => {
    const stored = { "~:orc-alchemy.content/cost": { "~:resource": "~:ki", "~:amount": 1 } };
    expect(one("You can spend 2 ki points to run.", { classKey: "monk" }, stored).options).toEqual([]);
  });
});

describe("the conversion to the stored keys", () => {
  const result = suggest(RESOURCE_PACK[0]);

  test("toResourceRecord makes a record that the reader reads back with the same parts", () => {
    const focus = result.resources.find((r) => r.key === "focus-reserve")!;
    const record = toResourceRecord(focus);
    const read = readResource(record, "tinker", undefined)!;
    expect(read).toMatchObject({
      key: "focus-reserve",
      name: "Focus Reserve",
      text: focus.text,
      level: 3,
      unit: { one: "focus die", many: "focus dice" },
      amount: { kind: "proficiency", times: 2 },
      rest: [{ rest: "long", amount: "all" }],
      die: focus.die,
    });
    const steam = toResourceRecord(result.resources.find((r) => r.key === "steam-engine")!);
    expect(readAmount(steam[tag("amount")])).toEqual({
      kind: "table",
      steps: [
        { from: 2, value: 2 },
        { from: 5, value: 4 },
        { from: 11, value: 6 },
      ],
    });
    expect(readResource(steam, "tinker", undefined)?.rest).toEqual([{ rest: "short", amount: "all" }]);
  });

  test("an option cost is the value of the Cost control; a selection cost is the value of the cost block", () => {
    const gear = result.options.find((o) => o.name === "Gear Strike")!;
    const trait = withFeatureCost({ "~:name": "Gear Strike" }, gear.cost);
    expect(readFeatureCost(trait)).toEqual({ resource: "steam-engine", cost: { kind: "fixed", amount: 2 } });
    expect(featureCost(trait)).toEqual(gear.cost);
    const quickFix = result.options.find((o) => o.name === "Quick Fix")!;
    expect(readFeatureCost(withFeatureCost({}, quickFix.cost))).toEqual({ slot: true });
    const tricks = result.selections.find((s) => s.selection === "tricks")!;
    const item = withPickCost({}, tricks.selection, tricks.cost);
    expect(readPickCosts((item[tag("orc-alchemy.content/pick-costs")] as Record<string, unknown>[])[0])).toEqual({
      resource: "steam-engine",
      option: { selection: "tricks", cost: { kind: "fixed", amount: 1 }, costs: { Blast: { kind: "fixed", amount: 3 } } },
    });
  });

  test("suggested uses by level store the engine amount in the frequency and the table as the app amount", () => {
    const steps = [
      { from: 3, value: 1 },
      { from: 10, value: 2 },
    ];
    const value = suggestedUsesValue({ amount: { kind: "fixed", n: 1 }, unit: "long-rest", steps });
    expect(value.frequency).toEqual({ "~:units": "~:orcpub.dnd.e5.units/long-rest", "~:amount": 1 });
    expect(readAmount(value.amount)).toEqual({ kind: "table", steps });
    expect(suggestedUsesValue({ amount: { kind: "fixed", n: 2 }, unit: "day" }).amount).toBeUndefined();
  });
});
