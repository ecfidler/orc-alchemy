// Schemas for 2014 (SRD 5.1) classes, subclasses, scaled uses, class resources,
// choices, and starting equipment (ORC-240, docs/design/2014-engine.md).

import { z } from "zod";
import { Ability, SkillKey } from "./schema.ts";

/** Bare DMV key pattern. Permits trailing hyphens kept by Contract C3 (for example `rations-1-day-`). */
export const DMV_KEY_PATTERN = /^[a-z0-9][a-z0-9-]*$/;
export const DmvKey = z.string().regex(DMV_KEY_PATTERN, "A 2014 key starts with a lowercase letter or digit and uses lowercase letters, digits, and hyphens");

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

export const ResourceFact2014Schema = z.strictObject({
  label: z.string().min(1),
  steps: z.array(LevelStepSchema(z.string().min(1))).min(1),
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
  rest: z.array(RestRule2014Schema).min(1),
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
  skillProficiencies: z.array(SkillKey).optional(),
  languages: z.array(DmvKey).optional(),
  resistances: z.array(DmvKey).optional(),
  immunities: z.array(DmvKey).optional(),
  conditionImmunities: z.array(DmvKey).optional(),
  jackOfAllTrades: z.boolean().optional(),
  remarkableAthlete: z.boolean().optional(),
  martialArtsDie: z.int().min(1).optional(),
  sneakAttackDice: z.int().min(1).optional(),
  alwaysPreparedSpells: z.array(DmvKey).optional(),
  expandedSpells: z.array(DmvKey).optional(),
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
  cost: FeatureCost2014Schema.optional(),
  pickGroup: z.string().min(1).optional(),
  effects: ClassEffectSpec2014Schema.optional(),
});
export type ClassFeatureSpec2014 = z.infer<typeof ClassFeatureSpec2014Schema>;

export const ClassLevelEffect2014Schema = z.strictObject({
  level: z.int().min(1).max(20),
  effects: ClassEffectSpec2014Schema,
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
  z.strictObject({ kind: z.literal("expertise"), from: z.array(SkillKey).min(1).optional(), includeThievesTools: z.boolean().optional() }),
  z.strictObject({
    kind: z.literal("tools"),
    categories: z.array(z.enum(TOOL_CATEGORIES_2014)).min(1).optional(),
    keys: z.array(DmvKey).min(1).optional(),
  }),
  z.strictObject({ kind: z.literal("languages"), includeExotic: z.boolean().optional() }),
  z.strictObject({
    kind: z.literal("spells"),
    classKey: DmvKey.optional(),
    maxLevel: z.int().min(0).max(9).optional(),
    exactLevel: z.int().min(0).max(9).optional(),
    cantripsOnly: z.boolean().optional(),
    anyClass: z.boolean().optional(),
    ritualOnly: z.boolean().optional(),
  }),
  z.strictObject({ kind: z.literal("invocations") }),
  z.strictObject({ kind: z.literal("boons") }),
  z.strictObject({ kind: z.literal("asi") }),
]);
export type ClassOptionPool2014 = z.infer<typeof ClassOptionPool2014Schema>;

export interface ClassOptionChoice2014 {
  key: string;
  name: string;
  text?: string;
  section?: (typeof FEATURE_SECTIONS_2014)[number];
  uses?: FeatureUsesSpec2014;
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
  kind?: string;
  tags?: string[];
  onlyFirstClass?: boolean;
  onlyMulticlass?: boolean;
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
    kind: z.string().min(1).optional(),
    tags: z.array(z.string().min(1)).optional(),
    onlyFirstClass: z.boolean().optional(),
    onlyMulticlass: z.boolean().optional(),
    options: z.array(ClassOptionChoice2014Schema).optional(),
    optionPool: ClassOptionPool2014Schema.optional(),
  }),
);

// Class prose, tables, spellcasting, and top-level Class / Subclass records.

export const ClassTable2014Schema = z.strictObject({
  columns: z.array(z.string().min(1)).min(1),
  rows: z.array(z.array(z.string())),
});
export type ClassTable2014 = z.infer<typeof ClassTable2014Schema>;

export const ClassFacts2014Schema = z.strictObject({
  hitDie: z.string().min(1),
  hitPointsAtLevel1: z.string().min(1),
});
export type ClassFacts2014 = z.infer<typeof ClassFacts2014Schema>;

export const ClassProficiencyProse2014Schema = z.strictObject({
  savingThrows: z.string(),
  armorAndWeapons: z.string(),
  skills: z.string(),
  startingEquipment: z.string(),
});
export type ClassProficiencyProse2014 = z.infer<typeof ClassProficiencyProse2014Schema>;

export const EvaluatedFeatureUses2014Schema = z.strictObject({
  amount: z.union([z.int().min(0), z.literal("unlimited")]),
  recharge: ItemRecharge,
});

const ClassSpellEntryRecord2014Schema = z.strictObject({
  spell: DmvKey,
  source: z.string().min(1),
  level: z.int().min(0).max(9).optional(),
  alwaysPrepared: z.boolean().optional(),
  ritualOnly: z.boolean().optional(),
  atWill: z.boolean().optional(),
  uses: EvaluatedFeatureUses2014Schema.optional(),
  invocationCost: z
    .strictObject({
      featureId: z.string().min(1),
      featureName: z.string().min(1),
      usesPactSlot: z.boolean(),
      uses: EvaluatedFeatureUses2014Schema.optional(),
    })
    .optional(),
  mysticArcanumLevel: z.int().min(6).max(9).optional(),
  castNote: z.string().min(1).optional(),
});

export const ClassSpellcastingRecord2014Schema = z.strictObject({
  ability: Ability,
  progression: z.enum(["full", "half", "third", "pact"]),
  knownMode: z.enum(["schedule", "all", "acquire"]),
  preparedFactor: z.union([z.literal(1), z.literal(2)]).optional(),
  startLevel: z.int().min(1).max(20).optional(),
  spellListKey: DmvKey.optional(),
  cantripsKnownByLevel: z.record(z.string(), z.int().min(0)).optional(),
  spellsKnownByLevel: z.record(z.string(), z.int().min(0)).optional(),
  cantripSelectionKey: z.string().min(1).optional(),
  spellSelectionKey: z.string().min(1).optional(),
  magicalSecretsLevels: z.array(z.int().min(1).max(20)).optional(),
  mysticArcanumLevels: z.array(z.int().min(6).max(9)).optional(),
  spellMasteryLevel: z.int().min(1).max(20).optional(),
  signatureSpellsLevel: z.int().min(1).max(20).optional(),
  cantrips: z.array(DmvKey).optional(),
  spells: z.array(DmvKey).optional(),
  spellbook: z.array(DmvKey).optional(),
  alwaysPrepared: z.array(DmvKey).optional(),
  ritualOnly: z.array(DmvKey).optional(),
  atWill: z.array(DmvKey).optional(),
  specialSpells: z.array(ClassSpellEntryRecord2014Schema).optional(),
});
export type ClassSpellcastingRecord2014 = z.infer<typeof ClassSpellcastingRecord2014Schema>;

export const SkillChoice2014Schema = z.strictObject({
  choose: z.int().min(1),
  from: z.array(SkillKey).min(1),
});
export type SkillChoice2014 = z.infer<typeof SkillChoice2014Schema>;

export const MulticlassProficiencies2014Schema = z.strictObject({
  armor: z.array(DmvKey).optional(),
  weapons: z.array(DmvKey).optional(),
  tools: z.array(DmvKey).optional(),
  skills: SkillChoice2014Schema.optional(),
  toolChoices: z.array(ClassChoiceSpec2014Schema).optional(),
});
export type MulticlassProficiencies2014 = z.infer<typeof MulticlassProficiencies2014Schema>;

export const ClassRecord2014Schema = z.strictObject({
  key: DmvKey,
  name: z.string().min(1),
  description: z.string().optional(),
  hitDie: z.union([z.literal(6), z.literal(8), z.literal(10), z.literal(12)]),
  primaryAbility: z.union([z.array(Ability).min(1), z.strictObject({ choose: z.int().min(1), from: z.array(Ability).min(1) })]).optional(),
  subclassLevel: z.int().min(1).max(20).optional(),
  subclassSelectionKey: z.string().min(1).optional(),
  subclassTitle: z.string().min(1).optional(),
  subclassesText: z.string().optional(),
  asiLevels: z.array(z.int().min(1).max(20)).optional(),
  savingThrowProficiencies: z.array(Ability).optional(),
  armorProficiencies: z.array(DmvKey).optional(),
  weaponProficiencies: z.array(DmvKey).optional(),
  toolProficiencies: z.array(DmvKey).optional(),
  multiclassProficiencies: MulticlassProficiencies2014Schema.optional(),
  skillChoices: SkillChoice2014Schema.optional(),
  fixedStartingEquipment: z.array(EquipmentGrant2014Schema).optional(),
  startingEquipmentChoices: z.array(StartingEquipmentChoice2014Schema).optional(),
  choices: z.array(ClassChoiceSpec2014Schema).optional(),
  spellcasting: ClassSpellcastingRecord2014Schema.optional(),
  features: z.array(ClassFeatureSpec2014Schema).optional(),
  levelEffects: z.array(ClassLevelEffect2014Schema).optional(),
  selectionOrder: z.array(z.string().min(1)).optional(),
  resources: z.array(ClassResourceSpec2014Schema).optional(),
  slotCostFeatures: z.array(z.string().min(1)).optional(),
  facts: ClassFacts2014Schema.optional(),
  proficiencies: ClassProficiencyProse2014Schema.optional(),
  table: ClassTable2014Schema.optional(),
});
export type ClassRecord2014 = z.infer<typeof ClassRecord2014Schema>;

export const SubclassRecord2014Schema = z.strictObject({
  key: DmvKey,
  name: z.string().min(1),
  classKey: DmvKey,
  description: z.string().optional(),
  features: z.array(ClassFeatureSpec2014Schema).optional(),
  levelEffects: z.array(ClassLevelEffect2014Schema).optional(),
  choices: z.array(ClassChoiceSpec2014Schema).optional(),
  resources: z.array(ClassResourceSpec2014Schema).optional(),
  slotCostFeatures: z.array(z.string().min(1)).optional(),
  spellcasting: ClassSpellcastingRecord2014Schema.partial().optional(),
});
export type SubclassRecord2014 = z.infer<typeof SubclassRecord2014Schema>;
