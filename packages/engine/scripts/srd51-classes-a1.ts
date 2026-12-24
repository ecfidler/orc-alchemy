// SRD 5.1 (2014) Barbarian & Bard classes and subclasses mechanics (ORC-240).

import type { ClassChoiceSpec2014, ClassRecord2014, SubclassRecord2014 } from "../src/format/srd51-class-schema.ts";
import {
  ALL_SKILLS,
  armorItem,
  cumulativeSchedule,
  equipItem,
  equipmentPackChoice,
  feat,
  fixedCost,
  martialWeaponSubchoice,
  NONE_EQUIP_OPTION,
  STANDARD_ASI_LEVELS,
  simpleWeaponSubchoice,
  weaponItem,
} from "./srd51-classes-helpers.ts";

// Barbarian & Path of the Berserker

export const BARBARIAN_CLASS: ClassRecord2014 = {
  key: "barbarian",
  name: "Barbarian",
  hitDie: 12,
  primaryAbility: ["str"],
  subclassLevel: 3,
  subclassSelectionKey: "primal-path",
  subclassTitle: "Primal Path",
  asiLevels: STANDARD_ASI_LEVELS,
  savingThrowProficiencies: ["str", "con"],
  armorProficiencies: ["light", "medium", "shields"],
  weaponProficiencies: ["simple", "martial"],
  multiclassProficiencies: {
    armor: ["shields"],
    weapons: ["simple", "martial"],
  },
  skillChoices: {
    choose: 2,
    from: ["animal-handling", "athletics", "intimidation", "nature", "perception", "survival"],
  },
  fixedStartingEquipment: [equipItem("explorers-pack"), weaponItem("javelin", 4)],
  startingEquipmentChoices: [
    {
      selectionKey: "starting-equipment-martial-weapon",
      name: "Starting Equipment: Martial Weapon",
      min: 1,
      max: 1,
      onlyFirstClass: true,
      options: [
        NONE_EQUIP_OPTION,
        { key: "greataxe", name: "Greataxe", items: [weaponItem("greataxe")] },
        { key: "any-martial-weapon", name: "Any Martial Weapon", choices: [martialWeaponSubchoice()] },
      ],
    },
    {
      selectionKey: "starting-equipment-simple-weapon",
      name: "Starting Equipment: Simple Weapon",
      min: 1,
      max: 1,
      onlyFirstClass: true,
      options: [
        NONE_EQUIP_OPTION,
        { key: "handaxe-2-", name: "Handaxe (2)", items: [weaponItem("handaxe", 2)] },
        { key: "any-simple-weapon", name: "Any Simple Weapon", choices: [simpleWeaponSubchoice()] },
      ],
    },
  ],
  features: [
    feat(
      1,
      "Rage",
      "bonus-action",
      "Enter a rage as a bonus action for advantage on Strength checks and saves, bonus melee damage using Strength, and resistance to bludgeoning, piercing, and slashing damage.",
    ),
    feat(
      1,
      "Unarmored Defense",
      "trait",
      "While you are not wearing any armor, your Armor Class equals 10 + your Dexterity modifier + your Constitution modifier. You can use a shield and still gain this benefit.",
      {
        effects: {
          armorClassFormula: {
            key: "unarmored-defense-barbarian",
            name: "Unarmored Defense (10 + DEX + CON)",
            base: 10,
            abilities: ["dex", "con"],
            shield: true,
          },
        },
      },
    ),
    feat(
      2,
      "Reckless Attack",
      "trait",
      "When you make your first attack on your turn, you can gain advantage on melee weapon attack rolls using Strength during this turn, but attack rolls against you have advantage until your next turn.",
    ),
    feat(2, "Danger Sense", "trait", "You have advantage on Dexterity saving throws against effects that you can see, such as traps and spells."),
    feat(5, "Extra Attack", "trait", "You can attack twice, instead of once, whenever you take the Attack action on your turn.", {
      effects: { attacksPerAction: 2 },
    }),
    feat(5, "Fast Movement", "trait", "Your speed increases by 10 feet while you aren't wearing heavy armor.", {
      effects: { speedBonus: { amount: 10, condition: "no-heavy-armor" } },
    }),
    feat(
      7,
      "Feral Instinct",
      "trait",
      "You have advantage on initiative rolls. Additionally, if you are surprised at the beginning of combat and aren't incapacitated, you can act normally on your first turn if you enter your rage first.",
    ),
    feat(
      9,
      "Brutal Critical",
      "trait",
      "Roll one additional weapon damage die when determining extra damage for a critical hit with a melee attack (two dice at 13th level, three dice at 17th level).",
    ),
    feat(
      11,
      "Relentless Rage",
      "trait",
      "If you drop to 0 hit points while raging and don't die outright, make a DC 10 Constitution saving throw to drop to 1 hit point instead (DC increases by 5 each use until a rest).",
    ),
    feat(15, "Persistent Rage", "trait", "Your rage ends early only if you fall unconscious or if you choose to end it."),
    feat(
      18,
      "Indomitable Might",
      "trait",
      "If your total for a Strength check is less than your Strength score, you can use that score in place of the total.",
    ),
    feat(20, "Primal Champion", "trait", "Your Strength and Constitution scores increase by 4. Your maximum for those scores is now 24.", {
      effects: {
        abilityIncreases: [
          { ability: "str", amount: 4, max: 24 },
          { ability: "con", amount: 4, max: 24 },
        ],
      },
    }),
  ],
  resources: [
    {
      key: "rage",
      name: "Rage",
      level: 1,
      replaces: "Rage",
      amount: {
        kind: "table",
        steps: [
          { from: 1, value: 2 },
          { from: 3, value: 3 },
          { from: 6, value: 4 },
          { from: 12, value: 5 },
          { from: 17, value: 6 },
          { from: 20, value: "unlimited" },
        ],
      },
      rest: [{ rest: "long", amount: "all" }],
      facts: [
        {
          label: "Rage damage",
          steps: [
            { from: 1, value: "+2" },
            { from: 9, value: "+3" },
            { from: 16, value: "+4" },
          ],
        },
      ],
      options: [{ feature: "Frenzy" }, { feature: "Mindless Rage" }, { feature: "Persistent Rage" }, { feature: "Relentless Rage" }],
    },
  ],
};

export const BERSERKER_SUBCLASS: SubclassRecord2014 = {
  key: "path-of-the-berserker",
  name: "Path of the Berserker",
  classKey: "barbarian",
  features: [
    feat(
      3,
      "Frenzy",
      "trait",
      "You can go into a frenzy when you rage, letting you make a single melee weapon attack as a bonus action on each turn after this one; when your rage ends, you suffer one level of exhaustion.",
    ),
    feat(6, "Mindless Rage", "trait", "You can't be charmed or frightened while raging."),
    feat(
      10,
      "Intimidating Presence",
      "action",
      "Use your action to frighten a creature within 30 feet that can see or hear you unless it succeeds on a Wisdom saving throw (DC 8 + proficiency bonus + Charisma modifier).",
    ),
    feat(
      14,
      "Retaliation",
      "reaction",
      "When you take damage from a creature that is within 5 feet of you, you can use your reaction to make a melee weapon attack against that creature.",
    ),
  ],
};

// Bard & College of Lore

function bardExpertiseChoice(level: number): ClassChoiceSpec2014 {
  return {
    selectionKey: "skill-expertise",
    name: "Skill Expertise",
    level,
    min: 2,
    max: 2,
    multiselect: true,
    ref: ["skill-expertise"],
    tags: ["expertise", "profs"],
    optionPool: { kind: "expertise" },
  };
}

function magicalSecretsChoice(level: number, maxLevel: number, tags: string[]): ClassChoiceSpec2014 {
  return {
    selectionKey: "bard-magical-secrets",
    name: "Bard Magical Secrets",
    level,
    min: 2,
    max: 2,
    multiselect: true,
    ref: ["class", "bard", "magical-secrets"],
    tags,
    optionPool: { kind: "spells", anyClass: true, maxLevel },
  };
}

export const BARD_CLASS: ClassRecord2014 = {
  key: "bard",
  name: "Bard",
  hitDie: 8,
  primaryAbility: ["cha"],
  subclassLevel: 3,
  subclassSelectionKey: "bard-college",
  subclassTitle: "Bard College",
  asiLevels: STANDARD_ASI_LEVELS,
  savingThrowProficiencies: ["dex", "cha"],
  armorProficiencies: ["light"],
  weaponProficiencies: ["simple", "crossbow-hand", "longsword", "rapier", "shortsword"],
  multiclassProficiencies: {
    armor: ["light"],
    skills: { choose: 1, from: ALL_SKILLS },
    toolChoices: [
      {
        selectionKey: "multiclass-tool-selection--:musical-instruments",
        name: "Tool Proficiency: Musical Instruments",
        level: 1,
        min: 1,
        max: 1,
        onlyMulticlass: true,
        tags: ["bard", "profs", "tool-profs"],
        optionPool: { kind: "tools", categories: ["musical-instrument"] },
      },
    ],
  },
  skillChoices: { choose: 3, from: ALL_SKILLS },
  fixedStartingEquipment: [armorItem("leather"), weaponItem("dagger")],
  startingEquipmentChoices: [
    {
      selectionKey: "starting-equipment-weapon",
      name: "Starting Equipment: Weapon",
      min: 1,
      max: 1,
      onlyFirstClass: true,
      options: [
        NONE_EQUIP_OPTION,
        { key: "rapier", name: "Rapier", items: [weaponItem("rapier")] },
        { key: "longsword", name: "Longsword", items: [weaponItem("longsword")] },
        { key: "any-simple-weapon", name: "Any Simple Weapon", choices: [simpleWeaponSubchoice()] },
      ],
    },
    equipmentPackChoice(["diplomats-pack", "entertainers-pack"]),
    {
      selectionKey: "starting-equipment-musical-instrument",
      name: "Starting Equipment: Musical Instrument",
      min: 1,
      max: 1,
      pool: "musical-instruments",
      includeNone: true,
      onlyFirstClass: true,
    },
  ],
  choices: [
    {
      selectionKey: "tool-selection--:musical-instruments",
      name: "Tool Proficiency: Musical Instruments",
      level: 1,
      min: 3,
      max: 3,
      multiselect: true,
      onlyFirstClass: true,
      tags: ["bard", "profs", "tool-profs"],
      optionPool: { kind: "tools", categories: ["musical-instrument"] },
    },
    bardExpertiseChoice(3),
    magicalSecretsChoice(10, 5, ["level", "level-10", "spells"]),
    bardExpertiseChoice(10),
    magicalSecretsChoice(14, 7, ["level", "level-14", "spells"]),
    magicalSecretsChoice(18, 9, ["level", "level-18", "spells"]),
  ],
  spellcasting: {
    ability: "cha",
    progression: "full",
    knownMode: "schedule",
    spellListKey: "bard",
    cantripSelectionKey: "bard-cantrips-known",
    spellSelectionKey: "bard-spells-known",
    cantripsKnownByLevel: cumulativeSchedule({ 1: 2, 4: 3, 10: 4 }),
    // Base Bard spells known (Magical Secrets at L10/14/18 add 2 each via bard-magical-secrets).
    spellsKnownByLevel: cumulativeSchedule({
      1: 4,
      2: 5,
      3: 6,
      4: 7,
      5: 8,
      6: 9,
      7: 10,
      8: 11,
      9: 12,
      11: 13,
      13: 14,
      15: 15,
      17: 16,
    }),
  },
  features: [
    feat(
      1,
      "Bardic Inspiration",
      "bonus-action",
      "Use a bonus action to inspire one creature within 60 feet that can hear you, granting a Bardic Inspiration die (d6, d8 at 5th, d10 at 10th, d12 at 15th).",
    ),
    feat(
      2,
      "Jack of All Trades",
      "trait",
      "You can add half your proficiency bonus, rounded down, to any ability check you make that doesn't already include your proficiency bonus.",
      {
        effects: { jackOfAllTrades: true },
      },
    ),
    feat(
      2,
      "Song of Rest",
      "trait",
      "You and any friendly creatures who hear your performance during a short rest regain extra hit points when spending Hit Dice (1d6, 1d8 at 9th, 1d10 at 13th, 1d12 at 17th).",
    ),
    feat(5, "Font of Inspiration", "trait", "You regain all of your expended uses of Bardic Inspiration when you finish a short or long rest."),
    feat(
      6,
      "Countercharm",
      "action",
      "As an action, start a performance lasting until the end of your next turn that grants you and friendly creatures within 30 feet advantage on saving throws against being frightened or charmed.",
    ),
    feat(10, "Magical Secrets", "trait", "Choose two spells from any class (again at 14th and 18th level). The chosen spells count as bard spells for you."),
    feat(20, "Superior Inspiration", "trait", "When you roll initiative and have no uses of Bardic Inspiration left, you regain one use."),
  ],
  resources: [
    {
      key: "bardic-inspiration",
      name: "Bardic Inspiration",
      level: 1,
      replaces: "Bardic Inspiration",
      amount: { kind: "ability", ability: "cha", min: 1 },
      rest: [
        { rest: "long", amount: "all" },
        { rest: "short", amount: "all", from: 5 },
      ],
      die: [
        { from: 1, value: 6 },
        { from: 5, value: 8 },
        { from: 10, value: 10 },
        { from: 15, value: 12 },
      ],
      options: [
        { feature: "Cutting Words", cost: fixedCost(1) },
        { feature: "Peerless Skill", cost: fixedCost(1) },
        { feature: "Font of Inspiration" },
        { feature: "Superior Inspiration" },
      ],
    },
  ],
};

export const LORE_SUBCLASS: SubclassRecord2014 = {
  key: "college-of-lore",
  name: "College of Lore",
  classKey: "bard",
  choices: [
    magicalSecretsChoice(6, 3, ["bard", "college-of-lore", "spells"]),
    {
      selectionKey: "skill-proficiency",
      name: "Skill Proficiency",
      level: 3,
      min: 3,
      max: 3,
      multiselect: true,
      tags: ["bard", "college-of-lore", "profs", "skill-profs"],
      optionPool: { kind: "skills", from: ALL_SKILLS },
    },
  ],
  features: [
    feat(3, "Bonus Proficiencies", "trait", "You gain proficiency with three skills of your choice."),
    feat(
      3,
      "Cutting Words",
      "reaction",
      "When a creature within 60 feet makes an attack roll, an ability check, or a damage roll, you can use your reaction to expend one use of Bardic Inspiration and subtract the roll from the creature's roll.",
    ),
    feat(6, "Additional Magical Secrets", "trait", "You learn two spells of your choice from any class of a level you can cast."),
    feat(14, "Peerless Skill", "trait", "When you make an ability check, you can expend one use of Bardic Inspiration and add the roll to your ability check."),
  ],
};
