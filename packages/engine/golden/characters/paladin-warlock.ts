// The golden Paladin and Warlock (ORC-234): a Tiefling Soldier Paladin 2 /
// Warlock 18 (Fiend Patron), checked at levels 3, 8, and 20. Multiclassing is
// SRD 5.2.1 p24 to p26, Paladin p53 to p55, Warlock p70 to p76, Tiefling p86,
// Soldier p83, feats p87 to p88, armor and weapons p89 to p92, spellcasting
// p104 to p106, and spell descriptions p107 to p175.
//
// The choices:
//   Standard Array (p21): Str 14, Dex 10, Con 13, Int 8, Wis 12, Cha 15.
//   Soldier (p83): Str +2, Con +1 -> Str 16, Con 14 (meets Str 13 & Cha 13); Savage Attacker; Athletics, Intimidation; Dice Set; Equipment B (50 GP).
//   Tiefling (p86): Medium, Speed 30, Darkvision 60, Infernal legacy (Fire resistance, Cha: Fire Bolt, Thaumaturgy, L3 Hellish Rebuke, L5 Darkness by total level).
//   First class Paladin (p53): Insight, Persuasion; Equipment A with Emblem (9 GP); Weapon Mastery Longsword & Javelin; Chain Mail, Shield.
//     L2: Fighting Style Feat -> Defense (+1 AC in armor, p54, p87); Paladin's Smite (Divine Smite).
//   Second class Warlock (p70): multiclass Light armor deduplicates with Paladin's armor training; no saves, skills, or starting equipment (p24).
//     Invocations (p71 to p74): L1 Pact of the Blade; L2 Agonizing Blast (Eldritch Blast), Lessons of the First Ones (Alert);
//       L5 Thirsting Blade, Repelling Blast (Eldritch Blast); L7 Mask of Many Faces; L9 Agonizing Blast (Chill Touch);
//       L12 Devouring Blade; L15 Eldritch Smite; L18 Witch Sight.
//     L3: Fiend Patron (Fiend Spells at 3, 5, 7, 9; L6 Dark One's Own Luck; L10 Fiendish Resilience: Cold; L14 Hurl Through Hell; p76).
//     L4 ASI: Cha +1, Con +1 (Cha 16, Con 15). L8 ASI: Cha +2 (Cha 18). L12 ASI: Cha +2 (Cha 20). L16 ASI: Con +1, Wis +1 (Con 16, Wis 13).
//     L9: Contact Patron (Contact Other Plane, 1/Long Rest). L11/13/15/17 Mystic Arcanum: True Seeing (6), Plane Shift (7), Dominate Monster (8), Foresight (9).
//   Languages (p20): Draconic, Dwarvish.

import type { StrictOption, StrictSelection } from "../../src/core/entity.ts";
import type { InvocationTaken } from "../../src/rules2024/built.ts";
import type { Entity2024 } from "../../src/rules2024/evaluate.ts";
import type { ClassSpell } from "../../src/rules2024/spellcasting.ts";
import { classLevels, plusOneAndOne, plusTwo, spellMarks, spellNumbers, spellOptions } from "../choices.ts";
import { defineGolden } from "../define.ts";

/** Paladin prepared spells at Paladin level 2 (3 level-1 spells, p53). */
const PALADIN_PREPARED: readonly ClassSpell[] = [
  spellMarks("heroism", "Heroism", 1, true),
  spellMarks("searing-smite", "Searing Smite", 1),
  spellMarks("bless", "Bless", 1, true),
];

/** Warlock cantrips: 2 at L1 to L3, 3 at L4 to L9, 4 at L10 to L20 (p71). */
const WARLOCK_CANTRIPS: readonly ClassSpell[] = [
  spellMarks("eldritch-blast", "Eldritch Blast", 0),
  spellMarks("chill-touch", "Chill Touch", 0),
  spellMarks("mage-hand", "Mage Hand", 0),
  spellMarks("minor-illusion", "Minor Illusion", 0),
];
const WARLOCK_CANTRIP_COUNT = [2, 2, 2, 3, 3, 3, 3, 3, 3, 4, 4, 4, 4, 4, 4, 4, 4, 4];

/** Warlock prepared spells (p71). None overlaps Divine Smite, Tiefling Infernal, Fiend Spells, Contact Patron, or Mystic Arcanum. */
const WARLOCK_PREPARED: readonly ClassSpell[] = [
  // L1 (2): Hex (p140, C), Charm Person (p115).
  spellMarks("hex", "Hex", 1, true),
  spellMarks("charm-person", "Charm Person", 1),
  // L2 to L6 (7): Comprehend Languages (p117, R), Misty Step (p150), Invisibility (p143, C), Counterspell (p120), Fly (p133, C).
  spellMarks("comprehend-languages", "Comprehend Languages", 1, false, true),
  spellMarks("misty-step", "Misty Step", 2),
  spellMarks("invisibility", "Invisibility", 2, true),
  spellMarks("counterspell", "Counterspell", 3),
  spellMarks("fly", "Fly", 3, true),
  // L7 to L18 (14): Dispel Magic (p124), Banishment (p112, C), Dimension Door (p123), Hold Monster (p140, C),
  // Scrying (p160, C), Hypnotic Pattern (p141, C), Mirror Image (p150).
  spellMarks("dispel-magic", "Dispel Magic", 3),
  spellMarks("banishment", "Banishment", 4, true),
  spellMarks("dimension-door", "Dimension Door", 4),
  spellMarks("hold-monster", "Hold Monster", 5, true),
  spellMarks("scrying", "Scrying", 5, true),
  spellMarks("hypnotic-pattern", "Hypnotic Pattern", 3, true),
  spellMarks("mirror-image", "Mirror Image", 2),
];
const WARLOCK_PREPARED_COUNT = [2, 3, 4, 5, 6, 7, 8, 9, 10, 10, 11, 11, 12, 12, 13, 13, 14, 14];

const invocationWithCantrip = (key: string, cantrip: string): StrictOption => ({
  key: `srd52:${key}`,
  selections: [{ key: "cantrip", option: { key: `srd52:${cantrip}` } }],
});

const lessonsOf = (feat: string): StrictOption => ({
  key: "srd52:lessons-of-the-first-ones",
  selections: [{ key: "lessons-of-the-first-ones", option: { key: `srd52:${feat}` } }],
});

const WARLOCK_CHOICES: Record<number, StrictSelection[]> = {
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
    { key: "ability-score-improvement", option: plusTwo("cha") },
  ],
  13: [{ key: "mystic-arcanum-level-7", option: { key: "srd52:plane-shift" } }],
  15: [
    { key: "eldritch-invocation", option: { key: "srd52:eldritch-smite" } },
    { key: "mystic-arcanum-level-8", option: { key: "srd52:dominate-monster" } },
  ],
  16: [{ key: "ability-score-improvement", option: plusOneAndOne("con", "wis") }],
  17: [{ key: "mystic-arcanum-level-9", option: { key: "srd52:foresight" } }],
  18: [{ key: "eldritch-invocation", option: { key: "srd52:witch-sight" } }],
};

function paladinWarlockAt(warlockLevel: number): Entity2024 {
  const fiendSelections: StrictSelection[] = warlockLevel >= 10 ? [{ key: "fiendish-resilience", option: { key: "cold" } }] : [];
  const warlockChoicesAt = (n: number): StrictSelection[] =>
    n === 3 ? [{ key: "subclass", option: { key: "srd52:fiend-patron", selections: fiendSelections } }] : (WARLOCK_CHOICES[n] ?? []);
  const paladinLevelChoices = classLevels(2, (n) =>
    n === 2
      ? [{ key: "fighting-style", option: { key: "fighting-style-feat", selections: [{ key: "fighting-style", option: { key: "srd52:defense" } }] } }]
      : [],
  );

  return {
    values: { name: "Kaelen" },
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
              { key: "levels", options: paladinLevelChoices },
              { key: "prepared-spells", options: spellOptions(PALADIN_PREPARED) },
            ],
          },
          {
            key: "srd52:warlock",
            selections: [
              { key: "levels", options: classLevels(warlockLevel, warlockChoicesAt) },
              { key: "cantrips", options: spellOptions(WARLOCK_CANTRIPS.slice(0, WARLOCK_CANTRIP_COUNT[warlockLevel - 1])) },
              { key: "prepared-spells", options: spellOptions(WARLOCK_PREPARED.slice(0, WARLOCK_PREPARED_COUNT[warlockLevel - 1])) },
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
      { key: "languages", options: [{ key: "srd52:draconic" }, { key: "srd52:dwarvish" }] },
      { key: "weapon-mastery", options: [{ key: "srd52:longsword" }, { key: "srd52:javelin" }] },
      { key: "armor", option: { key: "srd52:chain-mail" } },
      { key: "shield", option: { key: "srd52:shield" } },
      { key: "weapons", options: [{ key: "srd52:longsword" }, { key: "srd52:javelin" }] },
    ],
  };
}

/** Values identical at every checked level. */
const ALWAYS = {
  // Tiefling: Medium, Speed 30 feet, Darkvision 60 feet, Infernal legacy (p86).
  size: "medium",
  speed: 30,
  darkvision: 60,
  lineage: "infernal",
  classes: ["srd52:paladin", "srd52:warlock"],
  // Saving throws from the first class only: Wisdom and Charisma (p24, p53).
  savingThrowProficiencies: ["wis", "cha"],
  // Paladin (Insight, Persuasion) and Soldier (Athletics, Intimidation); Warlock multiclass adds no skills (p24, p53, p70, p83).
  skillProficiencies: ["insight", "persuasion", "athletics", "intimidation"],
  weaponProficiencies: ["simple", "martial"],
  // Paladin full armor training; Warlock multiclass Light armor deduplicates (p24, p53, p70).
  armorTraining: ["light", "medium", "heavy", "shield"],
  toolProficiencies: ["srd52:dice"],
  languages: ["srd52:common", "srd52:draconic", "srd52:dwarvish"],
  weaponMasteries: ["srd52:longsword", "srd52:javelin"],
  wornArmor: "srd52:chain-mail",
  wornArmorCategory: "heavy",
  shield: true,
  stealthDisadvantage: true,
  armorWithoutTraining: false,
  spellcastingBlocked: false,
  // Chain Mail 16 + Shield 2 + Defense 1 = 19 at all checked levels (Paladin 2, p92, p87).
  armorClass: 19,
  // Unarmored: 10 + Dex 0 = 10 (p177).
  unarmoredArmorClass: 10,
  // No universal Extra Attack (Paladin is level 2; Thirsting/Devouring Blade apply to the pact weapon only, p72, p74).
  attacksPerAction: 1,
  // Paladin 2 shared Spellcasting slots: ceil(2 / 2) = 1 -> [2, 0, ...]; Pact Magic slots stay separate (p25, p26, p53).
  spellSlots: [2, 0, 0, 0, 0, 0, 0, 0, 0],
  // Medium: Str 16 x 15 = 240; drag, lift or push: x 30 = 480 (p178).
  carryingCapacity: 240,
  dragLiftPush: 480,
  // Paladin A (9 GP) + Soldier B (50 GP) = 59 GP; Warlock multiclass grants no starting equipment (p24, p53, p83).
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

/** Tiefling Infernal legacy spells scaled by total character level (p86). */
const tieflingSpells = (totalLevel: number, cha: number, proficiency: number) => {
  const from = { source: "srd52:tiefling", ability: "cha" as const, ...spellNumbers(cha, proficiency) };
  return [
    { ...spellMarks("fire-bolt", "Fire Bolt", 0), ...from },
    { ...spellMarks("thaumaturgy", "Thaumaturgy", 0), ...from },
    ...(totalLevel >= 3 ? [{ ...spellMarks("hellish-rebuke", "Hellish Rebuke", 1), ...from, uses: ONE_LONG_REST }] : []),
    ...(totalLevel >= 5 ? [{ ...spellMarks("darkness", "Darkness", 2, true), ...from, uses: ONE_LONG_REST }] : []),
  ];
};

/** Fiend Spells unlocked at Warlock levels 3, 5, 7, and 9 (p76). */
const FIEND_SPELLS: readonly { minLevel: number; spell: ClassSpell }[] = [
  { minLevel: 3, spell: spellMarks("burning-hands", "Burning Hands", 1) },
  { minLevel: 3, spell: spellMarks("command", "Command", 1) },
  { minLevel: 3, spell: spellMarks("scorching-ray", "Scorching Ray", 2) },
  { minLevel: 3, spell: spellMarks("suggestion", "Suggestion", 2, true) },
  { minLevel: 5, spell: spellMarks("fireball", "Fireball", 3) },
  { minLevel: 5, spell: spellMarks("stinking-cloud", "Stinking Cloud", 3, true) },
  { minLevel: 7, spell: spellMarks("fire-shield", "Fire Shield", 4) },
  { minLevel: 7, spell: spellMarks("wall-of-fire", "Wall of Fire", 4, true) },
  { minLevel: 9, spell: spellMarks("geas", "Geas", 5) },
  { minLevel: 9, spell: spellMarks("insect-plague", "Insect Plague", 5, true) },
];

const fiendSpells = (warlockLevel: number, cha: number, proficiency: number) =>
  FIEND_SPELLS.filter((entry) => warlockLevel >= entry.minLevel).map(({ spell }) => ({
    ...spell,
    source: "srd52:fiend-patron",
    ability: "cha" as const,
    ...spellNumbers(cha, proficiency),
  }));

const INVOCATIONS: readonly InvocationTaken[] = [
  { key: "srd52:pact-of-the-blade", name: "Pact of the Blade" },
  { key: "srd52:agonizing-blast", name: "Agonizing Blast", cantrip: "srd52:eldritch-blast" },
  { key: "srd52:lessons-of-the-first-ones", name: "Lessons of the First Ones", feat: "srd52:alert" },
  { key: "srd52:thirsting-blade", name: "Thirsting Blade" },
  { key: "srd52:repelling-blast", name: "Repelling Blast", cantrip: "srd52:eldritch-blast" },
  { key: "srd52:mask-of-many-faces", name: "Mask of Many Faces" },
  { key: "srd52:agonizing-blast", name: "Agonizing Blast", cantrip: "srd52:chill-touch" },
  { key: "srd52:devouring-blade", name: "Devouring Blade" },
  { key: "srd52:eldritch-smite", name: "Eldritch Smite" },
  { key: "srd52:witch-sight", name: "Witch Sight" },
];

export const paladinWarlock = defineGolden({
  name: "Paladin and Warlock (Tiefling Soldier, Fiend Patron)",
  checks: [
    {
      level: 3,
      entity: paladinWarlockAt(1),
      expected: {
        ...ALWAYS,
        classLevels: { "srd52:paladin": 2, "srd52:warlock": 1 },
        totalLevel: 3,
        // Standard Array + Soldier (+2 Str, +1 Con): Str 16, Con 14, Cha 15 (p21, p83).
        abilities: { str: 16, dex: 10, con: 14, int: 8, wis: 12, cha: 15 },
        abilityModifiers: { str: 3, dex: 0, con: 2, int: -1, wis: 1, cha: 2 },
        // Total level 3: PB +2 (p23).
        proficiencyBonus: 2,
        // Paladin 2 (10 + 6 = 16) + Warlock 1 (fixed 5) + Con 2 x 3 (6) = 27 (p23, p24, p53, p70).
        maxHitPoints: 27,
        // Two d10 (Paladin 2) and one d8 (Warlock 1) (p24, p53, p70).
        hitPointDice: { d10: 2, d8: 1 },
        // Dex 0, no Alert before Warlock 2 (p22).
        initiative: 0,
        // Paladin saves only: Wis 1+2=3, Cha 2+2=4 (p24, p53).
        saveBonuses: { str: 3, dex: 0, con: 2, int: -1, wis: 3, cha: 4 },
        // 10 + Perception (Wis 1) = 11 (p22).
        passivePerception: 11,
        subclasses: {},
        // Tiefling Infernal legacy: Fire resistance (p86).
        resistances: ["srd52:fire"],
        invocations: INVOCATIONS.slice(0, 1),
        // Warlock 1 Pact Magic: 1 level-1 slot beside Paladin's 2 level-1 Spellcasting slots (p26, p71).
        pactSlots: { count: 1, level: 1 },
        spellcasting: [
          {
            class: "srd52:paladin",
            level: 2,
            ability: "cha",
            progression: "half",
            // 8 + Cha 2 + PB 2 = 12; Cha 2 + PB 2 = +4 (p106).
            ...spellNumbers(2, 2),
            // Paladin 2: 0 cantrips, 3 prepared, max level 1 (p53, p104).
            cantripCount: 0,
            preparedCount: 3,
            maxSpellLevel: 1,
            cantripChange: "level-one",
            preparedChange: "long-rest-one",
            cantrips: [],
            prepared: PALADIN_PREPARED,
          },
          {
            class: "srd52:warlock",
            level: 1,
            ability: "cha",
            progression: "pact",
            // 8 + Cha 2 + PB 2 = 12; Cha 2 + PB 2 = +4 (p106).
            ...spellNumbers(2, 2),
            // Warlock 1: 2 cantrips, 2 prepared, max level 1 (p71, p104).
            cantripCount: 2,
            preparedCount: 2,
            maxSpellLevel: 1,
            cantripChange: "level-one",
            preparedChange: "level-one",
            cantrips: WARLOCK_CANTRIPS.slice(0, 2),
            prepared: WARLOCK_PREPARED.slice(0, 2),
          },
        ],
        // Divine Smite (Paladin 2) + Tiefling Infernal at total level 3 (unlocks Hellish Rebuke, p86).
        spells: [
          { ...spellMarks("divine-smite", "Divine Smite", 1), source: "srd52:paladin", ability: "cha", ...spellNumbers(2, 2), uses: ONE_LONG_REST },
          ...tieflingSpells(3, 2, 2),
        ],
        // Str 3 + PB 2 = +5 (p91).
        weaponAttacks: weapons(5),
      },
    },
    {
      level: 8,
      entity: paladinWarlockAt(6),
      expected: {
        ...ALWAYS,
        classLevels: { "srd52:paladin": 2, "srd52:warlock": 6 },
        totalLevel: 8,
        // Warlock L4 ASI: Cha 15+1=16, Con 14+1=15 (p72, p87).
        abilities: { str: 16, dex: 10, con: 15, int: 8, wis: 12, cha: 16 },
        abilityModifiers: { str: 3, dex: 0, con: 2, int: -1, wis: 1, cha: 3 },
        // Total level 8: PB +3 (p23).
        proficiencyBonus: 3,
        // Paladin 2 (16) + Warlock 6 (5 x 6 = 30) + Con 2 x 8 (16) = 62 (p23, p24, p53, p70).
        maxHitPoints: 62,
        // Two d10 (Paladin 2) and six d8 (Warlock 6) (p24, p53, p70).
        hitPointDice: { d10: 2, d8: 6 },
        // Dex 0 + Alert PB 3 (from Warlock L2 Lessons of the First Ones) = 3 (p22, p87).
        initiative: 3,
        // Paladin saves only: Wis 1+3=4, Cha 3+3=6 (p24, p53).
        saveBonuses: { str: 3, dex: 0, con: 2, int: -1, wis: 4, cha: 6 },
        // 10 + Perception (Wis 1) = 11 (p22).
        passivePerception: 11,
        subclasses: { "srd52:warlock": "srd52:fiend-patron" },
        resistances: ["srd52:fire"],
        invocations: INVOCATIONS.slice(0, 5),
        // Warlock 6 Pact Magic: 2 level-3 slots beside Paladin's 2 level-1 Spellcasting slots (p26, p71).
        pactSlots: { count: 2, level: 3 },
        spellcasting: [
          {
            class: "srd52:paladin",
            level: 2,
            ability: "cha",
            progression: "half",
            // 8 + Cha 3 + PB 3 = 14; Cha 3 + PB 3 = +6 (p106).
            ...spellNumbers(3, 3),
            // Paladin 2: 0 cantrips, 3 prepared, max level 1 (p53, p104).
            cantripCount: 0,
            preparedCount: 3,
            maxSpellLevel: 1,
            cantripChange: "level-one",
            preparedChange: "long-rest-one",
            cantrips: [],
            prepared: PALADIN_PREPARED,
          },
          {
            class: "srd52:warlock",
            level: 6,
            ability: "cha",
            progression: "pact",
            // 8 + Cha 3 + PB 3 = 14; Cha 3 + PB 3 = +6 (p106).
            ...spellNumbers(3, 3),
            // Warlock 6: 3 cantrips, 7 prepared, max level 3 (p71, p104).
            cantripCount: 3,
            preparedCount: 7,
            maxSpellLevel: 3,
            cantripChange: "level-one",
            preparedChange: "level-one",
            cantrips: WARLOCK_CANTRIPS.slice(0, 3),
            prepared: WARLOCK_PREPARED.slice(0, 7),
          },
        ],
        // Divine Smite + Fiend Spells (L3+L5) + Tiefling Infernal at total level 8 (unlocks Darkness, p86).
        spells: [
          { ...spellMarks("divine-smite", "Divine Smite", 1), source: "srd52:paladin", ability: "cha", ...spellNumbers(3, 3), uses: ONE_LONG_REST },
          ...fiendSpells(6, 3, 3),
          ...tieflingSpells(8, 3, 3),
        ],
        // Str 3 + PB 3 = +6 (p91).
        weaponAttacks: weapons(6),
      },
    },
    {
      level: 20,
      entity: paladinWarlockAt(18),
      expected: {
        ...ALWAYS,
        classLevels: { "srd52:paladin": 2, "srd52:warlock": 18 },
        totalLevel: 20,
        // Warlock ASIs at L4 (+1 Cha/+1 Con), L8 (+2 Cha), L12 (+2 Cha), L16 (+1 Con/+1 Wis): Con 16, Wis 13, Cha 20 (p72, p87).
        abilities: { str: 16, dex: 10, con: 16, int: 8, wis: 13, cha: 20 },
        abilityModifiers: { str: 3, dex: 0, con: 3, int: -1, wis: 1, cha: 5 },
        // Total level 20: PB +6 (p23).
        proficiencyBonus: 6,
        // Paladin 2 (16) + Warlock 18 (5 x 18 = 90) + Con 3 x 20 (60) = 166 (p23, p24, p53, p70).
        maxHitPoints: 166,
        // Two d10 (Paladin 2) and eighteen d8 (Warlock 18) (p24, p53, p70).
        hitPointDice: { d10: 2, d8: 18 },
        // Dex 0 + Alert PB 6 = 6 (p22, p87).
        initiative: 6,
        // Paladin saves only: Wis 1+6=7, Cha 5+6=11 (p24, p53).
        saveBonuses: { str: 3, dex: 0, con: 3, int: -1, wis: 7, cha: 11 },
        // 10 + Perception (Wis 1) = 11 (p22).
        passivePerception: 11,
        subclasses: { "srd52:warlock": "srd52:fiend-patron" },
        // Fiendish Resilience Cold (Warlock 10, p76) and Tiefling Infernal Fire (p86).
        resistances: ["srd52:cold", "srd52:fire"],
        invocations: INVOCATIONS,
        // Warlock 18 Pact Magic: 4 level-5 slots beside Paladin's 2 level-1 Spellcasting slots (p26, p71).
        pactSlots: { count: 4, level: 5 },
        spellcasting: [
          {
            class: "srd52:paladin",
            level: 2,
            ability: "cha",
            progression: "half",
            // 8 + Cha 5 + PB 6 = 19; Cha 5 + PB 6 = +11 (p106).
            ...spellNumbers(5, 6),
            // Paladin 2: 0 cantrips, 3 prepared, max level 1 (p53, p104).
            cantripCount: 0,
            preparedCount: 3,
            maxSpellLevel: 1,
            cantripChange: "level-one",
            preparedChange: "long-rest-one",
            cantrips: [],
            prepared: PALADIN_PREPARED,
          },
          {
            class: "srd52:warlock",
            level: 18,
            ability: "cha",
            progression: "pact",
            // 8 + Cha 5 + PB 6 = 19; Cha 5 + PB 6 = +11 (p106).
            ...spellNumbers(5, 6),
            // Warlock 18: 4 cantrips, 14 prepared, max level 5 (p71, p104).
            cantripCount: 4,
            preparedCount: 14,
            maxSpellLevel: 5,
            cantripChange: "level-one",
            preparedChange: "level-one",
            cantrips: WARLOCK_CANTRIPS,
            prepared: WARLOCK_PREPARED,
          },
        ],
        // Divine Smite + Fiend Spells (10) + Mask of Many Faces (at-will) + Contact Patron (1/LR) + Mystic Arcanum L6 to L9 (1/LR) + Tiefling Infernal.
        spells: [
          { ...spellMarks("divine-smite", "Divine Smite", 1), source: "srd52:paladin", ability: "cha", ...spellNumbers(5, 6), uses: ONE_LONG_REST },
          ...fiendSpells(18, 5, 6),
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
            uses: ONE_LONG_REST,
          },
          { ...spellMarks("true-seeing", "True Seeing", 6), source: "srd52:warlock", ability: "cha", ...spellNumbers(5, 6), uses: ONE_LONG_REST },
          { ...spellMarks("plane-shift", "Plane Shift", 7), source: "srd52:warlock", ability: "cha", ...spellNumbers(5, 6), uses: ONE_LONG_REST },
          {
            ...spellMarks("dominate-monster", "Dominate Monster", 8, true),
            source: "srd52:warlock",
            ability: "cha",
            ...spellNumbers(5, 6),
            uses: ONE_LONG_REST,
          },
          { ...spellMarks("foresight", "Foresight", 9), source: "srd52:warlock", ability: "cha", ...spellNumbers(5, 6), uses: ONE_LONG_REST },
          ...tieflingSpells(20, 5, 6),
        ],
        // Str 3 + PB 6 = +9 (p91).
        weaponAttacks: weapons(9),
      },
    },
  ],
});
