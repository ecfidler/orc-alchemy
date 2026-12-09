// The golden Paladin (ORC-231): an Orc Soldier Paladin, Oath of Devotion, at
// levels 1, 5 and 20. The Paladin is SRD 5.2.1 p53 to p56, the Orc p86, the
// Soldier p83, the feats p87 to p88, the armor and weapons p89 to p92, the
// spellcasting rules p104 to p106, the spell descriptions p107 to p175.
//
// The choices:
//   Standard Array (p21): Str 15, Dex 10, Con 13, Int 8, Wis 12, Cha 14.
//   Soldier (p83): Str +2, Con +1, so Str 17, Con 14; Savage Attacker; Athletics, Intimidation; Dice Set; Equipment B (50 GP).
//   Paladin skills: Insight, Persuasion. Starting equipment A with an Emblem (9 GP) (p53).
//   Languages: Orc and Dwarvish (p20).
//   Weapon Mastery: Longsword (Sap) and Javelin (Slow) (p54). Chain Mail, Shield, Longsword, Javelin.
//   Prepared spells: the first ones of PREPARED, as many as the Prepared Spells column (p53).
//   Level 2, Fighting Style: Fighting Style Feat -> Defense (+1 AC in armor, p54, p87).
//   Level 3: Oath of Devotion (p56).
//   Level 4, Ability Score Improvement: Cha +2 (Cha 16).
//   Level 8, Ability Score Improvement: Cha +2 (Cha 18).
//   Level 12, Ability Score Improvement: Cha +2 (Cha 20).
//   Level 16, Ability Score Improvement: Con +2 (Con 16).
//   Level 19, Epic Boon: Boon of Truesight, Cha +1 (Cha 21; the maximum is 30).
//
// Hit Points (p53, p23): 10 at level 1, then the fixed 6 for each level,
// + the current Con modifier for each level.

import type { StrictSelection } from "../../src/core/entity.ts";
import type { Entity2024 } from "../../src/rules2024/evaluate.ts";
import { classLevels, keyOptions, plusTwo, spellMarks, spellNumbers } from "../choices.ts";
import { defineGolden } from "../define.ts";

/**
 * The prepared spells. The first n are the list at a level with n prepared
 * spells, and each has a spell level for which the Paladin has slots at that
 * level (p53). None duplicates Divine Smite, Find Steed, or Oath of Devotion Spells.
 */
const PREPARED = [
  // Level 1 spells: 2 at level 1, 3 at 2, 4 at 3, 5 at 4.
  ...["heroism", "searing-smite", "bless", "cure-wounds", "command"],
  // Level 2 spells from Paladin level 5 (6 prepared) and 7 (7 prepared).
  ...["lesser-restoration", "shining-smite"],
  // Level 3 spells from Paladin level 9 (9 prepared) and 11 (10 prepared).
  ...["revivify", "remove-curse", "daylight"],
  // Level 4 spells from Paladin level 13 (11 prepared) and 15 (12 prepared).
  ...["aura-of-life", "death-ward"],
  // Level 5 spells from Paladin level 17 (14 prepared) and 19 (15 prepared).
  ...["greater-restoration", "raise-dead", "dispel-evil-and-good"],
];

/** The Prepared Spells column of the Paladin Features table (p53). */
const PREPARED_COUNT = [2, 3, 4, 5, 6, 6, 7, 7, 9, 9, 10, 10, 11, 11, 12, 12, 14, 14, 15, 15];

/** The choices at each Paladin level that has one. */
const LEVEL_CHOICES: Record<number, StrictSelection[]> = {
  3: [{ key: "subclass", option: { key: "srd52:oath-of-devotion" } }],
  4: [{ key: "ability-score-improvement", option: plusTwo("cha") }],
  8: [{ key: "ability-score-improvement", option: plusTwo("cha") }],
  12: [{ key: "ability-score-improvement", option: plusTwo("cha") }],
  16: [{ key: "ability-score-improvement", option: plusTwo("con") }],
  19: [{ key: "epic-boon", option: { key: "srd52:boon-of-truesight", selections: [{ key: "ability", option: { key: "cha" } }] } }],
};

export interface PaladinOptions {
  /** Choose Blessed Warrior with these two Cleric cantrip keys instead of Defense. */
  blessedWarrior?: readonly [string, string];
  /** Override manual base ability scores (for example to test low-Cha Aura of Protection). */
  scores?: Record<string, number>;
}

/** The golden Paladin at `level`, with optional Fighting Style or ability score overrides for tests. */
export function paladinAt(level: number, { blessedWarrior, scores }: PaladinOptions = {}): Entity2024 {
  const fightingStyle: StrictSelection = blessedWarrior
    ? {
        key: "fighting-style",
        option: { key: "blessed-warrior", selections: [{ key: "blessed-warrior", options: keyOptions(blessedWarrior) }] },
      }
    : {
        key: "fighting-style",
        option: { key: "fighting-style-feat", selections: [{ key: "fighting-style", option: { key: "srd52:defense" } }] },
      };
  const levels = classLevels(level, (n) => (n === 2 ? [fightingStyle] : (LEVEL_CHOICES[n] ?? [])));
  const abilitySelection: StrictSelection = scores
    ? { key: "ability-scores", option: { key: "manual", value: scores } }
    : { key: "ability-scores", option: { key: "standard-array", value: { str: 15, dex: 10, con: 13, int: 8, wis: 12, cha: 14 } } };

  return {
    values: { name: "Torgrak" },
    selections: [
      abilitySelection,
      {
        key: "class",
        options: [
          {
            key: "srd52:paladin",
            selections: [
              { key: "skill-proficiencies", options: [{ key: "insight" }, { key: "persuasion" }] },
              { key: "starting-equipment", option: { key: "a", selections: [{ key: "holy-symbol", option: { key: "srd52:emblem" } }] } },
              { key: "levels", options: levels },
              { key: "prepared-spells", options: keyOptions(PREPARED.slice(0, PREPARED_COUNT[level - 1])) },
            ],
          },
        ],
      },
      { key: "species", option: { key: "srd52:orc" } },
      {
        key: "background",
        option: {
          key: "srd52:soldier",
          selections: [
            {
              key: "ability-scores",
              option: {
                key: "two-and-one",
                selections: [
                  { key: "plus-two", option: { key: "str" } },
                  { key: "plus-one", option: { key: "con" } },
                ],
              },
            },
            { key: "tool", option: { key: "srd52:dice" } },
            { key: "starting-equipment", option: { key: "b" } },
          ],
        },
      },
      { key: "languages", options: [{ key: "srd52:orc" }, { key: "srd52:dwarvish" }] },
      { key: "weapon-mastery", options: [{ key: "srd52:longsword" }, { key: "srd52:javelin" }] },
      { key: "armor", option: { key: "srd52:chain-mail" } },
      { key: "shield", option: { key: "srd52:shield" } },
      { key: "weapons", options: [{ key: "srd52:longsword" }, { key: "srd52:javelin" }] },
    ],
  };
}

/** The values that are the same at each checked level. */
const ALWAYS = {
  // The Orc: Medium, Speed 30 feet, Darkvision 120 feet, no damage resistances (p86).
  size: "medium",
  speed: 30,
  darkvision: 120,
  resistances: [],
  // Saving throws: Wisdom and Charisma (p53).
  savingThrowProficiencies: ["wis", "cha"],
  // Paladin: Insight, Persuasion. Soldier: Athletics, Intimidation (p53, p83).
  skillProficiencies: ["insight", "persuasion", "athletics", "intimidation"],
  // Simple and Martial weapons; Light, Medium, Heavy armor and Shields (p53).
  weaponProficiencies: ["simple", "martial"],
  armorTraining: ["light", "medium", "heavy", "shield"],
  // Soldier: one Gaming Set, Dice Set (p83).
  toolProficiencies: ["srd52:dice"],
  // Common and the two Standard Languages of the choice (p20).
  languages: ["srd52:common", "srd52:orc", "srd52:dwarvish"],
  // Weapon Mastery at level 1: Longsword and Javelin (p54).
  weaponMasteries: ["srd52:longsword", "srd52:javelin"],
  // Chain Mail and Shield of Paladin starting equipment A (p53, p92).
  wornArmor: "srd52:chain-mail",
  wornArmorCategory: "heavy",
  shield: true,
  // Chain Mail: Disadvantage on Dexterity (Stealth) checks (p92).
  stealthDisadvantage: true,
  // Dex 10: +0, and no other bonus (p22).
  initiative: 0,
  // Medium: Str 17 x 15 = 255; drag, lift or push: x 30 = 510 (p178).
  carryingCapacity: 255,
  dragLiftPush: 510,
  // Paladin starting equipment A: 9 GP. Soldier B: 50 GP (p53, p83). 9 + 50 = 59.
  gold: 59,
} as const;

/** Longsword (1d8 Slashing, Versatile 1d10, Sap) and Javelin (1d6 Piercing, Thrown 30/120, Slow) with Str +3 (p91). */
const weapons = (bonus: number) => [
  {
    weapon: "srd52:longsword",
    name: "Longsword",
    attackBonus: bonus,
    damage: "1d8+3",
    versatileDamage: "1d10+3",
    damageType: "srd52:slashing",
    properties: ["versatile"],
    mastery: "sap" as const,
    disadvantage: false,
  },
  {
    weapon: "srd52:javelin",
    name: "Javelin",
    attackBonus: bonus,
    damage: "1d6+3",
    damageType: "srd52:piercing",
    properties: ["thrown"],
    range: [30, 120] as const,
    mastery: "slow" as const,
    disadvantage: false,
  },
];

const ONE_LONG_REST = { amount: 1, recover: [{ on: "long-rest", amount: "all" }] } as const;

/** Level 1 prepared spells: Heroism (p140, Concentration), Searing Smite (p160). */
const LEVEL_1_PREPARED = [spellMarks("heroism", "Heroism", 1, true), spellMarks("searing-smite", "Searing Smite", 1)];

/** Level 5 prepared spells (6 total): adds Bless (p113, Conc), Cure Wounds (p121), Command (p116), Lesser Restoration (p144). */
const LEVEL_5_PREPARED = [
  ...LEVEL_1_PREPARED,
  spellMarks("bless", "Bless", 1, true),
  spellMarks("cure-wounds", "Cure Wounds", 1),
  spellMarks("command", "Command", 1),
  spellMarks("lesser-restoration", "Lesser Restoration", 2),
];

/** Oath of Devotion Spells at Paladin levels 3 and 5 (p56). */
const OATH_SPELLS_5 = [
  // Protection from Evil and Good (p157, Conc), Shield of Faith (p162, Conc), Aid (p107), Zone of Truth (p175).
  spellMarks("protection-from-evil-and-good", "Protection from Evil and Good", 1, true),
  spellMarks("shield-of-faith", "Shield of Faith", 1, true),
  spellMarks("aid", "Aid", 2),
  spellMarks("zone-of-truth", "Zone of Truth", 2),
];

/** All ten Oath of Devotion Spells at Paladin level 20 (p56). */
const OATH_SPELLS_20 = [
  ...OATH_SPELLS_5,
  // Level 9: Beacon of Hope (p112, Conc), Dispel Magic (p124).
  spellMarks("beacon-of-hope", "Beacon of Hope", 3, true),
  spellMarks("dispel-magic", "Dispel Magic", 3),
  // Level 13: Freedom of Movement (p134), Guardian of Faith (p137).
  spellMarks("freedom-of-movement", "Freedom of Movement", 4),
  spellMarks("guardian-of-faith", "Guardian of Faith", 4),
  // Level 17: Commune (p116, Ritual), Flame Strike (p132).
  spellMarks("commune", "Commune", 5, false, true),
  spellMarks("flame-strike", "Flame Strike", 5),
];

/** Always-prepared spells at level 5 or 20: Divine Smite (p54, p125), Oath of Devotion Spells (p56), Find Steed (p54, p130). */
const grantedSpells = (oathSpells: typeof OATH_SPELLS_5, cha: number, proficiency: number) => {
  const numbers = { ability: "cha" as const, ...spellNumbers(cha, proficiency) };
  return [
    { ...spellMarks("divine-smite", "Divine Smite", 1), source: "srd52:paladin", ...numbers, uses: ONE_LONG_REST },
    ...oathSpells.map((spell) => ({ ...spell, source: "srd52:oath-of-devotion", ...numbers })),
    { ...spellMarks("find-steed", "Find Steed", 2), source: "srd52:paladin", ...numbers, uses: ONE_LONG_REST },
  ];
};

export const paladin = defineGolden({
  name: "Paladin (Orc Soldier, Oath of Devotion)",
  checks: [
    {
      level: 1,
      entity: paladinAt(1),
      expected: {
        ...ALWAYS,
        // Standard Array + Soldier (+2 Str, +1 Con): Str 15+2=17, Con 13+1=14 (p21, p83).
        abilities: { str: 17, dex: 10, con: 14, int: 8, wis: 12, cha: 14 },
        // (score - 10) / 2, rounded down (p6).
        abilityModifiers: { str: 3, dex: 0, con: 2, int: -1, wis: 1, cha: 2 },
        // Paladin Features table, levels 1 to 4: +2 (p53).
        proficiencyBonus: 2,
        // Level 1: d10 max 10 + Con 2 = 12 (p53, p23).
        maxHitPoints: 12,
        // One d10 Hit Point Die per Paladin level: 1 (p53).
        hitPointDice: { d10: 1 },
        // Chain Mail 16 + Shield 2 = 18; no Defense Fighting Style until level 2 (p92, p54).
        armorClass: 18,
        // No Extra Attack before level 5 (p54).
        attacksPerAction: 1,
        // No Aura of Devotion (7) or Aura of Courage (10) yet.
        conditionImmunities: [],
        // Wis 1 + 2 = 3, Cha 2 + 2 = 4; the others are the modifier (p22, p53).
        saveBonuses: { str: 3, dex: 0, con: 2, int: -1, wis: 3, cha: 4 },
        // Proficient: Athletics 3+2=5, Insight 1+2=3, Intimidation 2+2=4, Persuasion 2+2=4 (p14, p22).
        skillBonuses: {
          acrobatics: 0,
          "animal-handling": 1,
          arcana: -1,
          athletics: 5,
          deception: 2,
          history: -1,
          insight: 3,
          intimidation: 4,
          investigation: -1,
          medicine: 1,
          nature: -1,
          perception: 1,
          performance: 2,
          persuasion: 4,
          religion: -1,
          "sleight-of-hand": 0,
          stealth: 0,
          survival: 1,
        },
        // 10 + Perception 1 = 11 (p22).
        passivePerception: 11,
        // No Paladin Subclass before level 3 (p55).
        subclasses: {},
        // Channel Divinity column, level 1: none (p53).
        classColumns: { "srd52:paladin": { "channel-divinity-charges": 0 } },
        // Spell Slots, level 1: two level-1 slots (p53).
        spellSlots: [2, 0, 0, 0, 0, 0, 0, 0, 0],
        spellcasting: [
          {
            class: "srd52:paladin",
            level: 1,
            ability: "cha",
            progression: "half",
            // 8 + Cha 2 + PB 2 = 12; Cha 2 + PB 2 = +4 (p106).
            ...spellNumbers(2, 2),
            // Cantrips 0, Prepared Spells 2, slots to level 1 (p53).
            cantripCount: 0,
            preparedCount: 2,
            maxSpellLevel: 1,
            // Replace one prepared spell after each Long Rest (p54, p104).
            cantripChange: "level-one",
            preparedChange: "long-rest-one",
            cantrips: [],
            prepared: LEVEL_1_PREPARED,
          },
        ],
        // No Paladin's Smite (2), Oath spells (3), or Faithful Steed (5) yet.
        spells: [],
        // Longsword and Javelin: Str 3 + PB 2 = +5 (p91).
        weaponAttacks: weapons(5),
      },
    },
    {
      level: 5,
      entity: paladinAt(5),
      expected: {
        ...ALWAYS,
        // Level 4 ASI: Cha 14 + 2 = 16 (p87).
        abilities: { str: 17, dex: 10, con: 14, int: 8, wis: 12, cha: 16 },
        abilityModifiers: { str: 3, dex: 0, con: 2, int: -1, wis: 1, cha: 3 },
        // Levels 5 to 8: +3 (p53).
        proficiencyBonus: 3,
        // 10 + 6 x 4 = 34, + Con 2 x 5 = 10; 34 + 10 = 44 (p53, p23).
        maxHitPoints: 44,
        // Five d10 Hit Point Dice (p53).
        hitPointDice: { d10: 5 },
        // Chain Mail 16 + Shield 2 + Defense 1 = 19 (p92, p87).
        armorClass: 19,
        // Extra Attack at level 5: 2 attacks per Attack action (p54).
        attacksPerAction: 2,
        // No Aura of Devotion (7) or Aura of Courage (10) yet.
        conditionImmunities: [],
        // Wis 1 + 3 = 4, Cha 3 + 3 = 6; no Aura of Protection until level 6 (p22, p55).
        saveBonuses: { str: 3, dex: 0, con: 2, int: -1, wis: 4, cha: 6 },
        // Proficient: Athletics 3+3=6, Insight 1+3=4, Intimidation 3+3=6, Persuasion 3+3=6 (p14, p22).
        skillBonuses: {
          acrobatics: 0,
          "animal-handling": 1,
          arcana: -1,
          athletics: 6,
          deception: 3,
          history: -1,
          insight: 4,
          intimidation: 6,
          investigation: -1,
          medicine: 1,
          nature: -1,
          perception: 1,
          performance: 3,
          persuasion: 6,
          religion: -1,
          "sleight-of-hand": 0,
          stealth: 0,
          survival: 1,
        },
        // 10 + Perception 1 = 11 (p22).
        passivePerception: 11,
        // Paladin Subclass at level 3: Oath of Devotion (p55, p56).
        subclasses: { "srd52:paladin": "srd52:oath-of-devotion" },
        // Channel Divinity column, level 5: 2 (p53).
        classColumns: { "srd52:paladin": { "channel-divinity-charges": 2 } },
        // Spell Slots, level 5: 4 level-1, 2 level-2 (p53).
        spellSlots: [4, 2, 0, 0, 0, 0, 0, 0, 0],
        spellcasting: [
          {
            class: "srd52:paladin",
            level: 5,
            ability: "cha",
            progression: "half",
            // 8 + Cha 3 + PB 3 = 14; Cha 3 + PB 3 = +6 (p106).
            ...spellNumbers(3, 3),
            // Cantrips 0, Prepared Spells 6, slots to level 2 (p53).
            cantripCount: 0,
            preparedCount: 6,
            maxSpellLevel: 2,
            cantripChange: "level-one",
            preparedChange: "long-rest-one",
            cantrips: [],
            prepared: LEVEL_5_PREPARED,
          },
        ],
        // Divine Smite (p54), Oath of Devotion Spells at 3 and 5 (p56), Find Steed (p54), with Cha +3 and PB +3.
        spells: grantedSpells(OATH_SPELLS_5, 3, 3),
        // Longsword and Javelin: Str 3 + PB 3 = +6 (p91).
        weaponAttacks: weapons(6),
      },
    },
    {
      level: 20,
      entity: paladinAt(20),
      expected: {
        ...ALWAYS,
        // Cha 14 + 2 (L4) + 2 (L8) + 2 (L12) + 1 Boon of Truesight (L19, max 30) = 21; Con 14 + 2 (L16) = 16 (p87, p88).
        abilities: { str: 17, dex: 10, con: 16, int: 8, wis: 12, cha: 21 },
        abilityModifiers: { str: 3, dex: 0, con: 3, int: -1, wis: 1, cha: 5 },
        // Levels 17 to 20: +6 (p53).
        proficiencyBonus: 6,
        // 10 + 6 x 19 = 124, + Con 3 x 20 = 60; 124 + 60 = 184 (p53, p23).
        maxHitPoints: 184,
        // Twenty d10 Hit Point Dice (p53).
        hitPointDice: { d10: 20 },
        // Chain Mail 16 + Shield 2 + Defense 1 = 19 (p92, p87).
        armorClass: 19,
        // Extra Attack: 2 attacks per Attack action (p54).
        attacksPerAction: 2,
        // Aura of Devotion at 7 (Charmed, p56) and Aura of Courage at 10 (Frightened, p55).
        conditionImmunities: ["srd52:charmed", "srd52:frightened"],
        // Base mod + PB (Wis, Cha) + Aura of Protection (+5 Cha to all six, p55):
        // Str 3+5=8, Dex 0+5=5, Con 3+5=8, Int -1+5=4, Wis 1+6+5=12, Cha 5+6+5=16.
        saveBonuses: { str: 8, dex: 5, con: 8, int: 4, wis: 12, cha: 16 },
        // Proficient: Athletics 3+6=9, Insight 1+6=7, Intimidation 5+6=11, Persuasion 5+6=11 (p14, p22).
        skillBonuses: {
          acrobatics: 0,
          "animal-handling": 1,
          arcana: -1,
          athletics: 9,
          deception: 5,
          history: -1,
          insight: 7,
          intimidation: 11,
          investigation: -1,
          medicine: 1,
          nature: -1,
          perception: 1,
          performance: 5,
          persuasion: 11,
          religion: -1,
          "sleight-of-hand": 0,
          stealth: 0,
          survival: 1,
        },
        // 10 + Perception 1 = 11 (p22).
        passivePerception: 11,
        // Paladin Subclass at level 3: Oath of Devotion (p55, p56).
        subclasses: { "srd52:paladin": "srd52:oath-of-devotion" },
        // Channel Divinity column, level 20: 3 (p53).
        classColumns: { "srd52:paladin": { "channel-divinity-charges": 3 } },
        // Spell Slots, level 20: 4, 3, 3, 3, 2 (p53).
        spellSlots: [4, 3, 3, 3, 2, 0, 0, 0, 0],
        spellcasting: [
          {
            class: "srd52:paladin",
            level: 20,
            ability: "cha",
            progression: "half",
            // 8 + Cha 5 + PB 6 = 19; Cha 5 + PB 6 = +11 (p106).
            ...spellNumbers(5, 6),
            // Cantrips 0, Prepared Spells 15, slots to level 5 (p53).
            cantripCount: 0,
            preparedCount: 15,
            maxSpellLevel: 5,
            cantripChange: "level-one",
            preparedChange: "long-rest-one",
            cantrips: [],
            prepared: [
              ...LEVEL_5_PREPARED,
              // Shining Smite (p162, Conc), Revivify (p159), Remove Curse (p158), Daylight (p122).
              spellMarks("shining-smite", "Shining Smite", 2, true),
              spellMarks("revivify", "Revivify", 3),
              spellMarks("remove-curse", "Remove Curse", 3),
              spellMarks("daylight", "Daylight", 3),
              // Aura of Life (p111, Conc), Death Ward (p122), Greater Restoration (p137), Raise Dead (p157), Dispel Evil and Good (p124, Conc).
              spellMarks("aura-of-life", "Aura of Life", 4, true),
              spellMarks("death-ward", "Death Ward", 4),
              spellMarks("greater-restoration", "Greater Restoration", 5),
              spellMarks("raise-dead", "Raise Dead", 5),
              spellMarks("dispel-evil-and-good", "Dispel Evil and Good", 5, true),
            ],
          },
        ],
        // Divine Smite, all ten Oath of Devotion Spells, and Find Steed with Cha +5 and PB +6.
        spells: grantedSpells(OATH_SPELLS_20, 5, 6),
        // Longsword and Javelin: Str 3 + PB 6 = +9 (p91).
        weaponAttacks: weapons(9),
      },
    },
  ],
});
