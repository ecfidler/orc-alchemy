// The resources on the sheet (ORC-469, features-and-traits.md, "The resource control", "The All tab" and "Spent uses
// move to the id"): the entries of the section Resources, the spent counts, the old count, the tag and the toast. The
// resource keys of a pack and the new amounts of a plain use (ORC-476, "A resource in a pack" and "The new amounts of a
// plain use") use the test pack of test-resource-pack.ts. The costs that the class form and the subclass form write
// (ORC-478) read back as the costs of that pack.
import { beforeAll, describe, expect, test } from "vitest";
import {
  type FeatureCostValue,
  featureCost,
  optionCount,
  packSelections,
  pickCost,
  withFeatureCost,
  withoutUnusedPickCosts,
  withPickCost,
  withResourceKey,
} from "../components/builders/cost-form.ts";
import { packResourceKeys, resourceKey } from "../components/builders/resource-form.ts";
import { engine, loadEngine, type StrictEntity } from "../engine/engine.ts";
import { setFeatureUsesSpent } from "../engine/play.ts";
import { featureUses } from "../engine/sheet-features.ts";
import { setFeatureSpent } from "../engine/spent.ts";
import { type ResourceAmount, UNLIMITED } from "./amount.ts";
import { AMOUNT_KEY, COST_KEY, PICK_COSTS_KEY, RESOURCES_KEY } from "./pack-keys.ts";
import { NO_PACK_RESOURCES, readAmount, readPackResources, readResource } from "./pack-resources.ts";
import { writeAmount, writeSteps } from "./pack-writer.ts";
import { characterResources } from "./resources.ts";
import { costStatus, optionResource, resourceEntries, restTag, sheetSpentFeatures } from "./sheet-resources.ts";
import { clericPaladin, monk20, sheetOf, singleClass } from "./test-characters.ts";
import { PACK, packCharacter, packSheetOf, resourceHomebrew, resourcePack } from "./test-resource-pack.ts";

beforeAll(() => loadEngine());

const VALUES = "~:orcpub.entity.strict/values";
const valuesOf = (entity: StrictEntity) => (JSON.parse(JSON.stringify(entity))[VALUES] ?? {}) as Record<string, unknown>;
const SHARED = "shared/channel-divinity";
const KI = "resource/monk/ki";
const STEAM = "resource/tinker/steam";

/** The write of a cost button or of the resource count, as routes.tsx makes it. */
const write = (entity: StrictEntity, id: string, spent: number) => setFeatureSpent(engine(), entity, sheetSpentFeatures(sheetOf(entity)), id, spent);

test("a monk 20 has one Ki entry with 20 ki points, and its count changes by the id of the resource", () => {
  let entity = monk20();
  const sheet = sheetOf(entity);
  const [entry, ...rest] = resourceEntries(sheet);
  expect(rest).toEqual([]);
  expect([entry.resource.name, entry.count.id, entry.count.amount, entry.spent, entry.resource.unit.many]).toEqual(["Ki", KI, 20, 0, "ki points"]);
  expect(restTag(entry.resource.rest)).toEqual(["Short rest"]);
  const flurry = sheet.resources?.features.bonusActions.find((f) => f.name === "Flurry of Blows");
  expect(flurry && optionResource(flurry, sheet.resources)?.id).toBe(KI);
  entity = write(entity, KI, 3);
  entity = write(entity, KI, 4);
  expect(sheetOf(entity).resources?.spent[KI]).toBe(4);
  expect(valuesOf(entity)["~:orc-alchemy.play/spent"]).toEqual({ [KI]: 4 });
});

test("a cleric 6 / paladin 4 has one Channel Divinity entry, with the shared count and the text of the cleric", () => {
  const sheet = sheetOf(clericPaladin());
  const entries = resourceEntries(sheet);
  const cleric = sheet.resources?.resources.find((r) => r.classKey === "cleric");
  expect(entries.map((e) => [e.resource.name, e.count.id, e.count.amount])).toEqual([["Channel Divinity", SHARED, 2]]);
  expect(entries[0].resource.text).toBe(cleric?.text);
  // Both classes' options spend from the shared count.
  const options = Object.values(sheet.resources?.features ?? {})
    .flat()
    .filter((f) => f.group?.kind === "resource");
  expect(new Set(options.map((f) => optionResource(f, sheet.resources)?.count.id))).toEqual(new Set([SHARED]));
  expect(options.map((f) => f.source.kind === "class" && f.source.key)).toEqual(expect.arrayContaining(["cleric", "paladin"]));
});

test("the order of the section Resources is the order of the class tabs: the highest class level first", () => {
  // A bard 3 / monk 5 shows Ki first, the monk being the higher class.
  const e = engine();
  let entity = singleClass("bard", 3, "college-of-lore");
  entity = e.addClass(entity, "monk") as StrictEntity;
  for (let n = 2; n <= 5; n++) entity = e.addLevel(entity, "monk") as StrictEntity;
  expect(resourceEntries(sheetOf(entity)).map((entry) => entry.resource.name)).toEqual(["Ki", "Bardic Inspiration"]);
  // A character with no resource has no entry.
  expect(resourceEntries(sheetOf(singleClass("fighter", 5, "champion")))).toEqual([]);
});

test("a record saved before ORC-467 reads the old count of the replaced feature; the first write moves it to the shared id", () => {
  const old = setFeatureUsesSpent(engine(), clericPaladin(), "orcpub.dnd.e5.units/rest", "Channel Divinity", 1);
  const before = JSON.stringify(old);
  expect(sheetOf(old).resources?.spent[SHARED]).toBe(1);
  // Opening the sheet writes nothing.
  expect(JSON.stringify(old)).toBe(before);
  // A cost button of 1 spends from the old count: 2 spent, under the shared id only, and the old key goes.
  const moved = write(old, SHARED, 2);
  const values = valuesOf(moved);
  expect(values["~:orc-alchemy.play/spent"]).toEqual({ [SHARED]: 2 });
  expect(values["~:orc-alchemy.play/uses-spent"]).toBeUndefined();
  expect(sheetOf(moved).resources?.spent[SHARED]).toBe(2);
  // The move of a write of another count keeps the old count under the shared id.
  const other = setFeatureSpent(engine(), old, sheetSpentFeatures(sheetOf(old)), "class/paladin/Divine Sense", 1);
  expect(valuesOf(other)["~:orc-alchemy.play/spent"]).toEqual({ [SHARED]: 1, "class/paladin/Divine Sense": 1 });
});

test("the tag shows the rest rules in effect, short rest first, with a number when the rule is not all", () => {
  expect(
    restTag([
      { rest: "long", amount: "all" },
      { rest: "short", amount: 4, from: 20 },
    ]),
  ).toEqual(["Short rest: +4", "Long rest"]);
  expect(restTag([])).toBeUndefined();
  // Sorcerous Restoration starts at level 20: a sorcerer 19 shows only the long rest.
  const tags = [19, 20].map((level) => {
    const sheet = sheetOf(singleClass("sorcerer", level, "draconic-bloodline"));
    return restTag(sheet.resources?.resources[0].rest ?? []);
  });
  expect(tags).toEqual([["Long rest"], ["Short rest: +4", "Long rest"]]);
});

describe("a pack with the resource keys of the app (ORC-476)", () => {
  const CLASSES = "~:orcpub.dnd.e5/classes";
  const SUBCLASSES = "~:orcpub.dnd.e5/subclasses";
  const KEYS = ["resources", "pick-costs", "cost", "amount"].map((key) => `~:orc-alchemy.content/${key}`);
  /** The values of the four keys of the app in a pack, by item and trait, so that a loss of one shows in the diff. */
  const keysOf = (pack: Record<string, unknown>) =>
    [CLASSES, SUBCLASSES].flatMap((type) =>
      Object.values(pack[type] as Record<string, Record<string, unknown>>).flatMap((item) =>
        [item, ...(item["~:traits"] as Record<string, unknown>[])].flatMap((f) => KEYS.filter((k) => k in f).map((k) => [f["~:name"], k, f[k]])),
      ),
    );

  test("each key stays through validateForExport, orcbrewToEdn, parseOrcbrew and a second parse of the exported text", () => {
    const e = engine();
    const homebrew = resourceHomebrew();
    expect(keysOf(resourcePack())).toHaveLength(11);
    expect(e.validateForExport(homebrew).valid).toBe(true);
    const first = e.parseOrcbrew(e.orcbrewToEdn(homebrew), { name: PACK }).data?.[PACK] as Record<string, unknown>;
    expect(keysOf(first)).toEqual(keysOf(resourcePack()));
    expect(e.validateForExport({ [PACK]: first }).valid).toBe(true);
    const second = e.parseOrcbrew(e.orcbrewToEdn({ [PACK]: first }), { name: PACK }).data?.[PACK] as Record<string, unknown>;
    expect(keysOf(second)).toEqual(keysOf(resourcePack()));
    expect(readPackResources({ [PACK]: second })).toEqual(readPackResources(homebrew));
  });

  test("the reader gives the records, the options with their costs, the slot cost and the amounts", () => {
    const read = readPackResources(resourceHomebrew());
    expect(read.resources.map((r) => [r.class, r.subclass, r.key, r.name, r.level, r.amount])).toEqual([
      ["tinker", undefined, "steam", "Steam", 2, { kind: "proficiency", times: 2 }],
      ["monk", "way-of-the-kettle", "brew", "Brew", 3, { kind: "ability", ability: "wis", min: 1 }],
    ]);
    expect(read.resources[0]).toMatchObject({
      unit: { one: "steam point", many: "steam points" },
      rest: [
        { rest: "short", amount: "all" },
        { rest: "long", amount: 1, from: 10 },
      ],
      die: [
        { from: 2, value: 6 },
        { from: 11, value: 8 },
      ],
    });
    const tinker = { kind: "class", key: "tinker" };
    const kettle = { kind: "class", key: "monk", subclass: "way-of-the-kettle" };
    expect(read.options).toEqual([
      {
        class: "tinker",
        resource: "steam",
        option: { selection: "gadgets", costs: { Hook: { kind: "fixed", amount: 2 } }, cost: { kind: "fixed", amount: 1 } },
      },
      { class: "tinker", resource: "steam", option: { feature: { source: tinker, name: "Vent" }, cost: { kind: "chosen" } } },
      { class: "tinker", resource: "steam", option: { feature: { source: tinker, name: "Overdrive" } } },
      { class: "tinker", resource: "boiler", option: { feature: { source: tinker, name: "Boiler Burst" }, cost: { kind: "fixed", amount: 1 } } },
      { class: "monk", resource: "ki", option: { feature: { source: kettle, name: "Kettle Strike" }, cost: { kind: "fixed", amount: 2 } } },
      { class: "monk", resource: "brew", option: { feature: { source: kettle, name: "Steep" }, cost: { kind: "fixed", amount: 1 } } },
    ]);
    expect(read.slotCosts).toEqual([{ source: tinker, name: "Arc Weld" }]);
    expect(read.amounts.map((a) => [a.feature.name, a.amount.kind])).toEqual([
      ["Spark", "table"],
      ["Tool Sense", "proficiency"],
    ]);
    // A value that is not valid is left out, and no pack gives no data.
    expect(readAmount({ "~:kind": "~:table", "~:steps": [] })).toBeUndefined();
    expect(readAmount({ "~:kind": "~:ability", "~:ability": "~:luck" })).toBeUndefined();
    expect(readPackResources(undefined)).toEqual(NO_PACK_RESOURCES);
  });

  test("a tinker 5 has Steam with its options and their costs; an option of a resource that no one has stays plain", () => {
    const sheet = packSheetOf(packCharacter("tinker", 5, { picks: ["gadgets", ["spring", "hook"]] }));
    const [entry, ...rest] = resourceEntries(sheet);
    expect(rest).toEqual([]);
    expect(entry.resource).toMatchObject({ id: STEAM, name: "Steam", text: "You build up steam in your pack.", type: "none", gained: 2, die: 6 });
    expect(entry.resource.replaces).toBeUndefined();
    expect(entry.resource.facts).toEqual([{ label: "Pressure", value: "Low" }]);
    // 2 × the proficiency bonus 3, and the long rest rule from level 10 is not in effect.
    expect([entry.count.amount, restTag(entry.resource.rest)]).toEqual([6, ["Short rest"]]);
    const all = Object.values(sheet.resources?.features ?? {}).flat();
    const shown = (name: string) => all.find((f) => f.name === name);
    // The picks in the order of the sheet, then the features in the order of the pack. The Hook costs 2, each other pick 1.
    expect(entry.resource.options).toEqual(["class/tinker/Hook", "class/tinker/Spring", "class/tinker/Vent", "class/tinker/Overdrive"]);
    expect(entry.resource.options.map((id) => shown(id.split("/")[2])?.cost)).toEqual([
      { kind: "fixed", amount: 2 },
      { kind: "fixed", amount: 1 },
      { kind: "chosen" },
      undefined,
    ]);
    expect(shown("Hook")?.group?.id).toBe(STEAM);
    const burst = shown("Boiler Burst");
    expect([burst?.name, burst?.group, burst?.cost]).toEqual(["Boiler Burst", undefined, undefined]);
    expect(shown("Arc Weld")?.cost).toEqual({ kind: "slot" });
    expect(sheet.resources?.replaced).toEqual([]);
  });

  test("below the level of the resource, a tinker 1 has no Steam, and its picks keep their pick group", () => {
    const sheet = packSheetOf(packCharacter("tinker", 1, { picks: ["gadgets", ["spring"]] }));
    expect(resourceEntries(sheet)).toEqual([]);
    expect(sheet.resources?.features.traits.find((f) => f.name === "Spring")).toMatchObject({ group: { kind: "pick", key: "gadgets" } });
  });

  test("a monk 3 of the pack subclass spends ki points: Kettle Strike is an option of Ki with a cost of 2; Brew is its own resource", () => {
    const sheet = packSheetOf(packCharacter("monk", 3, { subclass: [3, "way-of-the-kettle"] }));
    const entries = resourceEntries(sheet);
    expect(entries.map((e) => [e.resource.name, e.count.amount])).toEqual([
      ["Ki", 3],
      ["Brew", 2],
    ]);
    const strike = sheet.resources?.features.actions.find((f) => f.name === "Kettle Strike");
    expect(strike).toMatchObject({ group: { kind: "resource", id: KI, name: "Ki" }, cost: { kind: "fixed", amount: 2 } });
    expect(entries[0].resource.options).toContain("class/monk/Kettle Strike");
    expect(entries[1].resource.options).toEqual(["class/monk/Steep"]);
    // An SRD monk has no Brew.
    expect(packSheetOf(monk20()).resources?.resources.map((r) => r.key)).toEqual(["ki"]);
  });

  test("the new amounts of a plain use: a table by level with Unlimited, and the proficiency bonus × 2; the app amount wins", () => {
    const uses = (level: number) => {
      const sheet = packSheetOf(packCharacter("tinker", level));
      const of = (name: string) => sheet.features.traits.find((f) => f.name === name)?.uses;
      return [of("Spark")?.amount, of("Tool Sense")?.amount];
    };
    expect([uses(1), uses(3), uses(5)]).toEqual([
      [1, 4],
      [3, 4],
      [UNLIMITED, 6],
    ]);
    // An Unlimited use has no count: it is not a use to spend or to give back.
    const sheet = packSheetOf(packCharacter("tinker", 5));
    expect(sheet.features.traits.find((f) => f.name === "Spark")?.uses).toMatchObject({ amount: UNLIMITED, spent: 0, recharge: "Long rest" });
    expect(featureUses(sheet).map((u) => u.name)).not.toContain("Spark");
    expect(sheetSpentFeatures(sheet).map((u) => u.name)).toContain("Tool Sense");
  });

  test("a resource record with a level below 1 or not whole is left out; a pack record shows only with its class", () => {
    const record = (level: unknown) => ({ "~:key": "~:focus", "~:level": level, "~:amount": writeAmount({ kind: "number", value: 2 }) });
    expect([0, -1, 1.5, "1"].map((level) => readResource(record(level), "tinker", undefined))).toEqual([undefined, undefined, undefined, undefined]);
    expect(readResource(record(1), "tinker", undefined)?.level).toBe(1);
    // A record of level 0 that does not come from the reader: a monk, without the tinker class, does not get it.
    const steam = { ...readPackResources(resourceHomebrew()).resources[0], level: 0 };
    const pack = { data: { ...NO_PACK_RESOURCES, resources: [steam] }, subclasses: {} };
    expect(characterResources(packSheetOf(monk20()), undefined, pack).resources.map((r) => r.key)).toEqual(["ki"]);
  });

  test("the amount of a race trait applies only to a character with that race: an SRD race trait of the same name does not change", () => {
    const breath = { "~:name": "Breath Weapon", "~:frequency": { "~:units": "~:orcpub.dnd.e5.units/long-rest", "~:amount": 1 } };
    const race = {
      "~:key": "~:drakekin",
      "~:name": "Drakekin",
      "~:option-pack": PACK,
      "~:traits": [{ ...breath, [AMOUNT_KEY]: writeAmount({ kind: "number", value: 3 }) }],
    };
    const homebrew = { [PACK]: { ...resourcePack(), "~:orcpub.dnd.e5/races": { "~:drakekin": race } } };
    const usesWith = (key: string) => {
      const entity = engine().select(packCharacter("monk", 1, {}, homebrew), ["race"], key, { homebrew }) as StrictEntity;
      const { features } = packSheetOf(entity, homebrew);
      return [...features.actions, ...features.traits].find((f) => f.name === "Breath Weapon")?.uses;
    };
    expect(readPackResources(homebrew).amounts.find((a) => a.feature.name === "Breath Weapon")?.origin).toEqual({ kind: "race", key: "drakekin" });
    expect(usesWith("drakekin")?.amount).toBe(3);
    expect(usesWith("dragonborn")?.amount).toBe(1);
  });
});

test("the text of the status toast after a cost button", () => {
  const ki = { one: "ki point", many: "ki points" };
  expect(costStatus("Flurry of Blows", 1, ki, 5)).toBe("Flurry of Blows: 1 ki point spent, 5 left.");
  expect(costStatus("Quivering Palm", 3, ki, 0)).toBe("Quivering Palm: 3 ki points spent, 0 left.");
  expect(costStatus("Wild Shape", 1, { one: "use", many: "uses" }, "unlimited")).toBe("Wild Shape: 1 use spent.");
});

describe("the writer of the forms (ORC-477)", () => {
  const amounts: ResourceAmount[] = [
    { kind: "number", value: 3 },
    { kind: "number", value: 2, plus: 1, min: 1 },
    { kind: "ability", ability: "wis", min: 1 },
    { kind: "level", times: 2, plus: -1 },
    { kind: "level" },
    { kind: "proficiency", times: 3 },
    {
      kind: "table",
      steps: [
        { from: 1, value: 2 },
        { from: 20, value: UNLIMITED },
      ],
    },
  ];
  test.each(amounts)("an amount round-trips through the reader: %o", (amount) => {
    expect(readAmount(writeAmount(amount))).toEqual(amount);
  });

  test("a resource that the form writes reads back as a pack resource of the class", () => {
    const resource = {
      "~:key": "~:focus",
      "~:name": "Focus",
      "~:level": 3,
      "~:amount": writeAmount({ kind: "proficiency", times: 2 }),
      "~:rest": [{ "~:rest": "~:short", "~:amount": "~:all" }],
      "~:die": writeSteps([
        { from: 3, value: 6 },
        { from: 11, value: 8 },
      ]),
      "~:facts": [{ "~:label": "Range", "~:steps": writeSteps([{ from: 3, value: "30 ft." }]) }],
    };
    const homebrew = { Forms: { "~:orcpub.dnd.e5/classes": { "~:seer": { "~:key": "~:seer", "~:name": "Seer", [RESOURCES_KEY]: [resource] } } } };
    expect(readPackResources(homebrew).resources).toEqual([
      {
        key: "focus",
        class: "seer",
        level: 3,
        name: "Focus",
        text: "",
        amount: { kind: "proficiency", times: 2 },
        rest: [{ rest: "short", amount: "all" }],
        die: [
          { from: 3, value: 6 },
          { from: 11, value: 8 },
        ],
        facts: [{ label: "Range", steps: [{ from: 3, value: "30 ft." }] }],
      },
    ]);
  });
  test("the costs that the forms write read back as the costs of the test pack (ORC-478)", () => {
    const pack = resourcePack() as Record<string, Record<string, Record<string, unknown>>>;
    const tinker = pack["~:orcpub.dnd.e5/classes"]["~:tinker"];
    const kettle = pack["~:orcpub.dnd.e5/subclasses"]["~:way-of-the-kettle"];
    const costOf = (item: Record<string, unknown>, name: string) =>
      (item["~:traits"] as Record<string, unknown>[]).find((t) => t["~:name"] === name)?.[COST_KEY];
    const written: [FeatureCostValue, unknown][] = [
      [{ kind: "resource", resource: "ki", amount: 2 }, costOf(kettle, "Kettle Strike")],
      [{ kind: "resource", resource: "steam", amount: "choice" }, costOf(tinker, "Vent")],
      [{ kind: "resource", resource: "steam", amount: "free" }, costOf(tinker, "Overdrive")],
      [{ kind: "slot" }, costOf(tinker, "Arc Weld")],
    ];
    for (const [value, stored] of written) {
      expect(withFeatureCost({}, value)[COST_KEY]).toEqual(stored);
      expect(featureCost({ [COST_KEY]: stored })).toEqual(value);
    }
    expect(withFeatureCost({ "~:name": "Vent", [COST_KEY]: {} }, { kind: "none" })).toEqual({ "~:name": "Vent" });
    // The block of Gadgets: 1 steam point for each pick, and 2 for the Hook.
    const { [PICK_COSTS_KEY]: stored, ...bare } = tinker;
    const value = { resource: "steam", amount: 1, picks: { Hook: 2 } } as const;
    expect(withPickCost(bare, "gadgets", value)[PICK_COSTS_KEY]).toEqual(stored);
    expect(pickCost(tinker, "gadgets")).toEqual(value);
    expect(withPickCost(tinker, "gadgets", undefined)).toEqual(bare);
  });

  test("the forms count the options of a resource, move the costs to a new key, and drop the costs of a selection that no row gives (ORC-478)", () => {
    const tinker = (resourcePack() as Record<string, Record<string, Record<string, unknown>>>)["~:orcpub.dnd.e5/classes"]["~:tinker"];
    const selections = packSelections(resourceHomebrew());
    expect(selections.gadgets.options.map((o) => o.name)).toEqual(["Spring", "Lamp", "Hook"]);
    // Vent and Overdrive, and the three picks of Gadgets.
    expect([optionCount(tinker, "steam", selections), optionCount(tinker, "boiler", selections)]).toEqual([5, 1]);
    const moved = withResourceKey(tinker, "steam", "vapor");
    expect([optionCount(moved, "steam", selections), optionCount(moved, "vapor", selections)]).toEqual([0, 5]);
    expect(featureCost((moved["~:traits"] as Record<string, unknown>[])[0])).toEqual({ kind: "resource", resource: "vapor", amount: "choice" });
    const noRows = withoutUnusedPickCosts({ ...tinker, "~:level-selections": [] });
    expect(noRows[PICK_COSTS_KEY]).toBeUndefined();
    expect(withoutUnusedPickCosts(tinker)).toBe(tinker);
  });

  test("the key of a new resource is not the key of another resource of the class in the loaded packs (ORC-477)", () => {
    const homebrew = resourceHomebrew();
    // A new monk subclass: Brew of Way of the Kettle is taken. The form of Way of the Kettle leaves out its own Brew.
    expect(packResourceKeys(homebrew, "monk", "way-of-the-shell")).toEqual(["brew"]);
    expect(resourceKey("Brew", packResourceKeys(homebrew, "monk", "way-of-the-shell"))).toBe("brew-2");
    expect(packResourceKeys(homebrew, "monk", "way-of-the-kettle")).toEqual([]);
    // A class form checks the subclasses of the class, and leaves out its own resources.
    expect(packResourceKeys(homebrew, "monk", undefined)).toEqual(["brew"]);
    expect(packResourceKeys(homebrew, "tinker", undefined)).toEqual([]);
  });
});
