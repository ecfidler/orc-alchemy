// The test pack of the rules for a resource and an option (ORC-479; docs/design/homebrew-forms.md, "Rules for a
// resource and an option"): class and subclass items with one feature or one selection for each rule, and for each
// case that is not read. The texts are written for these tests; they are not from a pack of a user. It is not under
// fixtures/, which is a copy of the fork.
import type { StoredMap } from "../../engine/engine-2014.ts";
import type { CostAmount, SelectionInfo } from "./cost-form.ts";
import type { ItemContext, OptionSuggestion, ResourceSuggestion } from "./suggested-resources.ts";

export const RESOURCE_CASES = [
  "pool: a pool of n",
  "pool: a number of <unit> equal to",
  "pool: the die",
  "pool: count steps by level",
  "pool: a die change in a different feature",
  "pool: a count change in a different feature",
  "pool: wins over an inner again sentence",
  "pool: replaces a stored plain use",
  "cost: spend n <unit>",
  "cost: up to n",
  "cost: one or more",
  "cost: once per rest, unless you expend",
  "cost: an SRD resource",
  "not read: without expending a spell slot",
  "not read: Hit Dice",
  "not read: stored uses with a cost",
  "prefix: a resource and a colon",
  "use your <resource>",
  "not read: when you use your <resource> feature",
  "selection: the same cost",
  "selection: different costs",
] as const;
export type ResourceCase = (typeof RESOURCE_CASES)[number];

/** A feature of an item, with what the rules give for it. */
export interface ResourcePackFeature {
  name: string;
  description: string;
  level?: number;
  /** A stored plain use. */
  stored?: boolean;
  /** The resource that the feature gives, in part. */
  resource?: Partial<ResourceSuggestion>;
  /** The cost of the option that the feature gives, or null for none. */
  option: OptionSuggestion["cost"] | null;
  covers: ResourceCase[];
}

/** One item of the pack: its features, its selections, the context of the reader, and the costs of its selections. */
export interface ResourcePackItem {
  name: string;
  context: ItemContext;
  features: ResourcePackFeature[];
  /** The selections that the item gives picks of, as packSelections gives them. */
  selections?: Record<string, SelectionInfo>;
  /** The cost of the picks of each selection: the resource, the amount of most picks, the picks with their own amount, and whether all picks give one cost. */
  selectionCosts?: Record<string, { resource: string; amount: CostAmount; picks: Record<string, CostAmount>; same: boolean } | null>;
  covers?: ResourceCase[];
}

const steam = (amount: CostAmount): OptionSuggestion["cost"] => ({ kind: "resource", resource: "steam-engine", amount });

export const RESOURCE_PACK: ResourcePackItem[] = [
  {
    name: "Tinker",
    context: { classKey: "tinker" },
    features: [
      {
        name: "Steam Engine",
        level: 2,
        description:
          "You have a pool of 2 steam points. You regain all expended steam points when you finish a short or long rest. At 5th level, you have 4 steam points. At 11th level, you have 6 steam points.",
        resource: {
          key: "steam-engine",
          level: 2,
          unit: { one: "steam point", many: "steam points" },
          amount: {
            kind: "table",
            steps: [
              { from: 2, value: 2 },
              { from: 5, value: 4 },
              { from: 11, value: 6 },
            ],
          },
          rest: "short",
          replacesUses: false,
        },
        option: null,
        covers: ["pool: a pool of n", "pool: count steps by level"],
      },
      {
        name: "Focus Reserve",
        level: 3,
        description:
          "You have a number of focus dice equal to twice your proficiency bonus, and they are d6s. You regain all expended focus dice when you finish a long rest. As a bonus action, you can regain one expended focus die, but you can't do so again until you finish a short rest.",
        resource: {
          key: "focus-reserve",
          unit: { one: "focus die", many: "focus dice" },
          amount: { kind: "proficiency", times: 2 },
          die: [
            { from: 3, value: 6 },
            { from: 10, value: 8 },
          ],
          rest: "long",
        },
        option: null,
        covers: ["pool: a number of <unit> equal to", "pool: the die", "pool: wins over an inner again sentence"],
      },
      { name: "Sharper Focus", level: 10, description: "Your focus dice become d8s.", option: null, covers: ["pool: a die change in a different feature"] },
      {
        name: "Vent",
        description: "As an action, you can spend up to 3 steam points to push creatures away.",
        option: steam("choice"),
        covers: ["cost: up to n"],
      },
      { name: "Overdrive", description: "You can spend one or more steam points to move faster.", option: steam("choice"), covers: ["cost: one or more"] },
      {
        name: "Gear Strike",
        description: "When you hit a creature, you can spend 2 steam points to deal an extra 1d8 damage.",
        option: steam(2),
        covers: ["cost: spend n <unit>"],
      },
      {
        name: "Focused Strike",
        description: "You can expend one of your focus dice to add it to an attack roll.",
        option: { kind: "resource", resource: "focus-reserve", amount: 1 },
        covers: ["cost: spend n <unit>"],
      },
      {
        name: "Quick Fix",
        description:
          "You mend an object. Once you use this feature, you can't do so again until you finish a long rest, unless you expend a spell slot of 1st level or higher to use it again.",
        option: { kind: "slot" },
        covers: ["cost: once per rest, unless you expend"],
      },
      {
        name: "Spark",
        description: "You can cast fire bolt without expending a spell slot.",
        option: null,
        covers: ["not read: without expending a spell slot"],
      },
      { name: "Field Repair", description: "You can spend one of your Hit Dice to repair a construct.", option: null, covers: ["not read: Hit Dice"] },
      { name: "Steam Engine: Whistle", description: "You blow a loud whistle.", option: steam(1), covers: ["prefix: a resource and a colon"] },
      { name: "Pressure Burst", description: "You can use your Steam Engine to blast a cone of steam.", option: steam(1), covers: ["use your <resource>"] },
      {
        name: "Hissing Valve",
        description: "When you use your Steam Engine feature, you can push one creature 5 feet.",
        option: null,
        covers: ["not read: when you use your <resource> feature"],
      },
      {
        name: "Gear Box",
        stored: true,
        description: "You have a pool of 3 gear tokens. You regain all expended gear tokens when you finish a long rest.",
        resource: { key: "gear-box", unit: { one: "gear token", many: "gear tokens" }, amount: { kind: "number", value: 3 }, rest: "long", replacesUses: true },
        option: null,
        covers: ["pool: replaces a stored plain use"],
      },
      {
        name: "Boiler",
        stored: true,
        description: "You can spend 2 steam points to heat a room.",
        option: null,
        covers: ["not read: stored uses with a cost"],
      },
    ],
    selections: {
      gadgets: {
        name: "Gadgets",
        options: [
          { name: "Hook", text: "You can spend 1 steam point to fire a hook." },
          { name: "Flare", text: "You can spend 1 steam point to fire a flare." },
        ],
      },
      tricks: {
        name: "Tricks",
        options: [
          { name: "Jab", text: "You can spend 1 steam point to jab." },
          { name: "Puff", text: "You can spend 1 steam point to puff." },
          { name: "Blast", text: "You can spend 3 steam points to blast." },
        ],
      },
      charms: { name: "Charms", options: [{ name: "Luck", text: "You are lucky." }] },
    },
    selectionCosts: {
      gadgets: { resource: "steam-engine", amount: 1, picks: {}, same: true },
      tricks: { resource: "steam-engine", amount: 1, picks: { Blast: 3 }, same: false },
      charms: null,
    },
    covers: ["selection: the same cost", "selection: different costs"],
  },
  {
    name: "Way of the Tide (monk)",
    context: { classKey: "monk" },
    features: [
      {
        name: "Tide Step",
        description: "You can spend 2 ki points to step through the waves.",
        option: { kind: "resource", resource: "ki", amount: 2 },
        covers: ["cost: an SRD resource"],
      },
    ],
  },
  {
    name: "Sea Domain (cleric)",
    context: { classKey: "cleric" },
    features: [
      {
        name: "Channel Divinity: Call the Deep",
        description: "You call the deep.",
        option: { kind: "resource", resource: "channel-divinity", amount: 1 },
        covers: ["prefix: a resource and a colon"],
      },
      {
        name: "Wave Blessing",
        description: "You can use your Channel Divinity to bless a creature.",
        option: { kind: "resource", resource: "channel-divinity", amount: 1 },
        covers: ["use your <resource>"],
      },
      {
        name: "Tidal Turn",
        description: "Whenever you use your Channel Divinity, you gain 5 temporary hit points.",
        option: null,
        covers: ["not read: when you use your <resource> feature"],
      },
    ],
  },
  {
    name: "Clockwork Path (tinker)",
    context: { classKey: "tinker" },
    features: [
      {
        name: "Cog Reserve",
        level: 3,
        description: "You have 2 cog charges. You regain all expended cog charges when you finish a long rest.",
        resource: {
          key: "cog-reserve",
          unit: { one: "cog charge", many: "cog charges" },
          amount: {
            kind: "table",
            steps: [
              { from: 3, value: 2 },
              { from: 7, value: 3 },
              { from: 15, value: 5 },
            ],
          },
          rest: "long",
        },
        option: null,
        covers: ["pool: a count change in a different feature"],
      },
      { name: "More Cogs", level: 7, description: "You gain one more cog charge.", option: null, covers: ["pool: a count change in a different feature"] },
      {
        name: "Cog Vault",
        level: 11,
        description: "At 15th level, you have 5 cog charges.",
        option: null,
        covers: ["pool: a count change in a different feature"],
      },
      { name: "Gear Points", level: 13, description: "You gain 2 more gear points.", option: null, covers: [] },
    ],
  },
];

/** The item record of a pack item, in the Transit-JSON form of the store: its :traits, and a Selections row for each selection. */
export function resourcePackRecord(item: ResourcePackItem): StoredMap {
  return {
    "~:name": item.name,
    "~:traits": item.features.map((f) => ({
      "~:name": f.name,
      "~:description": f.description,
      ...(f.level === undefined ? {} : { "~:level": f.level }),
      ...(f.stored ? { "~:frequency": { "~:units": "~:orcpub.dnd.e5.units/long-rest", "~:amount": 1 } } : {}),
    })),
    "~:level-selections": Object.keys(item.selections ?? {}).map((key) => ({ "~:type": `~:${key}`, "~:num": 1, "~:level": 3 })),
  };
}
