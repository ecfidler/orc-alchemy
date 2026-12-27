// Strict Zod schemas for 2014 (SRD 5.1) races, subraces, backgrounds, feats,
// Eldritch Invocations, Pact Boons, and Compendium prose blocks (ORC-541,
// docs/design/2014-engine.md). Bare DMV keys stay unchanged under Contract C3.

import { z } from "zod";
import { Ability, Size, SkillKey } from "./schema.ts";
import {
  ArmorClassFormula2014Schema,
  ClassChoiceSpec2014Schema,
  DmvKey,
  EquipmentGrant2014Schema,
  EvaluatedFeatureUses2014Schema,
  FeatureSection2014Schema,
  FeatureUsesSpec2014Schema,
  ItemRecharge,
  LevelStepSchema,
  ResourceFact2014Schema,
  StartingEquipmentChoice2014Schema,
  TOOL_CATEGORIES_2014,
} from "./srd51-class-parts-schema.ts";

// Compendium prose blocks, traits, and fact summaries (replaces app srd/*.json).

export const ProseTable2014Schema = z.strictObject({
  columns: z.array(z.string().min(1)).min(1),
  rows: z.array(z.array(z.string())),
});
export type ProseTable2014 = z.infer<typeof ProseTable2014Schema>;

/** One Compendium prose block (supports `_italic_` and `[[type:key|text]]` cross-links). */
export const ProseBlock2014Schema = z.union([
  z.string(),
  z.strictObject({ lead: z.string().min(1), text: z.string() }),
  z.strictObject({ list: z.array(z.string()).min(1) }),
  z.strictObject({ table: ProseTable2014Schema }),
  z.strictObject({ heading: z.string().min(1) }),
]);
export type ProseBlock2014 = z.infer<typeof ProseBlock2014Schema>;

/** Named Compendium trait or background feature with structured prose blocks. */
export const ProseTrait2014Schema = z.strictObject({
  name: z.string().min(1),
  text: z.array(ProseBlock2014Schema).min(1),
});
export type ProseTrait2014 = z.infer<typeof ProseTrait2014Schema>;

export const RaceFacts2014Schema = z.strictObject({
  abilityScores: z.string().min(1),
  size: z.string().min(1),
  speed: z.string().min(1),
  darkvision: z.string().min(1).optional(),
  languages: z.string().min(1),
});
export type RaceFacts2014 = z.infer<typeof RaceFacts2014Schema>;

export const SubraceFacts2014Schema = z.strictObject({
  abilityScores: z.string().min(1).optional(),
  size: z.string().min(1).optional(),
  speed: z.string().min(1).optional(),
  darkvision: z.string().min(1).optional(),
});
export type SubraceFacts2014 = z.infer<typeof SubraceFacts2014Schema>;

export const BackgroundFacts2014Schema = z.strictObject({
  skills: z.string().min(1),
  tools: z.string().min(1).optional(),
  languages: z.string().min(1).optional(),
  equipment: z.string().min(1),
});
export type BackgroundFacts2014 = z.infer<typeof BackgroundFacts2014Schema>;

// Shared declarative mechanics for origins, feats, invocations, and boons.

export const SPECIAL_SPEED_KINDS_2014 = ["climb", "swim", "fly", "burrow"] as const;
export const SpecialSpeedKind2014Schema = z.enum(SPECIAL_SPEED_KINDS_2014);

export { EvaluatedFeatureUses2014Schema };

export const AbilityIncreaseSpec2014Schema = z.strictObject({
  ability: Ability,
  amount: z.int(),
  max: z.int().min(1).optional(),
});
export type AbilityIncreaseSpec2014 = z.infer<typeof AbilityIncreaseSpec2014Schema>;

export const SaveAdvantageSpec2014Schema = z.strictObject({
  against: z.string().min(1),
  source: z.string().min(1).optional(),
});
export type SaveAdvantageSpec2014 = z.infer<typeof SaveAdvantageSpec2014Schema>;

export const InnateSpellSpec2014Schema = z.strictObject({
  spell: DmvKey,
  ability: Ability,
  minLevel: z.int().min(1).max(20).optional(),
  castLevel: z.int().min(1).max(9).optional(),
  atWill: z.boolean().optional(),
  ritualOnly: z.boolean().optional(),
  uses: EvaluatedFeatureUses2014Schema.optional(),
  castNote: z.string().min(1).optional(),
});
export type InnateSpellSpecRecord2014 = z.infer<typeof InnateSpellSpec2014Schema>;

export const CantripDamageBonusSpec2014Schema = z.strictObject({
  spell: DmvKey.optional(),
  ability: Ability.optional(),
  flat: z.int().optional(),
  source: z.string().min(1).optional(),
});
export type CantripDamageBonusSpec2014 = z.infer<typeof CantripDamageBonusSpec2014Schema>;

/** Structured spell granted to a class's spellcasting (Eldritch Invocations and Pact Boons). */
export const ClassSpellGrant2014Schema = z.strictObject({
  spell: DmvKey,
  level: z.int().min(0).max(9).optional(),
  atWill: z.boolean().optional(),
  ritualOnly: z.boolean().optional(),
  alwaysPrepared: z.boolean().optional(),
  usesPactSlot: z.boolean().optional(),
  uses: EvaluatedFeatureUses2014Schema.optional(),
  castNote: z.string().min(1).optional(),
  addToKnown: z.boolean().optional(),
});
export type ClassSpellGrant2014 = z.infer<typeof ClassSpellGrant2014Schema>;

export const SpecialAttackAreaGeometry2014Schema = z.strictObject({
  shape: z.enum(["cone", "line", "cube", "sphere", "cylinder"]),
  size: z.int().min(1),
  width: z.int().min(1).optional(),
  height: z.int().min(1).optional(),
  range: z.int().min(0).optional(),
});

const specialAttackBaseFields = {
  key: DmvKey,
  name: z.string().min(1),
  source: z.string().min(1),
  damage: z.string().min(1).optional(),
  damageType: DmvKey.optional(),
  save: Ability.optional(),
  saveDc: z.int().min(1).optional(),
  halfOnSave: z.boolean().optional(),
  text: z.string().min(1).optional(),
};

export const SpecialAttackRecord2014Schema = z.discriminatedUnion("kind", [
  z.strictObject({
    ...specialAttackBaseFields,
    kind: z.literal("melee"),
    attackBonus: z.int().optional(),
    reach: z.int().min(0).optional(),
  }),
  z.strictObject({
    ...specialAttackBaseFields,
    kind: z.literal("ranged"),
    attackBonus: z.int().optional(),
    range: z.tuple([z.int().min(0), z.int().min(0)]),
  }),
  z.strictObject({
    ...specialAttackBaseFields,
    kind: z.literal("area"),
    area: SpecialAttackAreaGeometry2014Schema,
  }),
]);
export type SpecialAttackRecord2014 = z.infer<typeof SpecialAttackRecord2014Schema>;

/** Declarative level-scaled breath weapon specification (ORC-495). */
export const BreathWeaponSpec2014Schema = z.strictObject({
  key: DmvKey.optional(),
  name: z.string().min(1).optional(),
  damageType: DmvKey,
  save: Ability,
  dcAbility: Ability.optional(),
  area: SpecialAttackAreaGeometry2014Schema,
  die: z.int().min(1).optional(),
  tiers: z
    .array(LevelStepSchema(z.int().min(1)))
    .min(1)
    .optional(),
  recharge: ItemRecharge.optional(),
  text: z.string().optional(),
});
export type BreathWeaponSpec2014 = z.infer<typeof BreathWeaponSpec2014Schema>;

export const OriginFeatureSpec2014Schema = z.strictObject({
  id: z.string().min(1).optional(),
  key: DmvKey.optional(),
  name: z.string().min(1),
  text: z.string(),
  source: z.string().min(1).optional(),
  level: z.int().min(1).max(20).optional(),
  pickGroup: z.string().min(1).optional(),
  section: FeatureSection2014Schema.optional(),
  uses: z.union([FeatureUsesSpec2014Schema, EvaluatedFeatureUses2014Schema]).optional(),
});
export type OriginFeatureSpec2014 = z.infer<typeof OriginFeatureSpec2014Schema>;

// Origin choice specs (races, subraces, backgrounds, feats).

export const OriginOptionPool2014Schema = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("skills"), from: z.array(SkillKey).min(1).optional() }),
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
    kind: z.literal("weapons"),
    from: z.array(DmvKey).min(1).optional(),
    /** The option key is the key of the weapon's name, as in the weapon choice of a feat (Contract C3). */
    keyedByName: z.boolean().optional(),
  }),
  z.strictObject({
    kind: z.literal("asi"),
    from: z.array(Ability).min(1).optional(),
    /** The pick also gives proficiency in the saving throw of the ability. */
    savingThrow: z.boolean().optional(),
    amount: z.int().min(1).optional(),
    max: z.int().min(1).optional(),
    /** How many times one ability can be picked, in a choice with `allowDuplicates`. */
    each: z.int().min(1).optional(),
  }),
  z.strictObject({ kind: z.literal("feats") }),
  z.strictObject({
    kind: z.literal("innate-spells"),
    ability: Ability,
    classKey: DmvKey.optional(),
    maxLevel: z.int().min(0).max(9).optional(),
    exactLevel: z.int().min(0).max(9).optional(),
    cantripsOnly: z.boolean().optional(),
    /** Only spells with an attack roll. */
    attackRoll: z.boolean().optional(),
    anyClass: z.boolean().optional(),
    atWill: z.boolean().optional(),
    ritualOnly: z.boolean().optional(),
    uses: EvaluatedFeatureUses2014Schema.optional(),
    castNote: z.string().min(1).optional(),
  }),
]);
export type OriginOptionPool2014 = z.infer<typeof OriginOptionPool2014Schema>;

const originMechanicsFields = {
  size: Size.optional(),
  creatureType: DmvKey.optional(),
  speed: z.int().min(0).optional(),
  speeds: z.partialRecord(SpecialSpeedKind2014Schema, z.int().min(0)).optional(),
  darkvision: z.int().min(0).optional(),
  hpPerLevel: z.int().min(1).optional(),
  abilityIncreases: z.array(AbilityIncreaseSpec2014Schema).optional(),
  savingThrowProficiencies: z.array(Ability).optional(),
  saveAdvantages: z.array(SaveAdvantageSpec2014Schema).optional(),
  skillProficiencies: z.array(SkillKey).optional(),
  toolProficiencies: z.array(DmvKey).optional(),
  weaponProficiencies: z.array(DmvKey).optional(),
  armorProficiencies: z.array(DmvKey).optional(),
  languages: z.array(DmvKey).optional(),
  resistances: z.array(DmvKey).optional(),
  immunities: z.array(DmvKey).optional(),
  conditionImmunities: z.array(DmvKey).optional(),
  armorClassFormulas: z.array(ArmorClassFormula2014Schema).optional(),
  twoWeaponFighting: z.boolean().optional(),
  speedBonus: z.int().optional(),
  /** The special speeds that are equal to the walking speed. */
  speedsEqualWalking: z.array(SpecialSpeedKind2014Schema).min(1).optional(),
  initiativeBonus: z.int().optional(),
  passivePerceptionBonus: z.int().optional(),
  passiveInvestigationBonus: z.int().optional(),
  /** The highest Dexterity modifier that medium armor adds to the AC. */
  mediumArmorMaxDex: z.int().min(0).optional(),
  /** Medium armor gives no disadvantage on Stealth checks. */
  mediumArmorStealth: z.boolean().optional(),
  /** Two-weapon fighting works with one-handed melee weapons that are not light. */
  dualWieldOneHanded: z.boolean().optional(),
  /** Proficiency, or expertise when another source gives the proficiency. */
  skillProficiencyOrExpertise: z.array(SkillKey).optional(),
  toolProficiencyOrExpertise: z.array(DmvKey).optional(),
  innateSpells: z.array(InnateSpellSpec2014Schema).optional(),
  cantripDamageBonuses: z.array(CantripDamageBonusSpec2014Schema).optional(),
  specialAttacks: z.array(SpecialAttackRecord2014Schema).optional(),
  breathWeapon: BreathWeaponSpec2014Schema.optional(),
  features: z.array(OriginFeatureSpec2014Schema).optional(),
};

/** Shared mechanical fields accepted on races, subraces, feats, nested origin options, and the levels of a class or subclass. */
export interface OriginMechanics2014 {
  size?: z.infer<typeof Size>;
  creatureType?: string;
  speed?: number;
  speeds?: Partial<Record<z.infer<typeof SpecialSpeedKind2014Schema>, number>>;
  darkvision?: number;
  hpPerLevel?: number;
  abilityIncreases?: AbilityIncreaseSpec2014[];
  savingThrowProficiencies?: z.infer<typeof Ability>[];
  saveAdvantages?: SaveAdvantageSpec2014[];
  skillProficiencies?: z.infer<typeof SkillKey>[];
  toolProficiencies?: string[];
  weaponProficiencies?: string[];
  armorProficiencies?: string[];
  languages?: string[];
  resistances?: string[];
  immunities?: string[];
  conditionImmunities?: string[];
  armorClassFormulas?: z.infer<typeof ArmorClassFormula2014Schema>[];
  twoWeaponFighting?: boolean;
  speedBonus?: number;
  speedsEqualWalking?: z.infer<typeof SpecialSpeedKind2014Schema>[];
  initiativeBonus?: number;
  passivePerceptionBonus?: number;
  passiveInvestigationBonus?: number;
  mediumArmorMaxDex?: number;
  mediumArmorStealth?: boolean;
  dualWieldOneHanded?: boolean;
  skillProficiencyOrExpertise?: z.infer<typeof SkillKey>[];
  toolProficiencyOrExpertise?: string[];
  innateSpells?: InnateSpellSpecRecord2014[];
  cantripDamageBonuses?: CantripDamageBonusSpec2014[];
  specialAttacks?: SpecialAttackRecord2014[];
  breathWeapon?: BreathWeaponSpec2014;
  features?: OriginFeatureSpec2014[];
}

export const OriginMechanics2014Schema: z.ZodType<OriginMechanics2014> = z.strictObject(originMechanicsFields);

export interface OriginOptionChoice2014 extends OriginMechanics2014 {
  key: string;
  name: string;
  text?: string;
  section?: z.infer<typeof FeatureSection2014Schema>;
  choices?: OriginChoiceSpec2014[];
}

export interface OriginChoiceSpec2014 {
  selectionKey: string;
  name: string;
  min: number;
  max: number | null;
  multiselect?: boolean;
  allowDuplicates?: boolean;
  ref?: string[];
  kind?: string;
  tags?: string[];
  options?: OriginOptionChoice2014[];
  optionPool?: OriginOptionPool2014;
}

export const OriginOptionChoice2014Schema: z.ZodType<OriginOptionChoice2014> = z.lazy(() =>
  z.strictObject({
    key: DmvKey,
    name: z.string().min(1),
    text: z.string().optional(),
    section: FeatureSection2014Schema.optional(),
    ...originMechanicsFields,
    choices: z.array(OriginChoiceSpec2014Schema).optional(),
  }),
);

export const OriginChoiceSpec2014Schema: z.ZodType<OriginChoiceSpec2014> = z.lazy(() =>
  z.strictObject({
    selectionKey: z.string().min(1),
    name: z.string().min(1),
    min: z.int().min(0),
    max: z.int().min(1).nullable(),
    multiselect: z.boolean().optional(),
    allowDuplicates: z.boolean().optional(),
    ref: z.array(z.string().min(1)).optional(),
    kind: z.string().min(1).optional(),
    tags: z.array(z.string().min(1)).optional(),
    options: z.array(OriginOptionChoice2014Schema).optional(),
    optionPool: OriginOptionPool2014Schema.optional(),
  }),
);

// Top-level 2014 record schemas: Race, Subrace, Background, Feat, Invocation, Boon.

/** The key of the item in its homebrew pack, when it is not the option key: the key of the name (ORC-402). */
export const StoredKey2014Schema = DmvKey.optional();

export const RaceRecord2014Schema = z.strictObject({
  key: DmvKey,
  name: z.string().min(1),
  /** The race that this record is a renamed copy of. The copy also offers the subraces of that race. */
  copyOf: DmvKey.optional(),
  description: z.string().optional(),
  blocks: z.array(ProseBlock2014Schema).min(1).optional(),
  facts: RaceFacts2014Schema.optional(),
  traits: z.array(ProseTrait2014Schema).min(1).optional(),
  ...originMechanicsFields,
  choices: z.array(OriginChoiceSpec2014Schema).optional(),
  subraceOptional: z.boolean().optional(),
  selectionOrder: z.array(z.string().min(1)).optional(),
});
export type RaceRecord2014 = z.infer<typeof RaceRecord2014Schema>;

export const SubraceRecord2014Schema = z.strictObject({
  key: DmvKey,
  storedKey: StoredKey2014Schema,
  name: z.string().min(1),
  raceKey: DmvKey,
  description: z.string().optional(),
  blocks: z.array(ProseBlock2014Schema).min(1).optional(),
  facts: SubraceFacts2014Schema.optional(),
  traits: z.array(ProseTrait2014Schema).min(1).optional(),
  ...originMechanicsFields,
  choices: z.array(OriginChoiceSpec2014Schema).optional(),
  selectionOrder: z.array(z.string().min(1)).optional(),
});
export type SubraceRecord2014 = z.infer<typeof SubraceRecord2014Schema>;

export const CoinsGrant2014Schema = z.strictObject({
  cp: z.int().min(0).optional(),
  sp: z.int().min(0).optional(),
  ep: z.int().min(0).optional(),
  gp: z.int().min(0).optional(),
  pp: z.int().min(0).optional(),
});
export type CoinsGrant2014 = z.infer<typeof CoinsGrant2014Schema>;

export const BackgroundRecord2014Schema = z.strictObject({
  key: DmvKey,
  storedKey: StoredKey2014Schema,
  name: z.string().min(1),
  description: z.string().optional(),
  blocks: z.array(ProseBlock2014Schema).min(1).optional(),
  facts: BackgroundFacts2014Schema.optional(),
  feature: ProseTrait2014Schema.optional(),
  characteristics: z.array(ProseBlock2014Schema).min(1).optional(),
  skillProficiencies: z.array(SkillKey).optional(),
  toolProficiencies: z.array(DmvKey).optional(),
  weaponProficiencies: z.array(DmvKey).optional(),
  armorProficiencies: z.array(DmvKey).optional(),
  languages: z.array(DmvKey).optional(),
  fixedStartingEquipment: z.array(EquipmentGrant2014Schema).optional(),
  coins: CoinsGrant2014Schema.optional(),
  startingEquipmentChoices: z.array(StartingEquipmentChoice2014Schema).optional(),
  features: z.array(OriginFeatureSpec2014Schema).optional(),
  choices: z.array(OriginChoiceSpec2014Schema).optional(),
  selectionOrder: z.array(z.string().min(1)).optional(),
});
export type BackgroundRecord2014 = z.infer<typeof BackgroundRecord2014Schema>;

export const FeatPrereq2014Schema = z.strictObject({
  minAbility: z.partialRecord(Ability, z.int().min(1).max(30)).optional(),
  anyAbility: z
    .strictObject({
      abilities: z.array(Ability).min(1),
      min: z.int().min(1).max(30),
    })
    .optional(),
  spellcasting: z.boolean().optional(),
  /** One armor category, or more when the feat needs each of them. */
  armorProficiency: z.union([DmvKey, z.array(DmvKey).min(1)]).optional(),
  race: z.array(DmvKey).min(1).optional(),
  class: z.array(DmvKey).min(1).optional(),
  minLevel: z.int().min(1).max(20).optional(),
});
export type FeatPrereq2014 = z.infer<typeof FeatPrereq2014Schema>;

export const FeatRecord2014Schema = z.strictObject({
  key: DmvKey,
  name: z.string().min(1),
  description: z.string().optional(),
  blocks: z.array(ProseBlock2014Schema).min(1).optional(),
  prerequisiteText: z.string().min(1).optional(),
  prerequisites: FeatPrereq2014Schema.optional(),
  repeatable: z.boolean().optional(),
  ...originMechanicsFields,
  choices: z.array(OriginChoiceSpec2014Schema).optional(),
});
export type FeatRecord2014 = z.infer<typeof FeatRecord2014Schema>;

export const InvocationPrereq2014Schema = z.strictObject({
  minWarlockLevel: z.int().min(1).max(20).optional(),
  pactBoon: DmvKey.optional(),
  cantrip: DmvKey.optional(),
});
export type InvocationPrereq2014 = z.infer<typeof InvocationPrereq2014Schema>;

export const InvocationRecord2014Schema = z.strictObject({
  key: DmvKey,
  storedKey: StoredKey2014Schema,
  name: z.string().min(1),
  description: z.string().optional(),
  blocks: z.array(ProseBlock2014Schema).min(1).optional(),
  prerequisiteText: z.string().min(1).optional(),
  prerequisites: InvocationPrereq2014Schema.optional(),
  section: FeatureSection2014Schema.optional(),
  repeatable: z.boolean().optional(),
  cantripDamageBonuses: z.array(CantripDamageBonusSpec2014Schema).optional(),
  /** The facts of its feature. */
  facts: z.array(ResourceFact2014Schema).min(1).optional(),
  skillProficiencies: z.array(SkillKey).optional(),
  darkvision: z.int().min(0).optional(),
  attacksPerAction: z.int().min(1).optional(),
  spellGrants: z.array(ClassSpellGrant2014Schema).optional(),
  choices: z.array(ClassChoiceSpec2014Schema).optional(),
});
export type InvocationRecord2014 = z.infer<typeof InvocationRecord2014Schema>;

export const BoonRecord2014Schema = z.strictObject({
  key: DmvKey,
  storedKey: StoredKey2014Schema,
  name: z.string().min(1),
  description: z.string().optional(),
  blocks: z.array(ProseBlock2014Schema).min(1).optional(),
  section: FeatureSection2014Schema.optional(),
  spellGrants: z.array(ClassSpellGrant2014Schema).optional(),
  choices: z.array(ClassChoiceSpec2014Schema).optional(),
});
export type BoonRecord2014 = z.infer<typeof BoonRecord2014Schema>;
