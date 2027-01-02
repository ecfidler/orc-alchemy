// Schemas for the parts of 2014 (SRD 5.1) classes and subclasses: scaled uses,
// class resources, effects, choices, and starting equipment (ORC-240,
// docs/design/2014-engine.md). The records are in srd51-class-schema.ts.

import { z } from "zod";
import { Ability, SkillKey } from "./schema.ts";

/** Bare DMV key pattern. Permits trailing hyphens kept by Contract C3 (for example `rations-1-day-`). */
export const DMV_KEY_PATTERN = /^[a-z0-9][a-z0-9-]*$/;
/** A key of a 2014 record. A homebrew pack can have a key outside of the DMV pattern, such as "-foo-" or "élan". */
export const DmvKey = z.string().regex(/^[^\s:]+$/, "A 2014 key has one or more characters, and no space and no colon");

export const STANDARD_ITEM_RECHARGES = ["short-rest", "long-rest", "dawn", "turn", "none"] as const;
export type StandardItemRecharge = (typeof STANDARD_ITEM_RECHARGES)[number];

/** Standard rest/dawn/turn/none cadence, or short recharge text such as "7 days". */
export const ItemRecharge = z.union([z.enum(STANDARD_ITEM_RECHARGES), z.string().min(1)]);
export type ItemRecharge = StandardItemRecharge | (string & {});

export const TOOL_CATEGORIES_2014 = ["musical-instrument", "artisans-tools", "misc-tool", "gaming-set", "vehicle"] as const;
export type ToolCategory2014 = (typeof TOOL_CATEGORIES_2014)[number];

// Scaled amounts, rest rules, feature costs, and class resources.

/** A value that takes effect from a class or character level onward. */
export interface LevelStep2014<T> {
  from: number;
  value: T;
}

/** Zod schema factory for a `{ from, value }` level step. */
export function LevelStepSchema<T extends z.ZodType>(valueSchema: T) {
  return z.strictObject({
    from: z.int().min(1),
    value: valueSchema,
  });
}

const AdjustFields = {
  plus: z.int().optional(),
  min: z.int().optional(),
};

/** Formula or level-step table for a class resource maximum or feature use count. */
export const ScaledAmount2014Schema = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("number"), value: z.int().min(0), ...AdjustFields }),
  z.strictObject({ kind: z.literal("ability"), ability: Ability, ...AdjustFields }),
  z.strictObject({ kind: z.literal("level"), times: z.number().positive().optional(), ...AdjustFields }),
  z.strictObject({ kind: z.literal("proficiency"), times: z.number().positive().optional(), ...AdjustFields }),
  z.strictObject({
    kind: z.literal("table"),
    steps: z.array(LevelStepSchema(z.union([z.int().min(0), z.literal("unlimited")]))).min(1),
  }),
]);
export type ScaledAmount2014 = z.infer<typeof ScaledAmount2014Schema>;

export const REST_KINDS_2014 = ["short", "long", "dawn"] as const;
export const RestKind2014Schema = z.enum(REST_KINDS_2014);
export type RestKind2014 = z.infer<typeof RestKind2014Schema>;

export const RestRule2014Schema = z.strictObject({
  rest: RestKind2014Schema,
  amount: z.union([z.literal("all"), z.int().min(1)]),
  from: z.int().min(1).optional(),
});
export type RestRule2014 = z.infer<typeof RestRule2014Schema>;

export const FeatureCost2014Schema = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("fixed"), amount: z.int().min(1) }),
  z.strictObject({ kind: z.literal("chosen") }),
  z.strictObject({ kind: z.literal("slot") }),
]);
export type FeatureCost2014 = z.infer<typeof FeatureCost2014Schema>;

export const ResourceUnit2014Schema = z.strictObject({
  one: z.string().min(1),
  many: z.string().min(1),
});
export type ResourceUnit2014 = z.infer<typeof ResourceUnit2014Schema>;

/** The number of a fact: the sum of its terms, rounded down unless `roundUp`, and at least `min`. */
export const FactNumber2014Schema = z.strictObject({
  plus: z.int().optional(),
  /** Times the level: the class level of a class feature. */
  level: z.number().positive().optional(),
  /** Times the proficiency bonus. */
  proficiency: z.number().positive().optional(),
  /** The modifier of the ability, or the highest one of more abilities. */
  abilities: z.array(Ability).min(1).optional(),
  /** The score of the ability, not its modifier. */
  score: Ability.optional(),
  roundUp: z.boolean().optional(),
  min: z.int().optional(),
});
export type FactNumber2014 = z.infer<typeof FactNumber2014Schema>;

/**
 * A fact of a resource or a feature. In the text of a step, `{n}` is the number and `{+n}` is the number with its sign,
 * for example "1d10{+n}". A fact with neither has no `number`.
 */
export const ResourceFact2014Schema = z
  .strictObject({
    label: z.string().min(1),
    steps: z.array(LevelStepSchema(z.string().min(1))).min(1),
    number: FactNumber2014Schema.optional(),
  })
  .refine(({ steps, number }) => steps.some(({ value }) => /\{\+?n\}/.test(value)) === (number !== undefined), {
    message: "A fact with a number has {n} or {+n} in a step, and a fact without one has none",
  });
export type ResourceFact2014 = z.infer<typeof ResourceFact2014Schema>;

export const ResourceOptionSpec2014Schema = z.union([
  z.strictObject({
    feature: z.string().min(1),
    cost: FeatureCost2014Schema.optional(),
  }),
  z.strictObject({
    selection: z.string().min(1),
    cost: FeatureCost2014Schema.optional(),
    costs: z.record(z.string().min(1), FeatureCost2014Schema).optional(),
  }),
]);
export type ResourceOptionSpec2014 = z.infer<typeof ResourceOptionSpec2014Schema>;

export const ClassResourceSpec2014Schema = z.strictObject({
  key: DmvKey,
  name: z.string().min(1),
  text: z.string().min(1).optional(),
  level: z.int().min(1).max(20),
  replaces: z.string().min(1).optional(),
  shared: DmvKey.optional(),
  unit: ResourceUnit2014Schema.optional(),
  amount: ScaledAmount2014Schema,
  /** Empty for a resource that no rest gives back. */
  rest: z.array(RestRule2014Schema),
  die: z
    .array(LevelStepSchema(z.int().min(1)))
    .min(1)
    .optional(),
  facts: z.array(ResourceFact2014Schema).min(1).optional(),
  options: z.array(ResourceOptionSpec2014Schema).min(1).optional(),
});
export type ClassResourceSpec2014 = z.infer<typeof ClassResourceSpec2014Schema>;

export const FeatureUsesSpec2014Schema = z.strictObject({
  amount: ScaledAmount2014Schema,
  recharge: ItemRecharge,
});
export type FeatureUsesSpec2014 = z.infer<typeof FeatureUsesSpec2014Schema>;

export const EvaluatedFeatureUses2014Schema = z.strictObject({
  amount: z.union([z.int().min(0), z.literal("unlimited")]),
  recharge: ItemRecharge,
});

// Declarative class/subclass feature effects and feature specs.

export const ArmorClassFormula2014Schema = z.strictObject({
  key: DmvKey,
  name: z.string().min(1),
  base: z.int().min(0),
  abilities: z.array(Ability),
  shield: z.boolean(),
});

export const SPEED_BONUS_CONDITIONS_2014 = ["always", "no-heavy-armor", "unarmored-no-shield"] as const;
export const SpeedBonusCondition2014Schema = z.enum(SPEED_BONUS_CONDITIONS_2014);
export type SpeedBonusCondition2014 = z.infer<typeof SpeedBonusCondition2014Schema>;

export const SHORT_REST_RECOVERY_KINDS_2014 = ["arcane-recovery", "natural-recovery"] as const;
export const ShortRestRecoveryKind2014Schema = z.enum(SHORT_REST_RECOVERY_KINDS_2014);
export type ShortRestRecoveryKind2014 = z.infer<typeof ShortRestRecoveryKind2014Schema>;

/** An immunity to a condition that counts only when these creatures cause it. */
export const LimitedConditionImmunity2014Schema = z.strictObject({ condition: DmvKey, against: z.string().min(1) });
export type LimitedConditionImmunity2014 = z.infer<typeof LimitedConditionImmunity2014Schema>;

export const ClassEffectSpec2014Schema = z.strictObject({
  armorClassFormula: ArmorClassFormula2014Schema.optional(),
  acBonus: z
    .strictObject({
      value: z.int(),
      unarmoredOnly: z.boolean().optional(),
      armoredOnly: z.boolean().optional(),
    })
    .optional(),
  attacksPerAction: z.int().min(1).optional(),
  /** The lowest d20 roll of a weapon attack that is a critical hit, such as 19. */
  criticalHitMinimum: z.int().min(2).max(19).optional(),
  twoWeaponFighting: z.boolean().optional(),
  archeryBonus: z.int().optional(),
  duelingBonus: z.int().optional(),
  hpPerLevel: z
    .strictObject({
      classKey: DmvKey,
      amount: z.int().min(1),
    })
    .optional(),
  speedBonus: z
    .strictObject({
      amount: z.int(),
      condition: SpeedBonusCondition2014Schema.optional(),
    })
    .optional(),
  abilityIncreases: z
    .array(
      z.strictObject({
        ability: Ability,
        amount: z.int(),
        max: z.int().min(1).optional(),
      }),
    )
    .optional(),
  savingThrowProficiencies: z.array(Ability).optional(),
  saveBonusAbility: z
    .strictObject({
      ability: Ability,
      min: z.int().optional(),
    })
    .optional(),
  armorProficiencies: z.array(DmvKey).optional(),
  weaponProficiencies: z.array(DmvKey).optional(),
  toolProficiencies: z.array(DmvKey).optional(),
  toolExpertise: z.array(DmvKey).optional(),
  skillProficiencies: z.array(SkillKey).optional(),
  languages: z.array(DmvKey).optional(),
  resistances: z.array(DmvKey).optional(),
  immunities: z.array(DmvKey).optional(),
  conditionImmunities: z.array(DmvKey).optional(),
  /** Immunities that count against some creatures only, for example "elementals or fey". */
  limitedConditionImmunities: z.array(LimitedConditionImmunity2014Schema).optional(),
  jackOfAllTrades: z.boolean().optional(),
  remarkableAthlete: z.boolean().optional(),
  martialArtsDie: z.int().min(1).optional(),
  sneakAttackDice: z.int().min(1).optional(),
  alwaysPreparedSpells: z.array(DmvKey).optional(),
  expandedSpells: z.array(DmvKey).optional(),
  /** Cantrips and spells that the class knows. A spell that can have no record has its level. A class that prepares its spells must prepare them too. */
  knownSpells: z.array(z.union([DmvKey, z.strictObject({ spell: DmvKey, level: z.int().min(0).max(9) })])).optional(),
  cantripDamageBonus: z
    .strictObject({
      spell: DmvKey.optional(),
      ability: Ability.optional(),
      flat: z.int().optional(),
    })
    .optional(),
  shortRestRecovery: z
    .strictObject({
      kind: ShortRestRecoveryKind2014Schema,
    })
    .optional(),
});
export type ClassEffectSpec2014 = z.infer<typeof ClassEffectSpec2014Schema>;

export const FEATURE_SECTIONS_2014 = ["action", "bonus-action", "reaction", "trait"] as const;
export const FeatureSection2014Schema = z.enum(FEATURE_SECTIONS_2014);

export const ClassFeatureSpec2014Schema = z.strictObject({
  key: DmvKey.optional(),
  name: z.string().min(1),
  level: z.int().min(1).max(20),
  text: z.string(),
  section: FeatureSection2014Schema,
  uses: FeatureUsesSpec2014Schema.optional(),
  facts: z.array(ResourceFact2014Schema).min(1).optional(),
  cost: FeatureCost2014Schema.optional(),
  pickGroup: z.string().min(1).optional(),
  effects: ClassEffectSpec2014Schema.optional(),
  /**
   * The name of the feature that has the text of this one, for an entry of the sheet that the class text does not list,
   * such as Flurry of Blows, a part of Ki. `classTextFeatures2014` leaves it out.
   */
  partOf: z.string().min(1).optional(),
});
export type ClassFeatureSpec2014 = z.infer<typeof ClassFeatureSpec2014Schema>;

/** The effects of a level that belong to no feature. A slot recovery is not one of them: it spends the use of its feature. */
export const ClassLevelEffect2014Schema = z.strictObject({
  level: z.int().min(1).max(20),
  effects: ClassEffectSpec2014Schema.omit({ shortRestRecovery: true }),
});
export type ClassLevelEffect2014 = z.infer<typeof ClassLevelEffect2014Schema>;

// Starting equipment grants and choices (Contract C3 keys).

export const EQUIPMENT_LISTS_2014 = ["weapons", "armor", "equipment", "treasure"] as const;
export type EquipmentList2014 = (typeof EQUIPMENT_LISTS_2014)[number];

export const EquipmentGrant2014Schema = z.strictObject({
  list: z.enum(EQUIPMENT_LISTS_2014),
  key: DmvKey,
  quantity: z.int().min(1).optional(),
});
export type EquipmentGrant2014 = z.infer<typeof EquipmentGrant2014Schema>;

export const STARTING_EQUIPMENT_POOLS_2014 = [
  "simple-weapons",
  "simple-melee-weapons",
  "martial-weapons",
  "martial-melee-weapons",
  "musical-instruments",
  "artisans-tools",
  "gaming-sets",
  "holy-symbols",
  "arcane-foci",
  "druidic-foci",
  "packs",
] as const;
export const StartingEquipmentPool2014Schema = z.enum(STARTING_EQUIPMENT_POOLS_2014);
export type StartingEquipmentPool2014 = z.infer<typeof StartingEquipmentPool2014Schema>;

export interface StartingEquipmentOption2014 {
  key: string;
  name: string;
  none?: boolean;
  items?: EquipmentGrant2014[];
  choices?: StartingEquipmentChoice2014[];
  requiresProficiency?: { list: "armor" | "weapons"; key: string };
}

export interface StartingEquipmentChoice2014 {
  selectionKey: string;
  name: string;
  min?: number;
  max?: number;
  multiselect?: boolean;
  allowDuplicates?: boolean;
  pool?: StartingEquipmentPool2014;
  options?: StartingEquipmentOption2014[];
  includeNone?: boolean;
  onlyFirstClass?: boolean;
}

export const StartingEquipmentOption2014Schema: z.ZodType<StartingEquipmentOption2014> = z.lazy(() =>
  z.strictObject({
    key: z.string().min(1),
    name: z.string().min(1),
    none: z.boolean().optional(),
    items: z.array(EquipmentGrant2014Schema).optional(),
    choices: z.array(StartingEquipmentChoice2014Schema).optional(),
    requiresProficiency: z
      .strictObject({
        list: z.enum(["armor", "weapons"]),
        key: DmvKey,
      })
      .optional(),
  }),
);

export const StartingEquipmentChoice2014Schema: z.ZodType<StartingEquipmentChoice2014> = z.lazy(() =>
  z.strictObject({
    selectionKey: z.string().min(1),
    name: z.string().min(1),
    min: z.int().min(0).optional(),
    max: z.int().min(1).optional(),
    multiselect: z.boolean().optional(),
    allowDuplicates: z.boolean().optional(),
    pool: StartingEquipmentPool2014Schema.optional(),
    options: z.array(StartingEquipmentOption2014Schema).optional(),
    includeNone: z.boolean().optional(),
    onlyFirstClass: z.boolean().optional(),
  }),
);

// Class & subclass choices (fighting styles, metamagic, expertise, skills, spells, etc.).

export const ClassOptionPool2014Schema = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("skills"), from: z.array(SkillKey).min(1).optional() }),
  z.strictObject({
    kind: z.literal("expertise"),
    from: z.array(SkillKey).min(1).optional(),
    includeThievesTools: z.boolean().optional(),
    /** The pick also gives the proficiency, so the character does not need it before. */
    withProficiency: z.boolean().optional(),
  }),
  z.strictObject({
    kind: z.literal("tools"),
    categories: z.array(z.enum(TOOL_CATEGORIES_2014)).min(1).optional(),
    keys: z.array(DmvKey).min(1).optional(),
  }),
  z.strictObject({
    kind: z.literal("languages"),
    includeExotic: z.boolean().optional(),
    /** Only these languages. A key with no record gets a name made from the key. */
    from: z.array(DmvKey).min(1).optional(),
  }),
  z.strictObject({
    kind: z.literal("spells"),
    classKey: DmvKey.optional(),
    maxLevel: z.int().min(0).max(9).optional(),
    exactLevel: z.int().min(0).max(9).optional(),
    cantripsOnly: z.boolean().optional(),
    anyClass: z.boolean().optional(),
    ritualOnly: z.boolean().optional(),
    /** Only the spells of these schools. */
    schools: z.array(z.string().min(1)).min(1).optional(),
  }),
  z.strictObject({ kind: z.literal("invocations") }),
  z.strictObject({ kind: z.literal("boons") }),
  z.strictObject({ kind: z.literal("asi") }),
]);
export type ClassOptionPool2014 = z.infer<typeof ClassOptionPool2014Schema>;

const PickFactSpec2014Schema = z.strictObject({
  /** The key of the feature: its `key`, or the key of its name. */
  feature: DmvKey,
  label: z.string().min(1),
});
export type PickFactSpec2014 = z.infer<typeof PickFactSpec2014Schema>;

export interface ClassOptionChoice2014 {
  key: string;
  name: string;
  text?: string;
  section?: (typeof FEATURE_SECTIONS_2014)[number];
  uses?: FeatureUsesSpec2014;
  facts?: ResourceFact2014[];
  cost?: FeatureCost2014;
  effects?: ClassEffectSpec2014;
  choices?: ClassChoiceSpec2014[];
  prereqLevel?: number;
  prereqClass?: string;
  prereqSubclass?: string;
}

export interface ClassChoiceSpec2014 {
  selectionKey: string;
  name: string;
  level: number;
  min: number;
  max: number;
  multiselect?: boolean;
  ref?: string[];
  pickGroup?: string;
  /** The names of the picks are one fact of this feature of the class or subclass, for example the terrains of Natural Explorer. */
  pickFact?: PickFactSpec2014;
  kind?: string;
  tags?: string[];
  onlyFirstClass?: boolean;
  onlyMulticlass?: boolean;
  /** A choice of level 1 is in the option of the level, and not next to the levels. */
  inLevel?: boolean;
  options?: ClassOptionChoice2014[];
  optionPool?: ClassOptionPool2014;
}

export const ClassOptionChoice2014Schema: z.ZodType<ClassOptionChoice2014> = z.lazy(() =>
  z.strictObject({
    key: z.string().min(1),
    name: z.string().min(1),
    text: z.string().optional(),
    section: FeatureSection2014Schema.optional(),
    uses: FeatureUsesSpec2014Schema.optional(),
    facts: z.array(ResourceFact2014Schema).min(1).optional(),
    cost: FeatureCost2014Schema.optional(),
    effects: ClassEffectSpec2014Schema.optional(),
    choices: z.array(ClassChoiceSpec2014Schema).optional(),
    prereqLevel: z.int().min(1).max(20).optional(),
    prereqClass: DmvKey.optional(),
    prereqSubclass: DmvKey.optional(),
  }),
);

export const ClassChoiceSpec2014Schema: z.ZodType<ClassChoiceSpec2014> = z.lazy(() =>
  z.strictObject({
    selectionKey: z.string().min(1),
    name: z.string().min(1),
    level: z.int().min(1).max(20),
    min: z.int().min(0),
    max: z.int().min(1),
    multiselect: z.boolean().optional(),
    ref: z.array(z.string().min(1)).optional(),
    pickGroup: z.string().min(1).optional(),
    pickFact: PickFactSpec2014Schema.optional(),
    kind: z.string().min(1).optional(),
    tags: z.array(z.string().min(1)).optional(),
    onlyFirstClass: z.boolean().optional(),
    onlyMulticlass: z.boolean().optional(),
    inLevel: z.boolean().optional(),
    options: z.array(ClassOptionChoice2014Schema).optional(),
    optionPool: ClassOptionPool2014Schema.optional(),
  }),
);
