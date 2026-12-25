// SRD 5.1 (2014) Cleric & Druid classes and subclasses mechanics (ORC-240).

import type { ClassOptionChoice2014, ClassRecord2014, SubclassRecord2014 } from "../src/format/srd51-class-schema.ts";
import {
  armorItem,
  cumulativeSchedule,
  equipItem,
  equipmentPackChoice,
  feat,
  fixedCost,
  holySymbolChoice,
  NONE_EQUIP_OPTION,
  ONCE_PER_TURN,
  STANDARD_ASI_LEVELS,
  simpleMeleeWeaponSubchoice,
  simpleWeaponSubchoice,
  weaponItem,
} from "./srd51-classes-helpers.ts";

// Cleric & Life Domain

export const CLERIC_CLASS: ClassRecord2014 = {
  key: "cleric",
  name: "Cleric",
  hitDie: 8,
  primaryAbility: ["wis"],
  subclassLevel: 1,
  subclassSelectionKey: "divine-domain",
  subclassTitle: "Divine Domain",
  asiLevels: STANDARD_ASI_LEVELS,
  savingThrowProficiencies: ["wis", "cha"],
  armorProficiencies: ["light", "medium", "shields"],
  weaponProficiencies: ["simple"],
  multiclassProficiencies: {
    armor: ["light", "medium", "shields"],
  },
  skillChoices: {
    choose: 2,
    from: ["history", "insight", "medicine", "persuasion", "religion"],
  },
  fixedStartingEquipment: [armorItem("shield")],
  startingEquipmentChoices: [
    {
      selectionKey: "starting-equipment-additional-weapon",
      name: "Starting Equipment: Additional Weapon",
      min: 1,
      max: 1,
      onlyFirstClass: true,
      options: [
        {
          key: "light-crossbow-and-20-bolts",
          name: "Light Crossbow and 20 Bolts",
          items: [weaponItem("crossbow-light"), equipItem("crossbow-bolt", 20)],
        },
        { key: "simple-weapon", name: "Simple Weapon", choices: [simpleWeaponSubchoice()] },
        NONE_EQUIP_OPTION,
      ],
    },
    holySymbolChoice(),
    {
      selectionKey: "starting-equipment-cleric-weapon",
      name: "Starting Equipment: Cleric Weapon",
      min: 1,
      max: 1,
      onlyFirstClass: true,
      options: [
        NONE_EQUIP_OPTION,
        { key: "mace", name: "Mace", items: [weaponItem("mace")] },
        {
          key: "warhammer",
          name: "Warhammer",
          items: [weaponItem("warhammer")],
          requiresProficiency: { list: "weapons", key: "warhammer" },
        },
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
        {
          key: "chain-mail",
          name: "Chain mail",
          items: [armorItem("chain-mail")],
          requiresProficiency: { list: "armor", key: "heavy" },
        },
      ],
    },
    equipmentPackChoice(["priests-pack", "explorers-pack"]),
  ],
  spellcasting: {
    ability: "wis",
    progression: "full",
    knownMode: "all",
    preparedFactor: 1,
    spellListKey: "cleric",
    cantripSelectionKey: "cleric-cantrips-known",
    cantripsKnownByLevel: cumulativeSchedule({ 1: 3, 4: 4, 10: 5 }),
  },
  features: [
    feat(
      2,
      "Channel Divinity",
      "trait",
      "Channel divine energy directly from your deity to fuel magical effects. You start with Turn Undead and an effect determined by your domain.",
    ),
    feat(
      2,
      "Channel Divinity: Turn Undead",
      "action",
      "As an action, present your holy symbol; each undead within 30 feet that can see or hear you must make a Wisdom saving throw or be turned for 1 minute.",
      { partOf: "Channel Divinity" },
    ),
    feat(
      5,
      "Destroy Undead",
      "trait",
      "When an undead fails its saving throw against your Turn Undead feature, it is instantly destroyed if its challenge rating is at or below the threshold (1/2 at 5th, 1 at 8th, 2 at 11th, 3 at 14th, 4 at 17th).",
    ),
    feat(
      10,
      "Divine Intervention",
      "action",
      "Use your action to call on your deity to intervene on your behalf; roll percentile dice equal to or lower than your cleric level (succeeds automatically at 20th level).",
      {
        uses: { amount: { kind: "number", value: 1 }, recharge: "7 days" },
      },
    ),
  ],
  resources: [
    {
      key: "channel-divinity",
      name: "Channel Divinity",
      level: 2,
      replaces: "Channel Divinity",
      shared: "channel-divinity",
      amount: {
        kind: "table",
        steps: [
          { from: 2, value: 1 },
          { from: 6, value: 2 },
          { from: 18, value: 3 },
        ],
      },
      rest: [{ rest: "short", amount: "all" }],
      options: [
        { feature: "Channel Divinity: Turn Undead", cost: fixedCost(1) },
        { feature: "Channel Divinity: Preserve Life", cost: fixedCost(1) },
        { feature: "Destroy Undead" },
      ],
    },
  ],
};

export const LIFE_DOMAIN_SUBCLASS: SubclassRecord2014 = {
  key: "life-domain",
  name: "Life Domain",
  classKey: "cleric",
  levelEffects: [
    { level: 1, effects: { alwaysPreparedSpells: ["bless", "cure-wounds"] } },
    { level: 3, effects: { alwaysPreparedSpells: ["lesser-restoration", "spiritual-weapon"] } },
    { level: 5, effects: { alwaysPreparedSpells: ["beacon-of-hope", "revivify"] } },
    { level: 7, effects: { alwaysPreparedSpells: ["death-ward", "guardian-of-faith"] } },
    { level: 9, effects: { alwaysPreparedSpells: ["mass-cure-wounds", "raise-dead"] } },
  ],
  features: [
    feat(1, "Bonus Proficiency", "trait", "You gain proficiency with heavy armor.", {
      effects: { armorProficiencies: ["heavy"] },
    }),
    feat(
      1,
      "Disciple of Life",
      "trait",
      "Whenever you use a spell of 1st level or higher to restore hit points to a creature, the creature regains additional hit points equal to 2 + the spell's level.",
    ),
    feat(
      2,
      "Channel Divinity: Preserve Life",
      "action",
      "As an action, restore hit points equal to five times your cleric level divided among creatures within 30 feet, up to no more than half a creature's hit point maximum.",
    ),
    feat(
      6,
      "Blessed Healer",
      "trait",
      "When you cast a spell of 1st level or higher that restores hit points to a creature other than you, you regain hit points equal to 2 + the spell's level.",
    ),
    feat(
      8,
      "Divine Strike",
      "trait",
      "Once on each of your turns when you hit a creature with a weapon attack, you can cause the attack to deal an extra 1d8 radiant damage (2d8 at 14th level).",
      { uses: ONCE_PER_TURN },
    ),
    feat(17, "Supreme Healing", "trait", "Instead of rolling any dice to restore hit points with a spell, use the highest number possible for each die."),
  ],
};

// Druid & Circle of the Land

const LAND_TYPES: { key: string; name: string; spells: string[] }[] = [
  {
    key: "arctic",
    name: "Arctic",
    spells: ["hold-person", "spike-growth", "sleet-storm", "slow", "freedom-of-movement", "ice-storm", "commune-with-nature", "cone-of-cold"],
  },
  {
    key: "coast",
    name: "Coast",
    spells: ["mirror-image", "misty-step", "water-breathing", "water-walk", "control-water", "freedom-of-movement", "conjure-elemental", "scrying"],
  },
  {
    key: "desert",
    name: "Desert",
    spells: ["blur", "silence", "create-food-and-water", "protection-from-energy", "blight", "hallucinatory-terrain", "insect-plague", "wall-of-stone"],
  },
  {
    key: "forest",
    name: "Forest",
    spells: ["barkskin", "spider-climb", "call-lightning", "plant-growth", "divination", "freedom-of-movement", "commune-with-nature", "tree-stride"],
  },
  {
    key: "grassland",
    name: "Grassland",
    spells: ["invisibility", "pass-without-trace", "daylight", "haste", "divination", "freedom-of-movement", "dream", "insect-plague"],
  },
  {
    key: "mountain",
    name: "Mountain",
    spells: ["spider-climb", "spike-growth", "lightning-bolt", "meld-into-stone", "stone-shape", "stoneskin", "passwall", "wall-of-stone"],
  },
  {
    key: "swamp",
    name: "Swamp",
    spells: ["acid-arrow", "darkness", "water-walk", "stinking-cloud", "freedom-of-movement", "locate-creature", "insect-plague", "scrying"],
  },
  {
    key: "underdark",
    name: "Underdark",
    spells: ["spider-climb", "web", "gaseous-form", "stinking-cloud", "greater-invisibility", "stone-shape", "cloudkill", "insect-plague"],
  },
];

const LAND_TYPE_OPTIONS: ClassOptionChoice2014[] = LAND_TYPES.map((land) => ({
  key: land.key,
  name: land.name,
  effects: { alwaysPreparedSpells: land.spells },
}));

export const DRUID_CLASS: ClassRecord2014 = {
  key: "druid",
  name: "Druid",
  hitDie: 8,
  primaryAbility: ["wis"],
  subclassLevel: 2,
  subclassSelectionKey: "druid-circle",
  subclassTitle: "Druid Circle",
  asiLevels: STANDARD_ASI_LEVELS,
  savingThrowProficiencies: ["int", "wis"],
  armorProficiencies: ["light", "medium", "shields"],
  weaponProficiencies: ["club", "dagger", "dart", "javelin", "mace", "quarterstaff", "scimitar", "sickle", "sling", "spear"],
  toolProficiencies: ["herbalism-kit"],
  multiclassProficiencies: {
    armor: ["light", "medium", "shields"],
  },
  skillChoices: {
    choose: 2,
    from: ["animal-handling", "arcana", "insight", "medicine", "nature", "perception", "religion", "survival"],
  },
  fixedStartingEquipment: [armorItem("leather"), equipItem("explorers-pack")],
  startingEquipmentChoices: [
    {
      selectionKey: "starting-equipment-druidic-focus",
      name: "Starting Equipment: Druidic Focus",
      min: 1,
      max: 1,
      pool: "druidic-foci",
      includeNone: true,
      onlyFirstClass: true,
    },
    {
      selectionKey: "starting-equipment-wooden-shield-or-simple-weapon",
      name: "Starting Equipment: Wooden Shield or Simple Weapon",
      min: 1,
      max: 1,
      onlyFirstClass: true,
      options: [
        { key: "wooden-shield", name: "Wooden Shield", items: [armorItem("shield")] },
        { key: "simple-weapon", name: "Simple Weapon", choices: [simpleWeaponSubchoice()] },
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
        { key: "scimitar", name: "Scimitar", items: [weaponItem("scimitar")] },
        { key: "simple-melee-weapon", name: "Simple Melee Weapon", choices: [simpleMeleeWeaponSubchoice()] },
        NONE_EQUIP_OPTION,
      ],
    },
    equipmentPackChoice(["priests-pack", "explorers-pack"]),
  ],
  spellcasting: {
    ability: "wis",
    progression: "full",
    knownMode: "all",
    preparedFactor: 1,
    spellListKey: "druid",
    cantripSelectionKey: "druid-cantrips-known",
    cantripsKnownByLevel: cumulativeSchedule({ 1: 2, 4: 3, 10: 4 }),
  },
  features: [
    feat(1, "Druidic", "trait", "You know Druidic, the secret language of druids. You can speak the language and use it to leave hidden messages.", {
      effects: { languages: ["druidic"] },
    }),
    feat(2, "Wild Shape", "action", "You can use your action to magically assume the shape of a beast that you have seen before."),
    feat(
      18,
      "Timeless Body",
      "trait",
      "The primal magic that you wield causes you to age more slowly. For every 10 years that pass, your body ages only 1 year.",
    ),
    feat(18, "Beast Spells", "trait", "You can cast many of your druid spells in any shape you assume using Wild Shape."),
    feat(20, "Archdruid", "trait", "You can use your Wild Shape an unlimited number of times and ignore verbal and somatic components of your druid spells."),
  ],
  resources: [
    {
      key: "wild-shape",
      name: "Wild Shape",
      level: 2,
      replaces: "Wild Shape",
      amount: {
        kind: "table",
        steps: [
          { from: 2, value: 2 },
          { from: 20, value: "unlimited" },
        ],
      },
      rest: [{ rest: "short", amount: "all" }],
      facts: [
        {
          label: "Max CR",
          steps: [
            { from: 2, value: "1/4" },
            { from: 4, value: "1/2" },
            { from: 8, value: "1" },
          ],
        },
        {
          label: "Limit",
          steps: [
            { from: 2, value: "No flying or swimming speed" },
            { from: 4, value: "No flying speed" },
            { from: 8, value: "None" },
          ],
        },
        {
          label: "Duration",
          steps: [
            { from: 2, value: "1 hour" },
            { from: 4, value: "2 hours" },
            { from: 6, value: "3 hours" },
            { from: 8, value: "4 hours" },
            { from: 10, value: "5 hours" },
            { from: 12, value: "6 hours" },
            { from: 14, value: "7 hours" },
            { from: 16, value: "8 hours" },
            { from: 18, value: "9 hours" },
            { from: 20, value: "10 hours" },
          ],
        },
      ],
      options: [{ feature: "Archdruid" }, { feature: "Beast Spells" }],
    },
  ],
};

export const LAND_SUBCLASS: SubclassRecord2014 = {
  key: "circle-of-the-land",
  name: "Circle of the Land",
  classKey: "druid",
  choices: [
    {
      selectionKey: "druid-cantrips-known",
      name: "Druid Cantrips Known",
      level: 2,
      min: 1,
      max: 1,
      multiselect: true,
      ref: ["class", "druid", "druid-cantrips-known"],
      tags: ["circle-of-the-land", "druid", "spells"],
      optionPool: { kind: "spells", classKey: "druid", cantripsOnly: true },
    },
    {
      selectionKey: "land-type",
      name: "Land Type",
      level: 2,
      min: 1,
      max: 1,
      tags: ["circle-of-the-land", "class", "druid"],
      pickFact: { feature: "circle-spells", label: "Land" },
      options: LAND_TYPE_OPTIONS,
    },
  ],
  features: [
    feat(2, "Bonus Cantrip", "trait", "You learn one additional druid cantrip of your choice."),
    feat(
      2,
      "Natural Recovery",
      "trait",
      "During a short rest, you can choose expended spell slots to recover with a combined level equal to or less than half your druid level (rounded up), and none 6th level or higher.",
      {
        uses: { amount: { kind: "number", value: 1 }, recharge: "long-rest" },
        effects: { shortRestRecovery: { kind: "natural-recovery" } },
      },
    ),
    feat(3, "Circle Spells", "trait", "You gain always-prepared circle spells at 3rd, 5th, 7th, and 9th level based on your chosen land type."),
    feat(
      6,
      "Land's Stride",
      "trait",
      "Moving through nonmagical difficult terrain costs you no extra movement, and you have advantage on saving throws against plants magically created or manipulated to impede movement.",
    ),
    feat(10, "Nature's Ward", "trait", "You can't be charmed or frightened by elementals or fey, and you are immune to poison and disease.", {
      effects: {
        immunities: ["poison", "disease"],
        conditionImmunities: ["poisoned"],
        limitedConditionImmunities: [
          { condition: "charmed", against: "elementals or fey" },
          { condition: "frightened", against: "elementals or fey" },
        ],
      },
    }),
    feat(
      14,
      "Nature's Sanctuary",
      "trait",
      "When a beast or plant creature attacks you, that creature must make a Wisdom saving throw against your druid spell save DC or choose a different target.",
    ),
  ],
};
