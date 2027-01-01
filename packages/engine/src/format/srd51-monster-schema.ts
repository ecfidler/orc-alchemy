// Strict Zod schema for 2014 (SRD 5.1) monster records stored in
// `srd51-monsters.json` and 2014 homebrew packs (ORC-541,
// docs/design/2014-engine.md). Bare DMV keys stay unchanged under Contract C3.

import { z } from "zod";
import { Ability, Size, SkillKey } from "./schema.ts";
import { DmvKey } from "./srd51-class-parts-schema.ts";

/** Six ability scores of a 2014 monster stat block (1..30). */
export const MonsterAbilityScores2014Schema = z.strictObject({
  str: z.int().min(1).max(30),
  dex: z.int().min(1).max(30),
  con: z.int().min(1).max(30),
  int: z.int().min(1).max(30),
  wis: z.int().min(1).max(30),
  cha: z.int().min(1).max(30),
});
export type MonsterAbilityScores2014 = z.infer<typeof MonsterAbilityScores2014Schema>;

/** Structured hit point formula and average of a 2014 monster. */
export const MonsterHitPoints2014Schema = z.strictObject({
  mean: z.int().min(1),
  dieCount: z.int().min(1),
  die: z.int().min(1),
  modifier: z.int().optional(),
});
export type MonsterHitPoints2014 = z.infer<typeof MonsterHitPoints2014Schema>;

/** One trait, action, reaction, or legendary action entry on a 2014 monster. */
export const MonsterEntry2014Schema = z.strictObject({
  name: z.string().min(1),
  /** Empty when a homebrew pack does not have it. */
  description: z.string(),
  notes: z.string().min(1).optional(),
});
export type MonsterEntry2014 = z.infer<typeof MonsterEntry2014Schema>;

/** Legendary action block on a 2014 monster. */
export const MonsterLegendaryActions2014Schema = z.strictObject({
  description: z.string(),
  actions: z.array(MonsterEntry2014Schema).min(1),
});
export type MonsterLegendaryActions2014 = z.infer<typeof MonsterLegendaryActions2014Schema>;

/** The values of a monster that a pack can miss, and that the converter then fills in. `hitDice` is absent alone when the pack has the hit points without the dice. */
export const MonsterAbsent2014Schema = z.enum(["size", "type", "armorClass", "hitPoints", "hitDice", ...Ability.options, "challenge"]);
export type MonsterAbsent2014 = z.infer<typeof MonsterAbsent2014Schema>;

/** Strict 2014 (SRD 5.1) monster record schema matching all 317 SRD 5.1 monsters. */
export const MonsterRecord2014Schema = z.strictObject({
  key: DmvKey,
  name: z.string().min(1),
  size: Size,
  type: DmvKey,
  subtypes: z.array(z.string().min(1)).min(1).optional(),
  alignment: z.string(),
  armorClass: z.int().min(0),
  armorNotes: z.string().min(1).optional(),
  hitPoints: MonsterHitPoints2014Schema,
  speed: z.string(),
  abilities: MonsterAbilityScores2014Schema,
  savingThrows: z.partialRecord(Ability, z.int()).optional(),
  skills: z.partialRecord(SkillKey, z.int()).optional(),
  damageVulnerabilities: z.string().min(1).optional(),
  damageResistances: z.string().min(1).optional(),
  damageImmunities: z.string().min(1).optional(),
  conditionImmunities: z.string().min(1).optional(),
  senses: z.string().min(1).optional(),
  languages: z.string().min(1).optional(),
  challenge: z.number().min(0),
  description: z.string().min(1).optional(),
  traits: z.array(MonsterEntry2014Schema).min(1).optional(),
  actions: z.array(MonsterEntry2014Schema).min(1).optional(),
  reactions: z.array(MonsterEntry2014Schema).min(1).optional(),
  legendaryActions: MonsterLegendaryActions2014Schema.optional(),
  /** The values that the converter of a pack filled in, so that a stat block does not show them. An SRD record has none. */
  absent: z.array(MonsterAbsent2014Schema).min(1).optional(),
});
export type MonsterRecord2014 = z.infer<typeof MonsterRecord2014Schema>;
