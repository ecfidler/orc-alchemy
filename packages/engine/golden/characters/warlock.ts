// The golden Warlock (ORC-256): a Tiefling Acolyte Warlock, Fiend Patron, at
// levels 1, 5 and 20. The Warlock is SRD 5.2.1 p70 to p74, Fiend Patron p76,
// the Tiefling p86, the Acolyte p83, the feats p87 to p88, the weapons p89 to
// p91, armor p92, the spellcasting rules p104 to p106, and spell descriptions
// p107 to p175.
//
// The choices:
//   Standard Array (p21): Str 8, Dex 14, Con 13, Int 10, Wis 12, Cha 15.
//   Acolyte (p83): Cha +2, Wis +1, so Cha 17, Wis 13; Insight, Religion; Calligrapher's Supplies; equipment B (50 GP).
//   Magic Initiate (Cleric) of the Acolyte (p87): Charisma; Guidance and Sacred Flame; Bless.
//   Tiefling (p86): Medium, Speed 30, Darkvision 60, Infernal legacy (Fire resistance, Cha: Fire Bolt, Thaumaturgy, L3 Hellish Rebuke, L5 Darkness).
//   Warlock skills: Arcana, Deception.
//   Starting equipment A (p70): Leather Armor, Sickle, 2 Daggers, Orb, Book, Scholar's Pack, 15 GP.
//   Languages: Draconic and Elvish (p20).
//   Warlock cantrips: Eldritch Blast, Chill Touch; Mage Hand at 4; Minor Illusion at 10 (p71).
//   Prepared spells: first n of PREPARED_SPELLS, matching the Prepared Spells column (p71).
//   Eldritch Invocations (p71 to p74):
//     L1: Pact of the Blade
//     L2: Agonizing Blast (Eldritch Blast), Lessons of the First Ones (Alert)
//     L5: Thirsting Blade, Repelling Blast (Eldritch Blast)
//     L7: Mask of Many Faces (Disguise Self at will)
//     L9: Agonizing Blast (Chill Touch)
//     L12: Devouring Blade
//     L15: Lessons of the First Ones (Savage Attacker)
//     L18: Witch Sight
//   Level 3: Fiend Patron (Fiend Spells at 3, 5, 7, 9; L6 Dark One's Own Luck; L10 Fiendish Resilience: Cold; L14 Hurl Through Hell; p76).
//   Level 4 ASI: Cha +1, Con +1 (Cha 18, Con 14).
//   Level 8 ASI: Cha +2 (Cha 20).
//   Level 9: Contact Patron (Contact Other Plane, 1/Long Rest; p72).
//   Levels 11/13/15/17 Mystic Arcanum (p72): True Seeing (6), Plane Shift (7), Dominate Monster (8), Foresight (9).
//   Level 12 ASI: Dex +2 (Dex 16).
//   Level 16 ASI: Con +2 (Con 16).
//   Level 19 Epic Boon (p72): Boon of Fate, Cha +1 (Cha 21; max 30).
//
// Hit Points (p70, p23): 8 at level 1, then the fixed 5 for each level,
// + the current Con modifier for each level.

import type { StrictOption, StrictSelection } from "../../src/core/entity.ts";
import type { InvocationTaken } from "../../src/rules2024/built.ts";
import type { Entity2024 } from "../../src/rules2024/evaluate.ts";
import type { ClassSpell } from "../../src/rules2024/spellcasting.ts";
import { classLevels, keyOptions, plusOneAndOne, plusTwo, spellMarks, spellNumbers, spellOptions } from "../choices.ts";
import { defineGolden } from "../define.ts";

/** The Warlock cantrips in the order learned: 2 at level 1, 3 at 4, 4 at 10 (p71). */
const WARLOCK_CANTRIPS: readonly ClassSpell[] = [
  // Eldritch Blast (p127), Chill Touch (p115), Mage Hand (p145), Minor Illusion (p149).
  spellMarks("eldritch-blast", "Eldritch Blast", 0),
  spellMarks("chill-touch", "Chill Touch", 0),
  spellMarks("mage-hand", "Mage Hand", 0),
  spellMarks("minor-illusion", "Minor Illusion", 0),
];

/**
 * The prepared spells in the order learned: the first n are the list at a
 * level with n prepared spells, and each spell has a level at most the Pact
 * Magic Slot Level at that Warlock level (p71). None overlaps Fiend Spells,
 * Contact Patron, Mystic Arcanum, Tiefling Infernal, or Acolyte Magic Initiate.
 */
const PREPARED_SPELLS: readonly ClassSpell[] = [
  // Level 1 (2): Hex (p140, C), Charm Person (p115).
  spellMarks("hex", "Hex", 1, true),
  spellMarks("charm-person", "Charm Person", 1),
  // Level 2 (+1): Comprehend Languages (p117, R). Level 3 (+1): Misty Step (p150). Level 4 (+1): Invisibility (p143, C).
  spellMarks("comprehend-languages", "Comprehend Languages", 1, false, true),
  spellMarks("misty-step", "Misty Step", 2),
  spellMarks("invisibility", "Invisibility", 2, true),
  // Level 5 (+1): Counterspell (p120). Level 6 (+1): Fly (p133, C). Level 7 (+1): Dispel Magic (p124).
  spellMarks("counterspell", "Counterspell", 3),
  spellMarks("fly", "Fly", 3, true),
  spellMarks("dispel-magic", "Dispel Magic", 3),
  // Level 8 (+1): Banishment (p112, C). Level 9 (+1): Dimension Door (p123). Level 11 (+1): Hold Monster (p140, C).
  spellMarks("banishment", "Banishment", 4, true),
  spellMarks("dimension-door", "Dimension Door", 4),
  spellMarks("hold-monster", "Hold Monster", 5, true),
  // Level 13 (+1): Scrying (p160, C). Level 15 (+1): Hypnotic Pattern (p141, C). Level 17 (+1): Mirror Image (p150). Level 19 (+1): Spider Climb (p164, C).
  spellMarks("scrying", "Scrying", 5, true),
  spellMarks("hypnotic-pattern", "Hypnotic Pattern", 3, true),
  spellMarks("mirror-image", "Mirror Image", 2),
  spellMarks("spider-climb", "Spider Climb", 2, true),
];

/** The Cantrips and Prepared Spells columns of the Warlock Features table (p71). */
const CANTRIP_COUNT = [2, 2, 2, 3, 3, 3, 3, 3, 3, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4];
const PREPARED_COUNT = [2, 3, 4, 5, 6, 7, 8, 9, 10, 10, 11, 11, 12, 12, 13, 13, 14, 14, 15, 15];

const invocationWithCantrip = (key: string, cantrip: string): StrictOption => ({
  key: `srd52:${key}`,
  selections: [{ key: "cantrip", option: { key: `srd52:${cantrip}` } }],
});

const lessonsOf = (feat: string): StrictOption => ({
  key: "srd52:lessons-of-the-first-ones",
  selections: [{ key: "lessons-of-the-first-ones", option: { key: `srd52:${feat}` } }],
});

/** The choices at each Warlock level that has one, aside from level 3 subclass which carries level 10 Fiendish Resilience. */
const LEVEL_CHOICES: Record<number, StrictSelection[]> = {
  1: [{ key: "eldritch-invocation", option: { key: "srd52:pact-of-the-blade" } }],
  2: [
    { key: "eldritch-invocation-1", option: invocationWithCantrip("agonizing-blast", "eldritch-blast") },
    { key: "eldritch-invocation-2", option: lessonsOf("alert") },
  ],
  4: [{ key: "ability-score-improvement", option: plusOneAndOne("cha", "con") }],
  5: [
    { key: "eldritch-invocation-1", option: { key: "srd52:thirsting-blade" } },
    { key: "eldritch-invocation-2", option: invocationWithCantrip("repelling-blast", "eldritch-blast") },
  ],
  7: [{ key: "eldritch-invocation", option: { key: "srd52:mask-of-many-faces" } }],
  8: [{ key: "ability-score-improvement", option: plusTwo("cha") }],
  9: [{ key: "eldritch-invocation", option: invocationWithCantrip("agonizing-blast", "chill-touch") }],
  11: [{ key: "mystic-arcanum-level-6", option: { key: "srd52:true-seeing" } }],
  12: [
    { key: "eldritch-invocation", option: { key: "srd52:devouring-blade" } },
    { key: "ability-score-improvement", option: plusTwo("dex") },
  ],
  13: [{ key: "mystic-arcanum-level-7", option: { key: "srd52:plane-shift" } }],
  15: [
    { key: "eldritch-invocation", option: lessonsOf("savage-attacker") },
    { key: "mystic-arcanum-level-8", option: { key: "srd52:dominate-monster" } },
  ],
  16: [{ key: "ability-score-improvement", option: plusTwo("con") }],
  17: [{ key: "mystic-arcanum-level-9", option: { key: "srd52:foresight" } }],
  18: [{ key: "eldritch-invocation", option: { key: "srd52:witch-sight" } }],
  19: [{ key: "epic-boon", option: { key: "srd52:boon-of-fate", selections: [{ key: "ability", option: { key: "cha" } }] } }],
};

export interface WarlockOptions {
  /** Overrides the Fiendish Resilience damage type at level 10+ (default: "cold"). */
  resilience?: string;
  /** Overrides the Warlock cantrip keys (without pack prefix). */
  cantrips?: readonly string[];
  /** Overrides the prepared spell keys (without pack prefix). */
  prepared?: readonly string[];
  /** Overrides the level selections for specific Warlock levels. */
  levelChoices?: Record<number, StrictSelection[]>;
  /** Overrides base ability scores (e.g. to test Cha mod <= 0 minimum 1 uses). */
  scores?: Record<string, number>;
}

/** The golden Warlock at `level`. */
export function warlockAt(level: number, { resilience = "cold", cantrips, prepared, levelChoices, scores }: WarlockOptions = {}): Entity2024 {
  const subclassSelections: StrictSelection[] = level >= 10 ? [{ key: "fiendish-resilience", option: { key: resilience } }] : [];
  const choicesAt = (n: number): StrictSelection[] => {
    if (levelChoices?.[n]) return levelChoices[n];
    return n === 3 ? [{ key: "subclass", option: { key: "srd52:fiend-patron", selections: subclassSelections } }] : (LEVEL_CHOICES[n] ?? []);
  };
  const cantripOptions = cantrips ? keyOptions(cantrips) : spellOptions(WARLOCK_CANTRIPS.slice(0, CANTRIP_COUNT[level - 1]));
  const preparedOptions = prepared ? keyOptions(prepared) : spellOptions(PREPARED_SPELLS.slice(0, PREPARED_COUNT[level - 1]));

  return {
    values: { name: "Mordecai" },
    selections: [
      {
        key: "ability-scores",
        option: scores ? { key: "manual", value: scores } : { key: "standard-array", value: { str: 8, dex: 14, con: 13, int: 10, wis: 12, cha: 15 } },
      },
      {
        key: "class",
        options: [
          {
            key: "srd52:warlock",
            selections: [
              { key: "skill-proficiencies", options: [{ key: "arcana" }, { key: "deception" }] },
              { key: "starting-equipment", option: { key: "a" } },
              { key: "levels", options: classLevels(level, choicesAt) },
              { key: "cantrips", options: cantripOptions },
              { key: "prepared-spells", options: preparedOptions },
            ],
          },
        ],
      },
      {
        key: "species",
        option: {
          key: "srd52:tiefling",
          selections: [
            { key: "size", option: { key: "medium" } },
            { key: "fiendish-legacy", option: { key: "infernal", selections: [{ key: "spellcasting-ability", option: { key: "cha" } }] } },
          ],
        },
      },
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
                  { key: "plus-two", option: { key: "cha" } },
                  { key: "plus-one", option: { key: "wis" } },
                ],
              },
            },
            { key: "spellcasting-ability", option: { key: "cha" } },
            { key: "cantrips", options: keyOptions(["guidance", "sacred-flame"]) },
            { key: "level-1-spell", option: { key: "srd52:bless" } },
            { key: "starting-equipment", option: { key: "b" } },
          ],
        },
      },
      { key: "languages", options: [{ key: "srd52:draconic" }, { key: "srd52:elvish" }] },
      { key: "armor", option: { key: "srd52:leather-armor" } },
      { key: "weapons", options: [{ key: "srd52:dagger" }] },
    ],
  };
}

/** The values that are the same at each checked level. */
const ALWAYS = {
  // Tiefling: Medium, Speed 30 feet, Darkvision 60 feet, Infernal legacy (p86).
  size: "medium",
  speed: 30,
  darkvision: 60,
  lineage: "infernal",
  // Simple weapons and Light armor training (p70).
  weaponProficiencies: ["simple"],
  armorTraining: ["light"],
  // Acolyte: Calligrapher's Supplies (p83).
  toolProficiencies: ["srd52:calligraphers-supplies"],
  // Common and the two Standard Languages of the choice (p20).
  languages: ["srd52:common", "srd52:draconic", "srd52:elvish"],
  // Leather Armor (Light, trained, no Stealth disadvantage) and no Shield (p70, p92).
  wornArmor: "srd52:leather-armor",
  wornArmorCategory: "light",
  armorClassFormula: "armor",
  shield: false,
  stealthDisadvantage: false,
  armorWithoutTraining: false,
  spellcastingBlocked: false,
  // Saving throws: Wisdom and Charisma (p70).
  savingThrowProficiencies: ["wis", "cha"],
  // Warlock (Arcana, Deception) and Acolyte (Insight, Religion) (p70, p83).
  skillProficiencies: ["arcana", "deception", "insight", "religion"],
  expertise: [],
  // No universal Extra Attack (Thirsting Blade and Devouring Blade apply to the pact weapon only, p72, p74).
  attacksPerAction: 1,
  // Medium: Str 8 x 15 = 120; drag, lift or push: x 30 = 240 (p178).
  carryingCapacity: 120,
  dragLiftPush: 240,
  // Warlock starting equipment A: 15 GP. Acolyte B: 50 GP (p70, p83). 15 + 50 = 65.
  gold: 65,
  // Pact Magic gives no shared Spellcasting slots (p71, p25).
  spellSlots: [0, 0, 0, 0, 0, 0, 0, 0, 0],
} as const;

/** The Dagger: Simple Melee, 1d4 Piercing, Finesse (Dex), Light, Thrown (20/60); no Weapon Mastery (p91, p70). */
const dagger = (dex: number, proficiency: number) => [
  {
    weapon: "srd52:dagger",
    name: "Dagger",
    attackBonus: dex + proficiency,
    damage: `1d4+${dex}`,
    damageType: "srd52:piercing",
    properties: ["finesse", "light", "thrown"],
    range: [20, 60] as const,
    mastery: null,
    disadvantage: false,
  },
];

const longRest = [{ on: "long-rest", amount: "all" }] as const;
const oncePerLongRest = { uses: { amount: 1, recover: longRest } };

/** Acolyte Magic Initiate (Cleric) with Charisma: Guidance (p138, C), Sacred Flame (p159), Bless (p113, C, 1/Long Rest) (p87). */
const magicInitiate = (cha: number, proficiency: number) => {
  const from = { source: "srd52:magic-initiate", list: "srd52:cleric", ability: "cha" as const, ...spellNumbers(cha, proficiency) };
  return [
    { ...spellMarks("guidance", "Guidance", 0, true), ...from },
    { ...spellMarks("sacred-flame", "Sacred Flame", 0), ...from },
    { ...spellMarks("bless", "Bless", 1, true), ...from, ...oncePerLongRest },
  ];
};

/** Tiefling Infernal legacy spells (p86): Fire Bolt (p132), Thaumaturgy (p169), L3 Hellish Rebuke (p140, 1/LR), L5 Darkness (p122, C, 1/LR). */
const tieflingSpells = (level: number, cha: number, proficiency: number) => {
  const from = { source: "srd52:tiefling", ability: "cha" as const, ...spellNumbers(cha, proficiency) };
  return [
    { ...spellMarks("fire-bolt", "Fire Bolt", 0), ...from },
    { ...spellMarks("thaumaturgy", "Thaumaturgy", 0), ...from },
    ...(level >= 3 ? [{ ...spellMarks("hellish-rebuke", "Hellish Rebuke", 1), ...from, ...oncePerLongRest }] : []),
    ...(level >= 5 ? [{ ...spellMarks("darkness", "Darkness", 2, true), ...from, ...oncePerLongRest }] : []),
  ];
};

/** Fiend Spells unlocked at Warlock levels 3, 5, 7, and 9 (p76), always prepared with Charisma. */
const FIEND_SPELLS: readonly { minLevel: number; spell: ClassSpell }[] = [
  // Level 3: Burning Hands (p114), Command (p116), Scorching Ray (p159), Suggestion (p166, C).
  { minLevel: 3, spell: spellMarks("burning-hands", "Burning Hands", 1) },
  { minLevel: 3, spell: spellMarks("command", "Command", 1) },
  { minLevel: 3, spell: spellMarks("scorching-ray", "Scorching Ray", 2) },
  { minLevel: 3, spell: spellMarks("suggestion", "Suggestion", 2, true) },
  // Level 5: Fireball (p131), Stinking Cloud (p165, C).
  { minLevel: 5, spell: spellMarks("fireball", "Fireball", 3) },
  { minLevel: 5, spell: spellMarks("stinking-cloud", "Stinking Cloud", 3, true) },
  // Level 7: Fire Shield (p132), Wall of Fire (p172, C).
  { minLevel: 7, spell: spellMarks("fire-shield", "Fire Shield", 4) },
  { minLevel: 7, spell: spellMarks("wall-of-fire", "Wall of Fire", 4, true) },
  // Level 9: Geas (p135), Insect Plague (p143, C).
  { minLevel: 9, spell: spellMarks("geas", "Geas", 5) },
  { minLevel: 9, spell: spellMarks("insect-plague", "Insect Plague", 5, true) },
];

const fiendSpells = (level: number, cha: number, proficiency: number) =>
  FIEND_SPELLS.filter((entry) => level >= entry.minLevel).map(({ spell }) => ({
    ...spell,
    source: "srd52:fiend-patron",
    ability: "cha" as const,
    ...spellNumbers(cha, proficiency),
  }));

/** Expected Eldritch Invocations taken through level 20 (p71 to p74). */
const INVOCATIONS: readonly InvocationTaken[] = [
  { key: "srd52:pact-of-the-blade", name: "Pact of the Blade" },
  { key: "srd52:agonizing-blast", name: "Agonizing Blast", cantrip: "srd52:eldritch-blast" },
  { key: "srd52:lessons-of-the-first-ones", name: "Lessons of the First Ones", feat: "srd52:alert" },
  { key: "srd52:thirsting-blade", name: "Thirsting Blade" },
  { key: "srd52:repelling-blast", name: "Repelling Blast", cantrip: "srd52:eldritch-blast" },
  { key: "srd52:mask-of-many-faces", name: "Mask of Many Faces" },
  { key: "srd52:agonizing-blast", name: "Agonizing Blast", cantrip: "srd52:chill-touch" },
  { key: "srd52:devouring-blade", name: "Devouring Blade" },
  { key: "srd52:lessons-of-the-first-ones", name: "Lessons of the First Ones", feat: "srd52:savage-attacker" },
  { key: "srd52:witch-sight", name: "Witch Sight" },
];

export const warlock = defineGolden({
  name: "Warlock (Tiefling Acolyte, Fiend Patron)",
  checks: [
    {
      level: 1,
      entity: warlockAt(1),
      expected: {
        ...ALWAYS,
        // Cha 15 + 2 = 17, Wis 12 + 1 = 13 (p83).
        abilities: { str: 8, dex: 14, con: 13, int: 10, wis: 13, cha: 17 },
        // (score - 10) / 2, rounded down (p6).
        abilityModifiers: { str: -1, dex: 2, con: 1, int: 0, wis: 1, cha: 3 },
        // Warlock Features table, levels 1 to 4: +2 (p71).
        proficiencyBonus: 2,
        // Level 1: d8 max 8 + Con 1 = 9 (p70, p23).
        maxHitPoints: 9,
        hitPointDice: { d8: 1 },
        // Unarmored: 10 + Dex 2 = 12 (p177); Leather Armor: 11 + Dex 2 = 13 (p92).
        unarmoredArmorClass: 12,
        armorClass: 13,
        // Dex 14: +2 (p22).
        initiative: 2,
        // Wis 1 + 2 = 3, Cha 3 + 2 = 5; the others are the modifier (p70, p22).
        saveBonuses: { str: -1, dex: 2, con: 1, int: 0, wis: 3, cha: 5 },
        // Proficient (+2): Arcana 0+2=2, Deception 3+2=5, Insight 1+2=3, Religion 0+2=2 (p14, p22).
        skillBonuses: {
          acrobatics: 2,
          "animal-handling": 1,
          arcana: 2,
          athletics: -1,
          deception: 5,
          history: 0,
          insight: 3,
          intimidation: 3,
          investigation: 0,
          medicine: 1,
          nature: 0,
          perception: 1,
          performance: 3,
          persuasion: 3,
          religion: 2,
          "sleight-of-hand": 2,
          stealth: 2,
          survival: 1,
        },
        // 10 + Perception 1 = 11 (p22, p186).
        passivePerception: 11,
        // Tiefling Infernal legacy: Fire resistance (p86).
        resistances: ["srd52:fire"],
        // Dex 2 + PB 2 = +4, 1d4+2 Piercing (p91).
        weaponAttacks: dagger(2, 2),
        // Eldritch Invocations column at level 1: 1 (p71).
        classColumns: { "srd52:warlock": { "eldritch-invocations": 1 } },
        invocations: INVOCATIONS.slice(0, 1),
        // Level 1 Pact Magic: 1 level-1 slot (p71).
        pactSlots: { count: 1, level: 1 },
        // Cha 3, PB 2: DC 8 + 3 + 2 = 13, attack 3 + 2 = +5; 2 cantrips, 2 prepared, max level 1 (p71, p106).
        spellcasting: [
          {
            class: "srd52:warlock",
            level: 1,
            ability: "cha",
            progression: "pact",
            ...spellNumbers(3, 2),
            cantripCount: 2,
            preparedCount: 2,
            maxSpellLevel: 1,
            cantripChange: "level-one",
            preparedChange: "level-one",
            cantrips: WARLOCK_CANTRIPS.slice(0, 2),
            prepared: PREPARED_SPELLS.slice(0, 2),
          },
        ],
        // Tiefling Infernal (L1) + Acolyte Magic Initiate (Cleric), Cha DC 13 / +5 (p86, p87).
        spells: [...tieflingSpells(1, 3, 2), ...magicInitiate(3, 2)],
      },
    },
    {
      level: 5,
      entity: warlockAt(5),
      expected: {
        ...ALWAYS,
        // Level 4 ASI: Cha 17 + 1 = 18, Con 13 + 1 = 14 (p72, p87).
        abilities: { str: 8, dex: 14, con: 14, int: 10, wis: 13, cha: 18 },
        abilityModifiers: { str: -1, dex: 2, con: 2, int: 0, wis: 1, cha: 4 },
        // Warlock Features table, levels 5 to 8: +3 (p71).
        proficiencyBonus: 3,
        // Level 1 (8) + 4 levels x fixed 5 (20) + 5 x Con 2 (10) = 38 (p70, p23).
        maxHitPoints: 38,
        hitPointDice: { d8: 5 },
        // Unarmored: 10 + Dex 2 = 12; Leather Armor: 11 + Dex 2 = 13 (p92).
        unarmoredArmorClass: 12,
        armorClass: 13,
        // Dex 2 + Alert (PB 3 via level 2 Lessons of the First Ones) = 5 (p22, p73, p87).
        initiative: 5,
        // Wis 1 + 3 = 4, Cha 4 + 3 = 7 (p70, p22).
        saveBonuses: { str: -1, dex: 2, con: 2, int: 0, wis: 4, cha: 7 },
        // Proficient (+3): Arcana 0+3=3, Deception 4+3=7, Insight 1+3=4, Religion 0+3=3.
        skillBonuses: {
          acrobatics: 2,
          "animal-handling": 1,
          arcana: 3,
          athletics: -1,
          deception: 7,
          history: 0,
          insight: 4,
          intimidation: 4,
          investigation: 0,
          medicine: 1,
          nature: 0,
          perception: 1,
          performance: 4,
          persuasion: 4,
          religion: 3,
          "sleight-of-hand": 2,
          stealth: 2,
          survival: 1,
        },
        passivePerception: 11,
        // Tiefling Infernal legacy: Fire resistance (p86).
        resistances: ["srd52:fire"],
        // Dex 2 + PB 3 = +5, 1d4+2 Piercing (p91).
        weaponAttacks: dagger(2, 3),
        subclasses: { "srd52:warlock": "srd52:fiend-patron" },
        // Eldritch Invocations column at level 5: 5 (p71).
        classColumns: { "srd52:warlock": { "eldritch-invocations": 5 } },
        invocations: INVOCATIONS.slice(0, 5),
        // Level 5 Pact Magic: 2 level-3 slots (p71).
        pactSlots: { count: 2, level: 3 },
        // Cha 4, PB 3: DC 8 + 4 + 3 = 15, attack 4 + 3 = +7; 3 cantrips, 6 prepared, max level 3 (p71, p106).
        spellcasting: [
          {
            class: "srd52:warlock",
            level: 5,
            ability: "cha",
            progression: "pact",
            ...spellNumbers(4, 3),
            cantripCount: 3,
            preparedCount: 6,
            maxSpellLevel: 3,
            cantripChange: "level-one",
            preparedChange: "level-one",
            cantrips: WARLOCK_CANTRIPS.slice(0, 3),
            prepared: PREPARED_SPELLS.slice(0, 6),
          },
        ],
        // Fiend Spells (L3 + L5: 6 spells, p76) + Tiefling Infernal (L1/L3/L5, p86) + Acolyte Magic Initiate, Cha DC 15 / +7.
        spells: [...fiendSpells(5, 4, 3), ...tieflingSpells(5, 4, 3), ...magicInitiate(4, 3)],
      },
    },
    {
      level: 20,
      entity: warlockAt(20),
      expected: {
        ...ALWAYS,
        // L4 Cha+1/Con+1 (18, 14), L8 Cha+2 (20), L12 Dex+2 (16), L16 Con+2 (16), L19 Boon of Fate Cha+1 (21, max 30).
        abilities: { str: 8, dex: 16, con: 16, int: 10, wis: 13, cha: 21 },
        abilityModifiers: { str: -1, dex: 3, con: 3, int: 0, wis: 1, cha: 5 },
        // Warlock Features table, levels 17 to 20: +6 (p71).
        proficiencyBonus: 6,
        // Level 1 (8) + 19 levels x fixed 5 (95) + 20 x Con 3 (60) = 163 (p70, p23).
        maxHitPoints: 163,
        hitPointDice: { d8: 20 },
        // Unarmored: 10 + Dex 3 = 13; Leather Armor: 11 + Dex 3 = 14 (p92).
        unarmoredArmorClass: 13,
        armorClass: 14,
        // Dex 3 + Alert (PB 6 via level 2 Lessons of the First Ones) = 9 (p22, p73, p87).
        initiative: 9,
        // Wis 1 + 6 = 7, Cha 5 + 6 = 11 (p70, p22).
        saveBonuses: { str: -1, dex: 3, con: 3, int: 0, wis: 7, cha: 11 },
        // Proficient (+6): Arcana 0+6=6, Deception 5+6=11, Insight 1+6=7, Religion 0+6=6.
        skillBonuses: {
          acrobatics: 3,
          "animal-handling": 1,
          arcana: 6,
          athletics: -1,
          deception: 11,
          history: 0,
          insight: 7,
          intimidation: 5,
          investigation: 0,
          medicine: 1,
          nature: 0,
          perception: 1,
          performance: 5,
          persuasion: 5,
          religion: 6,
          "sleight-of-hand": 3,
          stealth: 3,
          survival: 1,
        },
        passivePerception: 11,
        // Fiendish Resilience Cold (level 10, p76) and Tiefling Infernal Fire (p86).
        resistances: ["srd52:cold", "srd52:fire"],
        // Dex 3 + PB 6 = +9, 1d4+3 Piercing (p91).
        weaponAttacks: dagger(3, 6),
        subclasses: { "srd52:warlock": "srd52:fiend-patron" },
        // Eldritch Invocations column at level 20: 10 (p71).
        classColumns: { "srd52:warlock": { "eldritch-invocations": 10 } },
        invocations: INVOCATIONS,
        // Level 20 Pact Magic: 4 level-5 slots (p71).
        pactSlots: { count: 4, level: 5 },
        // Cha 5, PB 6: DC 8 + 5 + 6 = 19, attack 5 + 6 = +11; 4 cantrips, 15 prepared, max level 5 (p71, p106).
        spellcasting: [
          {
            class: "srd52:warlock",
            level: 20,
            ability: "cha",
            progression: "pact",
            ...spellNumbers(5, 6),
            cantripCount: 4,
            preparedCount: 15,
            maxSpellLevel: 5,
            cantripChange: "level-one",
            preparedChange: "level-one",
            cantrips: WARLOCK_CANTRIPS,
            prepared: PREPARED_SPELLS,
          },
        ],
        // Fiend Spells (10) + Mask of Many Faces (at-will) + Contact Patron (1/LR) + Mystic Arcanum L6-L9 (1/LR each) + Tiefling + Magic Initiate.
        spells: [
          ...fiendSpells(20, 5, 6),
          {
            ...spellMarks("disguise-self", "Disguise Self", 1),
            source: "srd52:mask-of-many-faces",
            ability: "cha",
            ...spellNumbers(5, 6),
            atWill: true,
          },
          {
            ...spellMarks("contact-other-plane", "Contact Other Plane", 5, false, true),
            source: "srd52:warlock",
            ability: "cha",
            ...spellNumbers(5, 6),
            ...oncePerLongRest,
          },
          { ...spellMarks("true-seeing", "True Seeing", 6), source: "srd52:warlock", ability: "cha", ...spellNumbers(5, 6), ...oncePerLongRest },
          { ...spellMarks("plane-shift", "Plane Shift", 7), source: "srd52:warlock", ability: "cha", ...spellNumbers(5, 6), ...oncePerLongRest },
          {
            ...spellMarks("dominate-monster", "Dominate Monster", 8, true),
            source: "srd52:warlock",
            ability: "cha",
            ...spellNumbers(5, 6),
            ...oncePerLongRest,
          },
          { ...spellMarks("foresight", "Foresight", 9), source: "srd52:warlock", ability: "cha", ...spellNumbers(5, 6), ...oncePerLongRest },
          ...tieflingSpells(20, 5, 6),
          ...magicInitiate(5, 6),
        ],
      },
    },
  ],
});
