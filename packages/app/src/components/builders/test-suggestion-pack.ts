// The test pack of suggested uses (docs/design/homebrew-forms.md, "Suggested
// uses", "Rules"): one feature for each rule, and for each case that the
// rules do not read. The texts are written for these tests in the words of
// the SRD; they are not from a pack of a user. The tests of the rules, of the
// line in the form and of the Review uses page (ORC-207) use this pack. It
// is not under fixtures/, which is a copy of the fork. SUGGESTION_PACK holds the
// rules of ORC-206. RULES_PACK holds the fixes and the new shapes of ORC-479,
// apart, so that the row counts of the Review uses tests do not change. The
// items of the rules for a resource and an option are in
// test-resource-suggestion-pack.ts.
import type { SuggestedType, SuggestedUses } from "./suggested-uses.ts";

// The pack of the rules for a resource and an option, so that this file is the one entry point of the test packs.
export { RESOURCE_CASES, RESOURCE_PACK, type ResourcePackItem, resourcePackRecord } from "./test-resource-suggestion-pack.ts";

/** Each case of the rules that the pack must have a feature for. */
export const CASES = [
  // The rules of the table.
  "rule: can't use again, long rest",
  "rule: can't use again, short or long rest",
  "rule: number of times, proficiency bonus",
  "rule: number of times, ability modifier",
  "rule: n times per day",
  "rule: use it n times, rest",
  // The cases that are not read.
  "not read: + n sum",
  "not read: level amount",
  "not read: rest phrase alone",
  "not read: once per turn",
  // Hints, and two rules with the same uses.
  "hint: two rules, different uses",
  "hint: uses with no amount",
  "hint: per day with no amount",
  "two rules, same uses",
  // Types.
  "type: one type",
  "type: two types",
  // The rules that guard a wrong suggestion (ORC-479).
  "guard: a limit for one target",
  "guard: a count for a different feature",
  "guard: two matches of one rule",
  "guard: a resource wins",
  "guard: a resource only in a class or subclass",
  // The type changes.
  "type: using your action",
  "type: a bare type word in another sentence",
  "type: before Surge",
  "type: none for a pool",
  // More shapes of a plain use.
  "shape: other verbs",
  "shape: be remade",
  "shape: the name as the thing",
  "shape: cast once without a spell slot",
  "shape: a line break",
  "shape: n uses of this ability",
  "shape: a bare rest",
  "shape: the third person",
  "shape: to use again, must finish",
  "shape: a count by level",
  "not read: 1d4 long rests",
  "not read: roll n d20s",
  "not read: once per rage",
] as const;
export type Case = (typeof CASES)[number];

export interface PackFeature {
  name: string;
  description: string;
  /** The uses that the text gives: uses, "hint", or null for none. */
  uses: SuggestedUses | "hint" | null;
  /** The type that the text gives, or null. */
  type: SuggestedType | null;
  /** True for a feature of a class or a subclass, which can store a resource (FeatureContext.resources). */
  resources?: boolean;
  /** The phrase that the reading of the uses marks, as it is in the text. */
  phrase?: string;
  /** The cases that the feature tests. */
  covers: Case[];
}

export const fixed = (n: number, unit: SuggestedUses["unit"]): SuggestedUses => ({ amount: { kind: "fixed", n }, unit });

export const SUGGESTION_PACK: PackFeature[] = [
  {
    name: "Tidal Surge",
    description: "As an action, you push a wave out from you. Once you use this feature, you can't use it again until you finish a long rest.",
    uses: fixed(1, "long-rest"),
    type: "action",
    phrase: "can't use it again until you finish a long rest",
    covers: ["rule: can't use again, long rest", "type: one type"],
  },
  {
    name: "Second Breath",
    description:
      "On your turn, you can regain hit points equal to 1d10 + your level. Once you use this feature, you can't use it again until you finish a short or long rest.",
    uses: fixed(1, "short-rest"),
    type: null,
    phrase: "can't use it again until you finish a short or long rest",
    covers: ["rule: can't use again, short or long rest"],
  },
  {
    name: "Sure Footing",
    description: "You can steady yourself a number of times equal to your proficiency bonus, and you regain all expended uses when you finish a long rest.",
    uses: { amount: { kind: "prof" }, unit: "long-rest" },
    type: null,
    phrase: "a number of times equal to your proficiency bonus, and you regain all expended uses when you finish a long rest",
    covers: ["rule: number of times, proficiency bonus"],
  },
  {
    name: "Song of Courage",
    description:
      "As a bonus action, you can inspire an ally. You can use this feature a number of times equal to your Charisma modifier (a minimum of once). You regain any expended uses when you finish a long rest.",
    uses: { amount: { kind: "ability", ability: "cha" }, unit: "long-rest" },
    type: "b-action",
    phrase: "a number of times equal to your Charisma modifier (a minimum of once). You regain any expended uses when you finish a long rest",
    covers: ["rule: number of times, ability modifier", "type: one type"],
  },
  {
    name: "Mist Walk",
    description: "You can cast misty step with this trait twice per day.",
    uses: fixed(2, "day"),
    type: null,
    phrase: "twice per day",
    covers: ["rule: n times per day"],
  },
  {
    name: "Warding Hand",
    description:
      "When a creature you can see hits you, you can use your reaction to halve the damage. You can use it three times, and you regain all uses when you finish a short or long rest.",
    uses: fixed(3, "short-rest"),
    type: "reaction",
    phrase: "use it three times, and you regain all uses when you finish a short or long rest",
    covers: ["rule: use it n times, rest", "type: one type"],
  },
  {
    name: "Deep Reserves",
    description: "You can use this feature a number of times equal to 1 + your Wisdom modifier. You regain all expended uses when you finish a long rest.",
    uses: "hint",
    type: null,
    phrase: "a number of times equal to",
    covers: ["not read: + n sum"],
  },
  {
    name: "Calm Waters",
    description:
      "You can use this feature a number of times equal to your Wisdom modifier, plus one, and you regain all expended uses when you finish a long rest.",
    uses: "hint",
    type: null,
    phrase: "a number of times equal to your Wisdom modifier",
    covers: ["not read: + n sum"],
  },
  {
    name: "Still Pool",
    description:
      "You can use this feature a number of times equal to your Wisdom modifier (minimum of 1) + 2. You regain all expended uses when you finish a long rest.",
    uses: "hint",
    type: null,
    phrase: "a number of times equal to your Wisdom modifier",
    covers: ["not read: + n sum"],
  },
  {
    name: "Rising Tide",
    description: "You can use this feature a number of times equal to your druid level. You regain all expended uses when you finish a long rest.",
    uses: "hint",
    type: null,
    phrase: "a number of times equal to",
    covers: ["not read: level amount"],
  },
  {
    name: "Restful Mind",
    description: "When you finish a long rest, you can change the language you learned from this trait.",
    uses: null,
    type: null,
    covers: ["not read: rest phrase alone"],
  },
  {
    name: "Keen Strike",
    description: "Once per turn, when you hit a creature with a weapon attack, the attack deals an extra 1d6 damage.",
    uses: null,
    type: null,
    covers: ["not read: once per turn"],
  },
  {
    name: "Shifting Shape",
    description: "You can use it twice per day. Once you use this feature, you can't use it again until you finish a long rest.",
    uses: "hint",
    type: null,
    phrase: "twice per day",
    covers: ["hint: two rules, different uses"],
  },
  {
    name: "Old Charm",
    description: "You regain all expended uses of this trait when you finish a long rest.",
    uses: "hint",
    type: null,
    phrase: "regain all expended uses",
    covers: ["hint: uses with no amount"],
  },
  {
    name: "Wind Song",
    description: "You can whistle up a breeze a few times per day.",
    uses: "hint",
    type: null,
    phrase: "per day",
    covers: ["hint: per day with no amount"],
  },
  {
    name: "Stone Skin",
    description: "You can use it once per long rest. Once you use this feature, you can't use it again until you finish a long rest.",
    uses: fixed(1, "long-rest"),
    type: null,
    phrase: "use it once per long rest",
    covers: ["two rules, same uses"],
  },
  {
    name: "Two Ways",
    description: "You can draw a weapon as a bonus action, or put it away as an action.",
    uses: null,
    type: null,
    covers: ["type: two types"],
  },
  {
    name: "Quick Guard",
    description: "You raise your shield as an action or a bonus action.",
    uses: null,
    type: null,
    covers: ["type: two types"],
  },
];

/** The fixes, the type changes and the more shapes of a plain use (ORC-479). The reader gets the name of each feature. */
export const RULES_PACK: PackFeature[] = [
  {
    name: "Charming Gaze",
    description:
      "As an action, you charm a creature. If it succeeds on its save, you can't use this feature on that creature again until you finish a long rest.",
    uses: null,
    type: "action",
    covers: ["guard: a limit for one target"],
  },
  {
    name: "Greater Change",
    description: "You can use your Wild Change feature twice, and you regain all expended uses when you finish a short rest.",
    uses: "hint",
    type: null,
    phrase: "regain all expended uses",
    covers: ["guard: a count for a different feature"],
  },
  {
    name: "Kelp Magic",
    description: "You can cast light once per day. At 3rd level, you can also cast darkness once per day.",
    uses: "hint",
    type: null,
    phrase: "once per day",
    covers: ["guard: two matches of one rule"],
  },
  {
    name: "Focus Well",
    description:
      "You have a pool of 4 focus dice, which are d6s. You regain all expended focus dice when you finish a long rest. As a bonus action, you can regain one expended focus die, but you can't do so again until you finish a short rest.",
    uses: null,
    type: null,
    resources: true,
    covers: ["guard: a resource wins", "type: none for a pool"],
  },
  {
    name: "Bright Call",
    description: "Using your action, you call down a beam of light.",
    uses: null,
    type: "action",
    covers: ["type: using your action"],
  },
  {
    name: "Marking Gaze",
    description: "As an action, you mark a foe. The foe can't take reactions.",
    uses: null,
    type: "action",
    covers: ["type: a bare type word in another sentence"],
  },
  {
    name: "Surging Tide",
    description: "When you use your Action Surge, you gain 10 temporary hit points.",
    uses: null,
    type: null,
    covers: ["type: before Surge"],
  },
  {
    name: "Coral Ward",
    description: "You create a ward of coral. Once you create a ward, you can't create one again until you finish a long rest.",
    uses: fixed(1, "long-rest"),
    type: null,
    phrase: "can't create one again until you finish a long rest",
    covers: ["shape: other verbs"],
  },
  {
    name: "Brine Blade",
    description: "You form a blade of brine. If the blade is destroyed, it can't be remade until you finish a short rest.",
    uses: fixed(1, "short-rest"),
    type: null,
    phrase: "can't be remade until you finish a short rest",
    covers: ["shape: be remade"],
  },
  {
    name: "Tide Call",
    description: "You call the tide to your aid. Once you do, you can't use Tide Call again until you finish a long rest.",
    uses: fixed(1, "long-rest"),
    type: null,
    phrase: "can't use Tide Call again until you finish a long rest",
    covers: ["shape: the name as the thing"],
  },
  {
    name: "Sea Shield",
    description: "You learn the shield spell. You can cast it once without a spell slot, and you regain the ability to do so when you finish a long rest.",
    uses: fixed(1, "long-rest"),
    type: null,
    phrase: "cast it once without a spell slot, and you regain the ability to do so when you finish a long rest",
    covers: ["shape: cast once without a spell slot"],
  },
  {
    name: "Long Line",
    description: "You can use this feature\ntwice, and you regain all expended uses\nwhen you finish a long rest.",
    uses: fixed(2, "long-rest"),
    type: null,
    phrase: "use this feature\ntwice, and you regain all expended uses\nwhen you finish a long rest",
    covers: ["shape: a line break"],
  },
  {
    name: "Salt Sight",
    description: "You have three uses of this ability, and you regain all expended uses when you finish a long rest.",
    uses: fixed(3, "long-rest"),
    type: null,
    phrase: "You have three uses of this ability, and you regain all expended uses when you finish a long rest",
    covers: ["shape: n uses of this ability"],
  },
  {
    name: "Brief Respite",
    description: "You can use it twice, and you regain all expended uses when you finish a rest.",
    uses: fixed(2, "short-rest"),
    type: null,
    phrase: "use it twice, and you regain all expended uses when you finish a rest",
    covers: ["shape: a bare rest"],
  },
  {
    name: "Warden's Call",
    description: "Once the warden uses this feature, the warden can't use it again until the warden finishes a long rest.",
    uses: fixed(1, "long-rest"),
    type: null,
    phrase: "can't use it again until the warden finishes a long rest",
    covers: ["shape: the third person"],
  },
  {
    name: "Deep Dive",
    description: "You dive deep. To use this feature again, you must finish a short or long rest.",
    uses: fixed(1, "short-rest"),
    type: null,
    phrase: "To use this feature again, you must finish a short or long rest",
    covers: ["shape: to use again, must finish"],
  },
  {
    name: "Rising Wave",
    description:
      "You can use this feature once, and you regain the use when you finish a long rest. Starting at 10th level, you can use it twice between long rests.",
    uses: {
      amount: { kind: "fixed", n: 1 },
      unit: "long-rest",
      steps: [
        { from: 1, value: 1 },
        { from: 10, value: 2 },
      ],
    },
    type: null,
    phrase: "use this feature once, and you regain the use when you finish a long rest",
    covers: ["shape: a count by level"],
  },
  {
    name: "Slow Tide",
    description: "You can use it once. It comes back after 1d4 long rests.",
    uses: "hint",
    type: null,
    phrase: "use it once",
    covers: ["not read: 1d4 long rests"],
  },
  {
    name: "Omen Rolls",
    description: "When you finish a long rest, roll two d20s and record the numbers. You must use each roll once.",
    uses: null,
    type: null,
    covers: ["not read: roll n d20s"],
  },
  {
    name: "Storm Fury",
    description: "Once per rage, you can roll one extra damage die.",
    uses: null,
    type: null,
    covers: ["not read: once per rage"],
  },
  {
    name: "Lucky Streak",
    description:
      "You have 3 luck points. When you make an attack roll, you can spend one luck point to roll it again. Once you use this feat, you can't use it again until you finish a long rest.",
    uses: fixed(1, "long-rest"),
    type: null,
    phrase: "can't use it again until you finish a long rest",
    covers: ["guard: a resource only in a class or subclass"],
  },
];
