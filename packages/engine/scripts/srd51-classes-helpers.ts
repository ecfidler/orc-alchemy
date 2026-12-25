// Shared builders and constants for SRD 5.1 (2014) class and subclass mechanics (ORC-240).

import type {
  ClassChoiceSpec2014,
  ClassEffectSpec2014,
  ClassFeatureSpec2014,
  ClassOptionChoice2014,
  ClassTableColumn2014,
  EquipmentGrant2014,
  EquipmentList2014,
  FeatureCost2014,
  FeatureUsesSpec2014,
  SkillChoice2014,
  StartingEquipmentChoice2014,
  StartingEquipmentOption2014,
} from "../src/format/srd51-class-schema.ts";

export type SkillKey2014 = SkillChoice2014["from"][number];

export const STANDARD_ASI_LEVELS = [4, 8, 12, 16, 19];

export const ALL_SKILLS: SkillKey2014[] = [
  "acrobatics",
  "animal-handling",
  "arcana",
  "athletics",
  "deception",
  "history",
  "insight",
  "intimidation",
  "investigation",
  "medicine",
  "nature",
  "perception",
  "performance",
  "persuasion",
  "religion",
  "sleight-of-hand",
  "stealth",
  "survival",
];

// Equipment grant helpers

export function itemGrant(list: EquipmentList2014, key: string, quantity?: number): EquipmentGrant2014 {
  return quantity !== undefined && quantity > 1 ? { list, key, quantity } : { list, key };
}

export const weaponItem = (key: string, quantity?: number): EquipmentGrant2014 => itemGrant("weapons", key, quantity);
export const armorItem = (key: string, quantity?: number): EquipmentGrant2014 => itemGrant("armor", key, quantity);
export const equipItem = (key: string, quantity?: number): EquipmentGrant2014 => itemGrant("equipment", key, quantity);

export const NONE_EQUIP_OPTION: StartingEquipmentOption2014 = {
  key: "none",
  name: "<none>",
  none: true,
};

export function simpleWeaponSubchoice(): StartingEquipmentChoice2014 {
  return {
    selectionKey: "starting-equipment-simple-weapon",
    name: "Starting Equipment: Simple Weapon",
    min: 1,
    max: 1,
    pool: "simple-weapons",
    includeNone: true,
  };
}

export function simpleMeleeWeaponSubchoice(count = 1): StartingEquipmentChoice2014 {
  return {
    selectionKey: "starting-equipment-simple-melee-weapon",
    name: "Starting Equipment: Simple Melee Weapon",
    min: count,
    max: count,
    ...(count > 1 ? { multiselect: true, allowDuplicates: true } : {}),
    pool: "simple-melee-weapons",
    includeNone: true,
  };
}

export function martialWeaponSubchoice(
  selectionKey = "starting-equipment-martial-weapon",
  name = "Starting Equipment: Martial Weapon",
): StartingEquipmentChoice2014 {
  return {
    selectionKey,
    name,
    min: 1,
    max: 1,
    pool: "martial-weapons",
    includeNone: true,
  };
}

export function martialWeaponOrTwoChoice(): StartingEquipmentChoice2014 {
  return {
    selectionKey: "starting-equipment-weapons",
    name: "Starting Equipment: Weapons",
    min: 1,
    max: 1,
    onlyFirstClass: true,
    options: [
      {
        key: "martial-weapon-and-shield",
        name: "Martial Weapon and Shield",
        items: [armorItem("shield")],
        choices: [martialWeaponSubchoice()],
      },
      {
        key: "two-martial-weapons",
        name: "Two Martial Weapons",
        choices: [
          martialWeaponSubchoice("starting-equipment-martial-weapon-1", "Starting Equipment: Martial Weapon 1"),
          martialWeaponSubchoice("starting-equipment-martial-weapon-2", "Starting Equipment: Martial Weapon 2"),
        ],
      },
      NONE_EQUIP_OPTION,
    ],
  };
}

const PACK_NAMES: Record<string, string> = {
  "burglars-pack": "Burglar's Pack",
  "diplomats-pack": "Diplomat's Pack",
  "dungeoneers-pack": "Dungeoneer's Pack",
  "entertainers-pack": "Entertainer's Pack",
  "explorers-pack": "Explorer's Pack",
  "priests-pack": "Priest's Pack",
  "scholars-pack": "Scholar's Pack",
};

export function equipmentPackChoice(packKeys: readonly string[]): StartingEquipmentChoice2014 {
  return {
    selectionKey: "starting-equipment-equipment-pack",
    name: "Starting Equipment: Equipment Pack",
    min: 1,
    max: 1,
    onlyFirstClass: true,
    options: [
      NONE_EQUIP_OPTION,
      ...packKeys.map((key) => ({
        key,
        name: PACK_NAMES[key] ?? key,
        items: [equipItem(key)],
      })),
    ],
  };
}

export function holySymbolChoice(): StartingEquipmentChoice2014 {
  return {
    selectionKey: "starting-equipment-holy-symbol",
    name: "Starting Equipment: Holy Symbol",
    min: 1,
    max: 1,
    pool: "holy-symbols",
    includeNone: true,
    onlyFirstClass: true,
  };
}

export function spellcastingFocusChoice(): StartingEquipmentChoice2014 {
  return {
    selectionKey: "starting-equipment-spellcasting-equipment",
    name: "Starting Equipment: Spellcasting Equipment",
    min: 1,
    max: 1,
    onlyFirstClass: true,
    options: [
      NONE_EQUIP_OPTION,
      { key: "component-pouch", name: "Component pouch", items: [equipItem("component-pouch")] },
      {
        key: "arcane-focus",
        name: "Arcane Focus",
        choices: [
          {
            selectionKey: "arcane-focus",
            name: "Arcane Focus",
            min: 1,
            max: 1,
            pool: "arcane-foci",
          },
        ],
      },
    ],
  };
}

// Feature & cost helpers

export const fixedCost = (amount: number): FeatureCost2014 => ({ kind: "fixed", amount });
export const chosenCost: FeatureCost2014 = { kind: "chosen" };
export const slotCost: FeatureCost2014 = { kind: "slot" };
/** One use each turn, for a feature such as Sneak Attack. It has no count to spend. */
export const ONCE_PER_TURN: FeatureUsesSpec2014 = { amount: { kind: "number", value: 1 }, recharge: "turn" };

export function feat(
  level: number,
  name: string,
  section: ClassFeatureSpec2014["section"],
  text: string,
  extra?: {
    key?: string;
    uses?: FeatureUsesSpec2014;
    cost?: FeatureCost2014;
    pickGroup?: string;
    effects?: ClassEffectSpec2014;
    partOf?: string;
  },
): ClassFeatureSpec2014 {
  return {
    ...(extra?.key ? { key: extra.key } : {}),
    name,
    level,
    text,
    section,
    ...(extra?.uses ? { uses: extra.uses } : {}),
    ...(extra?.cost ? { cost: extra.cost } : {}),
    ...(extra?.pickGroup ? { pickGroup: extra.pickGroup } : {}),
    ...(extra?.effects ? { effects: extra.effects } : {}),
    ...(extra?.partOf ? { partOf: extra.partOf } : {}),
  };
}

// Spell schedule table helper (expands step thresholds into full level 1..20 or start..20 map)

export function cumulativeSchedule(steps: Record<number, number>, startLevel = 1): Record<string, number> {
  const out: Record<string, number> = {};
  let current = 0;
  for (let level = startLevel; level <= 20; level++) {
    if (steps[level] !== undefined) current = steps[level];
    out[String(level)] = current;
  }
  return out;
}

// Fighting styles

export type FightingStyleKey = "archery" | "defense" | "dueling" | "great-weapon-fighting" | "protection" | "two-weapon-fighting";

const FIGHTING_STYLES: Record<FightingStyleKey, ClassOptionChoice2014> = {
  archery: {
    key: "archery",
    name: "Archery",
    section: "trait",
    text: "You gain a +2 bonus to attack rolls you make with ranged weapons.",
    effects: { archeryBonus: 2 },
  },
  defense: {
    key: "defense",
    name: "Defense",
    section: "trait",
    text: "While you are wearing armor, you gain a +1 bonus to AC.",
    effects: { acBonus: { value: 1, armoredOnly: true } },
  },
  dueling: {
    key: "dueling",
    name: "Dueling",
    section: "trait",
    text: "When you are wielding a melee weapon in one hand and no other weapons, you gain a +2 bonus to damage rolls with that weapon.",
    effects: { duelingBonus: 2 },
  },
  "great-weapon-fighting": {
    key: "great-weapon-fighting",
    name: "Great Weapon Fighting",
    section: "trait",
    text: "When you roll a 1 or 2 on a damage die for an attack you make with a melee weapon that you are wielding with two hands, you can reroll the die and must use the new roll.",
  },
  protection: {
    key: "protection",
    name: "Protection",
    section: "reaction",
    text: "When a creature you can see attacks a target other than you that is within 5 feet of you, you can use your reaction to impose disadvantage on the attack roll. You must be wielding a shield.",
  },
  "two-weapon-fighting": {
    key: "two-weapon-fighting",
    name: "Two Weapon Fighting",
    section: "trait",
    text: "When you engage in two-weapon fighting, you can add your ability modifier to the damage of the second attack.",
    effects: { twoWeaponFighting: true },
  },
};

export function fightingStyleChoice(classKey: string, level: number, styleKeys: readonly FightingStyleKey[], tags?: string[]): ClassChoiceSpec2014 {
  return {
    selectionKey: "fighting-style",
    name: "Fighting Style",
    level,
    min: 1,
    max: 1,
    multiselect: true,
    pickGroup: "fighting-style",
    ref: ["class", classKey, "fighting-style"],
    ...(tags ? { tags } : {}),
    options: styleKeys.map((key) => FIGHTING_STYLES[key]),
  };
}

// Language choice helper for Ranger Favored Enemy

const LANGUAGE_NAMES: Record<string, string> = {
  abyssal: "Abyssal",
  aquan: "Aquan",
  auran: "Auran",
  celestial: "Celestial",
  common: "Common",
  "deep-speech": "Deep Speech",
  draconic: "Draconic",
  druidic: "Druidic",
  dwarvish: "Dwarvish",
  elvish: "Elvish",
  giant: "Giant",
  "giant-eagle": "Giant Eagle",
  "giant-elk": "Giant Elk",
  "giant-owl": "Giant Owl",
  gnoll: "Gnoll",
  gnomish: "Gnomish",
  goblin: "Goblin",
  grell: "Grell",
  halfling: "Halfling",
  "hook-horror": "Hook Horror",
  ignan: "Ignan",
  infernal: "Infernal",
  orc: "Orc",
  primordial: "Primordial",
  slaad: "Slaad",
  sphynx: "Sphynx",
  sylvan: "Sylvan",
  terran: "Terran",
  "umber-hulk": "Umber Hulk",
  undercommon: "Undercommon",
  "winter-wolf": "Winter Wolf",
  worg: "Worg",
  yeti: "Yeti",
};

export function languageChoiceSpec(level: number, languageKeys: readonly string[]): ClassChoiceSpec2014 {
  return {
    selectionKey: "languages",
    name: "Languages",
    level,
    min: 1,
    max: 1,
    multiselect: true,
    ref: ["languages"],
    tags: ["language-profs", "profs"],
    options: languageKeys.map((key) => ({
      key,
      name: LANGUAGE_NAMES[key] ?? key,
      effects: { languages: [key] },
    })),
  };
}

/** The columns of a level table with the spell slots, from 1st level to the spell level `count`. */
export function spellSlotColumns(count: number): ClassTableColumn2014[] {
  const headings = ["1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th", "9th"];
  return headings.slice(0, count).map((heading) => ({ heading, group: "Spell slots per spell level" }));
}
