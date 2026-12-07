// The golden Cleric (ORC-232): a Dwarf Acolyte Cleric, Life Domain, at
// levels 1, 5 and 20. The Cleric is SRD 5.2.1 p36 to p40, the Dwarf p84, the
// Acolyte p83, the feats p87 to p88, the armor and weapons p89 to p92, the
// spellcasting rules p104 to p106, the spell descriptions p107 to p175.
//
// The choices:
//   Standard Array (p21): Str 14, Dex 10, Con 13, Int 8, Wis 15, Cha 12.
//   Acolyte (p83): Wis +2, Cha +1, so Wis 17, Cha 13; Insight, Religion; Calligrapher's Supplies.
//   Magic Initiate (Cleric) of the Acolyte (p87): Wisdom; Guidance and Light; Healing Word.
//   Cleric skills: History, Medicine. Starting equipment A with an Emblem (p36).
//   Languages: Dwarvish and Elvish (p20).
//   Divine Order: Protector (p37). The Chain Shirt and the Shield of starting equipment A (p36); a Mace.
//   Cleric cantrips: Sacred Flame, Thaumaturgy, Spare the Dying; Mending at level 4; Resistance at level 10 (p37).
//   Prepared spells: the first ones of PREPARED, as many as the Prepared Spells column (p37).
//   Level 3: Life Domain.
//   Level 4, Ability Score Improvement: Wis +2 (Wis 19).
//   Level 7, Blessed Strikes: Potent Spellcasting.
//   Level 8, Ability Score Improvement: Wis +1, Con +1 (Wis 20, Con 14).
//   Level 12, Ability Score Improvement: Con +2 (Con 16).
//   Level 16, Ability Score Improvement: Con +2 (Con 18).
//   Level 19, Epic Boon: Boon of Fate, Wis +1 (Wis 21; the maximum is 30).
//
// Hit Points (p36, p23): 8 at level 1, then the fixed 5 for each level,
// + the current Con modifier for each level, + 1 for each level from
// Dwarven Toughness (p84).

import type { StrictOption, StrictSelection } from "../../src/core/entity.ts";
import type { Entity2024 } from "../../src/rules2024/evaluate.ts";
import { classLevels, plusOneAndOne, plusTwo } from "../choices.ts";
import { defineGolden } from "../define.ts";

/** The Cleric cantrips in the order that the character learns them: 3 at level 1, 4 at 4, 5 at 10 (p37). */
const CANTRIPS = ["sacred-flame", "thaumaturgy", "spare-the-dying", "mending", "resistance"];

/**
 * The prepared spells. The first n are the list at a level with n prepared
 * spells, and each of them has a spell level for which the Cleric has slots
 * at that level (p37). None is a Life Domain spell or the spell of Magic Initiate.
 */
const PREPARED = [
  // Level 1 spells: 5 at Cleric level 2.
  ...["command", "guiding-bolt", "shield-of-faith", "sanctuary", "protection-from-evil-and-good"],
  // Level 2 spells from Cleric level 3; level 3 spells from 5.
  ...["spiritual-weapon", "prayer-of-healing", "spirit-guardians", "dispel-magic", "beacon-of-hope"],
  // Level 4 from 7, level 5 from 9, level 6 from 11, 7 from 13, 8 from 15, 9 from 17.
  ...["banishment", "guardian-of-faith", "flame-strike", "raise-dead", "commune", "heal", "regenerate", "holy-aura", "mass-heal"],
  ...["true-resurrection", "blade-barrier", "divine-word"],
];

/** The Cantrips and Prepared Spells columns of the Cleric Features table (p37). */
const CANTRIP_COUNT = [3, 3, 3, 4, 4, 4, 4, 4, 4, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5];
const PREPARED_COUNT = [4, 5, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 17, 18, 18, 19, 20, 21, 22];

/** The choices at each Cleric level that has one. */
const LEVEL_CHOICES: Record<number, StrictSelection[]> = {
  3: [{ key: "subclass", option: { key: "srd52:life-domain" } }],
  4: [{ key: "ability-score-improvement", option: plusTwo("wis") }],
  7: [{ key: "blessed-strikes", option: { key: "potent-spellcasting" } }],
  8: [{ key: "ability-score-improvement", option: plusOneAndOne("wis", "con") }],
  12: [{ key: "ability-score-improvement", option: plusTwo("con") }],
  16: [{ key: "ability-score-improvement", option: plusTwo("con") }],
  19: [{ key: "epic-boon", option: { key: "srd52:boon-of-fate", selections: [{ key: "ability", option: { key: "wis" } }] } }],
};

const spellOptions = (keys: readonly string[]): StrictOption[] => keys.map((key) => ({ key: `srd52:${key}` }));

/**
 * The golden Cleric at `level`. With the Thaumaturge in place of the
 * Protector, `extraCantrip` is the cantrip of the Thaumaturge (p37). The
 * Acolyte takes two of the seven Cleric cantrips, so a Thaumaturge can have
 * its cantrips only to level 9.
 */
export function clericAt(level: number, { extraCantrip }: { extraCantrip?: string } = {}): Entity2024 {
  const divineOrder: StrictSelection = { key: "divine-order", option: { key: extraCantrip ? "thaumaturge" : "protector" } };
  const levels = classLevels(level, (n) => (n === 1 ? [divineOrder] : (LEVEL_CHOICES[n] ?? [])));
  const cantrips = [...CANTRIPS.slice(0, CANTRIP_COUNT[level - 1]), ...(extraCantrip ? [extraCantrip] : [])];
  return {
    values: { name: "Hilde" },
    selections: [
      { key: "ability-scores", option: { key: "standard-array", value: { str: 14, dex: 10, con: 13, int: 8, wis: 15, cha: 12 } } },
      {
        key: "class",
        options: [
          {
            key: "srd52:cleric",
            selections: [
              { key: "skill-proficiencies", options: [{ key: "history" }, { key: "medicine" }] },
              { key: "starting-equipment", option: { key: "a", selections: [{ key: "holy-symbol", option: { key: "srd52:emblem" } }] } },
              { key: "levels", options: levels },
              { key: "cantrips", options: spellOptions(cantrips) },
              { key: "prepared-spells", options: spellOptions(PREPARED.slice(0, PREPARED_COUNT[level - 1])) },
            ],
          },
        ],
      },
      { key: "species", option: { key: "srd52:dwarf" } },
      {
        key: "background",
        option: {
          key: "srd52:acolyte",
          selections: [
            {
              key: "ability-scores",
              option: {
                key: "two-and-one",
                selections: [
                  { key: "plus-two", option: { key: "wis" } },
                  { key: "plus-one", option: { key: "cha" } },
                ],
              },
            },
            { key: "spellcasting-ability", option: { key: "wis" } },
            { key: "cantrips", options: spellOptions(["guidance", "light"]) },
            { key: "level-1-spell", option: { key: "srd52:healing-word" } },
            { key: "starting-equipment", option: { key: "b" } },
          ],
        },
      },
      { key: "languages", options: [{ key: "srd52:dwarvish" }, { key: "srd52:elvish" }] },
      { key: "armor", option: { key: "srd52:chain-shirt" } },
      { key: "shield", option: { key: "srd52:shield" } },
      { key: "weapons", options: [{ key: "srd52:mace" }] },
    ],
  };
}

/** The values that are the same at each checked level. */
const ALWAYS = {
  // The Dwarf: Medium, Speed 30 feet, Darkvision 120 feet, Poison resistance (p84).
  size: "medium",
  speed: 30,
  darkvision: 120,
  resistances: ["srd52:poison"],
  // Cleric: History, Medicine. Acolyte: Insight, Religion (p36, p83).
  skillProficiencies: ["history", "medicine", "insight", "religion"],
  // Simple weapons; Protector: Martial weapons (p36, p37).
  weaponProficiencies: ["simple", "martial"],
  // Light and Medium armor and Shields; Protector: Heavy armor (p36, p37).
  armorTraining: ["light", "medium", "shield", "heavy"],
  // Acolyte: Calligrapher's Supplies (p83).
  toolProficiencies: ["srd52:calligraphers-supplies"],
  // Common and the two Standard Languages of the choice (p20).
  languages: ["srd52:common", "srd52:dwarvish", "srd52:elvish"],
  // The Chain Shirt and the Shield of Cleric starting equipment A (p36).
  // Chain Shirt: Medium, 13 + Dex modifier (max 2), no Strength score (p92).
  wornArmor: "srd52:chain-shirt",
  wornArmorCategory: "medium",
  shield: true,
  // Chain Shirt: no Stealth Disadvantage (p92).
  stealthDisadvantage: false,
  // Chain Shirt 13 + Dex 0 + Shield 2 = 15 (p92).
  armorClass: 15,
  // Saving throws: Wisdom and Charisma (p36).
  savingThrowProficiencies: ["wis", "cha"],
  // Dex 10: +0, and no other bonus (p22).
  initiative: 0,
  // The Cleric has no Extra Attack (p37).
  attacksPerAction: 1,
  // Medium: Str 14 x 15 = 210; drag, lift or push: x 30 = 420. The armor does not change it (p178).
  carryingCapacity: 210,
  dragLiftPush: 420,
  // Cleric starting equipment A: 7 GP. Acolyte B: 50 GP (p36, p83). 7 + 50 = 57.
  gold: 57,
} as const;

/** The Mace: Simple Melee, 1d6 Bludgeoning, Str 2; the Cleric has no Weapon Mastery (p91, p36). */
const mace = (bonus: number) => [
  {
    weapon: "srd52:mace",
    name: "Mace",
    attackBonus: bonus,
    damage: "1d6+2",
    damageType: "srd52:bludgeoning",
    properties: [],
    mastery: null,
    disadvantage: false,
  },
];

/** A spell with its marks from its description (p107 to p175): its level, Concentration, and Ritual. */
const marks = (key: string, name: string, level: number, concentration = false, ritual = false) => ({
  spell: `srd52:${key}`,
  name,
  level,
  ritual,
  concentration,
});

/** Spell save DC 8 + Wis + PB, spell attack Wis + PB (p106, p23). */
const numbers = (wis: number, proficiency: number) => ({ saveDc: 8 + wis + proficiency, attackBonus: wis + proficiency });

/** The spells of Magic Initiate (Cleric) with Wisdom: Guidance (p138, Concentration), Light (p144), Healing Word (p139), one cast each Long Rest (p87). */
const magicInitiate = (wis: number, proficiency: number) => {
  const from = { source: "srd52:magic-initiate", list: "srd52:cleric", ability: "wis" as const, ...numbers(wis, proficiency) };
  return [
    { ...marks("guidance", "Guidance", 0, true), ...from },
    { ...marks("light", "Light", 0), ...from },
    { ...marks("healing-word", "Healing Word", 1), ...from, uses: { amount: 1, recover: [{ on: "long-rest", amount: "all" }] } as const },
  ];
};

/** The Cleric cantrips: Sacred Flame (p159), Thaumaturgy (p169), Spare the Dying (p163), Mending (p148). */
const CLERIC_CANTRIPS = [
  marks("sacred-flame", "Sacred Flame", 0),
  marks("thaumaturgy", "Thaumaturgy", 0),
  marks("spare-the-dying", "Spare the Dying", 0),
  marks("mending", "Mending", 0),
];

/** The first prepared spells: Command (p116), Guiding Bolt (p138), Shield of Faith (p162, Concentration), Sanctuary (p159). */
const FIRST_PREPARED = [
  marks("command", "Command", 1),
  marks("guiding-bolt", "Guiding Bolt", 1),
  marks("shield-of-faith", "Shield of Faith", 1, true),
  marks("sanctuary", "Sanctuary", 1),
];

/** The prepared spells at level 5, after FIRST_PREPARED. */
const LEVEL_5_PREPARED = [
  ...FIRST_PREPARED,
  // Protection from Evil and Good (p157), Spiritual Weapon (p165), Spirit Guardians (p164): Concentration.
  // Prayer of Healing (p154), Dispel Magic (p124).
  marks("protection-from-evil-and-good", "Protection from Evil and Good", 1, true),
  marks("spiritual-weapon", "Spiritual Weapon", 2, true),
  marks("prayer-of-healing", "Prayer of Healing", 2),
  marks("spirit-guardians", "Spirit Guardians", 3, true),
  marks("dispel-magic", "Dispel Magic", 3),
];

/** The Life Domain Spells at Cleric levels 3 and 5 (p40). */
const LIFE_DOMAIN_5 = [
  // Aid (p107), Bless (p113, Concentration), Cure Wounds (p121), Lesser Restoration (p144).
  marks("aid", "Aid", 2),
  marks("bless", "Bless", 1, true),
  marks("cure-wounds", "Cure Wounds", 1),
  marks("lesser-restoration", "Lesser Restoration", 2),
  // Mass Healing Word (p148), Revivify (p159).
  marks("mass-healing-word", "Mass Healing Word", 3),
  marks("revivify", "Revivify", 3),
];

/** A Life Domain spell with Wisdom and its numbers (p40). */
const lifeDomain = (spells: ReturnType<typeof marks>[], wis: number, proficiency: number) =>
  spells.map((spell) => ({ ...spell, source: "srd52:life-domain", ability: "wis" as const, ...numbers(wis, proficiency) }));

export const cleric = defineGolden({
  name: "Cleric (Dwarf Acolyte, Life Domain)",
  checks: [
    {
      level: 1,
      entity: clericAt(1),
      expected: {
        ...ALWAYS,
        // Wis 15 + 2 = 17, Cha 12 + 1 = 13 (p83).
        abilities: { str: 14, dex: 10, con: 13, int: 8, wis: 17, cha: 13 },
        // (score - 10) / 2, rounded down (p6).
        abilityModifiers: { str: 2, dex: 0, con: 1, int: -1, wis: 3, cha: 1 },
        // Cleric Features table, levels 1 to 4: +2 (p37).
        proficiencyBonus: 2,
        // 8 + Con 1 + Dwarven Toughness 1 = 10 (p36, p23, p84).
        maxHitPoints: 10,
        // One d8 Hit Point Die for each Cleric level: 1 (p36).
        hitPointDice: { d8: 1 },
        // Wis 3 + 2 = 5, Cha 1 + 2 = 3; the others are the modifier (p22).
        saveBonuses: { str: 2, dex: 0, con: 1, int: -1, wis: 5, cha: 3 },
        // Proficient: History and Religion -1 + 2 = 1, Insight and Medicine 3 + 2 = 5. The others are the modifier (p14, p22).
        skillBonuses: {
          acrobatics: 0,
          "animal-handling": 3,
          arcana: -1,
          athletics: 2,
          deception: 1,
          history: 1,
          insight: 5,
          intimidation: 1,
          investigation: -1,
          medicine: 5,
          nature: -1,
          perception: 3,
          performance: 1,
          persuasion: 1,
          religion: 1,
          "sleight-of-hand": 0,
          stealth: 0,
          survival: 3,
        },
        // 10 + Perception 3 (p22).
        passivePerception: 13,
        // No Cleric Subclass before level 3 (p37).
        subclasses: {},
        // Channel Divinity column, level 1: none (p37).
        classColumns: { "srd52:cleric": { "channel-divinity-charges": 0 } },
        // Spell Slots, level 1: two of level 1 (p37).
        spellSlots: [2, 0, 0, 0, 0, 0, 0, 0, 0],
        spellcasting: [
          {
            class: "srd52:cleric",
            level: 1,
            ability: "wis",
            progression: "full",
            // 8 + Wis 3 + PB 2 = 13; Wis 3 + PB 2 = +5 (p106).
            ...numbers(3, 2),
            // Cantrips 3, Prepared Spells 4 (p37).
            cantripCount: 3,
            preparedCount: 4,
            maxSpellLevel: 1,
            // A cantrip on each Cleric level; the prepared spells after each Long Rest (p37).
            cantripChange: "level-one",
            preparedChange: "long-rest-any",
            cantrips: CLERIC_CANTRIPS.slice(0, 3),
            prepared: FIRST_PREPARED,
          },
        ],
        spells: magicInitiate(3, 2),
        // Mace: Str 2 + PB 2 = +4 (p91).
        weaponAttacks: mace(4),
      },
    },
    {
      level: 5,
      entity: clericAt(5),
      expected: {
        ...ALWAYS,
        // Wis 17 + 2 = 19 at level 4 (p87).
        abilities: { str: 14, dex: 10, con: 13, int: 8, wis: 19, cha: 13 },
        abilityModifiers: { str: 2, dex: 0, con: 1, int: -1, wis: 4, cha: 1 },
        // Levels 5 to 8: +3 (p37).
        proficiencyBonus: 3,
        // 8 + 5 x 4 = 28, + Con 1 x 5 = 5, + Dwarven Toughness 5 = 38 (p36, p23, p84).
        maxHitPoints: 38,
        // One d8 Hit Point Die for each Cleric level: 5 (p36).
        hitPointDice: { d8: 5 },
        // Wis 4 + 3 = 7, Cha 1 + 3 = 4 (p22).
        saveBonuses: { str: 2, dex: 0, con: 1, int: -1, wis: 7, cha: 4 },
        // Proficient: History and Religion -1 + 3 = 2, Insight and Medicine 4 + 3 = 7 (p14, p22).
        skillBonuses: {
          acrobatics: 0,
          "animal-handling": 4,
          arcana: -1,
          athletics: 2,
          deception: 1,
          history: 2,
          insight: 7,
          intimidation: 1,
          investigation: -1,
          medicine: 7,
          nature: -1,
          perception: 4,
          performance: 1,
          persuasion: 1,
          religion: 2,
          "sleight-of-hand": 0,
          stealth: 0,
          survival: 4,
        },
        // 10 + Perception 4 (p22).
        passivePerception: 14,
        // Cleric Subclass at level 3: Life Domain (p37, p40).
        subclasses: { "srd52:cleric": "srd52:life-domain" },
        // Channel Divinity column, level 5: 2 (p37).
        classColumns: { "srd52:cleric": { "channel-divinity-charges": 2 } },
        // Spell Slots, level 5: 4, 3, 2 (p37).
        spellSlots: [4, 3, 2, 0, 0, 0, 0, 0, 0],
        spellcasting: [
          {
            class: "srd52:cleric",
            level: 5,
            ability: "wis",
            progression: "full",
            // 8 + Wis 4 + PB 3 = 15; Wis 4 + PB 3 = +7 (p106).
            ...numbers(4, 3),
            // Cantrips 4, Prepared Spells 9; slots to level 3 (p37).
            cantripCount: 4,
            preparedCount: 9,
            maxSpellLevel: 3,
            cantripChange: "level-one",
            preparedChange: "long-rest-any",
            cantrips: CLERIC_CANTRIPS,
            prepared: LEVEL_5_PREPARED,
          },
        ],
        // Life Domain Spells at Cleric levels 3 and 5, with Wis 4 and PB 3 (p40).
        spells: [...lifeDomain(LIFE_DOMAIN_5, 4, 3), ...magicInitiate(4, 3)],
        // Mace: Str 2 + PB 3 = +5 (p91).
        weaponAttacks: mace(5),
      },
    },
    {
      level: 20,
      entity: clericAt(20),
      expected: {
        ...ALWAYS,
        // Wis 17 + 2 + 1, then the Boon + 1 = 21 (max 30). Con 13 + 1 + 2 + 2 = 18 (p87, p88).
        abilities: { str: 14, dex: 10, con: 18, int: 8, wis: 21, cha: 13 },
        abilityModifiers: { str: 2, dex: 0, con: 4, int: -1, wis: 5, cha: 1 },
        // Levels 17 to 20: +6 (p37).
        proficiencyBonus: 6,
        // 8 + 5 x 19 = 103, + Con 4 x 20 = 80, + Dwarven Toughness 20 = 203 (p36, p23, p84).
        maxHitPoints: 203,
        // One d8 Hit Point Die for each Cleric level: 20 (p36).
        hitPointDice: { d8: 20 },
        // Wis 5 + 6 = 11, Cha 1 + 6 = 7 (p22).
        saveBonuses: { str: 2, dex: 0, con: 4, int: -1, wis: 11, cha: 7 },
        // Proficient: History and Religion -1 + 6 = 5, Insight and Medicine 5 + 6 = 11 (p14, p22).
        skillBonuses: {
          acrobatics: 0,
          "animal-handling": 5,
          arcana: -1,
          athletics: 2,
          deception: 1,
          history: 5,
          insight: 11,
          intimidation: 1,
          investigation: -1,
          medicine: 11,
          nature: -1,
          perception: 5,
          performance: 1,
          persuasion: 1,
          religion: 5,
          "sleight-of-hand": 0,
          stealth: 0,
          survival: 5,
        },
        // 10 + Perception 5 (p22).
        passivePerception: 15,
        // Cleric Subclass at level 3: Life Domain (p37, p40).
        subclasses: { "srd52:cleric": "srd52:life-domain" },
        // Channel Divinity column, level 20: 4 (p37).
        classColumns: { "srd52:cleric": { "channel-divinity-charges": 4 } },
        // Spell Slots, level 20: 4, 3, 3, 3, 3, 2, 2, 1, 1 (p37).
        spellSlots: [4, 3, 3, 3, 3, 2, 2, 1, 1],
        spellcasting: [
          {
            class: "srd52:cleric",
            level: 20,
            ability: "wis",
            progression: "full",
            // 8 + Wis 5 + PB 6 = 19; Wis 5 + PB 6 = +11 (p106).
            ...numbers(5, 6),
            // Cantrips 5, Prepared Spells 22; slots to level 9 (p37).
            cantripCount: 5,
            preparedCount: 22,
            maxSpellLevel: 9,
            cantripChange: "level-one",
            preparedChange: "long-rest-any",
            // Resistance (p158, Concentration) at level 10.
            cantrips: [...CLERIC_CANTRIPS, marks("resistance", "Resistance", 0, true)],
            prepared: [
              ...LEVEL_5_PREPARED,
              // Beacon of Hope (p112), Banishment (p112), Holy Aura (p141), Blade Barrier (p113): Concentration.
              marks("beacon-of-hope", "Beacon of Hope", 3, true),
              marks("banishment", "Banishment", 4, true),
              // Guardian of Faith (p137), Flame Strike (p132), Raise Dead (p157).
              marks("guardian-of-faith", "Guardian of Faith", 4),
              marks("flame-strike", "Flame Strike", 5),
              marks("raise-dead", "Raise Dead", 5),
              // Commune (p116): "1 minute or Ritual", a Ritual.
              marks("commune", "Commune", 5, false, true),
              // Heal (p139), Regenerate (p158).
              marks("heal", "Heal", 6),
              marks("regenerate", "Regenerate", 7),
              marks("holy-aura", "Holy Aura", 8, true),
              // Mass Heal (p147), True Resurrection (p170).
              marks("mass-heal", "Mass Heal", 9),
              marks("true-resurrection", "True Resurrection", 9),
              marks("blade-barrier", "Blade Barrier", 6, true),
              // Divine Word (p125).
              marks("divine-word", "Divine Word", 7),
            ],
          },
        ],
        // Life Domain Spells at Cleric levels 3, 5, 7 and 9 (p40), with Wis 5 and PB 6: Aura of Life (p111,
        // Concentration), Death Ward (p122), Greater Restoration (p137), Mass Cure Wounds (p147).
        spells: [
          ...lifeDomain(
            [
              ...LIFE_DOMAIN_5,
              marks("aura-of-life", "Aura of Life", 4, true),
              marks("death-ward", "Death Ward", 4),
              marks("greater-restoration", "Greater Restoration", 5),
              marks("mass-cure-wounds", "Mass Cure Wounds", 5),
            ],
            5,
            6,
          ),
          ...magicInitiate(5, 6),
        ],
        // Mace: Str 2 + PB 6 = +8 (p91).
        weaponAttacks: mace(8),
      },
    },
  ],
});
