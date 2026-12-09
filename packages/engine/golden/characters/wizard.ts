// The golden Wizard (ORC-254): a High Elf Sage Wizard, Evoker, at levels 1, 5
// and 20. The Wizard is SRD 5.2.1 p77 to p80, the Evoker p82, the Elf p84 to
// p85, the Sage p83, the feats p87 to p88, the weapons p90 to p91, the
// spellcasting rules p104 to p106, the spell descriptions p107 to p175.
//
// The choices:
//   Standard Array (p21): Str 8, Dex 14, Con 13, Int 15, Wis 12, Cha 10.
//   Sage (p83): Int +2, Con +1, so Int 17, Con 14; Arcana, History; Calligrapher's Supplies; equipment B (50 GP).
//   Magic Initiate (Wizard) of the Sage (p87): Intelligence; Light and Minor Illusion; Feather Fall.
//   Elf (p84 to p85): High Elf (Intelligence for its spells); Keen Senses: Perception.
//   Wizard skills: Investigation, Religion. Starting equipment A (p77); Dagger.
//   Languages: Elvish and Draconic (p20).
//   Wizard cantrips: Fire Bolt, Mage Hand, Ray of Frost; Shocking Grasp at 4; Mending at 10 (p77).
//   Spellbook: 6 level-1 spells at level 1, plus 2 each Wizard level (p77), and Evocation Savant spells (p82).
//   Level 2, Scholar (p78): Expertise in Arcana.
//   Level 3, Wizard Subclass (p78, p82): Evoker.
//   Level 4, Ability Score Improvement: Int +2 (Int 19).
//   Level 5, Memorize Spell (p79): replace 1 prepared spell on a Short Rest.
//   Level 8, Ability Score Improvement: Int +1, Dex +1 (Int 20, Dex 15).
//   Level 12, Ability Score Improvement: Con +2 (Con 16).
//   Level 16, Ability Score Improvement: Con +2 (Con 18).
//   Level 18, Spell Mastery (p79): Magic Missile (level 1), Scorching Ray (level 2).
//   Level 19, Epic Boon (p79): Boon of Spell Recall, Int +1 (Int 21; max 30).
//   Level 20, Signature Spells (p80): Counterspell, Fireball.
//
// Hit Points (p77, p23): 6 at level 1, then the fixed 4 for each level,
// + the current Con modifier for each level.

import type { StrictOption, StrictSelection } from "../../src/core/entity.ts";
import type { Entity2024 } from "../../src/rules2024/evaluate.ts";
import type { ClassSpell, SpellbookSpell } from "../../src/rules2024/spellcasting.ts";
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

/** The Wizard cantrips in the order learned: 3 at level 1, 4 at 4, 5 at 10 (p77). */
const WIZARD_CANTRIPS: readonly ClassSpell[] = [
  // Fire Bolt (p132), Mage Hand (p145), Ray of Frost (p157), Shocking Grasp (p162), Mending (p148).
  marks("fire-bolt", "Fire Bolt", 0),
  marks("mage-hand", "Mage Hand", 0),
  marks("ray-of-frost", "Ray of Frost", 0),
  marks("shocking-grasp", "Shocking Grasp", 0),
  marks("mending", "Mending", 0),
];

/** The base Spellbook spells: 6 level-1 spells at level 1, then 2 each Wizard level (p77). */
const SPELLBOOK_SPELLS: readonly ClassSpell[] = [
  // Level 1 (6): Mage Armor (p145), Magic Missile (p146), Shield (p161), Sleep (p163, C),
  // Find Familiar (p130, R), Comprehend Languages (p117, R).
  marks("mage-armor", "Mage Armor", 1),
  marks("magic-missile", "Magic Missile", 1),
  marks("shield", "Shield", 1),
  marks("sleep", "Sleep", 1, true),
  marks("find-familiar", "Find Familiar", 1, false, true),
  marks("comprehend-languages", "Comprehend Languages", 1, false, true),
  // Level 2 (+2): Grease (p137), Identify (p142, R).
  marks("grease", "Grease", 1),
  marks("identify", "Identify", 1, false, true),
  // Level 3 (+2): Web (p174, C), Invisibility (p143, C). Level 4 (+2): Mirror Image (p150), Hold Person (p141, C).
  marks("web", "Web", 2, true),
  marks("invisibility", "Invisibility", 2, true),
  marks("mirror-image", "Mirror Image", 2),
  marks("hold-person", "Hold Person", 2, true),
  // Level 5 (+2): Counterspell (p120), Fly (p133, C). Level 6 (+2): Dispel Magic (p124), Hypnotic Pattern (p141, C).
  marks("counterspell", "Counterspell", 3),
  marks("fly", "Fly", 3, true),
  marks("dispel-magic", "Dispel Magic", 3),
  marks("hypnotic-pattern", "Hypnotic Pattern", 3, true),
  // Level 7 (+2): Dimension Door (p123), Polymorph (p153, C). Level 8 (+2): Greater Invisibility (p137, C), Banishment (p112, C).
  marks("dimension-door", "Dimension Door", 4),
  marks("polymorph", "Polymorph", 4, true),
  marks("greater-invisibility", "Greater Invisibility", 4, true),
  marks("banishment", "Banishment", 4, true),
  // Level 9 (+2): Animate Objects (p108, C), Hold Monster (p140, C). Level 10 (+2): Scrying (p160, C), Telekinesis (p167, C).
  marks("animate-objects", "Animate Objects", 5, true),
  marks("hold-monster", "Hold Monster", 5, true),
  marks("scrying", "Scrying", 5, true),
  marks("telekinesis", "Telekinesis", 5, true),
  // Level 11 (+2): Disintegrate (p124), Globe of Invulnerability (p136, C). Level 12 (+2): True Seeing (p171), Contingency (p119).
  marks("disintegrate", "Disintegrate", 6),
  marks("globe-of-invulnerability", "Globe of Invulnerability", 6, true),
  marks("true-seeing", "True Seeing", 6),
  marks("contingency", "Contingency", 6),
  // Level 13 (+2): Teleport (p168), Plane Shift (p153). Level 14 (+2): Simulacrum (p162), Magnificent Mansion (p147).
  marks("teleport", "Teleport", 7),
  marks("plane-shift", "Plane Shift", 7),
  marks("simulacrum", "Simulacrum", 7),
  marks("magnificent-mansion", "Magnificent Mansion", 7),
  // Level 15 (+2): Maze (p148, C), Mind Blank (p149). Level 16 (+2): Antimagic Field (p109, C), Dominate Monster (p125, C).
  marks("maze", "Maze", 8, true),
  marks("mind-blank", "Mind Blank", 8),
  marks("antimagic-field", "Antimagic Field", 8, true),
  marks("dominate-monster", "Dominate Monster", 8, true),
  // Level 17 (+2): Wish (p175), Foresight (p134). Level 18 (+2): Time Stop (p169), True Polymorph (p170, C).
  marks("wish", "Wish", 9),
  marks("foresight", "Foresight", 9),
  marks("time-stop", "Time Stop", 9),
  marks("true-polymorph", "True Polymorph", 9, true),
  // Level 19 (+2): Gate (p135, C), Shapechange (p161, C). Level 20 (+2): Prismatic Wall (p155), Weird (p174, C).
  marks("gate", "Gate", 9, true),
  marks("shapechange", "Shapechange", 9, true),
  marks("prismatic-wall", "Prismatic Wall", 9),
  marks("weird", "Weird", 9, true),
];

/** Evocation Savant spells (p82): 2 at level 3 (<= lvl 2), then 1 at levels 5, 7, 9, 11, 13, 15 and 17. */
const SAVANT_SPELLS: readonly ClassSpell[] = [
  // Scorching Ray (p159), Shatter (p161) at 3; Fireball (p131) at 5; Wall of Fire (p172, C) at 7;
  // Wall of Force (p172, C) at 9; Chain Lightning (p114) at 11; Forcecage (p134, C) at 13;
  // Sunburst (p167) at 15; Meteor Swarm (p149) at 17.
  marks("scorching-ray", "Scorching Ray", 2),
  marks("shatter", "Shatter", 2),
  marks("fireball", "Fireball", 3),
  marks("wall-of-fire", "Wall of Fire", 4, true),
  marks("wall-of-force", "Wall of Force", 5, true),
  marks("chain-lightning", "Chain Lightning", 6),
  marks("forcecage", "Forcecage", 7, true),
  marks("sunburst", "Sunburst", 8),
  marks("meteor-swarm", "Meteor Swarm", 9),
];

const BY_KEY = new Map([...SPELLBOOK_SPELLS, ...SAVANT_SPELLS].map((spell) => [spell.spell.replace("srd52:", ""), spell]));
const spellOf = (key: string): ClassSpell => {
  const found = BY_KEY.get(key);
  if (!found) throw new Error(`Missing spell ${key}`);
  return found;
};

/**
 * Prepared spell priority list (all in spellbook or Evocation Savant by the
 * level needed, leaving the Ritual spells unprepared for Ritual Adept). At
 * level 18+, Magic Missile is mastered; at level 20, Counterspell and Fireball
 * are Signature Spells, so those drop out of the prepared selection.
 */
const PREPARED_KEYS = [
  ...["mage-armor", "magic-missile", "shield", "sleep", "grease"],
  ...["web", "mirror-image", "counterspell", "fireball", "dispel-magic"],
  ...["dimension-door", "polymorph", "wall-of-force", "animate-objects", "telekinesis"],
  ...["chain-lightning", "teleport", "forcecage", "maze", "mind-blank", "sunburst"],
  ...["wish", "meteor-swarm", "foresight", "time-stop", "invisibility", "fly", "disintegrate"],
];

/** The Cantrips and Prepared Spells columns of the Wizard Features table (p77). */
const CANTRIP_COUNT = [3, 3, 3, 4, 4, 4, 4, 4, 4, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5];
const PREPARED_COUNT = [4, 5, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 18, 19, 21, 22, 23, 24, 25];

/** Evocation Savant count by Wizard level: 0 below 3, 2 at 3, +1 at each odd level up to 17 (p82). */
export const savantCount = (level: number) => (level < 3 ? 0 : 2 + Math.floor((Math.min(level, 17) - 3) / 2));

const asSavant = (spell: ClassSpell): SpellbookSpell => ({ ...spell, from: "evocation-savant" });

const preparedKeysAt = (level: number) =>
  PREPARED_KEYS.filter((key) => !(level >= 18 && key === "magic-missile") && !(level >= 20 && (key === "counterspell" || key === "fireball"))).slice(
    0,
    PREPARED_COUNT[level - 1],
  );

/** The choices at each Wizard level that has one. */
const LEVEL_CHOICES: Record<number, StrictSelection[]> = {
  2: [{ key: "scholar", option: { key: "arcana" } }],
  3: [{ key: "subclass", option: { key: "srd52:evoker" } }],
  4: [{ key: "ability-score-improvement", option: plusTwo("int") }],
  8: [{ key: "ability-score-improvement", option: plusOneAndOne("int", "dex") }],
  12: [{ key: "ability-score-improvement", option: plusTwo("con") }],
  16: [{ key: "ability-score-improvement", option: plusTwo("con") }],
  18: [
    { key: "spell-mastery-level-1", option: { key: "srd52:magic-missile" } },
    { key: "spell-mastery-level-2", option: { key: "srd52:scorching-ray" } },
  ],
  19: [{ key: "epic-boon", option: { key: "srd52:boon-of-spell-recall", selections: [{ key: "ability", option: { key: "int" } }] } }],
  20: [{ key: "signature-spells", options: [{ key: "srd52:counterspell" }, { key: "srd52:fireball" }] }],
};

const spellOptions = (spells: readonly ClassSpell[]): StrictOption[] => spells.map((spell) => ({ key: spell.spell }));
const keyOptions = (keys: readonly string[]): StrictOption[] => keys.map((key) => ({ key: `srd52:${key}` }));

/** The golden Wizard at `level`. With `scholar`, chooses that skill for Scholar Expertise at level 2 (p78). */
export function wizardAt(level: number, { scholar = "arcana" }: { scholar?: string } = {}): Entity2024 {
  const choicesAt = (n: number): StrictSelection[] => (n === 2 ? [{ key: "scholar", option: { key: scholar } }] : (LEVEL_CHOICES[n] ?? []));
  const savant = SAVANT_SPELLS.slice(0, savantCount(level));
  return {
    values: { name: "Lyra" },
    selections: [
      { key: "ability-scores", option: { key: "standard-array", value: { str: 8, dex: 14, con: 13, int: 15, wis: 12, cha: 10 } } },
      {
        key: "class",
        options: [
          {
            key: "srd52:wizard",
            selections: [
              { key: "skill-proficiencies", options: [{ key: "investigation" }, { key: "religion" }] },
              { key: "starting-equipment", option: { key: "a" } },
              { key: "levels", options: classLevels(level, choicesAt) },
              { key: "cantrips", options: spellOptions(WIZARD_CANTRIPS.slice(0, CANTRIP_COUNT[level - 1])) },
              { key: "spellbook", options: spellOptions(SPELLBOOK_SPELLS.slice(0, 6 + 2 * (level - 1))) },
              ...(savant.length > 0 ? [{ key: "evocation-savant", options: spellOptions(savant) }] : []),
              { key: "prepared-spells", options: keyOptions(preparedKeysAt(level)) },
            ],
          },
        ],
      },
      {
        key: "species",
        option: {
          key: "srd52:elf",
          selections: [
            { key: "elven-lineage", option: { key: "high-elf", selections: [{ key: "spellcasting-ability", option: { key: "int" } }] } },
            { key: "keen-senses", option: { key: "perception" } },
          ],
        },
      },
      {
        key: "background",
        option: {
          key: "srd52:sage",
          selections: [
            {
              key: "ability-scores",
              option: {
                key: "two-and-one",
                selections: [
                  { key: "plus-two", option: { key: "int" } },
                  { key: "plus-one", option: { key: "con" } },
                ],
              },
            },
            { key: "spellcasting-ability", option: { key: "int" } },
            { key: "cantrips", options: keyOptions(["light", "minor-illusion"]) },
            { key: "level-1-spell", option: { key: "srd52:feather-fall" } },
            { key: "starting-equipment", option: { key: "b" } },
          ],
        },
      },
      { key: "languages", options: [{ key: "srd52:elvish" }, { key: "srd52:draconic" }] },
      { key: "weapons", options: [{ key: "srd52:dagger" }] },
    ],
  };
}

/** The values that are the same at each checked level. */
const ALWAYS = {
  // The Elf: Medium, Speed 30 feet, Darkvision 60 feet; High Elf lineage (p84 to p85).
  size: "medium",
  speed: 30,
  darkvision: 60,
  lineage: "high-elf",
  // Wizard: Investigation, Religion. Elf Keen Senses: Perception. Sage: Arcana, History (p77, p84, p83).
  skillProficiencies: ["investigation", "religion", "perception", "arcana", "history"],
  // Simple weapons, no armor training (p77).
  weaponProficiencies: ["simple"],
  armorTraining: [],
  // Sage: Calligrapher's Supplies (p83).
  toolProficiencies: ["srd52:calligraphers-supplies"],
  // Common and the two Standard Languages of the choice (p20).
  languages: ["srd52:common", "srd52:elvish", "srd52:draconic"],
  // No worn armor or Shield; Unarmored AC 10 + Dex 2 = 12 at levels 1, 5 and 20 (p177).
  wornArmor: null,
  wornArmorCategory: null,
  shield: false,
  stealthDisadvantage: false,
  armorClass: 12,
  // Dex 14 (levels 1, 5) and Dex 15 (level 20): +2 (p22).
  initiative: 2,
  // Saving throws: Intelligence and Wisdom (p77).
  savingThrowProficiencies: ["int", "wis"],
  // The Wizard has no Extra Attack (p77).
  attacksPerAction: 1,
  // Medium: Str 8 x 15 = 120; drag, lift or push: x 30 = 240 (p178).
  carryingCapacity: 120,
  dragLiftPush: 240,
  // Wizard starting equipment A: 5 GP. Sage B: 50 GP (p77, p83). 5 + 50 = 55.
  gold: 55,
} as const;

/** The Dagger: Simple Melee, 1d4 Piercing, Finesse (Dex +2), Light, Thrown (20/60); no Weapon Mastery (p91, p77). */
const dagger = (bonus: number) => [
  {
    weapon: "srd52:dagger",
    name: "Dagger",
    attackBonus: bonus,
    damage: "1d4+2",
    damageType: "srd52:piercing",
    properties: ["finesse", "light", "thrown"],
    range: [20, 60] as const,
    mastery: null,
    disadvantage: false,
  },
];

/** Spell save DC 8 + Int + PB, spell attack Int + PB (p106, p23). */
const numbers = (int: number, proficiency: number) => ({ saveDc: 8 + int + proficiency, attackBonus: int + proficiency });

const longRest = [{ on: "long-rest", amount: "all" }] as const;
const shortOrLongRest = [
  { on: "short-rest", amount: "all" },
  { on: "long-rest", amount: "all" },
] as const;

/** High Elf spells to `level`, with Intelligence (p85): Prestidigitation (p154), Detect Magic (p123, C, R), Misty Step (p150). */
const highElf = (level: number, int: number, proficiency: number) =>
  [
    marks("prestidigitation", "Prestidigitation", 0),
    ...(level >= 3 ? [{ ...marks("detect-magic", "Detect Magic", 1, true, true), uses: { amount: 1, recover: longRest } }] : []),
    ...(level >= 5 ? [{ ...marks("misty-step", "Misty Step", 2), uses: { amount: 1, recover: longRest } }] : []),
  ].map((spell) => ({ ...spell, source: "srd52:elf", ability: "int" as const, ...numbers(int, proficiency) }));

/** Magic Initiate (Wizard) with Intelligence (p87): Light (p144), Minor Illusion (p149), Feather Fall (p130, 1/Long Rest). */
const magicInitiate = (int: number, proficiency: number) => {
  const from = { source: "srd52:magic-initiate", list: "srd52:wizard", ability: "int" as const, ...numbers(int, proficiency) };
  return [
    { ...marks("light", "Light", 0), ...from },
    { ...marks("minor-illusion", "Minor Illusion", 0), ...from },
    { ...marks("feather-fall", "Feather Fall", 1), ...from, uses: { amount: 1, recover: longRest } },
  ];
};

/** Spell Mastery (level 18, p79) and Signature Spells (level 20, p80), with Intelligence. */
const wizardAlwaysPrepared = (int: number, proficiency: number) => {
  const from = { source: "srd52:wizard", ability: "int" as const, ...numbers(int, proficiency) };
  return [
    { ...spellOf("magic-missile"), ...from, atWill: true as const },
    { ...spellOf("scorching-ray"), ...from, atWill: true as const },
    { ...spellOf("counterspell"), ...from, uses: { amount: 1, recover: shortOrLongRest } },
    { ...spellOf("fireball"), ...from, uses: { amount: 1, recover: shortOrLongRest } },
  ];
};

/** The Ritual spells in the spellbook at `level`: Find Familiar and Comprehend Languages at 1, plus Identify from 2. */
const ritualSpellsAt = (level: number) => SPELLBOOK_SPELLS.slice(0, 6 + 2 * (level - 1)).filter((spell) => spell.ritual);

export const wizard = defineGolden({
  name: "Wizard (High Elf Sage, Evoker)",
  checks: [
    {
      level: 1,
      entity: wizardAt(1),
      expected: {
        ...ALWAYS,
        // Int 15 + 2 = 17, Con 13 + 1 = 14 (p83).
        abilities: { str: 8, dex: 14, con: 14, int: 17, wis: 12, cha: 10 },
        // (score - 10) / 2, rounded down (p6).
        abilityModifiers: { str: -1, dex: 2, con: 2, int: 3, wis: 1, cha: 0 },
        // Wizard Features table, levels 1 to 4: +2 (p77).
        proficiencyBonus: 2,
        // 6 + Con 2 = 8 (p77, p23).
        maxHitPoints: 8,
        // One d6 Hit Point Die for each Wizard level: 1 (p77).
        hitPointDice: { d6: 1 },
        // Int 3 + 2 = 5, Wis 1 + 2 = 3; the others are the modifier (p22).
        saveBonuses: { str: -1, dex: 2, con: 2, int: 5, wis: 3, cha: 0 },
        // Scholar comes at level 2 (p78).
        expertise: [],
        // Proficient: Arcana, History, Investigation, Religion 3 + 2 = 5; Perception 1 + 2 = 3 (p14, p22).
        skillBonuses: {
          acrobatics: 2,
          "animal-handling": 1,
          arcana: 5,
          athletics: -1,
          deception: 0,
          history: 5,
          insight: 1,
          intimidation: 0,
          investigation: 5,
          medicine: 1,
          nature: 3,
          perception: 3,
          performance: 0,
          persuasion: 0,
          religion: 5,
          "sleight-of-hand": 2,
          stealth: 2,
          survival: 1,
        },
        // 10 + Perception 3 (p22).
        passivePerception: 13,
        // No Wizard Subclass before level 3 (p78).
        subclasses: {},
        // Spell Slots, level 1: two of level 1 (p77).
        spellSlots: [2, 0, 0, 0, 0, 0, 0, 0, 0],
        spellcasting: [
          {
            class: "srd52:wizard",
            level: 1,
            ability: "int",
            progression: "full",
            // 8 + Int 3 + PB 2 = 13; Int 3 + PB 2 = +5 (p106).
            ...numbers(3, 2),
            // Cantrips 3, Prepared Spells 4, Spellbook 6 level-1 spells (p77).
            cantripCount: 3,
            preparedCount: 4,
            maxSpellLevel: 1,
            // Replace 1 cantrip and any prepared spells after a Long Rest (p77).
            cantripChange: "long-rest-one",
            preparedChange: "long-rest-any",
            cantrips: WIZARD_CANTRIPS.slice(0, 3),
            prepared: preparedKeysAt(1).map(spellOf),
            spellbook: {
              count: 6,
              spells: SPELLBOOK_SPELLS.slice(0, 6),
              // Ritual Adept at level 1 (p78); Memorize Spell comes at level 5 (p79).
              ritualAdept: true,
              ritualSpells: ritualSpellsAt(1),
              shortRestPreparedSwap: 0,
            },
          },
        ],
        spells: [...highElf(1, 3, 2), ...magicInitiate(3, 2)],
        // Dagger (Finesse): Dex 2 + PB 2 = +4 (p91).
        weaponAttacks: dagger(4),
      },
    },
    {
      level: 5,
      entity: wizardAt(5),
      expected: {
        ...ALWAYS,
        // Int 17 + 2 = 19 at level 4 (p87).
        abilities: { str: 8, dex: 14, con: 14, int: 19, wis: 12, cha: 10 },
        // (score - 10) / 2, rounded down (p6).
        abilityModifiers: { str: -1, dex: 2, con: 2, int: 4, wis: 1, cha: 0 },
        // Levels 5 to 8: +3 (p77).
        proficiencyBonus: 3,
        // 6 + 4 x 4 = 22, + Con 2 x 5 = 10: 32 (p77, p23).
        maxHitPoints: 32,
        // One d6 Hit Point Die for each Wizard level: 5 (p77).
        hitPointDice: { d6: 5 },
        // Int 4 + 3 = 7, Wis 1 + 3 = 4 (p22).
        saveBonuses: { str: -1, dex: 2, con: 2, int: 7, wis: 4, cha: 0 },
        // Scholar at level 2: Expertise in Arcana (p78).
        expertise: ["arcana"],
        // Expertise: Arcana 4 + 3 x 2 = 10 (p182). Proficient: History, Investigation, Religion 4 + 3 = 7; Perception 1 + 3 = 4.
        skillBonuses: {
          acrobatics: 2,
          "animal-handling": 1,
          arcana: 10,
          athletics: -1,
          deception: 0,
          history: 7,
          insight: 1,
          intimidation: 0,
          investigation: 7,
          medicine: 1,
          nature: 4,
          perception: 4,
          performance: 0,
          persuasion: 0,
          religion: 7,
          "sleight-of-hand": 2,
          stealth: 2,
          survival: 1,
        },
        // 10 + Perception 4 (p22).
        passivePerception: 14,
        // Wizard Subclass at level 3: Evoker (p78, p82).
        subclasses: { "srd52:wizard": "srd52:evoker" },
        // Spell Slots, level 5: 4, 3, 2 (p77).
        spellSlots: [4, 3, 2, 0, 0, 0, 0, 0, 0],
        spellcasting: [
          {
            class: "srd52:wizard",
            level: 5,
            ability: "int",
            progression: "full",
            // 8 + Int 4 + PB 3 = 15; Int 4 + PB 3 = +7 (p106).
            ...numbers(4, 3),
            // Cantrips 4, Prepared Spells 9; slots to level 3 (p77).
            cantripCount: 4,
            preparedCount: 9,
            maxSpellLevel: 3,
            cantripChange: "long-rest-one",
            preparedChange: "long-rest-any",
            cantrips: WIZARD_CANTRIPS.slice(0, 4),
            prepared: preparedKeysAt(5).map(spellOf),
            spellbook: {
              // 6 + 4 x 2 = 14 base + Evocation Savant (2 at 3 + 1 at 5 = 3) = 17 (p77, p82).
              count: 17,
              spells: [...SPELLBOOK_SPELLS.slice(0, 14), ...SAVANT_SPELLS.slice(0, 3).map(asSavant)],
              ritualAdept: true,
              ritualSpells: ritualSpellsAt(5),
              // Memorize Spell at level 5: replace 1 prepared spell on a Short Rest (p79).
              shortRestPreparedSwap: 1,
            },
          },
        ],
        spells: [...highElf(5, 4, 3), ...magicInitiate(4, 3)],
        // Dagger: Dex 2 + PB 3 = +5 (p91).
        weaponAttacks: dagger(5),
      },
    },
    {
      level: 20,
      entity: wizardAt(20),
      expected: {
        ...ALWAYS,
        // Int 17 + 2 + 1 = 20, then Boon of Spell Recall +1 = 21 (max 30). Dex 14 + 1 = 15. Con 14 + 2 + 2 = 18 (p87, p88).
        abilities: { str: 8, dex: 15, con: 18, int: 21, wis: 12, cha: 10 },
        // (score - 10) / 2, rounded down (p6).
        abilityModifiers: { str: -1, dex: 2, con: 4, int: 5, wis: 1, cha: 0 },
        // Levels 17 to 20: +6 (p77).
        proficiencyBonus: 6,
        // 6 + 4 x 19 = 82, + Con 4 x 20 = 80: 162 (p77, p23).
        maxHitPoints: 162,
        // One d6 Hit Point Die for each Wizard level: 20 (p77).
        hitPointDice: { d6: 20 },
        // Int 5 + 6 = 11, Wis 1 + 6 = 7 (p22).
        saveBonuses: { str: -1, dex: 2, con: 4, int: 11, wis: 7, cha: 0 },
        // Scholar: Expertise in Arcana (p78).
        expertise: ["arcana"],
        // Expertise: Arcana 5 + 6 x 2 = 17 (p182). Proficient: History, Investigation, Religion 5 + 6 = 11; Perception 1 + 6 = 7.
        skillBonuses: {
          acrobatics: 2,
          "animal-handling": 1,
          arcana: 17,
          athletics: -1,
          deception: 0,
          history: 11,
          insight: 1,
          intimidation: 0,
          investigation: 11,
          medicine: 1,
          nature: 5,
          perception: 7,
          performance: 0,
          persuasion: 0,
          religion: 11,
          "sleight-of-hand": 2,
          stealth: 2,
          survival: 1,
        },
        // 10 + Perception 7 (p22).
        passivePerception: 17,
        // Wizard Subclass: Evoker (p78, p82).
        subclasses: { "srd52:wizard": "srd52:evoker" },
        // Spell Slots, level 20: 4, 3, 3, 3, 3, 2, 2, 1, 1 (p77).
        spellSlots: [4, 3, 3, 3, 3, 2, 2, 1, 1],
        spellcasting: [
          {
            class: "srd52:wizard",
            level: 20,
            ability: "int",
            progression: "full",
            // 8 + Int 5 + PB 6 = 19; Int 5 + PB 6 = +11 (p106).
            ...numbers(5, 6),
            // Cantrips 5, Prepared Spells 25; slots to level 9 (p77).
            cantripCount: 5,
            preparedCount: 25,
            maxSpellLevel: 9,
            cantripChange: "long-rest-one",
            preparedChange: "long-rest-any",
            cantrips: WIZARD_CANTRIPS,
            prepared: preparedKeysAt(20).map(spellOf),
            spellbook: {
              // 6 + 19 x 2 = 44 base + Evocation Savant (2 at 3 + 7 at 5..17 = 9) = 53 (p77, p82).
              count: 53,
              spells: [...SPELLBOOK_SPELLS, ...SAVANT_SPELLS.map(asSavant)],
              ritualAdept: true,
              ritualSpells: ritualSpellsAt(20),
              shortRestPreparedSwap: 1,
            },
          },
        ],
        spells: [...wizardAlwaysPrepared(5, 6), ...highElf(20, 5, 6), ...magicInitiate(5, 6)],
        // Dagger: Dex 2 + PB 6 = +8 (p91).
        weaponAttacks: dagger(8),
      },
    },
  ],
});
