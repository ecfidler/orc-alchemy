// SRD 5.1 (2014) Ranger class and Hunter subclass mechanics (ORC-240).

import type { ClassChoiceSpec2014, ClassOptionChoice2014, ClassRecord2014, SubclassRecord2014 } from "../src/format/srd51-class-schema.ts";
import {
  armorItem,
  cumulativeSchedule,
  equipItem,
  equipmentPackChoice,
  feat,
  fightingStyleChoice,
  languageChoiceSpec,
  NONE_EQUIP_OPTION,
  ONCE_PER_TURN,
  type SkillKey2014,
  STANDARD_ASI_LEVELS,
  simpleMeleeWeaponSubchoice,
  slotCost,
  weaponItem,
} from "./srd51-classes-helpers.ts";

const RANGER_SKILLS: SkillKey2014[] = ["animal-handling", "athletics", "insight", "investigation", "nature", "perception", "stealth", "survival"];

const ALL_STANDARD_LANGUAGES = [
  "draconic",
  "deep-speech",
  "orc",
  "dwarvish",
  "gnomish",
  "sylvan",
  "elvish",
  "abyssal",
  "infernal",
  "celestial",
  "common",
  "undercommon",
  "primordial",
  "giant",
  "halfling",
  "goblin",
];

const FAVORED_ENEMY_TYPES: { key: string; languages?: readonly string[] }[] = [
  { key: "fiend", languages: ALL_STANDARD_LANGUAGES },
  { key: "fey", languages: ["draconic", "elvish", "sylvan", "abyssal", "infernal", "primordial", "aquan", "giant"] },
  { key: "aberration", languages: ["deep-speech", "undercommon", "grell", "slaad"] },
  { key: "plant", languages: ["druidic", "elvish", "sylvan"] },
  { key: "dragon", languages: ["aquan", "draconic", "sylvan"] },
  { key: "celestial", languages: ALL_STANDARD_LANGUAGES },
  { key: "beast", languages: ["giant-elk", "giant-eagle", "giant-owl"] },
  { key: "undead", languages: ALL_STANDARD_LANGUAGES },
  {
    key: "monstrosity",
    languages: [
      "draconic",
      "worg",
      "sylvan",
      "winter-wolf",
      "elvish",
      "abyssal",
      "infernal",
      "hook-horror",
      "sphynx",
      "aquan",
      "celestial",
      "primordial",
      "umber-hulk",
      "goblin",
      "yeti",
    ],
  },
  { key: "ooze" },
  { key: "giant", languages: ["giant", "orc", "undercommon"] },
  { key: "construct", languages: ["modron"] },
  { key: "elemental", languages: ["auran", "terran", "ignan", "aquan"] },
];

const FAVORED_ENEMY_HUMANOIDS: { key: string; name?: string; languages?: readonly string[] }[] = [
  { key: "yuan-ti-pureblood", name: "Yuan-Ti Pureblood", languages: ["abyssal", "draconic"] },
  { key: "troglodyte", languages: ["troglodyte"] },
  { key: "bugbear", languages: ["goblin"] },
  { key: "orc", languages: ["orc"] },
  { key: "kobold", languages: ["draconic"] },
  { key: "gnoll", languages: ["gnoll", "abyssal"] },
  { key: "githyanki", languages: ["gith"] },
  { key: "gitzerai", languages: ["gith"] },
  { key: "hobgoblin", languages: ["goblin"] },
  { key: "thri-kreen", name: "thri kreen", languages: ["thri-kreen"] },
  { key: "merfolk", languages: ["aquan"] },
  { key: "koa-toa", name: "koa toa", languages: ["undercommon"] },
  { key: "bullywug", languages: ["bullywug"] },
  { key: "grimlock", languages: ["undercommon"] },
  { key: "goblin", languages: ["goblin"] },
  { key: "lizardfolk", languages: ["draconic", "abyssal"] },
];

const FAVORED_ENEMIES = { feature: "favored-enemy", label: "Favored enemies" };

/** The language that a favored enemy teaches: fixed when it speaks only one, else a choice. */
function spokenLanguages(level: number, languages: readonly string[] = []): Pick<ClassOptionChoice2014, "choices" | "effects"> {
  if (languages.length === 0) return {};
  return languages.length === 1 ? { effects: { languages: [...languages] } } : { choices: [languageChoiceSpec(level, languages)] };
}

function favoredEnemyChoice(index: 1 | 2 | 3, level: number): ClassChoiceSpec2014 {
  const typeOptions: ClassOptionChoice2014[] = FAVORED_ENEMY_TYPES.map((entry) => ({
    key: entry.key,
    name: entry.key,
    ...spokenLanguages(level, entry.languages),
  }));
  const humanoidOptions: ClassOptionChoice2014[] = FAVORED_ENEMY_HUMANOIDS.map((entry) => ({
    key: entry.key,
    name: entry.name ?? entry.key,
    ...spokenLanguages(level, entry.languages),
  }));
  return {
    selectionKey: `favored-enemy-${index}`,
    name: `Favored Enemy ${index}`,
    level,
    min: 1,
    max: 1,
    tags: level === 1 ? ["class", "ranger"] : ["class", "level", `level-${level}`],
    options: [
      {
        key: "type",
        name: "Type",
        choices: [
          {
            selectionKey: "favored-enemy-type",
            name: "Favored Enemy Type",
            level,
            min: 1,
            max: 1,
            multiselect: true,
            pickFact: FAVORED_ENEMIES,
            ref: ["class", "ranger", "favored-enemy-type"],
            tags: ["class"],
            options: typeOptions,
          },
        ],
      },
      {
        key: "two-humanoid-races",
        name: "Two Humanoid Races",
        choices: [
          {
            selectionKey: "favored-enemy-humanoid-race",
            name: "Favored Enemy Humanoid Race",
            level,
            min: 2,
            max: 2,
            multiselect: true,
            pickFact: FAVORED_ENEMIES,
            ref: ["class", "ranger", "favored-enemy-race"],
            tags: ["class"],
            options: humanoidOptions,
          },
        ],
      },
    ],
  };
}

const FAVORED_TERRAINS = ["arctic", "coast", "desert", "forest", "grassland", "mountain", "swamp", "underdark"];

function favoredTerrainChoice(level: number): ClassChoiceSpec2014 {
  return {
    selectionKey: "favored-terrain",
    name: "Favored Terrain",
    level,
    min: 1,
    max: 1,
    multiselect: true,
    pickFact: { feature: "natural-explorer", label: "Favored terrains" },
    ref: ["class", "ranger", "favored-terrain"],
    tags: level === 1 ? ["class", "ranger"] : ["class", "level", `level-${level}`],
    options: FAVORED_TERRAINS.map((key) => ({ key, name: key })),
  };
}

export const RANGER_CLASS: ClassRecord2014 = {
  key: "ranger",
  name: "Ranger",
  hitDie: 10,
  primaryAbility: ["dex", "wis"],
  subclassLevel: 3,
  subclassSelectionKey: "ranger-archetype",
  subclassTitle: "Ranger Archetype",
  asiLevels: STANDARD_ASI_LEVELS,
  savingThrowProficiencies: ["str", "dex"],
  armorProficiencies: ["light", "medium", "shields"],
  weaponProficiencies: ["simple", "martial"],
  multiclassProficiencies: {
    armor: ["light", "medium", "shields"],
    weapons: ["simple", "martial"],
    skills: { choose: 1, from: RANGER_SKILLS },
  },
  skillChoices: { choose: 3, from: RANGER_SKILLS },
  selectionOrder: [
    "starting-equipment-melee-weapon",
    "favored-enemy-1",
    "favored-terrain",
    "starting-equipment-armor",
    "starting-equipment-equipment-pack",
    "skill-proficiency",
    "multiclass-skill-proficiency",
    "levels",
  ],
  fixedStartingEquipment: [weaponItem("longbow"), equipItem("quiver"), equipItem("arrow", 20)],
  startingEquipmentChoices: [
    {
      selectionKey: "starting-equipment-melee-weapon",
      name: "Starting Equipment: Melee Weapon",
      min: 1,
      max: 1,
      onlyFirstClass: true,
      options: [
        { key: "two-shortswords", name: "Two Shortswords", items: [weaponItem("shortsword", 2)] },
        { key: "simple-melee-weapon", name: "Simple Melee Weapon", choices: [simpleMeleeWeaponSubchoice(2)] },
        NONE_EQUIP_OPTION,
      ],
    },
    {
      selectionKey: "starting-equipment-armor",
      name: "Starting Equipment: Armor",
      min: 1,
      max: 1,
      onlyFirstClass: true,
      options: [
        NONE_EQUIP_OPTION,
        { key: "scale-mail", name: "Scale mail", items: [armorItem("scale-mail")] },
        { key: "leather", name: "Leather", items: [armorItem("leather")] },
      ],
    },
    equipmentPackChoice(["dungeoneers-pack", "explorers-pack"]),
  ],
  choices: [
    favoredEnemyChoice(1, 1),
    favoredTerrainChoice(1),
    fightingStyleChoice("ranger", 2, ["archery", "defense", "dueling", "two-weapon-fighting"], ["class", "level", "level-2"]),
    favoredEnemyChoice(2, 6),
    favoredTerrainChoice(6),
    favoredTerrainChoice(10),
    favoredEnemyChoice(3, 14),
  ],
  spellcasting: {
    ability: "wis",
    progression: "half",
    knownMode: "schedule",
    startLevel: 2,
    spellListKey: "ranger",
    spellSelectionKey: "ranger-spells-known",
    spellsKnownByLevel: cumulativeSchedule({ 2: 2, 3: 3, 5: 4, 7: 5, 9: 6, 11: 7, 13: 8, 15: 9, 17: 10, 19: 11 }, 2),
  },
  features: [
    feat(
      1,
      "Favored Enemy",
      "trait",
      "You have advantage on Wisdom (Survival) checks to track your favored enemies, as well as on Intelligence checks to recall information about them.",
    ),
    feat(
      1,
      "Natural Explorer",
      "trait",
      "You are particularly familiar with one type of natural environment, doubling your proficiency bonus on proficient Intelligence and Wisdom checks related to it and gaining travel benefits.",
    ),
    feat(
      3,
      "Primeval Awareness",
      "action",
      "Use your action and expend one ranger spell slot to sense whether aberrations, celestials, dragons, elementals, fey, fiends, or undead are present within 1 mile (6 miles in favored terrain) for 1 minute per slot level.",
      { cost: slotCost },
    ),
    feat(5, "Extra Attack", "trait", "You can attack twice, instead of once, whenever you take the Attack action on your turn.", {
      effects: { attacksPerAction: 2 },
    }),
    feat(
      8,
      "Land's Stride",
      "trait",
      "Moving through nonmagical difficult terrain costs you no extra movement, and you have advantage on saves against plants magically created or manipulated to impede movement.",
    ),
    feat(
      10,
      "Hide in Plain Sight",
      "trait",
      "Spend 1 minute creating camouflage to gain a +10 bonus to Dexterity (Stealth) checks as long as you remain still against a surface.",
    ),
    feat(
      14,
      "Vanish",
      "bonus-action",
      "You can use the Hide action as a bonus action on your turn, and you can't be tracked by nonmagical means unless you choose to leave a trail.",
    ),
    feat(
      18,
      "Feral Senses",
      "trait",
      "When you attack a creature you can't see, your inability to see it doesn't impose disadvantage on your attack rolls against it, and you sense invisible creatures within 30 feet.",
    ),
    feat(
      20,
      "Foe Slayer",
      "trait",
      "Once on each of your turns, you can add your Wisdom modifier to the attack roll or the damage roll of an attack you make against one of your favored enemies.",
      { uses: ONCE_PER_TURN },
    ),
  ],
  slotCostFeatures: ["Primeval Awareness"],
};

export const HUNTER_SUBCLASS: SubclassRecord2014 = {
  key: "hunter",
  name: "Hunter",
  classKey: "ranger",
  choices: [
    {
      selectionKey: "hunters-prey",
      name: "Hunter's Prey",
      level: 3,
      min: 1,
      max: 1,
      tags: ["class", "hunter", "ranger"],
      options: [
        {
          key: "colossus-slayer",
          name: "Colossus Slayer",
          section: "trait",
          text: "Once per turn, when you hit a creature with a weapon attack, the creature takes an extra 1d8 damage if it's below its hit point maximum.",
          uses: ONCE_PER_TURN,
        },
        {
          key: "giant-killer",
          name: "Giant Killer",
          section: "reaction",
          text: "When a Large or larger creature within 5 feet of you hits or misses you with an attack, you can use your reaction to attack that creature immediately after its attack.",
        },
        {
          key: "horde-breaker",
          name: "Horde Breaker",
          section: "trait",
          text: "Once on each of your turns when you make a weapon attack, you can make another attack with the same weapon against a different creature within 5 feet of the original target and within range.",
          uses: ONCE_PER_TURN,
        },
      ],
    },
    {
      selectionKey: "defensive-tactics",
      name: "Defensive Tactics",
      level: 7,
      min: 1,
      max: 1,
      tags: ["class", "hunter", "ranger"],
      options: [
        {
          key: "escape-the-horde",
          name: "Escape the Horde",
          section: "trait",
          text: "Opportunity attacks against you are made with disadvantage.",
        },
        {
          key: "multiattack-defense",
          name: "Multiattack Defense",
          section: "trait",
          text: "When a creature hits you with an attack, you gain a +4 bonus to AC against all subsequent attacks made by that creature for the rest of the turn.",
        },
        {
          key: "steel-will",
          name: "Steel Will",
          section: "trait",
          text: "You have advantage on saving throws against being frightened.",
        },
      ],
    },
    {
      selectionKey: "multiattack",
      name: "Multiattack",
      level: 11,
      min: 1,
      max: 1,
      tags: ["class", "hunter", "ranger"],
      options: [
        {
          key: "volley",
          name: "Volley",
          section: "action",
          text: "You can use your action to make a ranged attack against any number of creatures within 10 feet of a point you can see within your weapon's range.",
        },
        {
          key: "whirlwind-attack",
          name: "Whirlwind Attack",
          section: "action",
          text: "You can use your action to make a melee attack against any number of creatures within 5 feet of you, with a separate attack roll for each target.",
        },
      ],
    },
    {
      selectionKey: "superior-hunters-defense",
      name: "Superior Hunter's Defense",
      level: 15,
      min: 1,
      max: 1,
      tags: ["class", "hunter", "ranger"],
      options: [
        {
          key: "evasion",
          name: "Evasion",
          section: "trait",
          text: "When subjected to an effect that allows a Dexterity saving throw for half damage, you take no damage on a success and only half damage on a failure.",
        },
        {
          key: "stand-against-the-tide",
          name: "Stand Against the Tide",
          section: "reaction",
          text: "When a hostile creature misses you with a melee attack, you can use your reaction to force that creature to repeat the same attack against another creature of your choice.",
        },
        {
          key: "uncanny-dodge",
          name: "Uncanny Dodge",
          section: "reaction",
          text: "When an attacker that you can see hits you with an attack, you can use your reaction to halve the attack's damage against you.",
        },
      ],
    },
  ],
};
