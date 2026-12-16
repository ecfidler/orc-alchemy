// Authored rules layer (`effects` and attunement `prerequisites`) for SRD 5.2.1
// magic items that passively modify sheet values or restrict attunement (ORC-258).

import type { Condition, Effect, Prerequisite } from "../src/format/schema.ts";

const WORN_ARMOR: Condition = { has: "wornArmor" };
const TRAINED_SHIELD: Condition = { all: [{ has: "shield" }, { has: "armorTraining", item: "shield" }] };
const UNARMORED_NO_SHIELD: Condition = { all: [{ not: { has: "wornArmor" } }, { not: { has: "shield" } }] };
const ELVEN_CHAIN_ARMOR: Condition = {
  any: [
    { has: "wornArmor", item: "srd52:chain-shirt" },
    { has: "wornArmor", item: "srd52:chain-mail" },
  ],
};
const MITHRAL_ARMOR: Condition = {
  all: [
    {
      any: [{ equals: [{ read: "wornArmorCategory" }, "medium"] }, { equals: [{ read: "wornArmorCategory" }, "heavy"] }],
    },
    { not: { has: "wornArmor", item: "srd52:hide-armor" } },
  ],
};
const SCALE_MAIL: Condition = { has: "wornArmor", item: "srd52:scale-mail" };
const PLATE_ARMOR: Condition = { has: "wornArmor", item: "srd52:plate-armor" };
const NOT_DWARF: Condition = { not: { equals: [{ read: "species" }, "srd52:dwarf"] } };

const DRAGON_KINDS = [
  ["black", "Black", "acid"],
  ["blue", "Blue", "lightning"],
  ["brass", "Brass", "fire"],
  ["bronze", "Bronze", "lightning"],
  ["copper", "Copper", "acid"],
  ["gold", "Gold", "fire"],
  ["green", "Green", "poison"],
  ["red", "Red", "fire"],
  ["silver", "Silver", "cold"],
  ["white", "White", "cold"],
] as const;

const hasClass = (key: string): Condition => ({ has: "classes", item: `srd52:${key}` });
const anyClass = (label: string, keys: readonly string[]): Prerequisite[] => [
  { label, test: keys.length === 1 ? hasClass(keys[0]) : { any: keys.map(hasClass) } },
];

const RESISTANCE_TYPES = [
  ["acid", "Acid"],
  ["cold", "Cold"],
  ["fire", "Fire"],
  ["force", "Force"],
  ["lightning", "Lightning"],
  ["necrotic", "Necrotic"],
  ["poison", "Poison"],
  ["psychic", "Psychic"],
  ["radiant", "Radiant"],
  ["thunder", "Thunder"],
] as const;

function resistanceSelection(itemName: string, when?: Condition): Effect {
  return {
    selection: {
      key: "damage-type",
      name: "Damage Type",
      choose: 1,
      from: RESISTANCE_TYPES.map(([key, name]) => ({
        key,
        name,
        effects: [{ push: "resistances", value: `srd52:${key}`, ...(when ? { when } : {}), name: `${itemName} (${name})` }],
      })),
    },
  };
}

/** Attunement prerequisites mapped from the upstream `limited-to` strings. */
export const ATTUNEMENT_PREREQUISITES: Readonly<Record<string, Prerequisite[]>> = {
  "Dwarf or a Creature Attuned to a Belt of Dwarvenkind": [
    {
      label: "Dwarf or attuned to a Belt of Dwarvenkind",
      test: {
        any: [
          { has: "species", item: "srd52:dwarf" },
          { has: "attunedItems", item: "srd52:belt-of-dwarvenkind" },
        ],
      },
    },
  ],
  Wizard: anyClass("Wizard", ["wizard"]),
  Paladin: anyClass("Paladin", ["paladin"]),
  Druid: anyClass("Druid", ["druid"]),
  "Cleric or Paladin": anyClass("Cleric or Paladin", ["cleric", "paladin"]),
  "Cleric, Druid, or Paladin": anyClass("Cleric, Druid, or Paladin", ["cleric", "druid", "paladin"]),
  "Sorcerer, Warlock, or Wizard": anyClass("Sorcerer, Warlock, or Wizard", ["sorcerer", "warlock", "wizard"]),
  "Bard, Cleric, or Druid": anyClass("Bard, Cleric, or Druid", ["bard", "cleric", "druid"]),
  "Druid, Sorcerer, Warlock, or Wizard": anyClass("Druid, Sorcerer, Warlock, or Wizard", ["druid", "sorcerer", "warlock", "wizard"]),
  "Bard, Cleric, Druid, Sorcerer, Warlock, or Wizard": anyClass("Bard, Cleric, Druid, Sorcerer, Warlock, or Wizard", [
    "bard",
    "cleric",
    "druid",
    "sorcerer",
    "warlock",
    "wizard",
  ]),
  Spellcaster: [{ label: "Spellcaster", test: { any: [{ has: "spellcasting" }, { has: "spells" }] } }],
};

/** Passive sheet-value effects for SRD 5.2.1 magic items, keyed by item key. */
export const MAGIC_ITEM_EFFECTS: Readonly<Record<string, Effect[]>> = {
  // Armor Class and armor properties.
  "armor-1": [{ add: "armorClass", value: 1, when: WORN_ARMOR, name: "Armor +1" }],
  "armor-2": [{ add: "armorClass", value: 2, when: WORN_ARMOR, name: "Armor +2" }],
  "armor-3": [{ add: "armorClass", value: 3, when: WORN_ARMOR, name: "Armor +3" }],
  "shield-1": [{ add: "armorClass", value: 1, when: TRAINED_SHIELD, name: "Shield +1" }],
  "shield-2": [{ add: "armorClass", value: 2, when: TRAINED_SHIELD, name: "Shield +2" }],
  "shield-3": [{ add: "armorClass", value: 3, when: TRAINED_SHIELD, name: "Shield +3" }],
  "shield-of-the-cavalier": [{ add: "armorClass", value: 2, when: TRAINED_SHIELD, name: "Shield of the Cavalier" }],
  "cloak-of-protection": [
    { add: "armorClass", value: 1, name: "Cloak of Protection" },
    { hook: "save-bonus", args: { name: "Cloak of Protection", bonus: 1 } },
  ],
  "ring-of-protection": [
    { add: "armorClass", value: 1, name: "Ring of Protection" },
    { hook: "save-bonus", args: { name: "Ring of Protection", bonus: 1 } },
  ],
  "bracers-of-defense": [{ add: "armorClass", value: 2, when: UNARMORED_NO_SHIELD, name: "Bracers of Defense" }],
  "scarab-of-protection": [{ add: "armorClass", value: 1, name: "Scarab of Protection" }],
  "dwarven-plate": [
    {
      add: "armorClass",
      value: 2,
      when: {
        any: [
          { has: "wornArmor", item: "srd52:half-plate-armor" },
          { has: "wornArmor", item: "srd52:plate-armor" },
        ],
      },
      name: "Dwarven Plate",
    },
  ],
  "elven-chain": [
    { add: "armorClass", value: 1, when: ELVEN_CHAIN_ARMOR, name: "Elven Chain" },
    { push: "armorTraining", value: "medium", when: { has: "wornArmor", item: "srd52:chain-shirt" }, name: "Elven Chain" },
    { push: "armorTraining", value: "heavy", when: { has: "wornArmor", item: "srd52:chain-mail" }, name: "Elven Chain" },
  ],
  "glamoured-studded-leather": [
    { add: "armorClass", value: 1, when: { has: "wornArmor", item: "srd52:studded-leather-armor" }, name: "Glamoured Studded Leather" },
  ],
  "demon-armor": [
    { add: "armorClass", value: 1, when: WORN_ARMOR, name: "Demon Armor" },
    { push: "languages", value: "srd52:abyssal", name: "Demon Armor" },
    { hook: "unarmed-strike", args: { die: 8, damageType: "srd52:slashing", attackBonus: 1, damageBonus: 1, when: WORN_ARMOR } },
  ],
  "dragon-scale-mail": [
    { add: "armorClass", value: 1, when: SCALE_MAIL, name: "Dragon Scale Mail" },
    {
      selection: {
        key: "dragon-kind",
        name: "Dragon Kind",
        choose: 1,
        from: DRAGON_KINDS.map(([key, name, damage]) => ({
          key,
          name,
          effects: [{ push: "resistances", value: `srd52:${damage}`, when: SCALE_MAIL, name: `Dragon Scale Mail (${name})` }],
        })),
      },
    },
  ],
  "mithral-armor": [
    { set: "stealthDisadvantage", value: false, when: MITHRAL_ARMOR, name: "Mithral Armor" },
    { set: "ignoreArmorStrengthPenalty", value: true, when: MITHRAL_ARMOR, name: "Mithral Armor" },
  ],
  "robe-of-the-archmagi": [
    { hook: "armor-class", args: { name: "Robe of the Archmagi", base: 15, abilities: ["dex"], shield: true } },
    { add: "spellSaveDcBonus", value: 2, name: "Robe of the Archmagi" },
    { add: "spellAttackBonus", value: 2, name: "Robe of the Archmagi" },
  ],
  "staff-of-power": [
    { add: "armorClass", value: 2, name: "Staff of Power" },
    { hook: "save-bonus", args: { name: "Staff of Power", bonus: 2 } },
    { add: "spellAttackBonus", value: 2, name: "Staff of Power" },
    { hook: "magic-weapon", args: { weapon: "srd52:quarterstaff", attackBonus: 2, damageBonus: 2 } },
  ],

  // Attack and damage bonuses (weapons and spells).
  "weapon-1": [{ hook: "magic-weapon", args: { attackBonus: 1, damageBonus: 1 } }],
  "weapon-2": [{ hook: "magic-weapon", args: { attackBonus: 2, damageBonus: 2 } }],
  "weapon-3": [{ hook: "magic-weapon", args: { attackBonus: 3, damageBonus: 3 } }],
  "berserker-axe": [
    { hook: "magic-weapon", args: { weapons: ["srd52:battleaxe", "srd52:greataxe", "srd52:halberd"], attackBonus: 1, damageBonus: 1 } },
    { add: "maxHitPoints", value: { read: "totalLevel" }, name: "Berserker Axe" },
  ],
  "dagger-of-venom": [{ hook: "magic-weapon", args: { weapon: "srd52:dagger", attackBonus: 1, damageBonus: 1 } }],
  defender: [{ hook: "magic-weapon", args: { melee: true, attackBonus: 3, damageBonus: 3 } }],
  "dragon-slayer": [{ hook: "magic-weapon", args: { attackBonus: 1, damageBonus: 1 } }],
  "dwarven-thrower": [
    {
      hook: "magic-weapon",
      args: { weapon: "srd52:warhammer", attackBonus: 3, damageBonus: 3, addProperties: ["thrown"], range: [20, 60] },
    },
  ],
  "energy-bow": [{ hook: "magic-weapon", args: { weapons: ["srd52:longbow", "srd52:shortbow"], attackBonus: 1, damageBonus: 1, damageType: "srd52:force" } }],
  "giant-slayer": [{ hook: "magic-weapon", args: { attackBonus: 1, damageBonus: 1 } }],
  "hammer-of-thunderbolts": [
    { hook: "magic-weapon", args: { weapons: ["srd52:maul", "srd52:warhammer"], attackBonus: 1, damageBonus: 1 } },
    {
      hook: "ability-minimum-boost",
      args: { ability: "str", amount: 4, max: 30, sources: ["srd52:belt-of-giant-strength", "srd52:gauntlets-of-ogre-power"] },
    },
  ],
  "holy-avenger": [{ hook: "magic-weapon", args: { attackBonus: 3, damageBonus: 3 } }],
  "luck-blade": [
    {
      hook: "magic-weapon",
      args: {
        weapons: ["srd52:glaive", "srd52:greatsword", "srd52:longsword", "srd52:rapier", "srd52:scimitar", "srd52:sickle", "srd52:shortsword"],
        attackBonus: 1,
        damageBonus: 1,
      },
    },
    { hook: "save-bonus", args: { name: "Luck Blade", bonus: 1 } },
  ],
  "mace-of-smiting": [{ hook: "magic-weapon", args: { weapon: "srd52:mace", attackBonus: 1, damageBonus: 1 } }],
  "nine-lives-stealer": [{ hook: "magic-weapon", args: { attackBonus: 2, damageBonus: 2 } }],
  "quarterstaff-of-the-acrobat": [
    { hook: "magic-weapon", args: { weapon: "srd52:quarterstaff", attackBonus: 2, damageBonus: 2, addProperties: ["thrown"], range: [30, 120] } },
  ],
  "rod-of-lordly-might": [{ hook: "magic-weapon", args: { weapon: "srd52:mace", attackBonus: 3, damageBonus: 3 } }],
  "scimitar-of-speed": [{ hook: "magic-weapon", args: { weapon: "srd52:scimitar", attackBonus: 2, damageBonus: 2 } }],
  "staff-of-striking": [{ hook: "magic-weapon", args: { weapon: "srd52:quarterstaff", attackBonus: 3, damageBonus: 3 } }],
  "staff-of-the-magi": [
    { hook: "magic-weapon", args: { weapon: "srd52:quarterstaff", attackBonus: 2, damageBonus: 2 } },
    { add: "spellAttackBonus", value: 2, name: "Staff of the Magi" },
  ],
  "staff-of-the-woodlands": [
    { hook: "magic-weapon", args: { weapon: "srd52:quarterstaff", attackBonus: 2, damageBonus: 2 } },
    { add: "spellAttackBonus", value: 2, name: "Staff of the Woodlands" },
  ],
  "staff-of-thunder-and-lightning": [{ hook: "magic-weapon", args: { weapon: "srd52:quarterstaff", attackBonus: 2, damageBonus: 2 } }],
  "sun-blade": [
    {
      hook: "magic-weapon",
      args: {
        weapon: "srd52:longsword",
        attackBonus: 2,
        damageBonus: 2,
        damageType: "srd52:radiant",
        addProperties: ["finesse"],
        proficientWith: ["srd52:shortsword"],
      },
    },
  ],
  "thunderous-greatclub": [
    { hook: "magic-weapon", args: { weapon: "srd52:greatclub" } },
    { hook: "ability-score-minimum", args: { ability: "str", minimum: 20 } },
  ],
  "vorpal-sword": [
    { hook: "magic-weapon", args: { weapons: ["srd52:glaive", "srd52:greatsword", "srd52:longsword", "srd52:scimitar"], attackBonus: 3, damageBonus: 3 } },
  ],
  "wand-of-the-war-mage-1": [{ add: "spellAttackBonus", value: 1, name: "Wand of the War Mage +1" }],
  "wand-of-the-war-mage-2": [{ add: "spellAttackBonus", value: 2, name: "Wand of the War Mage +2" }],
  "wand-of-the-war-mage-3": [{ add: "spellAttackBonus", value: 3, name: "Wand of the War Mage +3" }],
  "talisman-of-pure-good": [{ add: "spellAttackBonus", value: 2, name: "Talisman of Pure Good" }],
  "talisman-of-ultimate-evil": [{ add: "spellAttackBonus", value: 2, name: "Talisman of Ultimate Evil" }],

  // Saving throws and ability checks.
  "robe-of-stars": [{ hook: "save-bonus", args: { name: "Robe of Stars", bonus: 1 } }],
  "stone-of-good-luck-luckstone": [
    { hook: "save-bonus", args: { name: "Stone of Good Luck", bonus: 1 } },
    { hook: "skill-bonus", args: { name: "Stone of Good Luck", bonus: 1 } },
    { add: "initiative", value: 1, name: "Stone of Good Luck" },
  ],
  "gloves-of-thievery": [{ hook: "skill-bonus", args: { name: "Gloves of Thievery", skills: ["sleight-of-hand"], bonus: 5 } }],

  // Ability scores.
  "gauntlets-of-ogre-power": [{ hook: "ability-score-minimum", args: { ability: "str", minimum: 19 } }],
  "amulet-of-health": [{ hook: "ability-score-minimum", args: { ability: "con", minimum: 19 } }],
  "headband-of-intellect": [{ hook: "ability-score-minimum", args: { ability: "int", minimum: 19 } }],
  "belt-of-giant-strength": [
    {
      selection: {
        key: "giant-type",
        name: "Giant Type",
        choose: 1,
        from: [
          { key: "hill", name: "Hill Giant (Strength 21)", effects: [{ hook: "ability-score-minimum", args: { ability: "str", minimum: 21 } }] },
          {
            key: "frost-or-stone",
            name: "Frost or Stone Giant (Strength 23)",
            effects: [{ hook: "ability-score-minimum", args: { ability: "str", minimum: 23 } }],
          },
          { key: "fire", name: "Fire Giant (Strength 25)", effects: [{ hook: "ability-score-minimum", args: { ability: "str", minimum: 25 } }] },
          { key: "cloud", name: "Cloud Giant (Strength 27)", effects: [{ hook: "ability-score-minimum", args: { ability: "str", minimum: 27 } }] },
          { key: "storm", name: "Storm Giant (Strength 29)", effects: [{ hook: "ability-score-minimum", args: { ability: "str", minimum: 29 } }] },
        ],
      },
    },
  ],
  "belt-of-dwarvenkind": [
    { hook: "ability-score-increase", args: { abilities: ["con"], amount: 2, choose: 1, max: 20 } },
    { set: "darkvision", value: 60, when: NOT_DWARF, name: "Belt of Dwarvenkind" },
    { push: "resistances", value: "srd52:poison", when: NOT_DWARF, name: "Belt of Dwarvenkind" },
    { push: "languages", value: "srd52:dwarvish", name: "Belt of Dwarvenkind" },
  ],
  "manual-of-bodily-health": [{ hook: "ability-score-increase", args: { abilities: ["con"], amount: 2, choose: 1, max: 30 } }],
  "manual-of-gainful-exercise": [{ hook: "ability-score-increase", args: { abilities: ["str"], amount: 2, choose: 1, max: 30 } }],
  "manual-of-quickness-of-action": [{ hook: "ability-score-increase", args: { abilities: ["dex"], amount: 2, choose: 1, max: 30 } }],
  "tome-of-clear-thought": [{ hook: "ability-score-increase", args: { abilities: ["int"], amount: 2, choose: 1, max: 30 } }],
  "tome-of-leadership-and-influence": [{ hook: "ability-score-increase", args: { abilities: ["cha"], amount: 2, choose: 1, max: 30 } }],
  "tome-of-understanding": [{ hook: "ability-score-increase", args: { abilities: ["wis"], amount: 2, choose: 1, max: 30 } }],
  "ioun-stone": [
    {
      selection: {
        key: "stone-type",
        name: "Stone Type",
        choose: 1,
        from: [
          { key: "absorption", name: "Absorption" },
          { key: "agility", name: "Agility", effects: [{ hook: "ability-score-increase", args: { abilities: ["dex"], amount: 2, choose: 1, max: 20 } }] },
          { key: "awareness", name: "Awareness" },
          { key: "fortitude", name: "Fortitude", effects: [{ hook: "ability-score-increase", args: { abilities: ["con"], amount: 2, choose: 1, max: 20 } }] },
          { key: "greater-absorption", name: "Greater Absorption" },
          { key: "insight", name: "Insight", effects: [{ hook: "ability-score-increase", args: { abilities: ["wis"], amount: 2, choose: 1, max: 20 } }] },
          { key: "intellect", name: "Intellect", effects: [{ hook: "ability-score-increase", args: { abilities: ["int"], amount: 2, choose: 1, max: 20 } }] },
          { key: "leadership", name: "Leadership", effects: [{ hook: "ability-score-increase", args: { abilities: ["cha"], amount: 2, choose: 1, max: 20 } }] },
          { key: "mastery", name: "Mastery", effects: [{ add: "proficiencyBonus", value: 1, name: "Ioun Stone (Mastery)" }] },
          { key: "protection", name: "Protection", effects: [{ add: "armorClass", value: 1, name: "Ioun Stone (Protection)" }] },
          { key: "regeneration", name: "Regeneration" },
          { key: "reserve", name: "Reserve" },
          { key: "strength", name: "Strength", effects: [{ hook: "ability-score-increase", args: { abilities: ["str"], amount: 2, choose: 1, max: 20 } }] },
          { key: "sustenance", name: "Sustenance" },
        ],
      },
    },
  ],

  // Movement speeds.
  "boots-of-striding-and-springing": [
    { hook: "speed", args: { kind: "walk", feet: 30 } },
    { set: "ignoreArmorStrengthPenalty", value: true, name: "Boots of Striding and Springing" },
  ],
  "ring-of-swimming": [{ hook: "speed", args: { kind: "swim", feet: 40 } }],
  "cloak-of-the-manta-ray": [{ hook: "speed", args: { kind: "swim", feet: 60 } }],
  "slippers-of-spider-climbing": [{ hook: "speed", args: { kind: "climb", equalToWalk: true } }],
  "cloak-of-arachnida": [
    { hook: "speed", args: { kind: "climb", equalToWalk: true } },
    { push: "resistances", value: "srd52:poison", name: "Cloak of Arachnida" },
  ],
  "gloves-of-swimming-and-climbing": [
    { hook: "speed", args: { kind: "climb", equalToWalk: true } },
    { hook: "speed", args: { kind: "swim", equalToWalk: true } },
  ],

  // Senses, resistances, condition immunities, and proficiencies.
  "goggles-of-night": [{ add: "darkvision", value: 60, name: "Goggles of Night" }],
  "robe-of-eyes": [{ set: "darkvision", value: 120, name: "Robe of Eyes" }],
  "armor-of-invulnerability": [
    { push: "resistances", value: "srd52:bludgeoning", when: PLATE_ARMOR, name: "Armor of Invulnerability" },
    { push: "resistances", value: "srd52:piercing", when: PLATE_ARMOR, name: "Armor of Invulnerability" },
    { push: "resistances", value: "srd52:slashing", when: PLATE_ARMOR, name: "Armor of Invulnerability" },
  ],
  "armor-of-resistance": [resistanceSelection("Armor of Resistance", WORN_ARMOR)],
  "ring-of-resistance": [resistanceSelection("Ring of Resistance")],
  "boots-of-the-winterlands": [{ push: "resistances", value: "srd52:cold", name: "Boots of the Winterlands" }],
  "brooch-of-shielding": [{ push: "resistances", value: "srd52:force", name: "Brooch of Shielding" }],
  "frost-brand": [{ push: "resistances", value: "srd52:fire", name: "Frost Brand" }],
  "periapt-of-proof-against-poison": [{ push: "conditionImmunities", value: "srd52:poisoned", name: "Periapt of Proof against Poison" }],
  "staff-of-fire": [{ push: "resistances", value: "srd52:fire", name: "Staff of Fire" }],
  "staff-of-frost": [{ push: "resistances", value: "srd52:cold", name: "Staff of Frost" }],
  "bracers-of-archery": [
    { push: "weaponProficiencies", value: "longbow", name: "Bracers of Archery" },
    { push: "weaponProficiencies", value: "shortbow", name: "Bracers of Archery" },
    { hook: "weapon-damage-bonus", args: { name: "Bracers of Archery", weapons: ["srd52:longbow", "srd52:shortbow"], bonus: 2 } },
  ],
};
