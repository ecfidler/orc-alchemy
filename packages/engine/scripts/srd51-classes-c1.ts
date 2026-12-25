// SRD 5.1 (2014) Rogue & Sorcerer classes and subclasses mechanics (ORC-240).

import type { ClassChoiceSpec2014, ClassOptionChoice2014, ClassRecord2014, SubclassRecord2014 } from "../src/format/srd51-class-schema.ts";
import {
  armorItem,
  chosenCost,
  cumulativeSchedule,
  equipItem,
  equipmentPackChoice,
  feat,
  fixedCost,
  NONE_EQUIP_OPTION,
  ONCE_PER_TURN,
  type SkillKey2014,
  STANDARD_ASI_LEVELS,
  simpleWeaponSubchoice,
  spellcastingFocusChoice,
  weaponItem,
} from "./srd51-classes-helpers.ts";

// Rogue & Thief

const ROGUE_SKILLS: SkillKey2014[] = [
  "acrobatics",
  "athletics",
  "deception",
  "insight",
  "intimidation",
  "investigation",
  "perception",
  "performance",
  "persuasion",
  "sleight-of-hand",
  "stealth",
];

function rogueExpertiseChoice(level: number): ClassChoiceSpec2014 {
  return {
    selectionKey: "expertise",
    name: "Expertise",
    level,
    min: 1,
    max: 1,
    tags: level === 1 ? ["expertise", "profs", "rogue", "skill-profs"] : ["expertise", "level", `level-${level}`, "profs", "skill-profs"],
    options: [
      {
        key: "two-skills",
        name: "Two Skills",
        choices: [
          {
            selectionKey: "two-skills",
            name: "Skill Expertise",
            level,
            min: 2,
            max: 2,
            multiselect: true,
            ref: ["skill-expertise"],
            tags: ["expertise", "profs"],
            optionPool: { kind: "expertise" },
          },
        ],
      },
      {
        key: "one-skill-thieves-tools",
        name: "One Skill/Thieves' Tools",
        section: "trait",
        text: "Your proficiency bonus is doubled for any ability check you make that uses thieves' tools.",
        effects: { toolExpertise: ["thieves-tools"] },
        choices: [
          {
            selectionKey: "one-skill-thieves-tools",
            name: "Skill Expertise",
            level,
            min: 1,
            max: 1,
            multiselect: true,
            ref: ["skill-expertise"],
            tags: ["expertise", "profs"],
            optionPool: { kind: "expertise" },
          },
        ],
      },
    ],
  };
}

const SNEAK_ATTACK_LEVEL_EFFECTS = [3, 5, 7, 9, 11, 13, 15, 17, 19].map((level, idx) => ({
  level,
  effects: { sneakAttackDice: idx + 2 },
}));

export const ROGUE_CLASS: ClassRecord2014 = {
  key: "rogue",
  name: "Rogue",
  hitDie: 8,
  primaryAbility: ["dex"],
  subclassLevel: 3,
  subclassSelectionKey: "roguish-archetype",
  subclassTitle: "Roguish Archetype",
  asiLevels: [4, 8, 10, 12, 16, 19],
  savingThrowProficiencies: ["dex", "int"],
  armorProficiencies: ["light"],
  weaponProficiencies: ["simple", "crossbow-hand", "longsword", "rapier", "shortsword"],
  toolProficiencies: ["thieves-tools"],
  multiclassProficiencies: {
    armor: ["light"],
    tools: ["thieves-tools"],
    skills: { choose: 1, from: ROGUE_SKILLS },
  },
  skillChoices: { choose: 4, from: ROGUE_SKILLS },
  selectionOrder: [
    "starting-equipment-additional-weapon",
    "expertise",
    "starting-equipment-melee-weapon",
    "starting-equipment-equipment-pack",
    "skill-proficiency",
    "multiclass-skill-proficiency",
    "levels",
  ],
  fixedStartingEquipment: [armorItem("leather"), weaponItem("dagger", 2), equipItem("thieves-tools")],
  startingEquipmentChoices: [
    {
      selectionKey: "starting-equipment-additional-weapon",
      name: "Starting Equipment: Additional Weapon",
      min: 1,
      max: 1,
      onlyFirstClass: true,
      options: [
        {
          key: "shortbow-quiver-20-arrows",
          name: "Shortbow, Quiver, 20 Arrows",
          items: [weaponItem("shortbow"), equipItem("quiver"), equipItem("arrow", 20)],
        },
        { key: "shortsword", name: "Shortsword", items: [weaponItem("shortsword")] },
        NONE_EQUIP_OPTION,
      ],
    },
    {
      selectionKey: "starting-equipment-melee-weapon",
      name: "Starting Equipment: Melee Weapon",
      min: 1,
      max: 1,
      onlyFirstClass: true,
      options: [
        NONE_EQUIP_OPTION,
        { key: "rapier", name: "Rapier", items: [weaponItem("rapier")] },
        { key: "shortsword", name: "Shortsword", items: [weaponItem("shortsword")] },
      ],
    },
    equipmentPackChoice(["burglars-pack", "dungeoneers-pack", "explorers-pack"]),
  ],
  choices: [rogueExpertiseChoice(1), rogueExpertiseChoice(6)],
  features: [
    feat(
      1,
      "Sneak Attack",
      "trait",
      "Once per turn, deal an extra 1d6 damage (increasing at odd rogue levels up to 10d6) to one creature you hit with a finesse or ranged weapon if you have advantage or an ally is within 5 feet of the target.",
      { uses: ONCE_PER_TURN, effects: { sneakAttackDice: 1 } },
    ),
    feat(1, "Thieves' Cant", "trait", "You know thieves' cant, a secret mix of dialect, jargon, and code used to hide messages in normal conversation."),
    feat(2, "Cunning Action", "bonus-action", "You can take a bonus action on each of your turns in combat to take the Dash, Disengage, or Hide action.", {
      uses: ONCE_PER_TURN,
    }),
    feat(
      5,
      "Uncanny Dodge",
      "reaction",
      "When an attacker that you can see hits you with an attack, you can use your reaction to halve the attack's damage against you.",
    ),
    feat(
      7,
      "Evasion",
      "trait",
      "When subjected to an effect that allows a Dexterity saving throw for half damage, you take no damage on a success and only half damage on a failure.",
    ),
    feat(
      11,
      "Reliable Talent",
      "trait",
      "Whenever you make an ability check that lets you add your proficiency bonus, you can treat a d20 roll of 9 or lower as a 10.",
    ),
    feat(14, "Blindsense", "trait", "If you are able to hear, you are aware of the location of any hidden or invisible creature within 10 feet of you."),
    feat(15, "Slippery Mind", "trait", "You gain proficiency in Wisdom saving throws.", {
      effects: { savingThrowProficiencies: ["wis"] },
    }),
    feat(18, "Elusive", "trait", "No attack roll has advantage against you while you aren't incapacitated."),
    feat(
      20,
      "Stroke of Luck",
      "trait",
      "If your attack misses a target within range, you can turn the miss into a hit; alternatively, if you fail an ability check, you can treat the d20 roll as a 20.",
      {
        uses: { amount: { kind: "number", value: 1 }, recharge: "short-rest" },
      },
    ),
  ],
  levelEffects: SNEAK_ATTACK_LEVEL_EFFECTS,
};

export const THIEF_SUBCLASS: SubclassRecord2014 = {
  key: "thief",
  name: "Thief",
  classKey: "rogue",
  features: [
    feat(
      3,
      "Fast Hands",
      "bonus-action",
      "You can use the bonus action granted by your Cunning Action to make a Dexterity (Sleight of Hand) check, use your thieves' tools to disarm a trap or open a lock, or take the Use an Object action.",
    ),
    feat(
      3,
      "Second-Story Work",
      "trait",
      "Climbing no longer costs you extra movement, and when you make a running jump, the distance you cover increases by a number of feet equal to your Dexterity modifier.",
    ),
    feat(9, "Supreme Sneak", "trait", "You have advantage on a Dexterity (Stealth) check if you move no more than half your speed on the same turn."),
    feat(13, "Use Magic Device", "trait", "You ignore all class, race, and level requirements on the use of magic items."),
    feat(
      17,
      "Thief's Reflexes",
      "trait",
      "You can take two turns during the first round of any combat: one at your normal initiative and a second at your initiative minus 10 (unless surprised).",
    ),
  ],
};

// Sorcerer & Draconic Bloodline

const METAMAGIC_OPTIONS: ClassOptionChoice2014[] = [
  {
    key: "careful-spell",
    name: "Careful Spell",
    section: "trait",
    cost: fixedCost(1),
    text: "Spend 1 sorcery point when casting a spell requiring a saving throw to let up to your Charisma modifier creatures (minimum 1) automatically succeed on the save.",
  },
  {
    key: "distant-spell",
    name: "Distant Spell",
    section: "trait",
    cost: fixedCost(1),
    text: "Spend 1 sorcery point to double the range of a spell with a range of 5 feet or greater, or make a touch spell have a range of 30 feet.",
  },
  {
    key: "empowered-spell",
    name: "Empowered Spell",
    section: "trait",
    cost: fixedCost(1),
    text: "Spend 1 sorcery point when rolling damage for a spell to reroll up to your Charisma modifier damage dice (minimum 1) and use the new rolls.",
  },
  {
    key: "extended-spell",
    name: "Extended Spell",
    section: "trait",
    cost: fixedCost(1),
    text: "Spend 1 sorcery point when casting a spell with a duration of 1 minute or longer to double its duration, to a maximum of 24 hours.",
  },
  {
    key: "heightened-spell",
    name: "Heightened Spell",
    section: "trait",
    cost: fixedCost(3),
    text: "Spend 3 sorcery points when casting a spell that forces a saving throw to give one target disadvantage on its first saving throw against the spell.",
  },
  {
    key: "quickened-spell",
    name: "Quickened Spell",
    section: "trait",
    cost: fixedCost(2),
    text: "Spend 2 sorcery points when casting a spell with a casting time of 1 action to change its casting time to 1 bonus action for this casting.",
  },
  {
    key: "subtle-spell",
    name: "Subtle Spell",
    section: "trait",
    cost: fixedCost(1),
    text: "Spend 1 sorcery point when casting a spell to cast it without any somatic or verbal components.",
  },
  {
    key: "twinned-spell",
    name: "Twinned Spell",
    section: "trait",
    cost: chosenCost,
    text: "Spend sorcery points equal to a single-target spell's level (1 for a cantrip) to target a second creature in range with the same spell.",
  },
];

function metamagicChoice(level: number, count: number): ClassChoiceSpec2014 {
  return {
    selectionKey: "metamagic",
    name: "Metamagic",
    level,
    min: count,
    max: count,
    ...(count > 1 ? { multiselect: true } : {}),
    pickGroup: "metamagic",
    ref: ["class", "sorcerer", "metamagic"],
    tags: ["class", "level", `level-${level}`],
    options: METAMAGIC_OPTIONS,
  };
}

export const SORCERER_CLASS: ClassRecord2014 = {
  key: "sorcerer",
  name: "Sorcerer",
  hitDie: 6,
  primaryAbility: ["cha"],
  subclassLevel: 1,
  subclassSelectionKey: "sorcerous-origin",
  subclassTitle: "Sorcerous Origin",
  asiLevels: STANDARD_ASI_LEVELS,
  savingThrowProficiencies: ["con", "cha"],
  armorProficiencies: [],
  weaponProficiencies: ["dagger", "dart", "sling", "quarterstaff", "crossbow-light"],
  skillChoices: {
    choose: 2,
    from: ["arcana", "deception", "insight", "intimidation", "persuasion", "religion"],
  },
  fixedStartingEquipment: [weaponItem("dagger", 2)],
  startingEquipmentChoices: [
    {
      selectionKey: "starting-equipment-weapon",
      name: "Starting Equipment: Weapon",
      min: 1,
      max: 1,
      onlyFirstClass: true,
      options: [
        {
          key: "light-crossbow",
          name: "Light Crossbow",
          items: [weaponItem("crossbow-light"), equipItem("crossbow-bolt", 20)],
        },
        { key: "simple-weapon", name: "Simple Weapon", choices: [simpleWeaponSubchoice()] },
        NONE_EQUIP_OPTION,
      ],
    },
    equipmentPackChoice(["dungeoneers-pack", "explorers-pack"]),
    spellcastingFocusChoice(),
  ],
  choices: [metamagicChoice(3, 2), metamagicChoice(10, 1), metamagicChoice(17, 1)],
  spellcasting: {
    ability: "cha",
    progression: "full",
    knownMode: "schedule",
    spellListKey: "sorcerer",
    cantripSelectionKey: "sorcerer-cantrips-known",
    spellSelectionKey: "sorcerer-spells-known",
    cantripsKnownByLevel: cumulativeSchedule({ 1: 4, 4: 5, 10: 6 }),
    spellsKnownByLevel: cumulativeSchedule({
      1: 2,
      2: 3,
      3: 4,
      4: 5,
      5: 6,
      6: 7,
      7: 8,
      8: 9,
      9: 10,
      10: 11,
      11: 12,
      13: 13,
      15: 14,
      17: 15,
    }),
  },
  features: [
    feat(2, "Font of Magic", "trait", "You tap into a deep wellspring of magic within yourself, represented by sorcery points equal to your sorcerer level."),
    feat(
      2,
      "Flexible Casting",
      "bonus-action",
      "As a bonus action on your turn, transform unexpended sorcery points into spell slots (1st: 2, 2nd: 3, 3rd: 5, 4th: 6, 5th: 7) or convert a spell slot into sorcery points equal to the slot's level.",
      { partOf: "Font of Magic" },
    ),
    feat(20, "Sorcerous Restoration", "trait", "You regain 4 expended sorcery points whenever you finish a short rest."),
  ],
  resources: [
    {
      key: "sorcery-points",
      name: "Sorcery Points",
      level: 2,
      replaces: "Font of Magic",
      unit: { one: "sorcery point", many: "sorcery points" },
      amount: { kind: "level" },
      rest: [
        { rest: "long", amount: "all" },
        { rest: "short", amount: 4, from: 20 },
      ],
      options: [
        {
          selection: "metamagic",
          costs: {
            "Careful Spell": fixedCost(1),
            "Distant Spell": fixedCost(1),
            "Empowered Spell": fixedCost(1),
            "Extended Spell": fixedCost(1),
            "Heightened Spell": fixedCost(3),
            "Quickened Spell": fixedCost(2),
            "Subtle Spell": fixedCost(1),
            "Twinned Spell": chosenCost,
          },
        },
        { feature: "Elemental Affinity", cost: fixedCost(1) },
        { feature: "Draconic Presence", cost: fixedCost(5) },
        { feature: "Flexible Casting", cost: chosenCost },
      ],
    },
  ],
};

const DRACONIC_ANCESTRIES: { key: string; name: string; damage: string }[] = [
  { key: "black", name: "Black", damage: "acid" },
  { key: "blue", name: "Blue", damage: "lightning" },
  { key: "brass", name: "Brass", damage: "fire" },
  { key: "bronze", name: "Bronze", damage: "lightning" },
  { key: "copper", name: "Copper", damage: "acid" },
  { key: "gold", name: "Gold", damage: "fire" },
  { key: "green", name: "Green", damage: "poison" },
  { key: "red", name: "Red", damage: "fire" },
  { key: "silver", name: "Silver", damage: "cold" },
  { key: "white", name: "White", damage: "cold" },
];

export const DRACONIC_SUBCLASS: SubclassRecord2014 = {
  key: "draconic-bloodline",
  name: "Draconic Bloodline",
  classKey: "sorcerer",
  choices: [
    {
      selectionKey: "draconic-ancestry-type",
      name: "Draconic Ancestry Type",
      level: 1,
      min: 1,
      max: 1,
      tags: ["class", "draconic-bloodline", "sorcerer"],
      options: DRACONIC_ANCESTRIES.map((dragon) => ({
        key: dragon.key,
        name: dragon.name,
        text: `Draconic ancestry: ${dragon.name} dragon (associated damage type: ${dragon.damage}).`,
      })),
    },
  ],
  features: [
    feat(
      1,
      "Dragon Ancestor",
      "trait",
      "You can speak, read, and write Draconic, and whenever you make a Charisma check when interacting with dragons, your proficiency bonus is doubled if it applies to the check.",
      { effects: { languages: ["draconic"] } },
    ),
    feat(
      1,
      "Draconic Resilience",
      "trait",
      "Your hit point maximum increases by 1 at 1st level and by 1 whenever you gain a sorcerer level. Additionally, when you aren't wearing armor, your AC equals 13 + your Dexterity modifier.",
      {
        effects: {
          armorClassFormula: {
            key: "draconic-resilience",
            name: "Draconic Resilience (13 + DEX)",
            base: 13,
            abilities: ["dex"],
            shield: true,
          },
          hpPerLevel: { classKey: "sorcerer", amount: 1 },
        },
      },
    ),
    feat(
      6,
      "Elemental Affinity",
      "trait",
      "When you cast a spell that deals damage of the type associated with your draconic ancestry, add your Charisma modifier to one damage roll; you can also spend 1 sorcery point to gain resistance to that damage type for 1 hour.",
    ),
    feat(
      14,
      "Dragon Wings",
      "bonus-action",
      "As a bonus action on your turn, sprout dragon wings from your back, gaining a flying speed equal to your current speed until you dismiss them as a bonus action.",
    ),
    feat(
      18,
      "Draconic Presence",
      "action",
      "As an action, spend 5 sorcery points to exude an aura of awe or fear in a 60-foot radius for 1 minute (concentration); hostile creatures starting their turn in the aura must make a Wisdom saving throw or be charmed or frightened.",
    ),
  ],
};
