// The golden Sorcerer (ORC-255): a Dragonborn Acolyte Sorcerer, Draconic
// Sorcery, at levels 1, 6 and 20. The Sorcerer is SRD 5.2.1 p65 to p67,
// Draconic Sorcery p68 to p69, the Dragonborn p84, the Acolyte p83, the
// feats p87 to p88, the weapons p89 to p91, the spellcasting rules p104 to
// p106, the spell descriptions p107 to p175.
//
// The choices:
//   Standard Array (p21): Str 8, Dex 14, Con 13, Int 10, Wis 12, Cha 15.
//   Acolyte (p83): Cha +2, Wis +1, so Cha 17, Wis 13; Insight, Religion; Calligrapher's Supplies; equipment B (50 GP).
//   Magic Initiate (Cleric) of the Acolyte (p87): Charisma; Guidance and Sacred Flame; Bless.
//   Dragonborn (p84): Medium, Speed 30, Darkvision 60, Gold Dragon (Fire resistance, Dex-save Fire Breath Weapon).
//   Sorcerer skills: Arcana, Persuasion.
//   Starting equipment A (p65): Spear, 2 Daggers, Crystal, Dungeoneer's Pack, 28 GP.
//   Languages: Draconic and Elvish (p20).
//   Sorcerer cantrips: Fire Bolt, Light, Prestidigitation, Sorcerous Burst; Ray of Frost at 4; Mage Hand at 10 (p65).
//   Prepared spells: first n of PREPARED_SPELLS, matching the Prepared Spells column (p65).
//   Metamagic (p66 to p67): Quickened Spell and Subtle Spell at 2; Twinned Spell and Heightened Spell at 10; Careful Spell and Transmuted Spell at 17.
//   Level 3: Draconic Sorcery (Draconic Resilience +1 HP/Sorcerer level and AC 10 + Dex + Cha; Draconic Spells at 3, 5, 7, 9; p68).
//   Level 4, Ability Score Improvement: Cha +2 (Cha 19).
//   Level 6, Elemental Affinity (p68): Cold resistance.
//   Level 8, Ability Score Improvement: Cha +1, Con +1 (Cha 20, Con 14).
//   Level 12, Ability Score Improvement: Dex +2 (Dex 16).
//   Level 16, Ability Score Improvement: Con +2 (Con 16).
//   Level 19, Epic Boon (p66): Boon of Dimensional Travel, Cha +1 (Cha 21; max 30).
//
// Hit Points (p65, p23, p68): 6 at level 1, then the fixed 4 for each level,
// + the current Con modifier for each level, + Draconic Resilience (+1 per Sorcerer level from level 3).

import type { StrictOption, StrictSelection } from "../../src/core/entity.ts";
import type { Entity2024 } from "../../src/rules2024/evaluate.ts";
import type { ClassSpell } from "../../src/rules2024/spellcasting.ts";
import { classLevels, plusOneAndOne, plusTwo, spellMarks, spellNumbers } from "../choices.ts";
import { defineGolden } from "../define.ts";

/** The Sorcerer cantrips in the order learned: 4 at level 1, 5 at 4, 6 at 10 (p65). */
const SORCERER_CANTRIPS: readonly ClassSpell[] = [
  // Fire Bolt (p132), Light (p144), Prestidigitation (p154), Sorcerous Burst (p163), Ray of Frost (p157), Mage Hand (p145).
  spellMarks("fire-bolt", "Fire Bolt", 0),
  spellMarks("light", "Light", 0),
  spellMarks("prestidigitation", "Prestidigitation", 0),
  spellMarks("sorcerous-burst", "Sorcerous Burst", 0),
  spellMarks("ray-of-frost", "Ray of Frost", 0),
  spellMarks("mage-hand", "Mage Hand", 0),
];

/**
 * The prepared spells in the order learned: the first n are the list at a
 * level with n prepared spells, and each spell has a level for which the
 * Sorcerer has slots at that level (p65). None overlaps Draconic Spells or
 * Acolyte Magic Initiate (Bless).
 */
const PREPARED_SPELLS: readonly ClassSpell[] = [
  // Level 1 (2): Burning Hands (p114), Detect Magic (p123, C, R).
  spellMarks("burning-hands", "Burning Hands", 1),
  spellMarks("detect-magic", "Detect Magic", 1, true, true),
  // Level 2 (+2): Magic Missile (p146), Shield (p161).
  spellMarks("magic-missile", "Magic Missile", 1),
  spellMarks("shield", "Shield", 1),
  // Level 3 (+2): Misty Step (p150), Web (p174, C). Level 4 (+1): Scorching Ray (p159).
  spellMarks("misty-step", "Misty Step", 2),
  spellMarks("web", "Web", 2, true),
  spellMarks("scorching-ray", "Scorching Ray", 2),
  // Level 5 (+2): Counterspell (p120), Fireball (p131). Level 6 (+1): Haste (p139, C).
  spellMarks("counterspell", "Counterspell", 3),
  spellMarks("fireball", "Fireball", 3),
  spellMarks("haste", "Haste", 3, true),
  // Level 7 (+1): Dimension Door (p123). Level 8 (+1): Polymorph (p153, C).
  spellMarks("dimension-door", "Dimension Door", 4),
  spellMarks("polymorph", "Polymorph", 4, true),
  // Level 9 (+2): Cone of Cold (p117), Hold Monster (p140, C). Level 10 (+1): Wall of Stone (p173, C).
  spellMarks("cone-of-cold", "Cone of Cold", 5),
  spellMarks("hold-monster", "Hold Monster", 5, true),
  spellMarks("wall-of-stone", "Wall of Stone", 5, true),
  // Level 11 (+1): Chain Lightning (p114). Level 13 (+1): Teleport (p168). Level 15 (+1): Sunburst (p167).
  spellMarks("chain-lightning", "Chain Lightning", 6),
  spellMarks("teleport", "Teleport", 7),
  spellMarks("sunburst", "Sunburst", 8),
  // Level 17 (+1): Wish (p175). Level 18 (+1): Meteor Swarm (p149). Level 19 (+1): Disintegrate (p124). Level 20 (+1): Time Stop (p169).
  spellMarks("wish", "Wish", 9),
  spellMarks("meteor-swarm", "Meteor Swarm", 9),
  spellMarks("disintegrate", "Disintegrate", 6),
  spellMarks("time-stop", "Time Stop", 9),
];

/** The Cantrips and Prepared Spells columns of the Sorcerer Features table (p65). */
const CANTRIP_COUNT = [4, 4, 4, 5, 5, 5, 5, 5, 5, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6];
const PREPARED_COUNT = [2, 4, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 17, 18, 18, 19, 20, 21, 22];

/** The Metamagic options in the order learned: 2 at level 2, 4 at 10, 6 at 17 (p66 to p67). */
const METAMAGIC = ["quickened-spell", "subtle-spell", "twinned-spell", "heightened-spell", "careful-spell", "transmuted-spell"] as const;

const metamagicCount = (level: number) => (level >= 17 ? 6 : level >= 10 ? 4 : level >= 2 ? 2 : 0);

const spellOptions = (spells: readonly ClassSpell[]): StrictOption[] => spells.map((spell) => ({ key: spell.spell }));
const keyOptions = (keys: readonly string[]): StrictOption[] => keys.map((key) => ({ key: `srd52:${key}` }));

/** The choices at each Sorcerer level that has one, aside from the level 3 subclass which carries level 6 Elemental Affinity. */
const LEVEL_CHOICES: Record<number, StrictSelection[]> = {
  4: [{ key: "ability-score-improvement", option: plusTwo("cha") }],
  8: [{ key: "ability-score-improvement", option: plusOneAndOne("cha", "con") }],
  12: [{ key: "ability-score-improvement", option: plusTwo("dex") }],
  16: [{ key: "ability-score-improvement", option: plusTwo("con") }],
  19: [{ key: "epic-boon", option: { key: "srd52:boon-of-dimensional-travel", selections: [{ key: "ability", option: { key: "cha" } }] } }],
};

export interface SorcererOptions {
  /** Overrides the Elemental Affinity damage type at level 6+ (default: "cold"). */
  affinity?: string;
  /** Overrides the Metamagic option keys (without pack prefix). */
  metamagic?: readonly string[];
  /** Overrides the prepared spell keys (without pack prefix). */
  prepared?: readonly string[];
  /** Worn armor reference, for testing Draconic Resilience with armor. */
  armor?: string;
  /** True to equip a Shield. */
  shield?: boolean;
}

/** The golden Sorcerer at `level`. */
export function sorcererAt(level: number, { affinity = "cold", metamagic, prepared, armor, shield }: SorcererOptions = {}): Entity2024 {
  const subclassSelections: StrictSelection[] = level >= 6 ? [{ key: "elemental-affinity", option: { key: affinity } }] : [];
  const choicesAt = (n: number): StrictSelection[] =>
    n === 3 ? [{ key: "subclass", option: { key: "srd52:draconic-sorcery", selections: subclassSelections } }] : (LEVEL_CHOICES[n] ?? []);
  const preparedOptions = prepared ? keyOptions(prepared) : spellOptions(PREPARED_SPELLS.slice(0, PREPARED_COUNT[level - 1]));
  const metamagicKeys = metamagic ?? METAMAGIC.slice(0, metamagicCount(level));

  return {
    values: { name: "Pyra" },
    selections: [
      { key: "ability-scores", option: { key: "standard-array", value: { str: 8, dex: 14, con: 13, int: 10, wis: 12, cha: 15 } } },
      {
        key: "class",
        options: [
          {
            key: "srd52:sorcerer",
            selections: [
              { key: "skill-proficiencies", options: [{ key: "arcana" }, { key: "persuasion" }] },
              { key: "starting-equipment", option: { key: "a" } },
              { key: "levels", options: classLevels(level, choicesAt) },
              { key: "cantrips", options: spellOptions(SORCERER_CANTRIPS.slice(0, CANTRIP_COUNT[level - 1])) },
              { key: "prepared-spells", options: preparedOptions },
            ],
          },
        ],
      },
      { key: "species", option: { key: "srd52:dragonborn", selections: [{ key: "draconic-ancestry", option: { key: "gold" } }] } },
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
      ...(metamagicKeys.length > 0 ? [{ key: "metamagic", options: keyOptions(metamagicKeys) }] : []),
      ...(armor ? [{ key: "armor", option: { key: armor } }] : []),
      ...(shield ? [{ key: "shield", option: { key: "srd52:shield" } }] : []),
      { key: "weapons", options: [{ key: "srd52:dagger" }] },
    ],
  };
}

/** The values that are the same at each checked level. */
const ALWAYS = {
  // The Dragonborn: Medium, Speed 30 feet, Darkvision 60 feet, Gold Dragon ancestry (p84).
  size: "medium",
  speed: 30,
  darkvision: 60,
  lineage: "gold",
  // Simple weapons and no armor training (p65).
  weaponProficiencies: ["simple"],
  armorTraining: [],
  // Acolyte: Calligrapher's Supplies (p83).
  toolProficiencies: ["srd52:calligraphers-supplies"],
  // Common and the two Standard Languages of the choice (p20).
  languages: ["srd52:common", "srd52:draconic", "srd52:elvish"],
  // No worn armor or Shield (p65, p68).
  wornArmor: null,
  wornArmorCategory: null,
  shield: false,
  stealthDisadvantage: false,
  // Saving throws: Constitution and Charisma (p65).
  savingThrowProficiencies: ["con", "cha"],
  // Sorcerer (Arcana, Persuasion) and Acolyte (Insight, Religion) (p65, p83).
  skillProficiencies: ["arcana", "persuasion", "insight", "religion"],
  expertise: [],
  // The Sorcerer has no Extra Attack (p65).
  attacksPerAction: 1,
  // Medium: Str 8 x 15 = 120; drag, lift or push: x 30 = 240 (p178).
  carryingCapacity: 120,
  dragLiftPush: 240,
  // Sorcerer starting equipment A: 28 GP. Acolyte B: 50 GP (p65, p83). 28 + 50 = 78.
  gold: 78,
} as const;

/** The Dagger: Simple Melee, 1d4 Piercing, Finesse (Dex), Light, Thrown (20/60); no Weapon Mastery (p91, p65). */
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

/** Gold Dragonborn Breath Weapon: Dex save (DC 8 + Con mod + PB), 1d10/2d10/3d10/4d10 Fire at levels 1/5/11/17 (p84). */
const breathWeapon = (con: number, proficiency: number, damage: string) => [
  {
    key: "srd52:dragonborn/breath-weapon",
    name: "Breath Weapon",
    source: "srd52:dragonborn",
    save: "dex" as const,
    dc: 8 + con + proficiency,
    damage,
    damageType: "srd52:fire",
  },
];

const longRest = [{ on: "long-rest", amount: "all" }] as const;

/** Acolyte Magic Initiate (Cleric) with Charisma: Guidance (p138, C), Sacred Flame (p159), Bless (p113, C, 1/Long Rest) (p87). */
const magicInitiate = (cha: number, proficiency: number) => {
  const from = { source: "srd52:magic-initiate", list: "srd52:cleric", ability: "cha" as const, ...spellNumbers(cha, proficiency) };
  return [
    { ...spellMarks("guidance", "Guidance", 0, true), ...from },
    { ...spellMarks("sacred-flame", "Sacred Flame", 0), ...from },
    { ...spellMarks("bless", "Bless", 1, true), ...from, uses: { amount: 1, recover: longRest } },
  ];
};

/** Draconic Spells unlocked at Sorcerer levels 3, 5, 7, and 9 (p68), always prepared with Charisma. */
const DRACONIC_SPELLS: readonly { minLevel: number; spell: ClassSpell }[] = [
  // Level 3: Alter Self (p107, C), Chromatic Orb (p115), Command (p116), Dragon's Breath (p126, C).
  { minLevel: 3, spell: spellMarks("alter-self", "Alter Self", 2, true) },
  { minLevel: 3, spell: spellMarks("chromatic-orb", "Chromatic Orb", 1) },
  { minLevel: 3, spell: spellMarks("command", "Command", 1) },
  { minLevel: 3, spell: spellMarks("dragons-breath", "Dragon's Breath", 2, true) },
  // Level 5: Fear (p130, C), Fly (p133, C).
  { minLevel: 5, spell: spellMarks("fear", "Fear", 3, true) },
  { minLevel: 5, spell: spellMarks("fly", "Fly", 3, true) },
  // Level 7: Arcane Eye (p110, C), Charm Monster (p114).
  { minLevel: 7, spell: spellMarks("arcane-eye", "Arcane Eye", 4, true) },
  { minLevel: 7, spell: spellMarks("charm-monster", "Charm Monster", 4) },
  // Level 9: Legend Lore (p144), Summon Dragon (p166, C).
  { minLevel: 9, spell: spellMarks("legend-lore", "Legend Lore", 5) },
  { minLevel: 9, spell: spellMarks("summon-dragon", "Summon Dragon", 5, true) },
];

const draconicSpells = (level: number, cha: number, proficiency: number) =>
  DRACONIC_SPELLS.filter((entry) => level >= entry.minLevel).map(({ spell }) => ({
    ...spell,
    source: "srd52:draconic-sorcery",
    ability: "cha" as const,
    ...spellNumbers(cha, proficiency),
  }));

export const sorcerer = defineGolden({
  name: "Sorcerer (Dragonborn Acolyte, Draconic Sorcery)",
  checks: [
    {
      level: 1,
      entity: sorcererAt(1),
      expected: {
        ...ALWAYS,
        // Cha 15 + 2 = 17, Wis 12 + 1 = 13 (p83).
        abilities: { str: 8, dex: 14, con: 13, int: 10, wis: 13, cha: 17 },
        // (score - 10) / 2, rounded down (p6).
        abilityModifiers: { str: -1, dex: 2, con: 1, int: 0, wis: 1, cha: 3 },
        // Sorcerer Features table, levels 1 to 4: +2 (p65).
        proficiencyBonus: 2,
        // Level 1: d6 max 6 + Con 1 = 7 (p65, p23).
        maxHitPoints: 7,
        // One d6 Hit Point Die for each Sorcerer level: 1 (p65).
        hitPointDice: { d6: 1 },
        // Unarmored: 10 + Dex 2 = 12 (p177); Draconic Resilience starts at level 3.
        armorClassFormula: "unarmored",
        unarmoredArmorClass: 12,
        armorClass: 12,
        // Dex 14: +2 (p22).
        initiative: 2,
        // Con 1 + 2 = 3, Cha 3 + 2 = 5; the others are the modifier (p65, p22).
        saveBonuses: { str: -1, dex: 2, con: 3, int: 0, wis: 1, cha: 5 },
        // Proficient (+2): Arcana 0+2=2, Insight 1+2=3, Persuasion 3+2=5, Religion 0+2=2; others equal their ability modifier (p14, p22).
        skillBonuses: {
          acrobatics: 2,
          "animal-handling": 1,
          arcana: 2,
          athletics: -1,
          deception: 3,
          history: 0,
          insight: 3,
          intimidation: 3,
          investigation: 0,
          medicine: 1,
          nature: 0,
          perception: 1,
          performance: 3,
          persuasion: 5,
          religion: 2,
          "sleight-of-hand": 2,
          stealth: 2,
          survival: 1,
        },
        // 10 + Perception 1 = 11 (p188).
        passivePerception: 11,
        // Gold Dragonborn Damage Resistance: Fire (p84).
        resistances: ["srd52:fire"],
        // Gold Dragonborn Breath Weapon: DC 8 + Con 1 + PB 2 = 11, 1d10 Fire (p84).
        savingThrowAttacks: breathWeapon(1, 2, "1d10"),
        // Dex 2 + PB 2 = +4, 1d4+2 Piercing (p91).
        weaponAttacks: dagger(2, 2),
        // Sorcery Points column at level 1: 0 (p65).
        classColumns: { "srd52:sorcerer": { "sorcery-points": 0 } },
        // Metamagic starts at level 2 (p66).
        metamagic: [],
        // Level 1 full caster: 2 level-1 slots (p65).
        spellSlots: [2, 0, 0, 0, 0, 0, 0, 0, 0],
        pactSlots: null,
        // Cha 3, PB 2: DC 8 + 3 + 2 = 13, attack 3 + 2 = +5; 4 cantrips, 2 prepared (p65, p106).
        spellcasting: [
          {
            class: "srd52:sorcerer",
            level: 1,
            ability: "cha",
            progression: "full",
            ...spellNumbers(3, 2),
            cantripCount: 4,
            preparedCount: 2,
            maxSpellLevel: 1,
            cantripChange: "level-one",
            preparedChange: "level-one",
            cantrips: SORCERER_CANTRIPS.slice(0, 4),
            prepared: PREPARED_SPELLS.slice(0, 2),
          },
        ],
        // Acolyte Magic Initiate (Cleric), Cha DC 13 / +5 (p83, p87).
        spells: magicInitiate(3, 2),
      },
    },
    {
      level: 6,
      entity: sorcererAt(6),
      expected: {
        ...ALWAYS,
        // Level 4 ASI: Cha 17 + 2 = 19 (p66, p87).
        abilities: { str: 8, dex: 14, con: 13, int: 10, wis: 13, cha: 19 },
        abilityModifiers: { str: -1, dex: 2, con: 1, int: 0, wis: 1, cha: 4 },
        // Sorcerer Features table, levels 5 to 8: +3 (p65).
        proficiencyBonus: 3,
        // Level 1 (6) + 5 levels x fixed 4 (20) + 6 x Con 1 (6) + Draconic Resilience 6 (p68) = 38 (p65, p23).
        maxHitPoints: 38,
        hitPointDice: { d6: 6 },
        // Draconic Resilience: 10 + Dex 2 + Cha 4 = 16 (p68).
        armorClassFormula: "srd52:draconic-sorcery/draconic-resilience",
        unarmoredArmorClass: 16,
        armorClass: 16,
        // Dex 14: +2 (p22).
        initiative: 2,
        // Con 1 + 3 = 4, Cha 4 + 3 = 7 (p65, p22).
        saveBonuses: { str: -1, dex: 2, con: 4, int: 0, wis: 1, cha: 7 },
        // Proficient (+3): Arcana 0+3=3, Insight 1+3=4, Persuasion 4+3=7, Religion 0+3=3.
        skillBonuses: {
          acrobatics: 2,
          "animal-handling": 1,
          arcana: 3,
          athletics: -1,
          deception: 4,
          history: 0,
          insight: 4,
          intimidation: 4,
          investigation: 0,
          medicine: 1,
          nature: 0,
          perception: 1,
          performance: 4,
          persuasion: 7,
          religion: 3,
          "sleight-of-hand": 2,
          stealth: 2,
          survival: 1,
        },
        // 10 + Perception 1 = 11 (p188).
        passivePerception: 11,
        // Elemental Affinity Cold (level 6, p68) and Gold Dragonborn Fire (p84).
        resistances: ["srd52:cold", "srd52:fire"],
        // Gold Dragonborn Breath Weapon: DC 8 + Con 1 + PB 3 = 12, 2d10 Fire at character level 5+ (p84).
        savingThrowAttacks: breathWeapon(1, 3, "2d10"),
        // Dex 2 + PB 3 = +5, 1d4+2 Piercing (p91).
        weaponAttacks: dagger(2, 3),
        subclasses: { "srd52:sorcerer": "srd52:draconic-sorcery" },
        // Sorcery Points column at level 6: 6 (p65).
        classColumns: { "srd52:sorcerer": { "sorcery-points": 6 } },
        // Level 2 Metamagic: 2 options (p66).
        metamagic: ["srd52:quickened-spell", "srd52:subtle-spell"],
        // Level 6 full caster: 4/3/3 slots (p65).
        spellSlots: [4, 3, 3, 0, 0, 0, 0, 0, 0],
        pactSlots: null,
        // Cha 4, PB 3: DC 8 + 4 + 3 = 15, attack 4 + 3 = +7; 5 cantrips, 10 prepared, max level 3 (p65, p106).
        spellcasting: [
          {
            class: "srd52:sorcerer",
            level: 6,
            ability: "cha",
            progression: "full",
            ...spellNumbers(4, 3),
            cantripCount: 5,
            preparedCount: 10,
            maxSpellLevel: 3,
            cantripChange: "level-one",
            preparedChange: "level-one",
            cantrips: SORCERER_CANTRIPS.slice(0, 5),
            prepared: PREPARED_SPELLS.slice(0, 10),
          },
        ],
        // Draconic Spells (levels 3 and 5: 6 spells, p68) + Acolyte Magic Initiate (Cleric), Cha DC 15 / +7.
        spells: [...draconicSpells(6, 4, 3), ...magicInitiate(4, 3)],
      },
    },
    {
      level: 20,
      entity: sorcererAt(20),
      expected: {
        ...ALWAYS,
        // L4 Cha +2 (19), L8 Cha +1 / Con +1 (20, 14), L12 Dex +2 (16), L16 Con +2 (16), L19 Boon of Dimensional Travel Cha +1 (21, max 30).
        abilities: { str: 8, dex: 16, con: 16, int: 10, wis: 13, cha: 21 },
        abilityModifiers: { str: -1, dex: 3, con: 3, int: 0, wis: 1, cha: 5 },
        // Sorcerer Features table, levels 17 to 20: +6 (p65).
        proficiencyBonus: 6,
        // Level 1 (6) + 19 levels x fixed 4 (76) + 20 x Con 3 (60) + Draconic Resilience 20 (p68) = 162 (p65, p23).
        maxHitPoints: 162,
        hitPointDice: { d6: 20 },
        // Draconic Resilience: 10 + Dex 3 + Cha 5 = 18 (p68).
        armorClassFormula: "srd52:draconic-sorcery/draconic-resilience",
        unarmoredArmorClass: 18,
        armorClass: 18,
        // Dex 16: +3 (p22).
        initiative: 3,
        // Con 3 + 6 = 9, Cha 5 + 6 = 11 (p65, p22).
        saveBonuses: { str: -1, dex: 3, con: 9, int: 0, wis: 1, cha: 11 },
        // Proficient (+6): Arcana 0+6=6, Insight 1+6=7, Persuasion 5+6=11, Religion 0+6=6.
        skillBonuses: {
          acrobatics: 3,
          "animal-handling": 1,
          arcana: 6,
          athletics: -1,
          deception: 5,
          history: 0,
          insight: 7,
          intimidation: 5,
          investigation: 0,
          medicine: 1,
          nature: 0,
          perception: 1,
          performance: 5,
          persuasion: 11,
          religion: 6,
          "sleight-of-hand": 3,
          stealth: 3,
          survival: 1,
        },
        // 10 + Perception 1 = 11 (p188).
        passivePerception: 11,
        // Elemental Affinity Cold (level 6, p68) and Gold Dragonborn Fire (p84).
        resistances: ["srd52:cold", "srd52:fire"],
        // Gold Dragonborn Breath Weapon: DC 8 + Con 3 + PB 6 = 17, 4d10 Fire at character level 17+ (p84).
        savingThrowAttacks: breathWeapon(3, 6, "4d10"),
        // Dex 3 + PB 6 = +9, 1d4+3 Piercing (p91).
        weaponAttacks: dagger(3, 6),
        subclasses: { "srd52:sorcerer": "srd52:draconic-sorcery" },
        // Sorcery Points column at level 20: 20 (p65).
        classColumns: { "srd52:sorcerer": { "sorcery-points": 20 } },
        // Levels 2 (+2), 10 (+2), and 17 (+2) Metamagic: 6 options (p66).
        metamagic: [
          "srd52:quickened-spell",
          "srd52:subtle-spell",
          "srd52:twinned-spell",
          "srd52:heightened-spell",
          "srd52:careful-spell",
          "srd52:transmuted-spell",
        ],
        // Level 20 full caster: 4/3/3/3/3/2/2/1/1 slots (p65).
        spellSlots: [4, 3, 3, 3, 3, 2, 2, 1, 1],
        pactSlots: null,
        // Cha 5, PB 6: DC 8 + 5 + 6 = 19, attack 5 + 6 = +11; 6 cantrips, 22 prepared, max level 9 (p65, p106).
        spellcasting: [
          {
            class: "srd52:sorcerer",
            level: 20,
            ability: "cha",
            progression: "full",
            ...spellNumbers(5, 6),
            cantripCount: 6,
            preparedCount: 22,
            maxSpellLevel: 9,
            cantripChange: "level-one",
            preparedChange: "level-one",
            cantrips: SORCERER_CANTRIPS,
            prepared: PREPARED_SPELLS,
          },
        ],
        // Draconic Spells (all 10, p68) + Acolyte Magic Initiate (Cleric), Cha DC 19 / +11.
        spells: [...draconicSpells(20, 5, 6), ...magicInitiate(5, 6)],
      },
    },
  ],
});
