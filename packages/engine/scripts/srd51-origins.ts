// Offline SRD 5.1 (2014) races, subraces, backgrounds, feats, Eldritch
// Invocations, and Pact Boons builder for packages/engine/content/srd51.json (ORC-541).

import type {
  BackgroundRecord2014,
  BoonRecord2014,
  FeatRecord2014,
  InvocationRecord2014,
  OriginChoiceSpec2014,
  OriginOptionChoice2014,
  RaceRecord2014,
  SubraceRecord2014,
} from "../src/format/srd51-origin-schema.ts";
import { buildSrd51Boons, buildSrd51Invocations } from "./srd51-invocations.ts";
import { SRD51_RACE_PROSE, SRD51_SUBRACE_PROSE } from "./srd51-origins-prose-1.ts";
import { SRD51_ACOLYTE_PROSE, SRD51_GRAPPLER_PROSE } from "./srd51-origins-prose-2.ts";

function languageChoice(count: number): OriginChoiceSpec2014 {
  return {
    selectionKey: "languages",
    name: "Languages",
    min: count,
    max: count,
    multiselect: true,
    ref: ["languages"],
    tags: ["language-profs", "profs"],
    optionPool: { kind: "languages" },
  };
}

function draconicAncestryOption(key: string, name: string, damageType: string, save: "dex" | "con", shape: "line" | "cone"): OriginOptionChoice2014 {
  return {
    key,
    name,
    resistances: [damageType],
    breathWeapon: {
      damageType,
      save,
      area: shape === "line" ? { shape: "line", size: 30, width: 5 } : { shape: "cone", size: 15 },
    },
  };
}

const DRACONIC_ANCESTRY_OPTIONS: OriginOptionChoice2014[] = [
  draconicAncestryOption("black", "Black", "acid", "dex", "line"),
  draconicAncestryOption("blue", "Blue", "lightning", "dex", "line"),
  draconicAncestryOption("brass", "Brass", "fire", "dex", "line"),
  draconicAncestryOption("bronze", "Bronze", "lightning", "dex", "line"),
  draconicAncestryOption("copper", "Copper", "acid", "dex", "line"),
  draconicAncestryOption("gold", "Gold", "fire", "dex", "cone"),
  draconicAncestryOption("green", "Green", "poison", "con", "cone"),
  draconicAncestryOption("red", "Red", "fire", "dex", "cone"),
  draconicAncestryOption("silver", "Silver", "cold", "con", "cone"),
  draconicAncestryOption("white", "White", "cold", "con", "cone"),
];

const HUMAN_ETHNICITIES: readonly [key: string, name: string][] = [
  ["calishite", "Calishite"],
  ["chondathan", "Chondathan"],
  ["damaran", "Damaran"],
  ["illuskan", "Illuskan"],
  ["mulan", "Mulan"],
  ["rashemi", "Rashemi"],
  ["shou", "Shou"],
  ["tethyrian", "Tethyrian"],
  ["turami", "Turami"],
];

function buildRaces(): RaceRecord2014[] {
  return [
    {
      key: "dragonborn",
      name: "Dragonborn",
      ...SRD51_RACE_PROSE.dragonborn,
      size: "medium",
      speed: 30,
      abilityIncreases: [
        { ability: "str", amount: 2 },
        { ability: "cha", amount: 1 },
      ],
      languages: ["common", "draconic"],
      choices: [
        {
          selectionKey: "draconic-ancestry",
          name: "Draconic Ancestry",
          min: 1,
          max: 1,
          multiselect: false,
          tags: ["subrace"],
          options: DRACONIC_ANCESTRY_OPTIONS,
        },
      ],
    },
    {
      key: "dwarf",
      name: "Dwarf",
      ...SRD51_RACE_PROSE.dwarf,
      size: "medium",
      speed: 25,
      darkvision: 60,
      abilityIncreases: [{ ability: "con", amount: 2 }],
      resistances: ["poison"],
      saveAdvantages: [{ against: "poison", source: "Dwarven Resilience" }],
      weaponProficiencies: ["battleaxe", "handaxe", "light-hammer", "warhammer"],
      languages: ["common", "dwarvish"],
      features: [
        {
          key: "dwarven-resilience",
          name: "Dwarven Resilience",
          section: "trait",
          text: "You have advantage on saving throws against poison, and you have resistance against poison damage.",
        },
        {
          key: "stonecunning",
          name: "Stonecunning",
          section: "trait",
          text: "Whenever you make an Intelligence (History) check related to the origin of stonework, you are considered proficient in the History skill and add double your proficiency bonus to the check, instead of your normal proficiency bonus.",
        },
      ],
      choices: [
        {
          selectionKey: "tool-proficiency",
          name: "Tool Proficiency",
          min: 1,
          max: 1,
          multiselect: false,
          tags: ["profs", "tool-profs"],
          optionPool: { kind: "tools", keys: ["brewers-supplies", "masons-tools", "smiths-tools"] },
        },
      ],
    },
    {
      key: "elf",
      name: "Elf",
      ...SRD51_RACE_PROSE.elf,
      size: "medium",
      speed: 30,
      darkvision: 60,
      abilityIncreases: [{ ability: "dex", amount: 2 }],
      skillProficiencies: ["perception"],
      saveAdvantages: [{ against: "being charmed", source: "Fey Ancestry" }],
      immunities: ["magical-sleep"],
      languages: ["common", "elvish"],
      features: [
        {
          key: "keen-senses",
          name: "Keen Senses",
          section: "trait",
          text: "You have proficiency in the Perception skill.",
        },
        {
          key: "fey-ancestry",
          name: "Fey Ancestry",
          section: "trait",
          text: "You have advantage on saving throws against being charmed, and magic can’t put you to sleep.",
        },
        {
          key: "trance",
          name: "Trance",
          section: "trait",
          text: "Elves don’t need to sleep. Instead, they meditate deeply, remaining semiconscious, for 4 hours a day. After resting in this way, you gain the same benefit that a human does from 8 hours of sleep.",
        },
      ],
    },
    {
      key: "gnome",
      name: "Gnome",
      ...SRD51_RACE_PROSE.gnome,
      size: "small",
      speed: 25,
      darkvision: 60,
      abilityIncreases: [{ ability: "int", amount: 2 }],
      saveAdvantages: [{ against: "magic (INT, WIS, and CHA saves)", source: "Gnome Cunning" }],
      languages: ["common", "gnomish"],
      features: [
        {
          key: "gnome-cunning",
          name: "Gnome Cunning",
          section: "trait",
          text: "You have advantage on all Intelligence, Wisdom, and Charisma saving throws against magic.",
        },
      ],
    },
    {
      key: "half-elf",
      name: "Half-Elf",
      ...SRD51_RACE_PROSE["half-elf"],
      size: "medium",
      speed: 30,
      darkvision: 60,
      abilityIncreases: [{ ability: "cha", amount: 2 }],
      saveAdvantages: [{ against: "being charmed", source: "Fey Ancestry" }],
      immunities: ["magical-sleep"],
      languages: ["common", "elvish"],
      features: [
        {
          key: "fey-ancestry",
          name: "Fey Ancestry",
          section: "trait",
          text: "You have advantage on saving throws against being charmed, and magic can’t put you to sleep.",
        },
      ],
      choices: [
        {
          selectionKey: "asi",
          name: "Ability Score Improvement",
          min: 2,
          max: 2,
          multiselect: true,
          tags: ["ability-scores"],
          optionPool: { kind: "asi", from: ["str", "dex", "con", "int", "wis"] },
        },
        {
          selectionKey: "skill-proficiency",
          name: "Skill Proficiency",
          min: 2,
          max: 2,
          multiselect: true,
          ref: ["race", "half-elf", "skill-proficiency"],
          tags: ["profs", "skill-profs"],
          optionPool: { kind: "skills" },
        },
        languageChoice(1),
      ],
    },
    {
      key: "half-orc",
      name: "Half-Orc",
      ...SRD51_RACE_PROSE["half-orc"],
      size: "medium",
      speed: 30,
      darkvision: 60,
      abilityIncreases: [
        { ability: "str", amount: 2 },
        { ability: "con", amount: 1 },
      ],
      skillProficiencies: ["intimidation"],
      languages: ["common", "orc"],
      features: [
        {
          key: "menacing",
          name: "Menacing",
          section: "trait",
          text: "You gain proficiency in the Intimidation skill.",
        },
        {
          key: "relentless-endurance",
          name: "Relentless Endurance",
          section: "trait",
          uses: { amount: 1, recharge: "long-rest" },
          text: "When you are reduced to 0 hit points but not killed outright, you can drop to 1 hit point instead. You can’t use this feature again until you finish a long rest.",
        },
        {
          key: "savage-attacks",
          name: "Savage Attacks",
          section: "trait",
          text: "When you score a critical hit with a melee weapon attack, you can roll one of the weapon’s damage dice one additional time and add it to the extra damage of the critical hit.",
        },
      ],
    },
    {
      key: "halfling",
      name: "Halfling",
      ...SRD51_RACE_PROSE.halfling,
      size: "small",
      speed: 25,
      abilityIncreases: [{ ability: "dex", amount: 2 }],
      saveAdvantages: [{ against: "being frightened", source: "Brave" }],
      languages: ["common", "halfling"],
      features: [
        {
          key: "lucky",
          name: "Lucky",
          section: "trait",
          text: "When you roll a 1 on the d20 for an attack roll, ability check, or saving throw, you can reroll the die and must use the new roll.",
        },
        {
          key: "brave",
          name: "Brave",
          section: "trait",
          text: "You have advantage on saving throws against being frightened.",
        },
        {
          key: "halfling-nimbleness",
          name: "Halfling Nimbleness",
          section: "trait",
          text: "You can move through the space of any creature that is of a size larger than yours.",
        },
      ],
    },
    {
      key: "human",
      name: "Human",
      ...SRD51_RACE_PROSE.human,
      size: "medium",
      speed: 30,
      languages: ["common"],
      selectionOrder: ["subrace", "languages", "variant"],
      choices: [
        languageChoice(1),
        {
          selectionKey: "variant",
          name: "Variant",
          min: 1,
          max: 1,
          multiselect: false,
          tags: ["subrace"],
          options: [
            {
              key: "standard-human",
              name: "Standard Human",
              abilityIncreases: [
                { ability: "str", amount: 1 },
                { ability: "dex", amount: 1 },
                { ability: "con", amount: 1 },
                { ability: "int", amount: 1 },
                { ability: "wis", amount: 1 },
                { ability: "cha", amount: 1 },
              ],
            },
            {
              key: "variant-human",
              name: "Variant Human",
              choices: [
                {
                  selectionKey: "feats",
                  name: "Feats",
                  min: 1,
                  max: 1,
                  multiselect: true,
                  tags: ["feats"],
                  optionPool: { kind: "feats" },
                },
                {
                  selectionKey: "skill-proficiency",
                  name: "Skill Proficiency",
                  min: 1,
                  max: 1,
                  multiselect: true,
                  tags: ["profs", "skill-profs"],
                  optionPool: { kind: "skills" },
                },
                {
                  selectionKey: "asi",
                  name: "Ability Score Improvement",
                  min: 2,
                  max: 2,
                  multiselect: true,
                  tags: ["ability-scores"],
                  optionPool: { kind: "asi" },
                },
              ],
            },
          ],
        },
      ],
    },
    {
      key: "tiefling",
      name: "Tiefling",
      ...SRD51_RACE_PROSE.tiefling,
      size: "medium",
      speed: 30,
      darkvision: 60,
      abilityIncreases: [
        { ability: "int", amount: 1 },
        { ability: "cha", amount: 2 },
      ],
      resistances: ["fire"],
      languages: ["common", "infernal"],
      innateSpells: [
        { spell: "thaumaturgy", ability: "cha", minLevel: 1, atWill: true },
        {
          spell: "hellish-rebuke",
          ability: "cha",
          minLevel: 3,
          castLevel: 2,
          uses: { amount: 1, recharge: "long-rest" },
          castNote: "Cast as a 2nd-level spell",
        },
        { spell: "darkness", ability: "cha", minLevel: 5, uses: { amount: 1, recharge: "long-rest" } },
      ],
      features: [
        {
          key: "hellish-resistance",
          name: "Hellish Resistance",
          section: "trait",
          text: "You have resistance to fire damage.",
        },
        {
          key: "infernal-legacy",
          name: "Infernal Legacy",
          section: "trait",
          text: "You know the thaumaturgy cantrip. At 3rd level, you can cast hellish rebuke as a 2nd-level spell once per long rest. At 5th level, you can cast darkness once per long rest. Charisma is your spellcasting ability for these spells.",
        },
      ],
    },
  ];
}

function buildSubraces(): SubraceRecord2014[] {
  return [
    {
      key: "hill-dwarf",
      name: "Hill Dwarf",
      raceKey: "dwarf",
      ...SRD51_SUBRACE_PROSE["hill-dwarf"],
      abilityIncreases: [{ ability: "wis", amount: 1 }],
      hpPerLevel: 1,
      features: [
        {
          key: "dwarven-toughness",
          name: "Dwarven Toughness",
          section: "trait",
          text: "Your hit point maximum increases by 1, and it increases by 1 every time you gain a level.",
        },
      ],
    },
    {
      key: "high-elf",
      name: "High Elf",
      raceKey: "elf",
      ...SRD51_SUBRACE_PROSE["high-elf"],
      abilityIncreases: [{ ability: "int", amount: 1 }],
      weaponProficiencies: ["longsword", "shortsword", "shortbow", "longbow"],
      choices: [
        {
          selectionKey: "high-elf-cantrips-known",
          name: "High Elf Cantrips Known",
          min: 1,
          max: 1,
          multiselect: true,
          tags: ["spells"],
          optionPool: { kind: "innate-spells", ability: "int", classKey: "wizard", cantripsOnly: true, atWill: true },
        },
        languageChoice(1),
      ],
    },
    {
      key: "rock-gnome",
      name: "Rock Gnome",
      raceKey: "gnome",
      ...SRD51_SUBRACE_PROSE["rock-gnome"],
      abilityIncreases: [{ ability: "con", amount: 1 }],
      toolProficiencies: ["tinkers-tools"],
      features: [
        {
          key: "artificers-lore",
          name: "Artificer's Lore",
          section: "trait",
          text: "Whenever you make an Intelligence (History) check related to magic items, alchemical objects, or technological devices, you can add twice your proficiency bonus, instead of any proficiency bonus you normally apply.",
        },
        {
          key: "tinker",
          name: "Tinker",
          section: "trait",
          text: "You have proficiency with artisan’s tools (tinker’s tools). Using those tools, you can spend 1 hour and 10 gp worth of materials to construct a Tiny clockwork device (AC 5, 1 hp) that ceases to function after 24 hours unless repaired.",
        },
      ],
    },
    {
      key: "lightfoot",
      name: "Lightfoot",
      raceKey: "halfling",
      ...SRD51_SUBRACE_PROSE.lightfoot,
      abilityIncreases: [{ ability: "cha", amount: 1 }],
      features: [
        {
          key: "naturally-stealthy",
          name: "Naturally Stealthy",
          section: "trait",
          text: "You can attempt to hide even when you are obscured only by a creature that is at least one size larger than you.",
        },
      ],
    },
    ...HUMAN_ETHNICITIES.map(([key, name]): SubraceRecord2014 => ({ key, name, raceKey: "human" })),
  ];
}

function buildBackgrounds(): BackgroundRecord2014[] {
  return [
    {
      key: "acolyte",
      name: "Acolyte",
      ...SRD51_ACOLYTE_PROSE,
      skillProficiencies: ["insight", "religion"],
      fixedStartingEquipment: [
        { list: "equipment", key: "clothes-common", quantity: 1 },
        { list: "equipment", key: "pouch", quantity: 1 },
        { list: "equipment", key: "incense", quantity: 5 },
        { list: "equipment", key: "vestements", quantity: 1 },
      ],
      coins: { gp: 15 },
      startingEquipmentChoices: [
        {
          selectionKey: "starting-equipment-holy-symbol",
          name: "Starting Equipment: Holy Symbol",
          min: 1,
          max: 1,
          pool: "holy-symbols",
          includeNone: true,
        },
        {
          selectionKey: "starting-equipment-prayer-book-wheel",
          name: "Starting Equipment: Prayer Book/Wheel",
          min: 1,
          max: 1,
          includeNone: true,
          options: [
            { key: "prayer-book", name: "Prayer Book", items: [{ list: "equipment", key: "prayer-book" }] },
            { key: "prayer-wheel", name: "Prayer Wheel", items: [{ list: "equipment", key: "prayer-wheel" }] },
          ],
        },
      ],
      choices: [languageChoice(2)],
    },
  ];
}

function buildFeats(): FeatRecord2014[] {
  return [
    {
      key: "grappler",
      name: "Grappler",
      ...SRD51_GRAPPLER_PROSE,
      prerequisites: { minAbility: { str: 13 } },
      features: [
        {
          key: "grappler",
          name: "Grappler",
          section: "trait",
          text: "You have advantage on attack rolls against a creature you are grappling.",
        },
        {
          key: "pin",
          name: "Grappler: Pin",
          section: "action",
          text: "You can use your action to try to pin a creature grappled by you. To do so, make another grapple check. If you succeed, you and the creature are both restrained until the grapple ends.",
        },
      ],
    },
  ];
}

export function buildSrd51Origins(): {
  races: RaceRecord2014[];
  subraces: SubraceRecord2014[];
  backgrounds: BackgroundRecord2014[];
  feats: FeatRecord2014[];
  invocations: InvocationRecord2014[];
  boons: BoonRecord2014[];
} {
  return {
    races: buildRaces(),
    subraces: buildSubraces(),
    backgrounds: buildBackgrounds(),
    feats: buildFeats(),
    invocations: buildSrd51Invocations(),
    boons: buildSrd51Boons(),
  };
}
