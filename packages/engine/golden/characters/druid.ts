// The golden Druid (ORC-253): a Rock Gnome Sage Druid, Circle of the Land, at
// levels 1, 5 and 20. The Druid is SRD 5.2.1 p41 to p46, the Gnome p85, the
// Sage p83, the feats p87 to p88, the armor and weapons p89 to p92, the
// spellcasting rules p104 to p106, the spell descriptions p107 to p175.
//
// The choices:
//   Standard Array (p21): Str 8, Dex 13, Con 14, Int 12, Wis 15, Cha 10.
//   Sage (p83): Wis +2, Con +1, so Wis 17, Con 15; Arcana, History; Calligrapher's Supplies; equipment B (50 GP).
//   Magic Initiate (Wizard) of the Sage (p87): Wisdom; Mage Hand and Minor Illusion; Magic Missile.
//   Gnome (p85): Rock Gnome, Wisdom for its spells.
//   Druid skills: Nature, Perception. Starting equipment A (p41).
//   Languages: Elvish and Giant (p20).
//   Primal Order: Magician (p42). The Leather Armor and the Shield of starting equipment A (p41); the Quarterstaff.
//   Druid cantrips: Produce Flame, Shillelagh, and Starry Wisp for the Magician; Poison Spray at level 4;
//   Resistance at level 10 (p41, p42).
//   Prepared spells: the first ones of PREPARED, as many as the Prepared Spells column (p41).
//   Level 3: Circle of the Land, Temperate land (p46).
//   Level 4, Ability Score Improvement: Wis +2 (Wis 19).
//   Level 7, Elemental Fury: Primal Strike (p43).
//   Level 8, Ability Score Improvement: Wis +1, Con +1 (Wis 20, Con 16).
//   Level 12, Ability Score Improvement: Con +2 (Con 18).
//   Level 16, Ability Score Improvement: Dex +2 (Dex 15).
//   Level 19, Epic Boon: Boon of Dimensional Travel, Con +1 (Con 19; the maximum is 30).
//
// Hit Points (p41, p23): 8 at level 1, then the fixed 5 for each level,
// + the current Con modifier for each level.

import type { StrictSelection } from "../../src/core/entity.ts";
import type { Entity2024 } from "../../src/rules2024/evaluate.ts";
import { classLevels, keyOptions, plusOneAndOne, plusTwo, spellMarks, spellNumbers } from "../choices.ts";
import { defineGolden } from "../define.ts";

/** The Druid cantrips in the order that the character learns them. The third is the cantrip of the Magician (p42). */
const CANTRIPS = ["produce-flame", "shillelagh", "starry-wisp", "poison-spray", "resistance"];

/**
 * Known Wild Shape Beast forms in order of learning (SRD 5.2.1 p42):
 * 4 at level 2 (CR <= 1/4, no Fly Speed; the p42 examples), +2 at level 4 (CR <= 1/2, no Fly Speed),
 * +2 at level 8 (CR <= 1, Fly Speed allowed).
 */
const WILD_SHAPE_FORMS = [
  "srd52-monsters:rat",
  "srd52-monsters:riding-horse",
  "srd52-monsters:spider",
  "srd52-monsters:wolf",
  "srd52-monsters:ape",
  "srd52-monsters:black-bear",
  "srd52-monsters:brown-bear",
  "srd52-monsters:owl",
] as const;

const wildShapeCount = (level: number) => (level >= 8 ? 8 : level >= 4 ? 6 : level >= 2 ? 4 : 0);

/**
 * The prepared spells. The first n are the list at a level with n prepared
 * spells, and each of them has a spell level for which the Druid has slots
 * at that level (p41). None is a Circle Spell or Speak with Animals, which
 * the Druid always has prepared.
 */
const PREPARED = [
  // Level 1 spells: 5 at Druid level 2.
  ...["cure-wounds", "faerie-fire", "thunderwave", "entangle", "goodberry"],
  // Level 2 spells from Druid level 3; level 3 spells from 5.
  ...["moonbeam", "barkskin", "call-lightning", "dispel-magic", "revivify"],
  // Level 4 from 7, level 5 from 9, level 6 from 11, 7 from 13, 8 from 15, 9 from 17.
  ...["stoneskin", "wall-of-fire", "mass-cure-wounds", "greater-restoration", "commune-with-nature", "heal", "regenerate", "sunburst", "foresight"],
  ...["true-resurrection", "fire-storm", "heroes-feast"],
];

/** The Cantrips and Prepared Spells columns of the Druid Features table (p41). */
const CANTRIP_COUNT = [2, 2, 2, 3, 3, 3, 3, 3, 3, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4];
const PREPARED_COUNT = [4, 5, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 17, 18, 18, 19, 20, 21, 22];

/** The choices at each Druid level that has one, after level 1 (Primal Order) and level 3 (the subclass and its land). */
const LEVEL_CHOICES: Record<number, StrictSelection[]> = {
  4: [{ key: "ability-score-improvement", option: plusTwo("wis") }],
  7: [{ key: "elemental-fury", option: { key: "primal-strike" } }],
  8: [{ key: "ability-score-improvement", option: plusOneAndOne("wis", "con") }],
  12: [{ key: "ability-score-improvement", option: plusTwo("con") }],
  16: [{ key: "ability-score-improvement", option: plusTwo("dex") }],
  19: [{ key: "epic-boon", option: { key: "srd52:boon-of-dimensional-travel", selections: [{ key: "ability", option: { key: "con" } }] } }],
};

/**
 * The golden Druid at `level`. With `warden`, the Primal Order is the
 * Warden in place of the Magician (p42), so the Druid has one cantrip less.
 * With `land`, the Circle of the Land has that land in place of Temperate.
 */
export function druidAt(level: number, { warden = false, land = "temperate" }: { warden?: boolean; land?: string } = {}): Entity2024 {
  const primalOrder: StrictSelection = { key: "primal-order", option: { key: warden ? "warden" : "magician" } };
  const choicesAt = (n: number): StrictSelection[] => {
    if (n === 1) return [primalOrder];
    if (n === 3) return [{ key: "subclass", option: { key: "srd52:circle-of-the-land", selections: [{ key: "land", option: { key: land } }] } }];
    return LEVEL_CHOICES[n] ?? [];
  };
  const cantrips = warden
    ? CANTRIPS.filter((key) => key !== "starry-wisp").slice(0, CANTRIP_COUNT[level - 1])
    : CANTRIPS.slice(0, CANTRIP_COUNT[level - 1] + 1);
  return {
    values: { name: "Faelar" },
    selections: [
      { key: "ability-scores", option: { key: "standard-array", value: { str: 8, dex: 13, con: 14, int: 12, wis: 15, cha: 10 } } },
      {
        key: "class",
        options: [
          {
            key: "srd52:druid",
            selections: [
              { key: "skill-proficiencies", options: [{ key: "nature" }, { key: "perception" }] },
              { key: "starting-equipment", option: { key: "a" } },
              { key: "levels", options: classLevels(level, choicesAt) },
              { key: "cantrips", options: keyOptions(cantrips) },
              { key: "prepared-spells", options: keyOptions(PREPARED.slice(0, PREPARED_COUNT[level - 1])) },
              ...(level >= 2 ? [{ key: "wild-shape-forms", options: WILD_SHAPE_FORMS.slice(0, wildShapeCount(level)).map((key) => ({ key })) }] : []),
            ],
          },
        ],
      },
      {
        key: "species",
        option: {
          key: "srd52:gnome",
          selections: [{ key: "gnomish-lineage", option: { key: "rock-gnome", selections: [{ key: "spellcasting-ability", option: { key: "wis" } }] } }],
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
                  { key: "plus-two", option: { key: "wis" } },
                  { key: "plus-one", option: { key: "con" } },
                ],
              },
            },
            { key: "spellcasting-ability", option: { key: "wis" } },
            { key: "cantrips", options: keyOptions(["mage-hand", "minor-illusion"]) },
            { key: "level-1-spell", option: { key: "srd52:magic-missile" } },
            { key: "starting-equipment", option: { key: "b" } },
          ],
        },
      },
      { key: "languages", options: [{ key: "srd52:elvish" }, { key: "srd52:giant" }] },
      { key: "armor", option: { key: "srd52:leather-armor" } },
      { key: "shield", option: { key: "srd52:shield" } },
      { key: "weapons", options: [{ key: "srd52:quarterstaff" }] },
    ],
  };
}

/** The values that are the same at each checked level. */
const ALWAYS = {
  // The Gnome: Small, Speed 30 feet, Darkvision 60 feet (p85).
  size: "small",
  speed: 30,
  darkvision: 60,
  lineage: "rock-gnome",
  // Druid: Nature, Perception. Sage: Arcana, History (p41, p83).
  skillProficiencies: ["nature", "perception", "arcana", "history"],
  // Simple weapons; the Magician gets no more (p41, p42).
  weaponProficiencies: ["simple"],
  // Light armor and Shields (p41).
  armorTraining: ["light", "shield"],
  // Druid: Herbalism Kit. Sage: Calligrapher's Supplies (p41, p83).
  toolProficiencies: ["srd52:herbalism-kit", "srd52:calligraphers-supplies"],
  // Common, Druidic, and the two Standard Languages of the choice (p20, p42).
  languages: ["srd52:common", "srd52:druidic", "srd52:elvish", "srd52:giant"],
  // The Leather Armor and the Shield of Druid starting equipment A (p41).
  wornArmor: "srd52:leather-armor",
  wornArmorCategory: "light",
  shield: true,
  // Leather Armor: no Stealth Disadvantage (p92).
  stealthDisadvantage: false,
  // Saving throws: Intelligence and Wisdom (p41).
  savingThrowProficiencies: ["int", "wis"],
  // The Druid has no Extra Attack (p41).
  attacksPerAction: 1,
  // Small/Medium: Str 8 x 15 = 120; drag, lift or push: x 30 = 240 (p178).
  carryingCapacity: 120,
  dragLiftPush: 240,
  // Druid starting equipment A: 9 GP. Sage B: 50 GP (p41, p83). 9 + 50 = 59.
  gold: 59,
} as const;

/** The Quarterstaff: Simple Melee, 1d6 Bludgeoning, Versatile (1d8), Str -1; the Druid has no Weapon Mastery (p91, p41). */
const quarterstaff = (bonus: number) => [
  {
    weapon: "srd52:quarterstaff",
    name: "Quarterstaff",
    attackBonus: bonus,
    damage: "1d6-1",
    versatileDamage: "1d8-1",
    damageType: "srd52:bludgeoning",
    properties: ["versatile"],
    mastery: null,
    disadvantage: false,
  },
];

const longRest = [{ on: "long-rest", amount: "all" }] as const;

/** Druidic: Speak with Animals (p164, Ritual), always prepared, a Druid spell with Wisdom (p42). */
const druidic = (wis: number, proficiency: number) => [
  {
    ...spellMarks("speak-with-animals", "Speak with Animals", 1, false, true),
    source: "srd52:druid",
    ability: "wis" as const,
    ...spellNumbers(wis, proficiency),
  },
];

/**
 * The Temperate Circle Spells to `level` (p46): Misty Step (p150), Shocking Grasp (p162), Sleep (p163,
 * Concentration) at 3; Lightning Bolt (p144) at 5; Freedom of Movement (p134) at 7; Tree Stride (p170,
 * Concentration) at 9. They are Druid spells with Wisdom (p41).
 */
const temperate = (level: number, wis: number, proficiency: number) =>
  [
    ...(level >= 3
      ? [spellMarks("misty-step", "Misty Step", 2), spellMarks("shocking-grasp", "Shocking Grasp", 0), spellMarks("sleep", "Sleep", 1, true)]
      : []),
    ...(level >= 5 ? [spellMarks("lightning-bolt", "Lightning Bolt", 3)] : []),
    ...(level >= 7 ? [spellMarks("freedom-of-movement", "Freedom of Movement", 4)] : []),
    ...(level >= 9 ? [spellMarks("tree-stride", "Tree Stride", 5, true)] : []),
  ].map((spell) => ({ ...spell, source: "srd52:circle-of-the-land", ability: "wis" as const, ...spellNumbers(wis, proficiency) }));

/** The Rock Gnome cantrips, with Wisdom (p85): Mending (p148) and Prestidigitation (p154). */
const rockGnome = (wis: number, proficiency: number) =>
  [spellMarks("mending", "Mending", 0), spellMarks("prestidigitation", "Prestidigitation", 0)].map((spell) => ({
    ...spell,
    source: "srd52:gnome",
    ability: "wis" as const,
    ...spellNumbers(wis, proficiency),
  }));

/** The spells of Magic Initiate (Wizard) with Wisdom: Mage Hand (p145), Minor Illusion (p149), Magic Missile (p146), one cast each Long Rest (p87). */
const magicInitiate = (wis: number, proficiency: number) => {
  const from = { source: "srd52:magic-initiate", list: "srd52:wizard", ability: "wis" as const, ...spellNumbers(wis, proficiency) };
  return [
    { ...spellMarks("mage-hand", "Mage Hand", 0), ...from },
    { ...spellMarks("minor-illusion", "Minor Illusion", 0), ...from },
    { ...spellMarks("magic-missile", "Magic Missile", 1), ...from, uses: { amount: 1, recover: longRest } },
  ];
};

/** The Druid cantrips: Produce Flame (p156), Shillelagh (p162), Starry Wisp (p165), Poison Spray (p153). */
const DRUID_CANTRIPS = [
  spellMarks("produce-flame", "Produce Flame", 0),
  spellMarks("shillelagh", "Shillelagh", 0),
  spellMarks("starry-wisp", "Starry Wisp", 0),
  spellMarks("poison-spray", "Poison Spray", 0),
];

/** The first prepared spells: Cure Wounds (p121), Faerie Fire (p129, Concentration), Thunderwave (p169), Entangle (p128, Concentration). */
const FIRST_PREPARED = [
  spellMarks("cure-wounds", "Cure Wounds", 1),
  spellMarks("faerie-fire", "Faerie Fire", 1, true),
  spellMarks("thunderwave", "Thunderwave", 1),
  spellMarks("entangle", "Entangle", 1, true),
];

/** The prepared spells at level 5, after FIRST_PREPARED. */
const LEVEL_5_PREPARED = [
  ...FIRST_PREPARED,
  // Goodberry (p137), Moonbeam (p150, Concentration), Barkskin (p112).
  spellMarks("goodberry", "Goodberry", 1),
  spellMarks("moonbeam", "Moonbeam", 2, true),
  spellMarks("barkskin", "Barkskin", 2),
  // Call Lightning (p114, Concentration), Dispel Magic (p124).
  spellMarks("call-lightning", "Call Lightning", 3, true),
  spellMarks("dispel-magic", "Dispel Magic", 3),
];

export const druid = defineGolden({
  name: "Druid (Rock Gnome Sage, Circle of the Land)",
  checks: [
    {
      level: 1,
      entity: druidAt(1),
      expected: {
        ...ALWAYS,
        // Wis 15 + 2 = 17, Con 14 + 1 = 15 (p83).
        abilities: { str: 8, dex: 13, con: 15, int: 12, wis: 17, cha: 10 },
        // (score - 10) / 2, rounded down (p6).
        abilityModifiers: { str: -1, dex: 1, con: 2, int: 1, wis: 3, cha: 0 },
        // Druid Features table, levels 1 to 4: +2 (p41).
        proficiencyBonus: 2,
        // 8 + Con 2 = 10 (p41, p23).
        maxHitPoints: 10,
        // One d8 Hit Point Die for each Druid level: 1 (p41).
        hitPointDice: { d8: 1 },
        // Leather Armor 11 + Dex 1 + Shield 2 = 14 (p92).
        armorClass: 14,
        // Dex 13: +1 (p22).
        initiative: 1,
        // Int 1 + 2 = 3, Wis 3 + 2 = 5; the others are the modifier (p22).
        saveBonuses: { str: -1, dex: 1, con: 2, int: 3, wis: 5, cha: 0 },
        // Proficient: History 1 + 2 = 3, Perception 3 + 2 = 5. Arcana and Nature: 1 + 2, and the Magician adds
        // Wis 3 (minimum 1): 6 (p42). The others are the modifier (p14, p22).
        skillBonuses: {
          acrobatics: 1,
          "animal-handling": 3,
          arcana: 6,
          athletics: -1,
          deception: 0,
          history: 3,
          insight: 3,
          intimidation: 0,
          investigation: 1,
          medicine: 3,
          nature: 6,
          perception: 5,
          performance: 0,
          persuasion: 0,
          religion: 1,
          "sleight-of-hand": 1,
          stealth: 1,
          survival: 3,
        },
        // 10 + Perception 5 (p22).
        passivePerception: 15,
        // No Druid Subclass before level 3 (p41).
        subclasses: {},
        // Wild Shape column, level 1: none (p41).
        classColumns: { "srd52:druid": { "wild-shape-uses": 0 } },
        // Wild Shape comes at level 2 (p42).
        wildShape: null,
        resistances: [],
        conditionImmunities: [],
        // Spell Slots, level 1: two of level 1 (p41).
        spellSlots: [2, 0, 0, 0, 0, 0, 0, 0, 0],
        spellcasting: [
          {
            class: "srd52:druid",
            level: 1,
            ability: "wis",
            progression: "full",
            // 8 + Wis 3 + PB 2 = 13; Wis 3 + PB 2 = +5 (p106).
            ...spellNumbers(3, 2),
            // Cantrips 2, and 1 for the Magician; Prepared Spells 4 (p41, p42).
            cantripCount: 3,
            preparedCount: 4,
            maxSpellLevel: 1,
            // A cantrip on each Druid level; the prepared spells after each Long Rest (p41).
            cantripChange: "level-one",
            preparedChange: "long-rest-any",
            cantrips: DRUID_CANTRIPS.slice(0, 3),
            prepared: FIRST_PREPARED,
          },
        ],
        spells: [...druidic(3, 2), ...rockGnome(3, 2), ...magicInitiate(3, 2)],
        // Quarterstaff: Str -1 + PB 2 = +1 (p91).
        weaponAttacks: quarterstaff(1),
      },
    },
    {
      level: 5,
      entity: druidAt(5),
      expected: {
        ...ALWAYS,
        // Wis 17 + 2 = 19 at level 4 (p87).
        abilities: { str: 8, dex: 13, con: 15, int: 12, wis: 19, cha: 10 },
        // (score - 10) / 2, rounded down (p6).
        abilityModifiers: { str: -1, dex: 1, con: 2, int: 1, wis: 4, cha: 0 },
        // Levels 5 to 8: +3 (p41).
        proficiencyBonus: 3,
        // 8 + 5 x 4 = 28, + Con 2 x 5 = 10: 38 (p41, p23).
        maxHitPoints: 38,
        // One d8 Hit Point Die for each Druid level: 5 (p41).
        hitPointDice: { d8: 5 },
        // 11 + 1 + 2 (p92).
        armorClass: 14,
        // Dex 13: +1 (p22).
        initiative: 1,
        // Int 1 + 3 = 4, Wis 4 + 3 = 7 (p22).
        saveBonuses: { str: -1, dex: 1, con: 2, int: 4, wis: 7, cha: 0 },
        // Proficient: History 1 + 3 = 4, Perception 4 + 3 = 7. Arcana and Nature: 1 + 3 + Wis 4 = 8 (p42).
        // The others are the modifier (p14, p22).
        skillBonuses: {
          acrobatics: 1,
          "animal-handling": 4,
          arcana: 8,
          athletics: -1,
          deception: 0,
          history: 4,
          insight: 4,
          intimidation: 0,
          investigation: 1,
          medicine: 4,
          nature: 8,
          perception: 7,
          performance: 0,
          persuasion: 0,
          religion: 1,
          "sleight-of-hand": 1,
          stealth: 1,
          survival: 4,
        },
        // 10 + Perception 7 (p22).
        passivePerception: 17,
        // Druid Subclass at level 3: Circle of the Land (p41, p46).
        subclasses: { "srd52:druid": "srd52:circle-of-the-land" },
        // Wild Shape column, level 5: 2 (p41).
        classColumns: { "srd52:druid": { "wild-shape-uses": 2 } },
        // Beast Shapes, level 4: 6 known forms, CR 1/2, no Fly Speed (p42).
        wildShape: { knownForms: 6, maxChallengeRating: 0.5, flySpeed: false, forms: [...WILD_SHAPE_FORMS.slice(0, 6)] },
        // Nature's Ward comes at level 10 (p46).
        resistances: [],
        conditionImmunities: [],
        // Spell Slots, level 5: 4, 3, 2 (p41).
        spellSlots: [4, 3, 2, 0, 0, 0, 0, 0, 0],
        spellcasting: [
          {
            class: "srd52:druid",
            level: 5,
            ability: "wis",
            progression: "full",
            // 8 + Wis 4 + PB 3 = 15; Wis 4 + PB 3 = +7 (p106).
            ...spellNumbers(4, 3),
            // Cantrips 3 + 1, Prepared Spells 9; slots to level 3 (p41).
            cantripCount: 4,
            preparedCount: 9,
            maxSpellLevel: 3,
            cantripChange: "level-one",
            preparedChange: "long-rest-any",
            cantrips: DRUID_CANTRIPS,
            prepared: LEVEL_5_PREPARED,
          },
        ],
        spells: [...druidic(4, 3), ...temperate(5, 4, 3), ...rockGnome(4, 3), ...magicInitiate(4, 3)],
        // Quarterstaff: Str -1 + PB 3 = +2 (p91).
        weaponAttacks: quarterstaff(2),
      },
    },
    {
      level: 20,
      entity: druidAt(20),
      expected: {
        ...ALWAYS,
        // Wis 17 + 2 + 1 = 20. Con 15 + 1 + 2, then the Boon + 1 = 19 (max 30). Dex 13 + 2 = 15 (p87, p88).
        abilities: { str: 8, dex: 15, con: 19, int: 12, wis: 20, cha: 10 },
        // (score - 10) / 2, rounded down (p6).
        abilityModifiers: { str: -1, dex: 2, con: 4, int: 1, wis: 5, cha: 0 },
        // Levels 17 to 20: +6 (p41).
        proficiencyBonus: 6,
        // 8 + 5 x 19 = 103, + Con 4 x 20 = 80: 183 (p41, p23).
        maxHitPoints: 183,
        // One d8 Hit Point Die for each Druid level: 20 (p41).
        hitPointDice: { d8: 20 },
        // Leather Armor 11 + Dex 2 + Shield 2 = 15 (p92).
        armorClass: 15,
        // Dex 15: +2 (p22).
        initiative: 2,
        // Int 1 + 6 = 7, Wis 5 + 6 = 11 (p22).
        saveBonuses: { str: -1, dex: 2, con: 4, int: 7, wis: 11, cha: 0 },
        // Proficient: History 1 + 6 = 7, Perception 5 + 6 = 11. Arcana and Nature: 1 + 6 + Wis 5 = 12 (p42).
        // The others are the modifier (p14, p22).
        skillBonuses: {
          acrobatics: 2,
          "animal-handling": 5,
          arcana: 12,
          athletics: -1,
          deception: 0,
          history: 7,
          insight: 5,
          intimidation: 0,
          investigation: 1,
          medicine: 5,
          nature: 12,
          perception: 11,
          performance: 0,
          persuasion: 0,
          religion: 1,
          "sleight-of-hand": 2,
          stealth: 2,
          survival: 5,
        },
        // 10 + Perception 11 (p22).
        passivePerception: 21,
        // Druid Subclass at level 3: Circle of the Land (p41, p46).
        subclasses: { "srd52:druid": "srd52:circle-of-the-land" },
        // Wild Shape column, level 20: 4 (p41).
        classColumns: { "srd52:druid": { "wild-shape-uses": 4 } },
        // Beast Shapes, level 8: 8 known forms, CR 1, a Fly Speed (p42).
        wildShape: { knownForms: 8, maxChallengeRating: 1, flySpeed: true, forms: [...WILD_SHAPE_FORMS] },
        // Nature's Ward, Temperate: Lightning, and immune to the Poisoned condition (p46).
        resistances: ["srd52:lightning"],
        conditionImmunities: ["srd52:poisoned"],
        // Spell Slots, level 20: 4, 3, 3, 3, 3, 2, 2, 1, 1 (p41).
        spellSlots: [4, 3, 3, 3, 3, 2, 2, 1, 1],
        spellcasting: [
          {
            class: "srd52:druid",
            level: 20,
            ability: "wis",
            progression: "full",
            // 8 + Wis 5 + PB 6 = 19; Wis 5 + PB 6 = +11 (p106).
            ...spellNumbers(5, 6),
            // Cantrips 4 + 1, Prepared Spells 22; slots to level 9 (p41).
            cantripCount: 5,
            preparedCount: 22,
            maxSpellLevel: 9,
            cantripChange: "level-one",
            preparedChange: "long-rest-any",
            // Resistance (p158, Concentration) at level 10.
            cantrips: [...DRUID_CANTRIPS, spellMarks("resistance", "Resistance", 0, true)],
            prepared: [
              ...LEVEL_5_PREPARED,
              // Revivify (p159). Stoneskin (p165) and Wall of Fire (p172): Concentration.
              spellMarks("revivify", "Revivify", 3),
              spellMarks("stoneskin", "Stoneskin", 4, true),
              spellMarks("wall-of-fire", "Wall of Fire", 4, true),
              // Mass Cure Wounds (p147), Greater Restoration (p137).
              spellMarks("mass-cure-wounds", "Mass Cure Wounds", 5),
              spellMarks("greater-restoration", "Greater Restoration", 5),
              // Commune with Nature (p116): "1 minute or Ritual", a Ritual.
              spellMarks("commune-with-nature", "Commune with Nature", 5, false, true),
              // Heal (p139), Regenerate (p158), Sunburst (p167), Foresight (p134), True Resurrection (p170),
              // Fire Storm (p132), Heroes' Feast (p140).
              spellMarks("heal", "Heal", 6),
              spellMarks("regenerate", "Regenerate", 7),
              spellMarks("sunburst", "Sunburst", 8),
              spellMarks("foresight", "Foresight", 9),
              spellMarks("true-resurrection", "True Resurrection", 9),
              spellMarks("fire-storm", "Fire Storm", 7),
              spellMarks("heroes-feast", "Heroes' Feast", 6),
            ],
          },
        ],
        spells: [...druidic(5, 6), ...temperate(20, 5, 6), ...rockGnome(5, 6), ...magicInitiate(5, 6)],
        // Quarterstaff: Str -1 + PB 6 = +5 (p91).
        weaponAttacks: quarterstaff(5),
      },
    },
  ],
});
