// Curated structured modifiers and uncounted/text-only traits for SRD 5.1
// magic items, converted from @pubdoor/dmv runtime behavior (ORC-527, ORC-539).

import type { MagicItemModifier2014, MagicItemTrait2014 } from "../src/format/srd51-schema.ts";
import { BELT_OF_GIANT_STRENGTH_KEYS } from "../src/rules2014/constants.ts";
import { DRAGON_SCALE_COLORS, SWORD_VARIANTS } from "./srd51-magic-item-shared.ts";

/**
 * Structured modifiers for SRD 5.1 magic items whose DMV modifiers are
 * runtime functions rather than plain JSON values. Simple damage resistances,
 * immunities, and vulnerabilities are also extracted directly from DMV JSON.
 */
export const MAGIC_ITEM_EXTRA_MODIFIERS: Readonly<Record<string, MagicItemModifier2014[]>> = {
  "amulet-of-health": [{ kind: "ability-minimum", ability: "con", value: 19 }],
  "belt-of-dwarvenkind": [
    { kind: "ability-increase", ability: "con", value: 2, max: 20 },
    { kind: "save-advantage", against: "poison" },
    { kind: "damage-resistance", damageType: "poison" },
    { kind: "darkvision", range: 60, mode: "set" },
    { kind: "language", language: "dwarvish" },
  ],
  "belt-of-hill-giant-strength": [{ kind: "ability-minimum", ability: "str", value: 21 }],
  "belt-of-stone-giant-strength": [{ kind: "ability-minimum", ability: "str", value: 23 }],
  "belt-of-frost-giant-strength": [{ kind: "ability-minimum", ability: "str", value: 23 }],
  "belt-of-fire-giant-strength": [{ kind: "ability-minimum", ability: "str", value: 25 }],
  "belt-of-cloud-giant-strength": [{ kind: "ability-minimum", ability: "str", value: 27 }],
  "belt-of-storm-giant-strength": [{ kind: "ability-minimum", ability: "str", value: 29 }],
  "boots-of-striding-and-springing": [{ kind: "speed-override", mode: "walk", value: 30 }],
  "bracers-of-archery": [
    { kind: "weapon-proficiency", weapon: "longbow" },
    { kind: "weapon-proficiency", weapon: "shortbow" },
    { kind: "weapon-damage-bonus", value: 2, weapons: ["longbow", "shortbow"] },
  ],
  "bracers-of-defense": [{ kind: "ac-bonus", value: 2, unarmoredOnly: true }],
  "cloak-of-protection": [{ kind: "save-bonus", value: 1 }],
  "cloak-of-the-manta-ray": [{ kind: "speed-bonus", mode: "swim", value: 60 }],
  "demon-armor": [
    { kind: "language", language: "abyssal" },
    {
      kind: "unarmed-attack",
      name: "Demon Armor Claws",
      attackBonus: 1,
      damageBonus: 1,
      damage: { count: 1, die: 8, type: "slashing" },
    },
  ],
  ...Object.fromEntries(
    DRAGON_SCALE_COLORS.map((color) => [
      `dragon-scale-mail-${color}`,
      [{ kind: "save-advantage", against: "Frightful Presence and breath weapons of dragons" }],
    ]),
  ),
  "elven-chain": [{ kind: "armor-proficiency", armor: "chain-shirt" }],
  "gauntlets-of-ogre-power": [{ kind: "ability-minimum", ability: "str", value: 19 }],
  "gloves-of-thievery": [{ kind: "skill-bonus", value: 5, skills: ["sleight-of-hand"], note: "Also +5 to Dexterity checks to pick locks" }],
  "goggles-of-night": [{ kind: "darkvision", range: 60, mode: "bonus" }],
  "hammer-of-thunderbolts": [
    {
      kind: "ability-increase",
      ability: "str",
      value: 4,
      max: 30,
      requiresItems: ["belt-of-giant-strength", "gauntlets-of-ogre-power"],
    },
    {
      kind: "ability-minimum-boost",
      ability: "str",
      value: 4,
      max: 30,
      sources: [...BELT_OF_GIANT_STRENGTH_KEYS, "gauntlets-of-ogre-power"],
      requiresItems: ["belt-of-giant-strength", "gauntlets-of-ogre-power"],
    },
  ],
  "headband-of-intellect": [{ kind: "ability-minimum", ability: "int", value: 19 }],
  "ioun-stone-agility-": [{ kind: "ability-increase", ability: "dex", value: 2, max: 20 }],
  "ioun-stone-fortitude-": [{ kind: "ability-increase", ability: "con", value: 2, max: 20 }],
  "ioun-stone-insight-": [{ kind: "ability-increase", ability: "wis", value: 2, max: 20 }],
  "ioun-stone-intellect-": [{ kind: "ability-increase", ability: "int", value: 2, max: 20 }],
  "ioun-stone-leadership-": [{ kind: "ability-increase", ability: "cha", value: 2, max: 20 }],
  "ioun-stone-strength-": [{ kind: "ability-increase", ability: "str", value: 2, max: 20 }],
  "ioun-stone-mastery-": [{ kind: "proficiency-bonus", value: 1 }],
  "ioun-stone-protection-": [{ kind: "ac-bonus", value: 1 }],
  ...Object.fromEntries(SWORD_VARIANTS.map((v) => [`luck-blade-${v}`, [{ kind: "save-bonus", value: 1 }]])),
  "mantle-of-spell-resistance": [{ kind: "save-advantage", against: "spells" }],
  "ring-of-protection": [{ kind: "save-bonus", value: 1 }],
  "robe-of-the-archmagi": [
    { kind: "ac-bonus", value: 0, unarmoredOnly: true, baseUnarmoredAc: 15 },
    { kind: "spell-save-dc-bonus", value: 2 },
    { kind: "spell-attack-bonus", value: 2 },
    { kind: "save-advantage", against: "spells and other magical effects" },
  ],
  "staff-of-power": [
    { kind: "save-bonus", value: 2 },
    { kind: "spell-attack-bonus", value: 2 },
  ],
  "staff-of-the-magi": [
    { kind: "spell-attack-bonus", value: 2 },
    { kind: "save-advantage", against: "spells" },
  ],
  "staff-of-the-woodlands": [{ kind: "spell-attack-bonus", value: 2 }],
  "stone-of-good-luck-luckstone-": [
    { kind: "skill-bonus", value: 1, allSkills: true },
    { kind: "save-bonus", value: 1 },
  ],
  "tome-of-clear-thought-read-with-modifiers-": [{ kind: "ability-increase", ability: "int", value: 2, raisesMax: true }],
  "tome-of-leadership-and-influence-read-with-modifiers-": [{ kind: "ability-increase", ability: "cha", value: 2, raisesMax: true }],
  "tome-of-understanding-read-with-modifiers-": [{ kind: "ability-increase", ability: "wis", value: 2, raisesMax: true }],
  "wand-of-the-war-mage-1": [{ kind: "spell-attack-bonus", value: 1 }],
  "wand-of-the-war-mage-2": [{ kind: "spell-attack-bonus", value: 2 }],
  "wand-of-the-war-mage-3": [{ kind: "spell-attack-bonus", value: 3 }],
};

/**
 * Uncounted SRD 5.1 item traits plus the two text-only entries kept without a count
 * (Boots of Speed 10-minute budget, Staff of the Magi Spell Absorption unlimited) (ORC-527).
 */
export const MAGIC_ITEM_TRAITS: Readonly<Record<string, MagicItemTrait2014[]>> = {
  "alchemy-jug": [
    {
      id: "alchemy-jug/create-liquid",
      name: "Alchemy Jug: Create Liquid",
      text: "Create acid, poison, beer, honey, or mayonnaise in the jug.",
      section: "action",
    },
    {
      id: "alchemy-jug/pour-liquid",
      name: "Alchemy Jug: Pour Liquid",
      text: "Pour out liquid created in the jug.",
      section: "action",
    },
  ],
  "boots-of-levitation": [
    {
      id: "boots-of-levitation/levitate",
      name: "Levitate",
      text: "Cast levitate on yourself at will.",
      section: "action",
    },
  ],
  "boots-of-speed": [
    {
      id: "boots-of-speed/boots-of-speed",
      name: "Boots of Speed",
      text: "Click your heels together to double your walking speed and impose disadvantage on opportunity attacks against you. Uses up to 10 minutes total per long rest.",
      section: "bonus-action",
    },
  ],
  "cap-of-water-breathing": [
    {
      id: "cap-of-water-breathing/cap-of-water-breathing",
      name: "Cap of Water Breathing",
      text: "Create a bubble of air around your head in which you can breathe normally underwater.",
      section: "action",
    },
  ],
  "cloak-of-elvenkind": [
    {
      id: "cloak-of-elvenkind/cloak-of-elvenkind",
      name: "Cloak of Elvenkind",
      text: "Pull the hood up to gain advantage on Dexterity (Stealth) checks and impose disadvantage on Wisdom (Perception) checks to see you.",
      section: "action",
    },
  ],
  ...Object.fromEntries(
    SWORD_VARIANTS.map((v) => [
      `dancing-sword-${v}`,
      [
        {
          id: `dancing-sword-${v}/dancing-sword`,
          name: "Dancing Sword",
          text: "Cause the sword to hover, fly up to 30 feet, and attack one creature within 5 feet of it.",
          section: "bonus-action" as const,
        },
      ],
    ]),
  ),
  "dwarven-plate": [
    {
      id: "dwarven-plate/dwarven-plate",
      name: "Dwarven Plate",
      text: "If an effect moves you against your will along the ground, use your reaction to reduce the distance you are moved by up to 10 feet.",
      section: "reaction",
    },
  ],
  "glamoured-studded-leather": [
    {
      id: "glamoured-studded-leather/glamoured-studded-leather",
      name: "Glamoured Studded Leather",
      text: "Change the armor to assume the appearance of normal clothing or some other kind of armor.",
      section: "bonus-action",
    },
  ],
  "gloves-of-missile-snaring": [
    {
      id: "gloves-of-missile-snaring/gloves-of-missile-snaring",
      name: "Gloves of Missile Snaring",
      text: "When hit by a ranged weapon attack, reduce the damage by 1d10 + your Dexterity modifier.",
      section: "reaction",
    },
  ],
  "ioun-stone-absorption-": [
    {
      id: "ioun-stone-absorption-/ioun-stone-absorption",
      name: "Ioun Stone (Absorption)",
      text: "While this pale lavender ellipsoid orbits your head, use your reaction to cancel a spell of 4th level or lower targeting only you (up to 20 total spell levels).",
      section: "trait",
    },
  ],
  "ioun-stone-agility-": [
    {
      id: "ioun-stone-agility-/ioun-stone-agility",
      name: "Ioun Stone (Agility)",
      text: "Your Dexterity score increases by 2, to a maximum of 20, while this deep red sphere orbits your head.",
      section: "trait",
    },
  ],
  "ioun-stone-awareness-": [
    {
      id: "ioun-stone-awareness-/ioun-stone-awareness",
      name: "Ioun Stone (Awareness)",
      text: "You can't be surprised while this dark blue rhomboid orbits your head.",
      section: "trait",
    },
  ],
  "ioun-stone-fortitude-": [
    {
      id: "ioun-stone-fortitude-/ioun-stone-fortitude",
      name: "Ioun Stone (Fortitude)",
      text: "Your Constitution score increases by 2, to a maximum of 20, while this pink rhomboid orbits your head.",
      section: "trait",
    },
  ],
  "ioun-stone-greater-absorption-": [
    {
      id: "ioun-stone-greater-absorption-/ioun-stone-greater-absorption",
      name: "Ioun Stone (Greater Absorption)",
      text: "While this marbled lavender and green ellipsoid orbits your head, use your reaction to cancel a spell of 8th level or lower targeting only you (up to 50 total spell levels).",
      section: "trait",
    },
  ],
  "ioun-stone-insight-": [
    {
      id: "ioun-stone-insight-/ioun-stone-insight",
      name: "Ioun Stone (Insight)",
      text: "Your Wisdom score increases by 2, to a maximum of 20, while this incandescent blue sphere orbits your head.",
      section: "trait",
    },
  ],
  "ioun-stone-intellect-": [
    {
      id: "ioun-stone-intellect-/ioun-stone-intellect",
      name: "Ioun Stone (Intellect)",
      text: "Your Intelligence score increases by 2, to a maximum of 20, while this marbled scarlet and blue sphere orbits your head.",
      section: "trait",
    },
  ],
  "ioun-stone-leadership-": [
    {
      id: "ioun-stone-leadership-/ioun-stone-leadership",
      name: "Ioun Stone (Leadership)",
      text: "Your Charisma score increases by 2, to a maximum of 20, while this marbled pink and green sphere orbits your head.",
      section: "trait",
    },
  ],
  "ioun-stone-mastery-": [
    {
      id: "ioun-stone-mastery-/ioun-stone-mastery",
      name: "Ioun Stone (Mastery)",
      text: "Your proficiency bonus increases by 1 while this pale green prism orbits your head.",
      section: "trait",
    },
  ],
  "ioun-stone-protection-": [
    {
      id: "ioun-stone-protection-/ioun-stone-protection",
      name: "Ioun Stone (Protection)",
      text: "You gain a +1 bonus to AC while this dusty rose prism orbits your head.",
      section: "trait",
    },
  ],
  "ioun-stone-regeneration-": [
    {
      id: "ioun-stone-regeneration-/ioun-stone-regeneration",
      name: "Ioun Stone (Regeneration)",
      text: "You regain 15 hit points at the end of each hour this pearly white spindle orbits your head, provided you have at least 1 hit point.",
      section: "trait",
    },
  ],
  "ioun-stone-reserve-": [
    {
      id: "ioun-stone-reserve-/ioun-stone-reserve",
      name: "Ioun Stone (Reserve)",
      text: "Stores up to 3 levels of spells cast into it (1st through 3rd level) so you can cast them while the stone orbits your head.",
      section: "trait",
    },
  ],
  "ioun-stone-strength-": [
    {
      id: "ioun-stone-strength-/ioun-stone-strength",
      name: "Ioun Stone (Strength)",
      text: "Your Strength score increases by 2, to a maximum of 20, while this pale blue rhomboid orbits your head.",
      section: "trait",
    },
  ],
  "ioun-stone-sustenance-": [
    {
      id: "ioun-stone-sustenance-/ioun-stone-sustenance",
      name: "Ioun Stone (Sustenance)",
      text: "You don't need to eat or drink while this clear spindle orbits your head.",
      section: "trait",
    },
  ],
  "staff-of-the-magi": [
    {
      id: "staff-of-the-magi/spell-absorption",
      name: "Spell Absorption",
      text: "Use your reaction when another creature casts a spell targeting only you to cancel its effect and gain charges equal to the spell's level. The staff explodes as Retributive Strike if brought above 50 charges.",
      section: "reaction",
    },
  ],
};
