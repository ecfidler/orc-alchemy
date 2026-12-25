// Schemas for 2014 (SRD 5.1) class and subclass records: prose, tables, and
// spellcasting (ORC-240, docs/design/2014-engine.md).

import { z } from "zod";
import { Ability, SkillKey } from "./schema.ts";
import {
  ClassChoiceSpec2014Schema,
  ClassFeatureSpec2014Schema,
  ClassLevelEffect2014Schema,
  ClassResourceSpec2014Schema,
  DmvKey,
  EquipmentGrant2014Schema,
  EvaluatedFeatureUses2014Schema,
  ResourceOptionSpec2014Schema,
  StartingEquipmentChoice2014Schema,
} from "./srd51-class-parts-schema.ts";
import { OriginMechanics2014Schema, StoredKey2014Schema } from "./srd51-origin-schema.ts";

export * from "./srd51-class-parts-schema.ts";

/** A heading of a level table. A `group` is the heading above some columns, such as "Spell slots per spell level". */
export const ClassTableColumn2014Schema = z.union([z.string().min(1), z.strictObject({ heading: z.string().min(1), group: z.string().min(1) })]);
export type ClassTableColumn2014 = z.infer<typeof ClassTableColumn2014Schema>;

export const ClassTable2014Schema = z.strictObject({
  columns: z.array(ClassTableColumn2014Schema).min(1),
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
  /** The cantrips and spells of a class with a list of its own, in place of the list of `spellListKey`. */
  spellList: z.array(DmvKey).optional(),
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

/** Mechanics that a class or subclass gives from a level of the class. */
export const LevelMechanics2014Schema = z.strictObject({
  level: z.int().min(1).max(20),
  mechanics: OriginMechanics2014Schema,
});
export type LevelMechanics2014 = z.infer<typeof LevelMechanics2014Schema>;

/** An option of a resource that another record of the same class gives, by the key of the resource. */
export const LinkedResourceOption2014Schema = z.strictObject({
  resource: DmvKey,
  option: ResourceOptionSpec2014Schema,
});
export type LinkedResourceOption2014 = z.infer<typeof LinkedResourceOption2014Schema>;

/**
 * A feature of the class text that a character gets only as its parts: Empty Body, which the sheet shows as "Empty Body:
 * Invisibility" and "Empty Body: Astral Projection". The name is the `partOf` of the parts.
 */
export const SplitFeature2014Schema = ClassFeatureSpec2014Schema.pick({ name: true, level: true, text: true });
export type SplitFeature2014 = z.infer<typeof SplitFeature2014Schema>;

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
  splitFeatures: z.array(SplitFeature2014Schema).optional(),
  levelEffects: z.array(ClassLevelEffect2014Schema).optional(),
  levelMechanics: z.array(LevelMechanics2014Schema).optional(),
  selectionOrder: z.array(z.string().min(1)).optional(),
  resources: z.array(ClassResourceSpec2014Schema).optional(),
  resourceOptions: z.array(LinkedResourceOption2014Schema).optional(),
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
  storedKey: StoredKey2014Schema,
  description: z.string().optional(),
  features: z.array(ClassFeatureSpec2014Schema).optional(),
  splitFeatures: z.array(SplitFeature2014Schema).optional(),
  levelEffects: z.array(ClassLevelEffect2014Schema).optional(),
  levelMechanics: z.array(LevelMechanics2014Schema).optional(),
  choices: z.array(ClassChoiceSpec2014Schema).optional(),
  resources: z.array(ClassResourceSpec2014Schema).optional(),
  resourceOptions: z.array(LinkedResourceOption2014Schema).optional(),
  slotCostFeatures: z.array(z.string().min(1)).optional(),
  spellcasting: ClassSpellcastingRecord2014Schema.partial().optional(),
});
export type SubclassRecord2014 = z.infer<typeof SubclassRecord2014Schema>;
