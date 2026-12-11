// The golden Paladin and Sorcerer (ORC-234): a Human Soldier Paladin 3 (Oath
// of Devotion) / Sorcerer 17 (Draconic Sorcery), checked at levels 3, 8, and
// 20. Multiclassing is SRD 5.2.1 p24 to p26, Paladin p53 to p56, Sorcerer p65
// to p69, Human p86, Soldier p83, feats p87 to p88, armor and weapons p89 to
// p92, spellcasting p104 to p106, and spell descriptions p107 to p175.
//
// The choices:
//   Standard Array (p21): Str 14, Dex 10, Con 13, Int 8, Wis 12, Cha 15.
//   Soldier (p83): Str +2, Con +1 -> Str 16, Con 14 (meets Str 13 & Cha 13); Savage Attacker; Athletics, Intimidation; Dice Set; Equipment B (50 GP).
//   Human (p86): Medium; Skillful: Perception; Versatile: Alert (+PB to Initiative, p87).
//   First class Paladin (p53): Insight, Persuasion; Equipment A with Emblem (9 GP); Weapon Mastery Longsword & Javelin; Chain Mail, Shield.
//     L2: Fighting Style Feat -> Defense (+1 AC in armor, p54, p87); Paladin's Smite (Divine Smite).
//     L3: Oath of Devotion (p56); Channel Divinity (2 uses).
//   Second class Sorcerer (p65): no multiclass proficiencies, saves, or starting equipment (p24).
//     Metamagic (p66 to p67): Quickened Spell, Subtle Spell at L2; Twinned, Heightened at L10; Careful, Transmuted at L17.
//     L3: Draconic Sorcery (Draconic Resilience +1 HP/Sorcerer level and AC 10 + Dex + Cha; Draconic Spells; p69).
//     L4 ASI: Cha +1, Con +1 (Cha 16, Con 15).
//     L6 Elemental Affinity (p69): Fire resistance.
//     L8 ASI: Cha +2 (Cha 18). L12 ASI: Cha +2 (Cha 20). L16 ASI: Con +1, Wis +1 (Con 16, Wis 13).
//   Languages (p20): Draconic, Elvish.

import type { StrictSelection } from "../../src/core/entity.ts";
import type { Entity2024 } from "../../src/rules2024/evaluate.ts";
import type { ClassSpell } from "../../src/rules2024/spellcasting.ts";
import { classLevels, keyOptions, plusOneAndOne, plusTwo, spellMarks, spellNumbers, spellOptions } from "../choices.ts";
import { defineGolden } from "../define.ts";

/** Paladin prepared spells (all level 1; Paladin maxSpellLevel stays 1 at Paladin 1 and 3, p53, p25). */
const PALADIN_PREPARED: readonly ClassSpell[] = [
  // Heroism (p140, C), Searing Smite (p160), Bless (p113, C), Cure Wounds (p121).
  spellMarks("heroism", "Heroism", 1, true),
  spellMarks("searing-smite", "Searing Smite", 1),
  spellMarks("bless", "Bless", 1, true),
  spellMarks("cure-wounds", "Cure Wounds", 1),
];
const PALADIN_PREPARED_COUNT = [2, 3, 4];

/** Sorcerer cantrips: 4 at L1 to L3, 5 at L4 to L9, 6 at L10 to L20 (p65). */
const SORCERER_CANTRIPS: readonly ClassSpell[] = [
  spellMarks("fire-bolt", "Fire Bolt", 0),
  spellMarks("light", "Light", 0),
  spellMarks("prestidigitation", "Prestidigitation", 0),
  spellMarks("sorcerous-burst", "Sorcerous Burst", 0),
  spellMarks("ray-of-frost", "Ray of Frost", 0),
  spellMarks("mage-hand", "Mage Hand", 0),
];
const SORCERER_CANTRIP_COUNT = [4, 4, 4, 5, 5, 5, 5, 5, 5, 6, 6, 6, 6, 6, 6, 6, 6];

/** Sorcerer prepared spells (p65). None overlaps Divine Smite, Oath of Devotion Spells, or Draconic Spells. */
const SORCERER_PREPARED: readonly ClassSpell[] = [
  // Level 1 (4 at Sorcerer 2): Burning Hands (p114), Detect Magic (p123, C, R), Magic Missile (p146), Shield (p161).
  spellMarks("burning-hands", "Burning Hands", 1),
  spellMarks("detect-magic", "Detect Magic", 1, true, true),
  spellMarks("magic-missile", "Magic Missile", 1),
  spellMarks("shield", "Shield", 1),
  // Levels 2 to 3 (9 at Sorcerer 5): Misty Step (p150), Web (p174, C), Scorching Ray (p159), Counterspell (p120), Fireball (p131).
  spellMarks("misty-step", "Misty Step", 2),
  spellMarks("web", "Web", 2, true),
  spellMarks("scorching-ray", "Scorching Ray", 2),
  spellMarks("counterspell", "Counterspell", 3),
  spellMarks("fireball", "Fireball", 3),
  // Levels 3 to 9 (19 at Sorcerer 17): Haste (p139, C), Dimension Door (p123), Polymorph (p153, C), Cone of Cold (p117),
  // Hold Monster (p140, C), Wall of Stone (p173, C), Chain Lightning (p114), Teleport (p168), Sunburst (p167), Wish (p175).
  spellMarks("haste", "Haste", 3, true),
  spellMarks("dimension-door", "Dimension Door", 4),
  spellMarks("polymorph", "Polymorph", 4, true),
  spellMarks("cone-of-cold", "Cone of Cold", 5),
  spellMarks("hold-monster", "Hold Monster", 5, true),
  spellMarks("wall-of-stone", "Wall of Stone", 5, true),
  spellMarks("chain-lightning", "Chain Lightning", 6),
  spellMarks("teleport", "Teleport", 7),
  spellMarks("sunburst", "Sunburst", 8),
  spellMarks("wish", "Wish", 9),
];
const SORCERER_PREPARED_COUNT = [2, 4, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 17, 18, 18, 19];

const METAMAGIC = ["quickened-spell", "subtle-spell", "twinned-spell", "heightened-spell", "careful-spell", "transmuted-spell"] as const;
const metamagicCount = (level: number) => (level >= 17 ? 6 : level >= 10 ? 4 : level >= 2 ? 2 : 0);

const PALADIN_CHOICES: Record<number, StrictSelection[]> = {
  2: [{ key: "fighting-style", option: { key: "fighting-style-feat", selections: [{ key: "fighting-style", option: { key: "srd52:defense" } }] } }],
  3: [{ key: "subclass", option: { key: "srd52:oath-of-devotion" } }],
};

const SORCERER_CHOICES: Record<number, StrictSelection[]> = {
  4: [{ key: "ability-score-improvement", option: plusOneAndOne("cha", "con") }],
  8: [{ key: "ability-score-improvement", option: plusTwo("cha") }],
  12: [{ key: "ability-score-improvement", option: plusTwo("cha") }],
  16: [{ key: "ability-score-improvement", option: plusOneAndOne("con", "wis") }],
};

function paladinSorcererAt(paladinLevel: number, sorcererLevel: number): Entity2024 {
  const draconicSelections: StrictSelection[] = sorcererLevel >= 6 ? [{ key: "elemental-affinity", option: { key: "fire" } }] : [];
  const sorcererChoicesAt = (n: number): StrictSelection[] =>
    n === 3 ? [{ key: "subclass", option: { key: "srd52:draconic-sorcery", selections: draconicSelections } }] : (SORCERER_CHOICES[n] ?? []);
  const metamagicKeys = METAMAGIC.slice(0, metamagicCount(sorcererLevel));

  return {
    values: { name: "Valeria" },
    selections: [
      { key: "ability-scores", option: { key: "standard-array", value: { str: 14, dex: 10, con: 13, int: 8, wis: 12, cha: 15 } } },
      {
        key: "class",
        options: [
          {
            key: "srd52:paladin",
            selections: [
              { key: "skill-proficiencies", options: [{ key: "insight" }, { key: "persuasion" }] },
              { key: "starting-equipment", option: { key: "a", selections: [{ key: "holy-symbol", option: { key: "srd52:emblem" } }] } },
              { key: "levels", options: classLevels(paladinLevel, (n) => PALADIN_CHOICES[n] ?? []) },
              { key: "prepared-spells", options: spellOptions(PALADIN_PREPARED.slice(0, PALADIN_PREPARED_COUNT[paladinLevel - 1])) },
            ],
          },
          {
            key: "srd52:sorcerer",
            selections: [
              { key: "levels", options: classLevels(sorcererLevel, sorcererChoicesAt) },
              { key: "cantrips", options: spellOptions(SORCERER_CANTRIPS.slice(0, SORCERER_CANTRIP_COUNT[sorcererLevel - 1])) },
              { key: "prepared-spells", options: spellOptions(SORCERER_PREPARED.slice(0, SORCERER_PREPARED_COUNT[sorcererLevel - 1])) },
            ],
          },
        ],
      },
      {
        key: "species",
        option: {
          key: "srd52:human",
          selections: [
            { key: "size", option: { key: "medium" } },
            { key: "skillful", option: { key: "perception" } },
            { key: "versatile", option: { key: "srd52:alert" } },
          ],
        },
      },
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
      { key: "languages", options: [{ key: "srd52:draconic" }, { key: "srd52:elvish" }] },
      { key: "weapon-mastery", options: [{ key: "srd52:longsword" }, { key: "srd52:javelin" }] },
      ...(metamagicKeys.length > 0 ? [{ key: "metamagic", options: keyOptions(metamagicKeys) }] : []),
      { key: "armor", option: { key: "srd52:chain-mail" } },
      { key: "shield", option: { key: "srd52:shield" } },
      { key: "weapons", options: [{ key: "srd52:longsword" }, { key: "srd52:javelin" }] },
    ],
  };
}

/** Values identical at every checked level. */
const ALWAYS = {
  // Human: Medium (chosen), Speed 30 feet, no Darkvision (p86).
  size: "medium",
  speed: 30,
  darkvision: 0,
  // First class Paladin, second class Sorcerer (p24).
  classes: ["srd52:paladin", "srd52:sorcerer"],
  // Saving throws come from the first class only: Wisdom and Charisma (p24, p53).
  savingThrowProficiencies: ["wis", "cha"],
  // Paladin (Insight, Persuasion), Human Skillful (Perception), Soldier (Athletics, Intimidation); Sorcerer multiclass adds none (p24, p53, p65, p83, p86).
  skillProficiencies: ["insight", "persuasion", "perception", "athletics", "intimidation"],
  // Paladin full training; Sorcerer multiclass adds none (p24, p53, p65).
  weaponProficiencies: ["simple", "martial"],
  armorTraining: ["light", "medium", "heavy", "shield"],
  toolProficiencies: ["srd52:dice"],
  languages: ["srd52:common", "srd52:draconic", "srd52:elvish"],
  weaponMasteries: ["srd52:longsword", "srd52:javelin"],
  wornArmor: "srd52:chain-mail",
  wornArmorCategory: "heavy",
  shield: true,
  stealthDisadvantage: true,
  armorWithoutTraining: false,
  spellcastingBlocked: false,
  // Neither class reaches level 5 Extra Attack (Paladin caps at 3).
  attacksPerAction: 1,
  // Pact Magic is absent: only shared Spellcasting slots (p25 to p26).
  pactSlots: null,
  // Medium: Str 16 x 15 = 240; drag, lift or push: x 30 = 480 (p178).
  carryingCapacity: 240,
  dragLiftPush: 480,
  // Paladin starting equipment A (9 GP) + Soldier B (50 GP) = 59 GP; Sorcerer multiclass grants no starting equipment (p24, p53, p83).
  gold: 59,
} as const;

/** Longsword (1d8 + Str 3 = 1d8+3 Slashing, Versatile 1d10+3, Sap) and Javelin (1d6 + Str 3 = 1d6+3 Piercing, Thrown 30/120, Slow) (p91). */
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

/** Draconic Spells unlocked at Sorcerer levels 3, 5, 7, and 9 (p69). */
const DRACONIC_SPELLS: readonly { minLevel: number; spell: ClassSpell }[] = [
  { minLevel: 3, spell: spellMarks("alter-self", "Alter Self", 2, true) },
  { minLevel: 3, spell: spellMarks("chromatic-orb", "Chromatic Orb", 1) },
  { minLevel: 3, spell: spellMarks("command", "Command", 1) },
  { minLevel: 3, spell: spellMarks("dragons-breath", "Dragon's Breath", 2, true) },
  { minLevel: 5, spell: spellMarks("fear", "Fear", 3, true) },
  { minLevel: 5, spell: spellMarks("fly", "Fly", 3, true) },
  { minLevel: 7, spell: spellMarks("arcane-eye", "Arcane Eye", 4, true) },
  { minLevel: 7, spell: spellMarks("charm-monster", "Charm Monster", 4) },
  { minLevel: 9, spell: spellMarks("legend-lore", "Legend Lore", 5) },
  { minLevel: 9, spell: spellMarks("summon-dragon", "Summon Dragon", 5, true) },
];

const grantedSpells = (sorcererLevel: number, cha: number, proficiency: number) => {
  const numbers = { ability: "cha" as const, ...spellNumbers(cha, proficiency) };
  return [
    { ...spellMarks("divine-smite", "Divine Smite", 1), source: "srd52:paladin", ...numbers, uses: ONE_LONG_REST },
    { ...spellMarks("protection-from-evil-and-good", "Protection from Evil and Good", 1, true), source: "srd52:oath-of-devotion", ...numbers },
    { ...spellMarks("shield-of-faith", "Shield of Faith", 1, true), source: "srd52:oath-of-devotion", ...numbers },
    ...DRACONIC_SPELLS.filter((entry) => sorcererLevel >= entry.minLevel).map(({ spell }) => ({
      ...spell,
      source: "srd52:draconic-sorcery",
      ...numbers,
    })),
  ];
};

export const paladinSorcerer = defineGolden({
  name: "Paladin and Sorcerer (Human Soldier, Oath of Devotion / Draconic Sorcery)",
  checks: [
    {
      level: 3,
      entity: paladinSorcererAt(1, 2),
      expected: {
        ...ALWAYS,
        classLevels: { "srd52:paladin": 1, "srd52:sorcerer": 2 },
        totalLevel: 3,
        // Standard Array + Soldier (+2 Str, +1 Con): Str 16, Con 14, Cha 15 (p21, p83).
        abilities: { str: 16, dex: 10, con: 14, int: 8, wis: 12, cha: 15 },
        abilityModifiers: { str: 3, dex: 0, con: 2, int: -1, wis: 1, cha: 2 },
        // Total level 3: PB +2 (p23).
        proficiencyBonus: 2,
        // Paladin L1 (10) + Sorcerer L1-L2 (fixed 4 x 2 = 8) + Con 2 x 3 (6) = 24 (p23, p24, p53, p65).
        maxHitPoints: 24,
        // One d10 (Paladin 1) and two d6 (Sorcerer 2) (p24, p53, p65).
        hitPointDice: { d10: 1, d6: 2 },
        // Chain Mail 16 + Shield 2 = 18; no Defense before Paladin 2 (p92, p54).
        armorClass: 18,
        // Unarmored: 10 + Dex 0 = 10; no Draconic Resilience before Sorcerer 3 (p177, p69).
        unarmoredArmorClass: 10,
        // Dex 0 + Alert PB 2 = 2 (p22, p87).
        initiative: 2,
        // Paladin saves only: Wis 1+2=3, Cha 2+2=4 (p24, p53).
        saveBonuses: { str: 3, dex: 0, con: 2, int: -1, wis: 3, cha: 4 },
        // 10 + Perception (Wis 1 + PB 2 = 3) = 13 (p22).
        passivePerception: 13,
        subclasses: {},
        resistances: [],
        // Multiclass caster level: Sorcerer 2 + ceil(Paladin 1 / 2) = 3 -> [4, 2] (p25, p26).
        spellSlots: [4, 2, 0, 0, 0, 0, 0, 0, 0],
        spellcasting: [
          {
            class: "srd52:paladin",
            level: 1,
            ability: "cha",
            progression: "half",
            // 8 + Cha 2 + PB 2 = 12; Cha 2 + PB 2 = +4 (p106).
            ...spellNumbers(2, 2),
            cantripCount: 0,
            preparedCount: 2,
            // Paladin 1 prepares only level-1 spells even though shared slots reach level 2 (p25, p53).
            maxSpellLevel: 1,
            cantripChange: "level-one",
            preparedChange: "long-rest-one",
            cantrips: [],
            prepared: PALADIN_PREPARED.slice(0, 2),
          },
          {
            class: "srd52:sorcerer",
            level: 2,
            ability: "cha",
            progression: "full",
            ...spellNumbers(2, 2),
            cantripCount: 4,
            preparedCount: 4,
            // Sorcerer 2 prepares only level-1 spells even though shared slots reach level 2 (p25, p65).
            maxSpellLevel: 1,
            cantripChange: "level-one",
            preparedChange: "level-one",
            cantrips: SORCERER_CANTRIPS.slice(0, 4),
            prepared: SORCERER_PREPARED.slice(0, 4),
          },
        ],
        metamagic: ["srd52:quickened-spell", "srd52:subtle-spell"],
        spells: [],
        // Str 3 + PB 2 = +5 (p91).
        weaponAttacks: weapons(5),
      },
    },
    {
      level: 8,
      entity: paladinSorcererAt(3, 5),
      expected: {
        ...ALWAYS,
        classLevels: { "srd52:paladin": 3, "srd52:sorcerer": 5 },
        totalLevel: 8,
        // Sorcerer L4 ASI: Cha 15+1=16, Con 14+1=15 (p66, p87).
        abilities: { str: 16, dex: 10, con: 15, int: 8, wis: 12, cha: 16 },
        abilityModifiers: { str: 3, dex: 0, con: 2, int: -1, wis: 1, cha: 3 },
        // Total level 8: PB +3 (p23).
        proficiencyBonus: 3,
        // Paladin 3 (10 + 6x2 = 22) + Sorcerer 5 (4x5 = 20) + Con 2x8 (16) + Draconic Resilience (5) = 63 (p23, p24, p53, p65, p69).
        maxHitPoints: 63,
        // Three d10 (Paladin 3) and five d6 (Sorcerer 5) (p24, p53, p65).
        hitPointDice: { d10: 3, d6: 5 },
        // Chain Mail 16 + Shield 2 + Defense 1 = 19 (p92, p87).
        armorClass: 19,
        // Draconic Resilience: 10 + Dex 0 + Cha 3 = 13 (p69).
        unarmoredArmorClass: 13,
        // Dex 0 + Alert PB 3 = 3 (p22, p87).
        initiative: 3,
        // Paladin saves only: Wis 1+3=4, Cha 3+3=6 (p24, p53).
        saveBonuses: { str: 3, dex: 0, con: 2, int: -1, wis: 4, cha: 6 },
        // 10 + Perception (Wis 1 + PB 3 = 4) = 14 (p22).
        passivePerception: 14,
        subclasses: { "srd52:paladin": "srd52:oath-of-devotion", "srd52:sorcerer": "srd52:draconic-sorcery" },
        resistances: [],
        // Multiclass caster level: Sorcerer 5 + ceil(Paladin 3 / 2) = 7 -> [4, 3, 3, 1] (p25, p26).
        spellSlots: [4, 3, 3, 1, 0, 0, 0, 0, 0],
        spellcasting: [
          {
            class: "srd52:paladin",
            level: 3,
            ability: "cha",
            progression: "half",
            // 8 + Cha 3 + PB 3 = 14; Cha 3 + PB 3 = +6 (p106).
            ...spellNumbers(3, 3),
            cantripCount: 0,
            preparedCount: 4,
            // Paladin 3 still prepares only level-1 spells despite 4th-level shared slots (p25, p53).
            maxSpellLevel: 1,
            cantripChange: "level-one",
            preparedChange: "long-rest-one",
            cantrips: [],
            prepared: PALADIN_PREPARED,
          },
          {
            class: "srd52:sorcerer",
            level: 5,
            ability: "cha",
            progression: "full",
            ...spellNumbers(3, 3),
            cantripCount: 5,
            preparedCount: 9,
            // Sorcerer 5 prepares up to level-3 spells despite 4th-level shared slots (p25, p65).
            maxSpellLevel: 3,
            cantripChange: "level-one",
            preparedChange: "level-one",
            cantrips: SORCERER_CANTRIPS.slice(0, 5),
            prepared: SORCERER_PREPARED.slice(0, 9),
          },
        ],
        metamagic: ["srd52:quickened-spell", "srd52:subtle-spell"],
        // Divine Smite, Oath of Devotion L3 spells, Draconic Spells L3+L5, Cha +3 / PB +3.
        spells: grantedSpells(5, 3, 3),
        // Str 3 + PB 3 = +6 (p91).
        weaponAttacks: weapons(6),
      },
    },
    {
      level: 20,
      entity: paladinSorcererAt(3, 17),
      expected: {
        ...ALWAYS,
        classLevels: { "srd52:paladin": 3, "srd52:sorcerer": 17 },
        totalLevel: 20,
        // Sorcerer ASIs at L4 (+1 Cha/+1 Con), L8 (+2 Cha), L12 (+2 Cha), L16 (+1 Con/+1 Wis): Con 16, Wis 13, Cha 20 (p66, p87).
        abilities: { str: 16, dex: 10, con: 16, int: 8, wis: 13, cha: 20 },
        abilityModifiers: { str: 3, dex: 0, con: 3, int: -1, wis: 1, cha: 5 },
        // Total level 20: PB +6 (p23).
        proficiencyBonus: 6,
        // Paladin 3 (22) + Sorcerer 17 (4x17 = 68) + Con 3x20 (60) + Draconic Resilience (17) = 167 (p23, p24, p53, p65, p69).
        maxHitPoints: 167,
        // Three d10 (Paladin 3) and seventeen d6 (Sorcerer 17) (p24, p53, p65).
        hitPointDice: { d10: 3, d6: 17 },
        // Chain Mail 16 + Shield 2 + Defense 1 = 19 (p92, p87).
        armorClass: 19,
        // Draconic Resilience: 10 + Dex 0 + Cha 5 = 15 (p69).
        unarmoredArmorClass: 15,
        // Dex 0 + Alert PB 6 = 6 (p22, p87).
        initiative: 6,
        // Paladin saves only: Wis 1+6=7, Cha 5+6=11 (p24, p53).
        saveBonuses: { str: 3, dex: 0, con: 3, int: -1, wis: 7, cha: 11 },
        // 10 + Perception (Wis 1 + PB 6 = 7) = 17 (p22).
        passivePerception: 17,
        subclasses: { "srd52:paladin": "srd52:oath-of-devotion", "srd52:sorcerer": "srd52:draconic-sorcery" },
        // Elemental Affinity at Sorcerer 6: Fire resistance (p69).
        resistances: ["srd52:fire"],
        // Multiclass caster level: Sorcerer 17 + ceil(Paladin 3 / 2) = 19 -> [4, 3, 3, 3, 3, 2, 1, 1, 1] (p25, p26).
        spellSlots: [4, 3, 3, 3, 3, 2, 1, 1, 1],
        spellcasting: [
          {
            class: "srd52:paladin",
            level: 3,
            ability: "cha",
            progression: "half",
            // 8 + Cha 5 + PB 6 = 19; Cha 5 + PB 6 = +11 (p106).
            ...spellNumbers(5, 6),
            cantripCount: 0,
            preparedCount: 4,
            // Paladin 3 still prepares only level-1 spells even with 9th-level shared slots (p25, p53).
            maxSpellLevel: 1,
            cantripChange: "level-one",
            preparedChange: "long-rest-one",
            cantrips: [],
            prepared: PALADIN_PREPARED,
          },
          {
            class: "srd52:sorcerer",
            level: 17,
            ability: "cha",
            progression: "full",
            ...spellNumbers(5, 6),
            cantripCount: 6,
            preparedCount: 19,
            maxSpellLevel: 9,
            cantripChange: "level-one",
            preparedChange: "level-one",
            cantrips: SORCERER_CANTRIPS,
            prepared: SORCERER_PREPARED,
          },
        ],
        metamagic: [
          "srd52:quickened-spell",
          "srd52:subtle-spell",
          "srd52:twinned-spell",
          "srd52:heightened-spell",
          "srd52:careful-spell",
          "srd52:transmuted-spell",
        ],
        // Divine Smite, Oath of Devotion L3 spells, all ten Draconic Spells, Cha +5 / PB +6.
        spells: grantedSpells(17, 5, 6),
        // Str 3 + PB 6 = +9 (p91).
        weaponAttacks: weapons(9),
      },
    },
  ],
});
