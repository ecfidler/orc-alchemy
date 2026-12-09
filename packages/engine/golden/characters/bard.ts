// The golden Bard (ORC-233): a Halfling Acolyte Bard, College of Lore, at
// levels 1, 6 and 20. The Bard is SRD 5.2.1 p31 to p33, the College of Lore
// p34 to p35, the Halfling p85, the Acolyte p83, the feats p87 to p88, the
// armor and weapons p89 to p92, the spellcasting rules p104 to p106, the
// spell descriptions p107 to p175.
//
// The choices:
//   Standard Array (p21): Str 8, Dex 14, Con 12, Int 10, Wis 13, Cha 15.
//   Acolyte (p83): Cha +2, Wis +1, so Cha 17, Wis 14; Insight, Religion; Calligrapher's Supplies; equipment B (50 GP).
//   Magic Initiate (Cleric) of the Acolyte (p87): Charisma; Guidance and Sacred Flame; Bless.
//   Halfling (p85): Small, Speed 30, no Darkvision.
//   Bard skills: Performance, Persuasion, Deception. Musical instruments: Lute, Flute, Lyre.
//   Starting equipment A (p31): Leather Armor, 2 Daggers, Lute, Entertainer's Pack, 19 GP.
//   Languages: Halfling and Elvish (p20).
//   Bard cantrips: Vicious Mockery, Minor Illusion; Mage Hand at 4; Prestidigitation at 10 (p31).
//   Prepared spells: first n of PREPARED, matching the Prepared Spells column (p31). From level 10, Magical Secrets
//   (p33) opens Cleric, Druid, and Wizard lists (Wall of Force at 10, Wish at 18).
//   Level 2: Expertise in Performance and Persuasion; Jack of All Trades (+floor(PB/2) to non-proficient skills, p32).
//   Level 3: College of Lore, Bonus Proficiencies in Arcana, History, and Stealth (p35).
//   Level 4, Ability Score Improvement: Cha +2 (Cha 19).
//   Level 5: Font of Inspiration (Bardic Inspiration recovers on Short or Long Rest, p32).
//   Level 6, Magical Discoveries (p35): Counterspell and Revivify, always prepared.
//   Level 8, Ability Score Improvement: Cha +1, Int +1 (Cha 20, Int 11).
//   Level 9: Expertise in Arcana and Deception (p32).
//   Level 12, Ability Score Improvement: Dex +2 (Dex 16).
//   Level 16, Ability Score Improvement: Con +2 (Con 14).
//   Level 19, Epic Boon (p33): Boon of Spell Recall, Cha +1 (Cha 21; max 30).
//   Level 20, Words of Creation (p33): Power Word Heal and Power Word Kill always prepared.
//
// Hit Points (p31, p23): 8 at level 1, then the fixed 5 for each level,
// + the current Con modifier for each level.

import type { StrictOption, StrictSelection } from "../../src/core/entity.ts";
import type { Entity2024 } from "../../src/rules2024/evaluate.ts";
import type { ClassSpell } from "../../src/rules2024/spellcasting.ts";
import { classLevels, plusOneAndOne, plusTwo } from "../choices.ts";
import { defineGolden } from "../define.ts";

/** A spell with its marks from its description (p107 to p175): its level, Concentration, and Ritual. */
const marks = (key: string, name: string, level: number, concentration = false, ritual = false): ClassSpell => ({
  spell: `srd52:${key}`,
  name,
  level,
  ritual,
  concentration,
});

/** The Bard cantrips in the order learned: 2 at level 1, 3 at 4, 4 at 10 (p31). */
const BARD_CANTRIPS: readonly ClassSpell[] = [
  // Vicious Mockery (p171), Minor Illusion (p149), Mage Hand (p145), Prestidigitation (p154).
  marks("vicious-mockery", "Vicious Mockery", 0),
  marks("minor-illusion", "Minor Illusion", 0),
  marks("mage-hand", "Mage Hand", 0),
  marks("prestidigitation", "Prestidigitation", 0),
];

/**
 * The prepared spells in the order learned: the first n are the list at a
 * level with n prepared spells, and each spell has a level for which the Bard
 * has slots at that level (p31). Indices 0 to 13 are Bard spells; index 14
 * (Wall of Force, level 10) and index 19 (Wish, level 18) use Magical Secrets
 * from the Wizard spell list (p33).
 */
const PREPARED_SPELLS: readonly ClassSpell[] = [
  // Level 1 (4): Charm Person (p115), Dissonant Whispers (p124), Healing Word (p139), Faerie Fire (p129, C).
  marks("charm-person", "Charm Person", 1),
  marks("dissonant-whispers", "Dissonant Whispers", 1),
  marks("healing-word", "Healing Word", 1),
  marks("faerie-fire", "Faerie Fire", 1, true),
  // Level 2 (+1): Thunderwave (p169).
  marks("thunderwave", "Thunderwave", 1),
  // Level 3 (+1): Invisibility (p143, C). Level 4 (+1): Shatter (p161).
  marks("invisibility", "Invisibility", 2, true),
  marks("shatter", "Shatter", 2),
  // Level 5 (+2): Hypnotic Pattern (p141, C), Dispel Magic (p124). Level 6 (+1): Plant Growth (p153).
  marks("hypnotic-pattern", "Hypnotic Pattern", 3, true),
  marks("dispel-magic", "Dispel Magic", 3),
  marks("plant-growth", "Plant Growth", 3),
  // Level 7 (+1): Dimension Door (p123). Level 8 (+1): Polymorph (p153, C).
  marks("dimension-door", "Dimension Door", 4),
  marks("polymorph", "Polymorph", 4, true),
  // Level 9 (+2): Hold Monster (p140, C), Greater Restoration (p137).
  marks("hold-monster", "Hold Monster", 5, true),
  marks("greater-restoration", "Greater Restoration", 5),
  // Level 10 (+1, Magical Secrets, Wizard): Wall of Force (p172, C).
  marks("wall-of-force", "Wall of Force", 5, true),
  // Level 11 (+1): Mass Suggestion (p148). Level 13 (+1): Forcecage (p134, C). Level 15 (+1): Mind Blank (p149).
  marks("mass-suggestion", "Mass Suggestion", 6),
  marks("forcecage", "Forcecage", 7, true),
  marks("mind-blank", "Mind Blank", 8),
  // Level 17 (+1): Foresight (p134). Level 18 (+1, Magical Secrets, Wizard): Wish (p175).
  marks("foresight", "Foresight", 9),
  marks("wish", "Wish", 9),
  // Level 19 (+1): True Polymorph (p170, C). Level 20 (+1): Teleport (p168).
  marks("true-polymorph", "True Polymorph", 9, true),
  marks("teleport", "Teleport", 7),
];

/** The Cantrips and Prepared Spells columns of the Bard Features table (p31). */
const CANTRIP_COUNT = [2, 2, 2, 3, 3, 3, 3, 3, 3, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4];
const PREPARED_COUNT = [4, 5, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 17, 18, 18, 19, 20, 21, 22];

const spellOptions = (spells: readonly ClassSpell[]): StrictOption[] => spells.map((spell) => ({ key: spell.spell }));
const keyOptions = (keys: readonly string[]): StrictOption[] => keys.map((key) => ({ key: `srd52:${key}` }));

/** The choices at each Bard level that has one, aside from the level 3 subclass which carries level 6 Magical Discoveries. */
const LEVEL_CHOICES: Record<number, StrictSelection[]> = {
  2: [{ key: "expertise", options: [{ key: "performance" }, { key: "persuasion" }] }],
  4: [{ key: "ability-score-improvement", option: plusTwo("cha") }],
  8: [{ key: "ability-score-improvement", option: plusOneAndOne("cha", "int") }],
  9: [{ key: "expertise", options: [{ key: "arcana" }, { key: "deception" }] }],
  12: [{ key: "ability-score-improvement", option: plusTwo("dex") }],
  16: [{ key: "ability-score-improvement", option: plusTwo("con") }],
  19: [{ key: "epic-boon", option: { key: "srd52:boon-of-spell-recall", selections: [{ key: "ability", option: { key: "cha" } }] } }],
};

export interface BardOptions {
  /** Overrides the two Magical Discoveries spells at level 6+ (default: Counterspell and Revivify). */
  discoveries?: readonly string[];
  /** Overrides the prepared spell keys (without pack prefix). */
  prepared?: readonly string[];
}

/** The golden Bard at `level`. */
export function bardAt(level: number, { discoveries = ["counterspell", "revivify"], prepared }: BardOptions = {}): Entity2024 {
  const subclassSelections: StrictSelection[] = [
    { key: "bonus-proficiencies", options: [{ key: "arcana" }, { key: "history" }, { key: "stealth" }] },
    ...(level >= 6 ? [{ key: "magical-discoveries", options: keyOptions(discoveries) }] : []),
  ];
  const choicesAt = (n: number): StrictSelection[] =>
    n === 3 ? [{ key: "subclass", option: { key: "srd52:college-of-lore", selections: subclassSelections } }] : (LEVEL_CHOICES[n] ?? []);
  const preparedOptions = prepared ? keyOptions(prepared) : spellOptions(PREPARED_SPELLS.slice(0, PREPARED_COUNT[level - 1]));

  return {
    values: { name: "Pip" },
    selections: [
      { key: "ability-scores", option: { key: "standard-array", value: { str: 8, dex: 14, con: 12, int: 10, wis: 13, cha: 15 } } },
      {
        key: "class",
        options: [
          {
            key: "srd52:bard",
            selections: [
              { key: "skill-proficiencies", options: [{ key: "performance" }, { key: "persuasion" }, { key: "deception" }] },
              { key: "tool-proficiencies", options: [{ key: "srd52:lute" }, { key: "srd52:flute" }, { key: "srd52:lyre" }] },
              { key: "starting-equipment", option: { key: "a", selections: [{ key: "musical-instrument", option: { key: "srd52:lute" } }] } },
              { key: "levels", options: classLevels(level, choicesAt) },
              { key: "cantrips", options: spellOptions(BARD_CANTRIPS.slice(0, CANTRIP_COUNT[level - 1])) },
              { key: "prepared-spells", options: preparedOptions },
            ],
          },
        ],
      },
      { key: "species", option: { key: "srd52:halfling" } },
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
      { key: "languages", options: [{ key: "srd52:halfling" }, { key: "srd52:elvish" }] },
      { key: "armor", option: { key: "srd52:leather-armor" } },
      { key: "weapons", options: [{ key: "srd52:dagger" }] },
    ],
  };
}

/** The values that are the same at each checked level. */
const ALWAYS = {
  // The Halfling: Small, Speed 30 feet, no Darkvision, no lineage (p85).
  size: "small",
  speed: 30,
  darkvision: 0,
  lineage: null,
  // Simple weapons and Light armor (p31).
  weaponProficiencies: ["simple"],
  armorTraining: ["light"],
  // Bard: 3 Musical Instruments (Lute, Flute, Lyre). Acolyte: Calligrapher's Supplies (p31, p83).
  toolProficiencies: ["srd52:lute", "srd52:flute", "srd52:lyre", "srd52:calligraphers-supplies"],
  // Common and the two Standard Languages of the choice (p20).
  languages: ["srd52:common", "srd52:halfling", "srd52:elvish"],
  // Leather Armor of Bard starting equipment A; no Shield, no Stealth Disadvantage (p31, p92).
  wornArmor: "srd52:leather-armor",
  wornArmorCategory: "light",
  shield: false,
  stealthDisadvantage: false,
  // Saving throws: Dexterity and Charisma (p31).
  savingThrowProficiencies: ["dex", "cha"],
  // The Bard has no Extra Attack (p31).
  attacksPerAction: 1,
  // Small/Medium: Str 8 x 15 = 120; drag, lift or push: x 30 = 240 (p178).
  carryingCapacity: 120,
  dragLiftPush: 240,
  // Bard starting equipment A: 19 GP. Acolyte B: 50 GP (p31, p83). 19 + 50 = 69.
  gold: 69,
} as const;

/** The Dagger: Simple Melee, 1d4 Piercing, Finesse (Dex), Light, Thrown (20/60); no Weapon Mastery (p91, p31). */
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

/** Spell save DC 8 + Cha + PB, spell attack Cha + PB (p106, p23). */
const numbers = (cha: number, proficiency: number) => ({ saveDc: 8 + cha + proficiency, attackBonus: cha + proficiency });

const longRest = [{ on: "long-rest", amount: "all" }] as const;

/** Acolyte Magic Initiate (Cleric) with Charisma: Guidance (p138, C), Sacred Flame (p159), Bless (p113, C, 1/Long Rest) (p87). */
const magicInitiate = (cha: number, proficiency: number) => {
  const from = { source: "srd52:magic-initiate", list: "srd52:cleric", ability: "cha" as const, ...numbers(cha, proficiency) };
  return [
    { ...marks("guidance", "Guidance", 0, true), ...from },
    { ...marks("sacred-flame", "Sacred Flame", 0), ...from },
    { ...marks("bless", "Bless", 1, true), ...from, uses: { amount: 1, recover: longRest } },
  ];
};

/** College of Lore Magical Discoveries (level 6, p35): Counterspell (p120) and Revivify (p159), always prepared with Charisma. */
const magicalDiscoveries = (cha: number, proficiency: number) =>
  [marks("counterspell", "Counterspell", 3), marks("revivify", "Revivify", 3)].map((spell) => ({
    ...spell,
    source: "srd52:college-of-lore",
    ability: "cha" as const,
    ...numbers(cha, proficiency),
  }));

/** Words of Creation (level 20, p33): Power Word Heal (p154) and Power Word Kill (p154), always prepared with Charisma. */
const wordsOfCreation = (cha: number, proficiency: number) =>
  [marks("power-word-heal", "Power Word Heal", 9), marks("power-word-kill", "Power Word Kill", 9)].map((spell) => ({
    ...spell,
    source: "srd52:bard",
    ability: "cha" as const,
    ...numbers(cha, proficiency),
  }));

export const bard = defineGolden({
  name: "Bard (Halfling Acolyte, College of Lore)",
  checks: [
    {
      level: 1,
      entity: bardAt(1),
      expected: {
        ...ALWAYS,
        // Cha 15 + 2 = 17, Wis 13 + 1 = 14 (p83).
        abilities: { str: 8, dex: 14, con: 12, int: 10, wis: 14, cha: 17 },
        // (score - 10) / 2, rounded down (p6).
        abilityModifiers: { str: -1, dex: 2, con: 1, int: 0, wis: 2, cha: 3 },
        // Bard Features table, levels 1 to 4: +2 (p31).
        proficiencyBonus: 2,
        // Level 1: d8 max 8 + Con 1 = 9 (p31, p23).
        maxHitPoints: 9,
        // One d8 Hit Point Die for each Bard level: 1 (p31).
        hitPointDice: { d8: 1 },
        // Leather Armor 11 + Dex 2 = 13 (p92).
        armorClass: 13,
        // Dex 14: +2 (p22).
        initiative: 2,
        // Dex 2 + 2 = 4, Cha 3 + 2 = 5; the others are the modifier (p31, p22).
        saveBonuses: { str: -1, dex: 4, con: 1, int: 0, wis: 2, cha: 5 },
        // Bard: Performance, Persuasion, Deception. Acolyte: Insight, Religion (p31, p83).
        skillProficiencies: ["performance", "persuasion", "deception", "insight", "religion"],
        expertise: [],
        // Proficient (+2): Deception 3+2=5, Insight 2+2=4, Performance 3+2=5, Persuasion 3+2=5, Religion 0+2=2.
        // No Jack of All Trades until level 2; other skills equal their ability modifier (p14, p22).
        skillBonuses: {
          acrobatics: 2,
          "animal-handling": 2,
          arcana: 0,
          athletics: -1,
          deception: 5,
          history: 0,
          insight: 4,
          intimidation: 3,
          investigation: 0,
          medicine: 2,
          nature: 0,
          perception: 2,
          performance: 5,
          persuasion: 5,
          religion: 2,
          "sleight-of-hand": 2,
          stealth: 2,
          survival: 2,
        },
        // 10 + Perception 2 = 12 (p188).
        passivePerception: 12,
        // Dex 2 + PB 2 = +4, 1d4+2 Piercing (p91).
        weaponAttacks: dagger(2, 2),
        // Bardic Die column at level 1: d6 (p31).
        classColumns: { "srd52:bard": { "bardic-inspiration-die": 6 } },
        // Level 1 full caster: 2 level-1 slots (p31).
        spellSlots: [2, 0, 0, 0, 0, 0, 0, 0, 0],
        pactSlots: null,
        // Cha 3, PB 2: DC 8 + 3 + 2 = 13, attack 3 + 2 = +5; 2 cantrips, 4 prepared (p31, p106).
        spellcasting: [
          {
            class: "srd52:bard",
            level: 1,
            ability: "cha",
            progression: "full",
            ...numbers(3, 2),
            cantripCount: 2,
            preparedCount: 4,
            maxSpellLevel: 1,
            cantripChange: "level-one",
            preparedChange: "level-one",
            cantrips: BARD_CANTRIPS.slice(0, 2),
            prepared: PREPARED_SPELLS.slice(0, 4),
          },
        ],
        // Acolyte Magic Initiate (Cleric), Cha DC 13 / +5 (p83, p87).
        spells: magicInitiate(3, 2),
      },
    },
    {
      level: 6,
      entity: bardAt(6),
      expected: {
        ...ALWAYS,
        // Level 4 ASI: Cha 17 + 2 = 19 (p32, p87).
        abilities: { str: 8, dex: 14, con: 12, int: 10, wis: 14, cha: 19 },
        abilityModifiers: { str: -1, dex: 2, con: 1, int: 0, wis: 2, cha: 4 },
        // Bard Features table, levels 5 to 8: +3 (p31).
        proficiencyBonus: 3,
        // Level 1 (8) + 5 levels x fixed 5 (25) + 6 x Con 1 (6) = 39 (p31, p23).
        maxHitPoints: 39,
        hitPointDice: { d8: 6 },
        // Leather Armor 11 + Dex 2 = 13 (p92).
        armorClass: 13,
        // Dex 14: +2; Jack of All Trades applies only to skill checks in 2024 rules (p32).
        initiative: 2,
        // Dex 2 + 3 = 5, Cha 4 + 3 = 7 (p31, p22).
        saveBonuses: { str: -1, dex: 5, con: 1, int: 0, wis: 2, cha: 7 },
        // Bard (3), College of Lore Bonus Proficiencies (Arcana, History, Stealth, p35), Acolyte (Insight, Religion).
        skillProficiencies: ["performance", "persuasion", "deception", "arcana", "history", "stealth", "insight", "religion"],
        // Level 2 Expertise: Performance and Persuasion (p32).
        expertise: ["performance", "persuasion"],
        // PB 3: Expertise (+6) Performance 4+6=10, Persuasion 4+6=10.
        // Proficient (+3): Arcana 0+3=3, Deception 4+3=7, History 0+3=3, Insight 2+3=5, Religion 0+3=3, Stealth 2+3=5.
        // Jack of All Trades (+floor(3/2) = +1) on the 10 non-proficient skills (p32).
        skillBonuses: {
          acrobatics: 3,
          "animal-handling": 3,
          arcana: 3,
          athletics: 0,
          deception: 7,
          history: 3,
          insight: 5,
          intimidation: 5,
          investigation: 1,
          medicine: 3,
          nature: 1,
          perception: 3,
          performance: 10,
          persuasion: 10,
          religion: 3,
          "sleight-of-hand": 3,
          stealth: 5,
          survival: 3,
        },
        // 10 + Perception 3 (Wis 2 + Jack of All Trades 1) = 13 (p32, p188).
        passivePerception: 13,
        // Dex 2 + PB 3 = +5, 1d4+2 Piercing (p91).
        weaponAttacks: dagger(2, 3),
        subclasses: { "srd52:bard": "srd52:college-of-lore" },
        // Bardic Die column at levels 5 to 9: d8 (p31).
        classColumns: { "srd52:bard": { "bardic-inspiration-die": 8 } },
        // Level 6 full caster: 4/3/3 slots (p31).
        spellSlots: [4, 3, 3, 0, 0, 0, 0, 0, 0],
        pactSlots: null,
        // Cha 4, PB 3: DC 8 + 4 + 3 = 15, attack 4 + 3 = +7; 3 cantrips, 10 prepared, max level 3 (p31, p106).
        spellcasting: [
          {
            class: "srd52:bard",
            level: 6,
            ability: "cha",
            progression: "full",
            ...numbers(4, 3),
            cantripCount: 3,
            preparedCount: 10,
            maxSpellLevel: 3,
            cantripChange: "level-one",
            preparedChange: "level-one",
            cantrips: BARD_CANTRIPS.slice(0, 3),
            prepared: PREPARED_SPELLS.slice(0, 10),
          },
        ],
        // Magical Discoveries (Counterspell, Revivify, p35) + Acolyte Magic Initiate (Cleric), Cha DC 15 / +7.
        spells: [...magicalDiscoveries(4, 3), ...magicInitiate(4, 3)],
      },
    },
    {
      level: 20,
      entity: bardAt(20),
      expected: {
        ...ALWAYS,
        // L4 Cha +2 (19), L8 Cha +1 / Int +1 (20, 11), L12 Dex +2 (16), L16 Con +2 (14), L19 Boon of Spell Recall Cha +1 (21, max 30).
        abilities: { str: 8, dex: 16, con: 14, int: 11, wis: 14, cha: 21 },
        abilityModifiers: { str: -1, dex: 3, con: 2, int: 0, wis: 2, cha: 5 },
        // Bard Features table, levels 17 to 20: +6 (p31).
        proficiencyBonus: 6,
        // Level 1 (8) + 19 levels x fixed 5 (95) + 20 x Con 2 (40) = 143 (p31, p23).
        maxHitPoints: 143,
        hitPointDice: { d8: 20 },
        // Leather Armor 11 + Dex 3 = 14 (p92).
        armorClass: 14,
        // Dex 16: +3; Jack of All Trades does not add to Initiative (p32).
        initiative: 3,
        // Dex 3 + 6 = 9, Cha 5 + 6 = 11 (p31, p22).
        saveBonuses: { str: -1, dex: 9, con: 2, int: 0, wis: 2, cha: 11 },
        skillProficiencies: ["performance", "persuasion", "deception", "arcana", "history", "stealth", "insight", "religion"],
        // Level 2 (Performance, Persuasion) and Level 9 (Arcana, Deception) Expertise (p32).
        expertise: ["performance", "persuasion", "arcana", "deception"],
        // PB 6: Expertise (+12) Arcana 0+12=12, Deception 5+12=17, Performance 5+12=17, Persuasion 5+12=17.
        // Proficient (+6): History 0+6=6, Insight 2+6=8, Religion 0+6=6, Stealth 3+6=9.
        // Jack of All Trades (+floor(6/2) = +3) on the 10 non-proficient skills (p32).
        skillBonuses: {
          acrobatics: 6,
          "animal-handling": 5,
          arcana: 12,
          athletics: 2,
          deception: 17,
          history: 6,
          insight: 8,
          intimidation: 8,
          investigation: 3,
          medicine: 5,
          nature: 3,
          perception: 5,
          performance: 17,
          persuasion: 17,
          religion: 6,
          "sleight-of-hand": 6,
          stealth: 9,
          survival: 5,
        },
        // 10 + Perception 5 (Wis 2 + Jack of All Trades 3) = 15 (p32, p188).
        passivePerception: 15,
        // Dex 3 + PB 6 = +9, 1d4+3 Piercing (p91).
        weaponAttacks: dagger(3, 6),
        subclasses: { "srd52:bard": "srd52:college-of-lore" },
        // Bardic Die column at levels 15 to 20: d12 (p31).
        classColumns: { "srd52:bard": { "bardic-inspiration-die": 12 } },
        // Level 20 full caster: 4/3/3/3/3/2/2/1/1 slots (p31).
        spellSlots: [4, 3, 3, 3, 3, 2, 2, 1, 1],
        pactSlots: null,
        // Cha 5, PB 6: DC 8 + 5 + 6 = 19, attack 5 + 6 = +11; 4 cantrips, 22 prepared, max level 9 (p31, p106).
        spellcasting: [
          {
            class: "srd52:bard",
            level: 20,
            ability: "cha",
            progression: "full",
            ...numbers(5, 6),
            cantripCount: 4,
            preparedCount: 22,
            maxSpellLevel: 9,
            cantripChange: "level-one",
            preparedChange: "level-one",
            cantrips: BARD_CANTRIPS,
            prepared: PREPARED_SPELLS,
          },
        ],
        // Magical Discoveries (p35) + Words of Creation (Power Word Heal, Power Word Kill, p33) + Acolyte Magic Initiate (Cleric).
        spells: [...magicalDiscoveries(5, 6), ...wordsOfCreation(5, 6), ...magicInitiate(5, 6)],
      },
    },
  ],
});
