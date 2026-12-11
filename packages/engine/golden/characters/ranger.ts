// The golden Ranger (ORC-257): a Wood Elf Criminal Ranger, Hunter, at levels
// 1, 5 and 20. The Ranger is SRD 5.2.1 p57 to p61, the Elf p85, the Criminal
// p83, the feats p87 to p88, the armor and weapons p89 to p92, the spellcasting
// rules p104 to p106, the spell descriptions p107 to p175.
//
// The choices:
//   Standard Array (p21): Str 10, Dex 14, Con 13, Int 8, Wis 15, Cha 12.
//   Criminal (p83): Dex +2, Con +1, so Dex 16, Con 14; Alert; Sleight of Hand, Stealth; Thieves' Tools; Equipment B (50 GP).
//   Elf (p85): Wood Elf (Speed 35, Druidcraft, Longstrider at 3, Pass without Trace at 5, Wisdom); Keen Senses: Perception.
//   Ranger skills: Athletics, Nature, Survival. Starting equipment A (7 GP) (p57).
//   Languages: Elvish and Dwarvish (p20); Deft Explorer at level 2 adds Sylvan and Primordial (p59).
//   Weapon Mastery: Longbow (Slow) and Shortsword (Vex) (p58 to p59). Studded Leather Armor, Longbow, Shortsword.
//   Prepared spells: the first ones of PREPARED_SPELLS, as many as the Prepared Spells column (p58).
//   Level 2, Deft Explorer: Expertise in Stealth; languages Sylvan and Primordial (p59).
//   Level 2, Fighting Style: Fighting Style Feat -> Archery (+2 to Ranged weapon attack rolls, p59, p87).
//   Level 3: Hunter -> Hunter's Prey: Colossus Slayer; Defensive Tactics at 7: Multiattack Defense (p61).
//   Level 4, Ability Score Improvement: Dex +2 (Dex 18).
//   Level 8, Ability Score Improvement: Dex +2 (Dex 20).
//   Level 9, Expertise: Perception and Survival (p59).
//   Level 12, Ability Score Improvement: Wis +2 (Wis 17).
//   Level 16, Ability Score Improvement: Wis +2 (Wis 19).
//   Level 19, Epic Boon: Boon of Dimensional Travel, Wis +1 (Wis 20; the maximum is 30, p60, p88).
//
// Hit Points (p57, p23): 10 at level 1, then the fixed 6 for each level,
// + the current Con modifier for each level.

import type { StrictSelection } from "../../src/core/entity.ts";
import type { Entity2024 } from "../../src/rules2024/evaluate.ts";
import type { ClassSpell } from "../../src/rules2024/spellcasting.ts";
import { classLevels, keyOptions, plusTwo, spellMarks, spellNumbers, spellOptions } from "../choices.ts";
import { defineGolden } from "../define.ts";

/**
 * The prepared spells. The first n are the list at a level with n prepared
 * spells, and each has a spell level for which the Ranger has slots at that
 * level (p58). None duplicates Hunter's Mark, Longstrider, or Pass without Trace.
 */
const PREPARED_SPELLS: readonly ClassSpell[] = [
  // Level 1 spells (2 at level 1, 3 at 2, 4 at 3, 5 at 4): Cure Wounds (p121), Ensnaring Strike (p128, Conc),
  // Goodberry (p137), Entangle (p128, Conc), Fog Cloud (p133, Conc).
  spellMarks("cure-wounds", "Cure Wounds", 1),
  spellMarks("ensnaring-strike", "Ensnaring Strike", 1, true),
  spellMarks("goodberry", "Goodberry", 1),
  spellMarks("entangle", "Entangle", 1, true),
  spellMarks("fog-cloud", "Fog Cloud", 1, true),
  // Level 2 spells (6 at level 5, 7 at 7): Spike Growth (p164, Conc), Lesser Restoration (p144).
  spellMarks("spike-growth", "Spike Growth", 2, true),
  spellMarks("lesser-restoration", "Lesser Restoration", 2),
  // Level 3 spells (9 at level 9, 10 at 11): Conjure Animals (p117, Conc), Revivify (p159), Dispel Magic (p124).
  spellMarks("conjure-animals", "Conjure Animals", 3, true),
  spellMarks("revivify", "Revivify", 3),
  spellMarks("dispel-magic", "Dispel Magic", 3),
  // Level 4 spells (11 at level 13, 12 at 15): Freedom of Movement (p134), Conjure Woodland Beings (p118, Conc).
  spellMarks("freedom-of-movement", "Freedom of Movement", 4),
  spellMarks("conjure-woodland-beings", "Conjure Woodland Beings", 4, true),
  // Level 5 spells (14 at level 17, 15 at 19): Greater Restoration (p137), Tree Stride (p170, Conc), Commune with Nature (p116, Ritual).
  spellMarks("greater-restoration", "Greater Restoration", 5),
  spellMarks("tree-stride", "Tree Stride", 5, true),
  spellMarks("commune-with-nature", "Commune with Nature", 5, false, true),
];

/** The Prepared Spells column of the Ranger Features table (p58). */
const PREPARED_COUNT = [2, 3, 4, 5, 6, 6, 7, 7, 9, 9, 10, 10, 11, 11, 12, 12, 14, 14, 15, 15];

/** The choices at each Ranger level that has one, aside from levels 2 and 3 which tests can override. */
const LEVEL_CHOICES: Record<number, StrictSelection[]> = {
  4: [{ key: "ability-score-improvement", option: plusTwo("dex") }],
  8: [{ key: "ability-score-improvement", option: plusTwo("dex") }],
  9: [{ key: "expertise", options: [{ key: "perception" }, { key: "survival" }] }],
  12: [{ key: "ability-score-improvement", option: plusTwo("wis") }],
  16: [{ key: "ability-score-improvement", option: plusTwo("wis") }],
  19: [{ key: "epic-boon", option: { key: "srd52:boon-of-dimensional-travel", selections: [{ key: "ability", option: { key: "wis" } }] } }],
};

export interface RangerOptions {
  /** Choose Druidic Warrior with these two Druid cantrip keys instead of Archery. */
  druidicWarrior?: readonly [string, string];
  /** Override Hunter's Prey choice at level 3+ (default: "colossus-slayer"). */
  huntersPrey?: "colossus-slayer" | "horde-breaker";
  /** Override Defensive Tactics choice at level 7+ (default: "multiattack-defense"). */
  defensiveTactics?: "escape-the-horde" | "multiattack-defense";
  /** Override worn armor reference (for example Heavy armor to test Roving). */
  armor?: string;
  /** Override manual base ability scores (for example low Wis to test Tireless and Nature's Veil minimum). */
  scores?: Record<string, number>;
}

/** The golden Ranger at `level`, with optional overrides for tests. */
export function rangerAt(
  level: number,
  {
    druidicWarrior,
    huntersPrey = "colossus-slayer",
    defensiveTactics = "multiattack-defense",
    armor = "srd52:studded-leather-armor",
    scores,
  }: RangerOptions = {},
): Entity2024 {
  const fightingStyle: StrictSelection = druidicWarrior
    ? {
        key: "fighting-style",
        option: { key: "druidic-warrior", selections: [{ key: "druidic-warrior", options: keyOptions(druidicWarrior) }] },
      }
    : {
        key: "fighting-style",
        option: { key: "fighting-style-feat", selections: [{ key: "fighting-style", option: { key: "srd52:archery" } }] },
      };
  const subclassSelections: StrictSelection[] = [
    { key: "hunters-prey", option: { key: huntersPrey } },
    ...(level >= 7 ? [{ key: "defensive-tactics", option: { key: defensiveTactics } }] : []),
  ];
  const level2Choices: StrictSelection[] = [
    { key: "expertise", option: { key: "stealth" } },
    { key: "deft-explorer", options: [{ key: "srd52:sylvan" }, { key: "srd52:primordial" }] },
    fightingStyle,
  ];
  const choicesAt = (n: number): StrictSelection[] => {
    if (n === 2) return level2Choices;
    if (n === 3) return [{ key: "subclass", option: { key: "srd52:hunter", selections: subclassSelections } }];
    return LEVEL_CHOICES[n] ?? [];
  };
  const abilitySelection: StrictSelection = scores
    ? { key: "ability-scores", option: { key: "manual", value: scores } }
    : { key: "ability-scores", option: { key: "standard-array", value: { str: 10, dex: 14, con: 13, int: 8, wis: 15, cha: 12 } } };

  return {
    values: { name: "Thalindor" },
    selections: [
      abilitySelection,
      {
        key: "class",
        options: [
          {
            key: "srd52:ranger",
            selections: [
              { key: "skill-proficiencies", options: [{ key: "athletics" }, { key: "nature" }, { key: "survival" }] },
              { key: "starting-equipment", option: { key: "a" } },
              { key: "levels", options: classLevels(level, choicesAt) },
              { key: "prepared-spells", options: spellOptions(PREPARED_SPELLS.slice(0, PREPARED_COUNT[level - 1])) },
            ],
          },
        ],
      },
      {
        key: "species",
        option: {
          key: "srd52:elf",
          selections: [
            { key: "elven-lineage", option: { key: "wood-elf", selections: [{ key: "spellcasting-ability", option: { key: "wis" } }] } },
            { key: "keen-senses", option: { key: "perception" } },
          ],
        },
      },
      {
        key: "background",
        option: {
          key: "srd52:criminal",
          selections: [
            {
              key: "ability-scores",
              option: {
                key: "two-and-one",
                selections: [
                  { key: "plus-two", option: { key: "dex" } },
                  { key: "plus-one", option: { key: "con" } },
                ],
              },
            },
            { key: "starting-equipment", option: { key: "b" } },
          ],
        },
      },
      { key: "languages", options: [{ key: "srd52:elvish" }, { key: "srd52:dwarvish" }] },
      { key: "weapon-mastery", options: [{ key: "srd52:longbow" }, { key: "srd52:shortsword" }] },
      { key: "armor", option: { key: armor } },
      { key: "weapons", options: [{ key: "srd52:longbow" }, { key: "srd52:shortsword" }] },
    ],
  };
}

/** The values that are the same at each checked level. */
const ALWAYS = {
  // The Elf: Medium, Darkvision 60 feet, Wood Elf lineage, no damage resistances (p85).
  size: "medium",
  lineage: "wood-elf",
  darkvision: 60,
  resistances: [],
  conditionImmunities: [],
  // Saving throws: Strength and Dexterity (p57).
  savingThrowProficiencies: ["str", "dex"],
  // Ranger: Athletics, Nature, Survival. Elf Keen Senses: Perception. Criminal: Sleight of Hand, Stealth (p57, p83, p85).
  skillProficiencies: ["athletics", "nature", "survival", "perception", "sleight-of-hand", "stealth"],
  // Simple and Martial weapons; Light and Medium armor and Shields (p57).
  weaponProficiencies: ["simple", "martial"],
  armorTraining: ["light", "medium", "shield"],
  // Criminal: Thieves' Tools (p83).
  toolProficiencies: ["srd52:thieves-tools"],
  // Weapon Mastery at level 1: Longbow and Shortsword (p58 to p59).
  weaponMasteries: ["srd52:longbow", "srd52:shortsword"],
  // Studded Leather Armor of Ranger starting equipment A: Light, 12 + Dex, no Stealth disadvantage (p57, p92).
  wornArmor: "srd52:studded-leather-armor",
  wornArmorCategory: "light",
  shield: false,
  stealthDisadvantage: false,
  // Medium: Str 10 x 15 = 150; drag, lift or push: x 30 = 300 (p178).
  carryingCapacity: 150,
  dragLiftPush: 300,
  // Ranger starting equipment A: 7 GP. Criminal B: 50 GP (p57, p83). 7 + 50 = 57.
  gold: 57,
} as const;

/** Longbow (1d8 Piercing, 150/600, Slow) and Shortsword (1d6 Piercing, Finesse, Light, Vex) with Dex (p91). */
const weapons = (rangedBonus: number, meleeBonus: number, dex: number) => [
  {
    weapon: "srd52:longbow",
    name: "Longbow",
    attackBonus: rangedBonus,
    damage: `1d8+${dex}`,
    damageType: "srd52:piercing",
    properties: ["ammunition", "heavy", "two-handed"],
    range: [150, 600] as const,
    mastery: "slow" as const,
    disadvantage: false,
  },
  {
    weapon: "srd52:shortsword",
    name: "Shortsword",
    attackBonus: meleeBonus,
    damage: `1d6+${dex}`,
    damageType: "srd52:piercing",
    properties: ["finesse", "light"],
    mastery: "vex" as const,
    disadvantage: false,
  },
];

const longRest = (amount: number) => ({ amount, recover: [{ on: "long-rest", amount: "all" }] }) as const;

/** Always-prepared spells: Favored Enemy Hunter's Mark (p58, p141) and Wood Elf lineage spells (p85). */
const grantedSpells = (level: number, markUses: number, wis: number, proficiency: number) => {
  const numbers = { ability: "wis" as const, ...spellNumbers(wis, proficiency) };
  return [
    // Hunter's Mark: level 1, Concentration (p141).
    { ...spellMarks("hunters-mark", "Hunter's Mark", 1, true), source: "srd52:ranger", ...numbers, uses: longRest(markUses) },
    // Wood Elf level 1: Druidcraft (p85, p126).
    { ...spellMarks("druidcraft", "Druidcraft", 0), source: "srd52:elf", ...numbers },
    // Wood Elf level 3: Longstrider (p85, p145).
    ...(level >= 3 ? [{ ...spellMarks("longstrider", "Longstrider", 1), source: "srd52:elf", ...numbers, uses: longRest(1) }] : []),
    // Wood Elf level 5: Pass without Trace (p85, p151, Conc).
    ...(level >= 5 ? [{ ...spellMarks("pass-without-trace", "Pass without Trace", 2, true), source: "srd52:elf", ...numbers, uses: longRest(1) }] : []),
  ];
};

export const ranger = defineGolden({
  name: "Ranger (Elf Criminal, Hunter)",
  checks: [
    {
      level: 1,
      entity: rangerAt(1),
      expected: {
        ...ALWAYS,
        // Wood Elf Speed 35 feet; no Roving until level 6 (p85, p59).
        speed: 35,
        // Standard Array + Criminal (+2 Dex, +1 Con): Dex 14+2=16, Con 13+1=14 (p21, p83).
        abilities: { str: 10, dex: 16, con: 14, int: 8, wis: 15, cha: 12 },
        // (score - 10) / 2, rounded down (p6).
        abilityModifiers: { str: 0, dex: 3, con: 2, int: -1, wis: 2, cha: 1 },
        // Ranger Features table, levels 1 to 4: +2 (p58).
        proficiencyBonus: 2,
        // Level 1: d10 max 10 + Con 2 = 12 (p57, p23).
        maxHitPoints: 12,
        // One d10 Hit Point Die per Ranger level: 1 (p57).
        hitPointDice: { d10: 1 },
        // Studded Leather Armor: 12 + Dex 3 = 15 (p92).
        armorClass: 15,
        // Dex 3 + Alert (PB 2) = 5 (p22, p87).
        initiative: 5,
        // No Extra Attack before level 5 (p59).
        attacksPerAction: 1,
        // Common and the two Standard Languages of the choice; no Deft Explorer until level 2 (p20, p59).
        languages: ["srd52:common", "srd52:elvish", "srd52:dwarvish"],
        // No Expertise before Deft Explorer at level 2 (p59).
        expertise: [],
        // Str 0 + 2 = 2, Dex 3 + 2 = 5; the others are the modifier (p22, p57).
        saveBonuses: { str: 2, dex: 5, con: 2, int: -1, wis: 2, cha: 1 },
        // Proficient: Athletics 0+2=2, Nature -1+2=1, Perception 2+2=4, Sleight of Hand 3+2=5, Stealth 3+2=5, Survival 2+2=4 (p14, p22).
        skillBonuses: {
          acrobatics: 3,
          "animal-handling": 2,
          arcana: -1,
          athletics: 2,
          deception: 1,
          history: -1,
          insight: 2,
          intimidation: 1,
          investigation: -1,
          medicine: 2,
          nature: 1,
          perception: 4,
          performance: 1,
          persuasion: 1,
          religion: -1,
          "sleight-of-hand": 5,
          stealth: 5,
          survival: 4,
        },
        // 10 + Perception 4 = 14 (p22).
        passivePerception: 14,
        // No Ranger Subclass before level 3 (p59).
        subclasses: {},
        // Favored Enemy column, level 1: 2 (p58).
        classColumns: { "srd52:ranger": { "favored-enemies": 2 } },
        // Spell Slots, level 1: two level-1 slots (p58).
        spellSlots: [2, 0, 0, 0, 0, 0, 0, 0, 0],
        spellcasting: [
          {
            class: "srd52:ranger",
            level: 1,
            ability: "wis",
            progression: "half",
            // 8 + Wis 2 + PB 2 = 12; Wis 2 + PB 2 = +4 (p106).
            ...spellNumbers(2, 2),
            // Cantrips 0, Prepared Spells 2, slots to level 1 (p58).
            cantripCount: 0,
            preparedCount: 2,
            maxSpellLevel: 1,
            // Replace one prepared spell after each Long Rest (p58, p104).
            cantripChange: "level-one",
            preparedChange: "long-rest-one",
            cantrips: [],
            prepared: PREPARED_SPELLS.slice(0, 2),
          },
        ],
        // Favored Enemy Hunter's Mark (2/Long Rest) and Wood Elf Druidcraft, with Wis +2 and PB +2 (p58, p85).
        spells: grantedSpells(1, 2, 2, 2),
        // Longbow and Shortsword: Dex 3 + PB 2 = +5; no Archery until level 2 (p91, p59).
        weaponAttacks: weapons(5, 5, 3),
      },
    },
    {
      level: 5,
      entity: rangerAt(5),
      expected: {
        ...ALWAYS,
        // Wood Elf Speed 35 feet; no Roving until level 6 (p85, p59).
        speed: 35,
        // Level 4 ASI: Dex 16 + 2 = 18 (p87).
        abilities: { str: 10, dex: 18, con: 14, int: 8, wis: 15, cha: 12 },
        abilityModifiers: { str: 0, dex: 4, con: 2, int: -1, wis: 2, cha: 1 },
        // Levels 5 to 8: +3 (p58).
        proficiencyBonus: 3,
        // 10 + 6 x 4 = 34, + Con 2 x 5 = 10; 34 + 10 = 44 (p57, p23).
        maxHitPoints: 44,
        // Five d10 Hit Point Dice (p57).
        hitPointDice: { d10: 5 },
        // Studded Leather Armor: 12 + Dex 4 = 16 (p92).
        armorClass: 16,
        // Dex 4 + Alert (PB 3) = 7 (p22, p87).
        initiative: 7,
        // Extra Attack at level 5: 2 attacks per Attack action (p59).
        attacksPerAction: 2,
        // Common; Deft Explorer Sylvan and Primordial (p59); Standard Languages Elvish and Dwarvish (p20).
        languages: ["srd52:common", "srd52:sylvan", "srd52:primordial", "srd52:elvish", "srd52:dwarvish"],
        // Deft Explorer at level 2: Expertise in Stealth (p59).
        expertise: ["stealth"],
        // Str 0 + 3 = 3, Dex 4 + 3 = 7; the others are the modifier (p22, p57).
        saveBonuses: { str: 3, dex: 7, con: 2, int: -1, wis: 2, cha: 1 },
        // Proficient: Athletics 0+3=3, Nature -1+3=2, Perception 2+3=5, Sleight of Hand 4+3=7, Survival 2+3=5.
        // Expertise (2 x PB = 6, p182): Stealth 4+6=10 (p14, p22).
        skillBonuses: {
          acrobatics: 4,
          "animal-handling": 2,
          arcana: -1,
          athletics: 3,
          deception: 1,
          history: -1,
          insight: 2,
          intimidation: 1,
          investigation: -1,
          medicine: 2,
          nature: 2,
          perception: 5,
          performance: 1,
          persuasion: 1,
          religion: -1,
          "sleight-of-hand": 7,
          stealth: 10,
          survival: 5,
        },
        // 10 + Perception 5 = 15 (p22).
        passivePerception: 15,
        // Ranger Subclass at level 3: Hunter (p59, p61).
        subclasses: { "srd52:ranger": "srd52:hunter" },
        // Favored Enemy column, level 5: 3 (p58).
        classColumns: { "srd52:ranger": { "favored-enemies": 3 } },
        // Spell Slots, level 5: 4 level-1, 2 level-2 (p58).
        spellSlots: [4, 2, 0, 0, 0, 0, 0, 0, 0],
        spellcasting: [
          {
            class: "srd52:ranger",
            level: 5,
            ability: "wis",
            progression: "half",
            // 8 + Wis 2 + PB 3 = 13; Wis 2 + PB 3 = +5 (p106).
            ...spellNumbers(2, 3),
            // Cantrips 0, Prepared Spells 6, slots to level 2 (p58).
            cantripCount: 0,
            preparedCount: 6,
            maxSpellLevel: 2,
            cantripChange: "level-one",
            preparedChange: "long-rest-one",
            cantrips: [],
            prepared: PREPARED_SPELLS.slice(0, 6),
          },
        ],
        // Hunter's Mark (3/Long Rest) and Wood Elf spells (Druidcraft, Longstrider, Pass without Trace), with Wis +2 and PB +3.
        spells: grantedSpells(5, 3, 2, 3),
        // Longbow: Dex 4 + PB 3 + Archery 2 = +9; Shortsword: Dex 4 + PB 3 = +7 (p87, p91).
        weaponAttacks: weapons(9, 7, 4),
      },
    },
    {
      level: 20,
      entity: rangerAt(20),
      expected: {
        ...ALWAYS,
        // Wood Elf 35 + Roving 10 (level 6, Light armor is not Heavy) = 45 feet (p85, p59).
        speed: 45,
        // Dex 16 + 2 (L4) + 2 (L8) = 20; Wis 15 + 2 (L12) + 2 (L16) + 1 Boon of Dimensional Travel (L19) = 20 (p87, p88).
        abilities: { str: 10, dex: 20, con: 14, int: 8, wis: 20, cha: 12 },
        abilityModifiers: { str: 0, dex: 5, con: 2, int: -1, wis: 5, cha: 1 },
        // Levels 17 to 20: +6 (p58).
        proficiencyBonus: 6,
        // 10 + 6 x 19 = 124, + Con 2 x 20 = 40; 124 + 40 = 164 (p57, p23).
        maxHitPoints: 164,
        // Twenty d10 Hit Point Dice (p57).
        hitPointDice: { d10: 20 },
        // Studded Leather Armor: 12 + Dex 5 = 17 (p92).
        armorClass: 17,
        // Dex 5 + Alert (PB 6) = 11 (p22, p87).
        initiative: 11,
        // Extra Attack: 2 attacks per Attack action (p59).
        attacksPerAction: 2,
        // Common; Deft Explorer Sylvan and Primordial (p59); Standard Languages Elvish and Dwarvish (p20).
        languages: ["srd52:common", "srd52:sylvan", "srd52:primordial", "srd52:elvish", "srd52:dwarvish"],
        // Deft Explorer at level 2 (Stealth) and Expertise at level 9 (Perception, Survival) (p59).
        expertise: ["stealth", "perception", "survival"],
        // Str 0 + 6 = 6, Dex 5 + 6 = 11; the others are the modifier (p22, p57).
        saveBonuses: { str: 6, dex: 11, con: 2, int: -1, wis: 5, cha: 1 },
        // Proficient: Athletics 0+6=6, Nature -1+6=5, Sleight of Hand 5+6=11.
        // Expertise (2 x PB = 12, p182): Perception 5+12=17, Stealth 5+12=17, Survival 5+12=17 (p14, p22).
        skillBonuses: {
          acrobatics: 5,
          "animal-handling": 5,
          arcana: -1,
          athletics: 6,
          deception: 1,
          history: -1,
          insight: 5,
          intimidation: 1,
          investigation: -1,
          medicine: 5,
          nature: 5,
          perception: 17,
          performance: 1,
          persuasion: 1,
          religion: -1,
          "sleight-of-hand": 11,
          stealth: 17,
          survival: 17,
        },
        // 10 + Perception 17 = 27 (p22).
        passivePerception: 27,
        // Ranger Subclass at level 3: Hunter (p59, p61).
        subclasses: { "srd52:ranger": "srd52:hunter" },
        // Favored Enemy column, level 20: 6 (p58).
        classColumns: { "srd52:ranger": { "favored-enemies": 6 } },
        // Spell Slots, level 20: 4, 3, 3, 3, 2 (p58).
        spellSlots: [4, 3, 3, 3, 2, 0, 0, 0, 0],
        spellcasting: [
          {
            class: "srd52:ranger",
            level: 20,
            ability: "wis",
            progression: "half",
            // 8 + Wis 5 + PB 6 = 19; Wis 5 + PB 6 = +11 (p106).
            ...spellNumbers(5, 6),
            // Cantrips 0, Prepared Spells 15, slots to level 5 (p58).
            cantripCount: 0,
            preparedCount: 15,
            maxSpellLevel: 5,
            cantripChange: "level-one",
            preparedChange: "long-rest-one",
            cantrips: [],
            prepared: PREPARED_SPELLS,
          },
        ],
        // Hunter's Mark (6/Long Rest) and Wood Elf spells, with Wis +5 and PB +6.
        spells: grantedSpells(20, 6, 5, 6),
        // Longbow: Dex 5 + PB 6 + Archery 2 = +13; Shortsword: Dex 5 + PB 6 = +11 (p87, p91).
        weaponAttacks: weapons(13, 11, 5),
      },
    },
  ],
});
