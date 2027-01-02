// SRD 5.1 (2014) Fighter & Monk classes and subclasses mechanics (ORC-240).

import type { ClassRecord2014, SubclassRecord2014 } from "../src/format/srd51-class-schema.ts";
import {
  armorItem,
  equipItem,
  equipmentPackChoice,
  type FightingStyleKey,
  feat,
  fightingStyleChoice,
  fixedCost,
  martialWeaponOrTwoChoice,
  NONE_EQUIP_OPTION,
  STANDARD_ASI_LEVELS,
  simpleWeaponSubchoice,
  weaponItem,
} from "./srd51-classes-helpers.ts";
import { KI_FACTS } from "./srd51-feature-facts.ts";

// Fighter & Champion

const FIGHTER_STYLES: FightingStyleKey[] = ["archery", "defense", "dueling", "great-weapon-fighting", "protection", "two-weapon-fighting"];

export const FIGHTER_CLASS: ClassRecord2014 = {
  key: "fighter",
  name: "Fighter",
  hitDie: 10,
  primaryAbility: { choose: 1, from: ["str", "dex"] },
  subclassLevel: 3,
  subclassSelectionKey: "martial-archetype",
  subclassTitle: "Martial Archetype",
  asiLevels: [4, 6, 8, 12, 14, 16, 19],
  savingThrowProficiencies: ["str", "con"],
  armorProficiencies: ["light", "medium", "heavy", "shields"],
  weaponProficiencies: ["simple", "martial"],
  multiclassProficiencies: {
    armor: ["light", "medium", "shields"],
    weapons: ["simple", "martial"],
  },
  skillChoices: {
    choose: 2,
    from: ["acrobatics", "animal-handling", "athletics", "history", "insight", "intimidation", "perception", "survival"],
  },
  startingEquipmentChoices: [
    {
      selectionKey: "starting-equipment-armor",
      name: "Starting Equipment: Armor",
      min: 1,
      max: 1,
      onlyFirstClass: true,
      options: [
        { key: "chain-mail", name: "Chain Mail", items: [armorItem("chain-mail")] },
        {
          key: "leather-armor-longbow-20-arrows",
          name: "Leather Armor, Longbow, 20 Arrows",
          items: [armorItem("leather"), weaponItem("longbow"), equipItem("arrow", 20)],
        },
        NONE_EQUIP_OPTION,
      ],
    },
    martialWeaponOrTwoChoice(),
    {
      selectionKey: "starting-equipment-additional-weapons",
      name: "Starting Equipment: Additional Weapons",
      min: 1,
      max: 1,
      onlyFirstClass: true,
      options: [
        {
          key: "light-crossbow-and-20-bolts",
          name: "Light Crossbow and 20 Bolts",
          items: [weaponItem("crossbow-light"), equipItem("crossbow-bolt", 20)],
        },
        { key: "two-handaxes", name: "Two Handaxes", items: [weaponItem("handaxe", 2)] },
        NONE_EQUIP_OPTION,
      ],
    },
    equipmentPackChoice(["dungeoneers-pack", "explorers-pack"]),
  ],
  choices: [fightingStyleChoice("fighter", 1, FIGHTER_STYLES, ["class", "fighter"])],
  features: [
    feat(1, "Second Wind", "bonus-action", "On your turn, you can use a bonus action to regain hit points equal to 1d10 + your fighter level.", {
      uses: { amount: { kind: "number", value: 1 }, recharge: "short-rest" },
    }),
    feat(2, "Action Surge", "action", "On your turn, you can take one additional action on top of your regular action and a possible bonus action.", {
      uses: {
        amount: {
          kind: "table",
          steps: [
            { from: 2, value: 1 },
            { from: 17, value: 2 },
          ],
        },
        recharge: "short-rest",
      },
    }),
    feat(5, "Extra Attack", "trait", "You can attack twice, instead of once, whenever you take the Attack action on your turn.", {
      effects: { attacksPerAction: 2 },
    }),
    feat(9, "Indomitable", "trait", "You can reroll a saving throw that you fail and must use the new roll.", {
      uses: {
        amount: {
          kind: "table",
          steps: [
            { from: 9, value: 1 },
            { from: 13, value: 2 },
            { from: 17, value: 3 },
          ],
        },
        recharge: "long-rest",
      },
    }),
  ],
  levelEffects: [
    { level: 11, effects: { attacksPerAction: 3 } },
    { level: 20, effects: { attacksPerAction: 4 } },
  ],
};

export const CHAMPION_SUBCLASS: SubclassRecord2014 = {
  key: "champion",
  name: "Champion",
  classKey: "fighter",
  choices: [fightingStyleChoice("fighter", 10, FIGHTER_STYLES, ["champion", "class", "fighter"])],
  features: [
    feat(3, "Improved Critical", "trait", "Your weapon attacks score a critical hit on a roll of 19 or 20.", { effects: { criticalHitMinimum: 19 } }),
    feat(
      7,
      "Remarkable Athlete",
      "trait",
      "You can add half your proficiency bonus (round up) to any Strength, Dexterity, or Constitution check you make that doesn't already use your proficiency bonus, and your running long jump increases by feet equal to your Strength modifier.",
      {
        effects: { remarkableAthlete: true },
      },
    ),
    feat(10, "Additional Fighting Style", "trait", "You can choose a second option from the Fighting Style class feature."),
    feat(15, "Superior Critical", "trait", "Your weapon attacks score a critical hit on a roll of 18-20.", { effects: { criticalHitMinimum: 18 } }),
    feat(
      18,
      "Survivor",
      "trait",
      "At the start of each of your turns, you regain hit points equal to 5 + your Constitution modifier if you have no more than half of your hit points left and at least 1 hit point.",
    ),
  ],
};

// Monk & Way of the Open Hand

export const MONK_CLASS: ClassRecord2014 = {
  key: "monk",
  name: "Monk",
  hitDie: 8,
  primaryAbility: ["dex", "wis"],
  subclassLevel: 3,
  subclassSelectionKey: "monastic-tradition",
  subclassTitle: "Monastic Tradition",
  asiLevels: STANDARD_ASI_LEVELS,
  savingThrowProficiencies: ["str", "dex"],
  armorProficiencies: [],
  weaponProficiencies: ["simple", "shortsword"],
  multiclassProficiencies: {
    weapons: ["simple", "shortsword"],
  },
  skillChoices: {
    choose: 2,
    from: ["acrobatics", "athletics", "history", "insight", "religion", "stealth"],
  },
  fixedStartingEquipment: [weaponItem("dart", 10)],
  startingEquipmentChoices: [
    {
      selectionKey: "starting-equipment-weapon",
      name: "Starting Equipment: Weapon",
      min: 1,
      max: 1,
      onlyFirstClass: true,
      options: [
        NONE_EQUIP_OPTION,
        { key: "shortsword", name: "Shortsword", items: [weaponItem("shortsword")] },
        { key: "any-simple-weapon", name: "Any Simple Weapon", choices: [simpleWeaponSubchoice()] },
      ],
    },
    equipmentPackChoice(["dungeoneers-pack", "explorers-pack"]),
  ],
  choices: [
    {
      selectionKey: "tool-selection",
      name: "Tool Proficiencies",
      level: 1,
      min: 1,
      max: 1,
      onlyFirstClass: true,
      tags: ["monk", "profs", "tool-profs"],
      options: [
        {
          key: "musical-instruments",
          name: "Musical Instruments",
          choices: [
            {
              selectionKey: "tool-selection--:musical-instruments",
              name: "Tool Proficiency: Musical Instruments",
              level: 1,
              min: 1,
              max: 1,
              tags: ["profs", "tool-profs"],
              optionPool: { kind: "tools", categories: ["musical-instrument"] },
            },
          ],
        },
        {
          key: "artisans-tools",
          name: "Artisans Tools",
          choices: [
            {
              selectionKey: "tool-selection--:artisans-tools",
              name: "Tool Proficiency: Artisans Tools",
              level: 1,
              min: 1,
              max: 1,
              tags: ["profs", "tool-profs"],
              optionPool: { kind: "tools", categories: ["artisans-tools"] },
            },
          ],
        },
      ],
    },
  ],
  features: [
    feat(
      1,
      "Unarmored Defense",
      "trait",
      "While you are wearing no armor and not wielding a shield, your AC equals 10 + your Dexterity modifier + your Wisdom modifier.",
      {
        effects: {
          armorClassFormula: {
            key: "unarmored-defense-monk",
            name: "Unarmored Defense (10 + DEX + WIS)",
            base: 10,
            abilities: ["dex", "wis"],
            shield: false,
          },
        },
      },
    ),
    feat(
      1,
      "Martial Arts",
      "bonus-action",
      "Use Dexterity for unarmed strikes and monk weapons, roll your Martial Arts die (1d4, 1d6 at 5th, 1d8 at 11th, 1d10 at 17th), and make an unarmed strike as a bonus action after attacking.",
      {
        effects: { martialArtsDie: 4 },
      },
    ),
    feat(2, "Ki", "trait", "Your training allows you to harness the mystic energy of ki, represented by a number of ki points equal to your monk level."),
    feat(
      2,
      "Flurry of Blows",
      "bonus-action",
      "Immediately after you take the Attack action on your turn, you can spend 1 ki point to make two unarmed strikes as a bonus action.",
      { partOf: "Ki" },
    ),
    feat(2, "Patient Defense", "bonus-action", "You can spend 1 ki point to take the Dodge action as a bonus action on your turn.", { partOf: "Ki" }),
    feat(
      2,
      "Step of the Wind",
      "bonus-action",
      "You can spend 1 ki point to take the Disengage or Dash action as a bonus action on your turn, and your jump distance is doubled for the turn.",
      { partOf: "Ki" },
    ),
    feat(2, "Unarmored Movement", "trait", "Your speed increases by 10 feet while you are not wearing armor or wielding a shield.", {
      effects: { speedBonus: { amount: 10, condition: "unarmored-no-shield" } },
    }),
    feat(
      3,
      "Deflect Missiles",
      "reaction",
      "Use your reaction to reduce ranged weapon damage by 1d10 + your Dexterity modifier + your monk level; if reduced to 0, you can spend 1 ki point to throw it back.",
    ),
    feat(
      4,
      "Slow Fall",
      "reaction",
      "You can use your reaction when you fall to reduce any falling damage you take by an amount equal to five times your monk level.",
    ),
    feat(5, "Extra Attack", "trait", "You can attack twice, instead of once, whenever you take the Attack action on your turn.", {
      effects: { attacksPerAction: 2 },
    }),
    feat(
      5,
      "Stunning Strike",
      "trait",
      "When you hit another creature with a melee weapon attack, you can spend 1 ki point to force a Constitution saving throw or stun the target until the end of your next turn.",
    ),
    feat(
      6,
      "Ki-Empowered Strikes",
      "trait",
      "Your unarmed strikes count as magical for the purpose of overcoming resistance and immunity to nonmagical attacks and damage.",
    ),
    feat(
      7,
      "Evasion",
      "trait",
      "When subjected to an effect that allows a Dexterity saving throw for half damage, you take no damage on a success and only half damage on a failure.",
    ),
    feat(7, "Stillness of Mind", "action", "You can use your action to end one effect on yourself that is causing you to be charmed or frightened."),
    feat(10, "Purity of Body", "trait", "Your mastery of the ki flowing through you makes you immune to disease and poison.", {
      effects: { immunities: ["poison", "disease"], conditionImmunities: ["poisoned"] },
    }),
    feat(
      13,
      "Tongue of the Sun and Moon",
      "trait",
      "You understand all spoken languages, and any creature that can understand a language can understand what you say.",
    ),
    feat(
      14,
      "Diamond Soul",
      "trait",
      "You gain proficiency in all saving throws, and whenever you fail a saving throw you can spend 1 ki point to reroll it.",
      {
        effects: { savingThrowProficiencies: ["str", "dex", "con", "int", "wis", "cha"] },
      },
    ),
    feat(15, "Timeless Body", "trait", "You suffer none of the frailty of old age, can't be aged magically, and no longer need food or water."),
    feat(
      18,
      "Empty Body: Invisibility",
      "action",
      "Beginning at 18th level, you can use your action to spend 4 ki points to become invisible for 1 minute. During that time, you also have resistance to all damage but force damage.",
      { partOf: "Empty Body" },
    ),
    feat(
      18,
      "Empty Body: Astral Projection",
      "action",
      "Additionally, you can spend 8 ki points to cast the _[[spells:astral-projection|astral projection]]_ spell, without needing material components. When you do so, you can't take any other creatures with you.",
      { partOf: "Empty Body" },
    ),
    feat(20, "Perfect Self", "trait", "When you roll for initiative and have no ki points remaining, you regain 4 ki points."),
  ],
  levelEffects: [
    { level: 5, effects: { martialArtsDie: 6 } },
    { level: 6, effects: { speedBonus: { amount: 5, condition: "unarmored-no-shield" } } },
    { level: 10, effects: { speedBonus: { amount: 5, condition: "unarmored-no-shield" } } },
    { level: 11, effects: { martialArtsDie: 8 } },
    { level: 14, effects: { speedBonus: { amount: 5, condition: "unarmored-no-shield" } } },
    { level: 17, effects: { martialArtsDie: 10 } },
    { level: 18, effects: { speedBonus: { amount: 5, condition: "unarmored-no-shield" } } },
  ],
  resources: [
    {
      key: "ki",
      name: "Ki",
      level: 2,
      replaces: "Ki",
      unit: { one: "ki point", many: "ki points" },
      amount: { kind: "level" },
      rest: [{ rest: "short", amount: "all" }],
      facts: KI_FACTS,
      options: [
        { feature: "Flurry of Blows", cost: fixedCost(1) },
        { feature: "Patient Defense", cost: fixedCost(1) },
        { feature: "Step of the Wind", cost: fixedCost(1) },
        { feature: "Deflect Missiles", cost: fixedCost(1) },
        { feature: "Stunning Strike", cost: fixedCost(1) },
        { feature: "Diamond Soul", cost: fixedCost(1) },
        { feature: "Quivering Palm", cost: fixedCost(3) },
        { feature: "Empty Body: Invisibility", cost: fixedCost(4) },
        { feature: "Empty Body: Astral Projection", cost: fixedCost(8) },
        { feature: "Perfect Self" },
      ],
    },
  ],
};

export const OPEN_HAND_SUBCLASS: SubclassRecord2014 = {
  key: "way-of-the-open-hand",
  name: "Way of the Open Hand",
  classKey: "monk",
  features: [
    feat(
      3,
      "Open Hand Technique",
      "trait",
      "Whenever you hit a creature with an attack granted by your Flurry of Blows, you can knock it prone (Dexterity save), push it up to 15 feet (Strength save), or prevent it from taking reactions until the end of your next turn.",
    ),
    feat(6, "Wholeness of Body", "action", "As an action, you can regain hit points equal to three times your monk level.", {
      uses: { amount: { kind: "number", value: 1 }, recharge: "long-rest" },
    }),
    feat(11, "Tranquility", "trait", "At the end of a long rest, you gain the effect of a sanctuary spell that lasts until the start of your next long rest."),
    feat(
      17,
      "Quivering Palm",
      "trait",
      "When you hit a creature with an unarmed strike, you can spend 3 ki points to start lethal vibrations lasting days equal to your monk level; use your action to end them for 0 HP on a failed Constitution save or 10d10 necrotic damage on a success.",
    ),
  ],
};
