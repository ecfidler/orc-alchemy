// SRD 5.1 (2014) Warlock & Wizard classes and subclasses mechanics (ORC-240).

import type { ClassChoiceSpec2014, ClassRecord2014, SubclassRecord2014 } from "../src/format/srd51-class-schema.ts";
import {
  armorItem,
  cumulativeSchedule,
  equipItem,
  equipmentPackChoice,
  feat,
  NONE_EQUIP_OPTION,
  STANDARD_ASI_LEVELS,
  simpleWeaponSubchoice,
  spellcastingFocusChoice,
  weaponItem,
} from "./srd51-classes-helpers.ts";

// Warlock & The Fiend

function eldritchInvocationChoice(level: number, count = 1): ClassChoiceSpec2014 {
  return {
    selectionKey: "eldritch-invocations",
    name: "Eldritch Invocations",
    level,
    min: count,
    max: count,
    multiselect: true,
    pickGroup: "eldritch-invocations",
    ref: ["class", "warlock", "eldritch-invocations"],
    tags: ["level", `level-${level}`, "spells"],
    optionPool: { kind: "invocations" },
  };
}

export const WARLOCK_CLASS: ClassRecord2014 = {
  key: "warlock",
  name: "Warlock",
  hitDie: 8,
  primaryAbility: ["cha"],
  subclassLevel: 1,
  subclassSelectionKey: "otherworldly-patron",
  subclassTitle: "Otherworldly Patron",
  asiLevels: STANDARD_ASI_LEVELS,
  savingThrowProficiencies: ["wis", "cha"],
  armorProficiencies: ["light"],
  weaponProficiencies: ["simple"],
  multiclassProficiencies: {
    armor: ["light"],
    weapons: ["simple"],
  },
  skillChoices: {
    choose: 2,
    from: ["arcana", "deception", "history", "intimidation", "investigation", "nature", "religion"],
  },
  fixedStartingEquipment: [armorItem("leather"), weaponItem("dagger", 2)],
  startingEquipmentChoices: [
    {
      selectionKey: "starting-equipment-weapon",
      name: "Starting Equipment: Weapon",
      min: 1,
      max: 1,
      onlyFirstClass: true,
      options: [
        {
          key: "light-crossbow-20-bolts",
          name: "Light Crossbow & 20 Bolts",
          items: [weaponItem("crossbow-light"), equipItem("crossbow-bolt", 20)],
        },
        { key: "simple-weapon", name: "Simple Weapon", choices: [simpleWeaponSubchoice()] },
        NONE_EQUIP_OPTION,
      ],
    },
    {
      selectionKey: "starting-equipment-simple-weapon",
      name: "Starting Equipment: Simple Weapon",
      min: 1,
      max: 1,
      pool: "simple-weapons",
      includeNone: true,
      onlyFirstClass: true,
    },
    equipmentPackChoice(["scholars-pack", "dungeoneers-pack"]),
    spellcastingFocusChoice(),
  ],
  choices: [
    eldritchInvocationChoice(2, 2),
    {
      selectionKey: "pact-boon",
      name: "Pact Boon",
      level: 3,
      min: 1,
      max: 1,
      pickGroup: "pact-boon",
      tags: ["class", "level", "level-3"],
      optionPool: { kind: "boons" },
    },
    eldritchInvocationChoice(5),
    eldritchInvocationChoice(7),
    eldritchInvocationChoice(9),
    eldritchInvocationChoice(12),
    eldritchInvocationChoice(15),
    eldritchInvocationChoice(18),
  ],
  spellcasting: {
    ability: "cha",
    progression: "pact",
    knownMode: "schedule",
    spellListKey: "warlock",
    cantripSelectionKey: "warlock-cantrips-known",
    spellSelectionKey: "warlock-spells-known",
    cantripsKnownByLevel: cumulativeSchedule({ 1: 2, 4: 3, 10: 4 }),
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
      11: 11,
      13: 12,
      15: 13,
      17: 14,
      19: 15,
    }),
    mysticArcanumLevels: [6, 7, 8, 9],
  },
  features: [
    feat(
      11,
      "Mystic Arcanum",
      "trait",
      "Choose one 6th-level warlock spell (plus 7th at 13th, 8th at 15th, and 9th at 17th level). You can cast each arcanum spell once without expending a spell slot and regain all uses on a long rest.",
    ),
    feat(
      20,
      "Eldritch Master",
      "action",
      "Spend 1 minute entreating your patron for aid to regain all your expended spell slots from your Pact Magic feature.",
      {
        uses: { amount: { kind: "number", value: 1 }, recharge: "long-rest" },
      },
    ),
  ],
};

export const FIEND_SUBCLASS: SubclassRecord2014 = {
  key: "the-fiend",
  name: "The Fiend",
  classKey: "warlock",
  features: [
    feat(
      1,
      "Expanded Spell List",
      "trait",
      "The Fiend adds burning hands, command, blindness/deafness, scorching ray, fireball, stinking cloud, fire shield, wall of fire, flame strike, and hallow to the warlock spell list for you.",
      {
        effects: {
          expandedSpells: [
            "burning-hands",
            "command",
            "blindness-deafness",
            "scorching-ray",
            "fireball",
            "stinking-cloud",
            "fire-shield",
            "wall-of-fire",
            "flame-strike",
            "hallow",
          ],
        },
      },
    ),
    feat(
      1,
      "Dark One's Blessing",
      "trait",
      "When you reduce a hostile creature to 0 hit points, you gain temporary hit points equal to your Charisma modifier + your warlock level (minimum 1).",
    ),
    feat(
      6,
      "Dark One's Own Luck",
      "trait",
      "When you make an ability check or a saving throw, you can add a d10 to your roll after seeing the initial roll but before any effects occur.",
      {
        uses: { amount: { kind: "number", value: 1 }, recharge: "short-rest" },
      },
    ),
    feat(
      10,
      "Fiendish Resilience",
      "trait",
      "Choose one damage type when you finish a short or long rest; you gain resistance to that damage type until you choose a different one (magical or silver weapons ignore this resistance).",
    ),
    feat(
      14,
      "Hurl Through Hell",
      "trait",
      "When you hit a creature with an attack, banish it through the lower planes until the end of your next turn; if it is not a fiend, it takes 10d10 psychic damage on its return.",
      {
        uses: { amount: { kind: "number", value: 1 }, recharge: "long-rest" },
      },
    ),
  ],
};

// Wizard & School of Evocation

const WIZARD_SPELLBOOK_SCHEDULE: Record<string, number> = Object.fromEntries(Array.from({ length: 20 }, (_, i) => [String(i + 1), 6 + i * 2]));

export const WIZARD_CLASS: ClassRecord2014 = {
  key: "wizard",
  name: "Wizard",
  hitDie: 6,
  primaryAbility: ["int"],
  subclassLevel: 2,
  subclassSelectionKey: "arcane-tradition",
  subclassTitle: "Arcane Tradition",
  asiLevels: STANDARD_ASI_LEVELS,
  savingThrowProficiencies: ["int", "wis"],
  armorProficiencies: [],
  weaponProficiencies: ["dagger", "dart", "sling", "quarterstaff", "crossbow-light"],
  skillChoices: {
    choose: 2,
    from: ["arcana", "history", "insight", "investigation", "medicine", "religion"],
  },
  fixedStartingEquipment: [equipItem("spellbook")],
  startingEquipmentChoices: [
    {
      selectionKey: "starting-equipment-melee-weapon",
      name: "Starting Equipment: Melee Weapon",
      min: 1,
      max: 1,
      onlyFirstClass: true,
      options: [
        NONE_EQUIP_OPTION,
        { key: "quarterstaff", name: "Quarterstaff", items: [weaponItem("quarterstaff")] },
        { key: "dagger", name: "Dagger", items: [weaponItem("dagger")] },
      ],
    },
    equipmentPackChoice(["scholars-pack", "explorers-pack"]),
    spellcastingFocusChoice(),
  ],
  spellcasting: {
    ability: "int",
    progression: "full",
    knownMode: "acquire",
    preparedFactor: 1,
    spellListKey: "wizard",
    cantripSelectionKey: "wizard-cantrips-known",
    spellSelectionKey: "wizard-spells-known",
    cantripsKnownByLevel: cumulativeSchedule({ 1: 3, 4: 4, 10: 5 }),
    spellsKnownByLevel: WIZARD_SPELLBOOK_SCHEDULE,
    spellMasteryLevel: 18,
    signatureSpellsLevel: 20,
  },
  features: [
    feat(
      1,
      "Arcane Recovery",
      "trait",
      "Once per day when you finish a short rest, recover expended spell slots with a combined level equal to or less than half your wizard level (rounded up), and none 6th level or higher.",
      {
        uses: { amount: { kind: "number", value: 1 }, recharge: "long-rest" },
        effects: { shortRestRecovery: { kind: "arcane-recovery" } },
      },
    ),
    feat(
      18,
      "Spell Mastery",
      "trait",
      "Choose a 1st-level wizard spell and a 2nd-level wizard spell in your spellbook; you can cast those spells at their lowest level without expending a spell slot when you have them prepared.",
    ),
    feat(
      20,
      "Signature Spells",
      "trait",
      "Choose two 3rd-level wizard spells in your spellbook; they are always prepared, don't count against your prepared limit, and you can cast each once at 3rd level without a spell slot per short or long rest.",
    ),
  ],
};

export const EVOCATION_SUBCLASS: SubclassRecord2014 = {
  key: "school-of-evocation",
  name: "School of Evocation",
  classKey: "wizard",
  features: [
    feat(2, "Evocation Savant", "trait", "The gold and time you must spend to copy an evocation spell into your spellbook is halved."),
    feat(
      2,
      "Sculpt Spells",
      "trait",
      "When you cast an evocation spell that affects other creatures you can see, choose 1 + the spell's level of them to automatically succeed on their saving throws and take no damage if they would normally take half.",
    ),
    feat(
      6,
      "Potent Cantrip",
      "trait",
      "When a creature succeeds on a saving throw against your cantrip, the creature takes half the cantrip's damage (if any) but suffers no additional effect from the cantrip.",
    ),
    feat(10, "Empowered Evocation", "trait", "You can add your Intelligence modifier to one damage roll of any wizard evocation spell you cast."),
    feat(
      14,
      "Overchannel",
      "trait",
      "When you cast a wizard spell of 1st through 5th level that deals damage, you can deal maximum damage with that spell (repeated uses before a long rest inflict escalating necrotic damage).",
    ),
  ],
};
