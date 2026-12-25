// Curated SRD 5.1 reference catalogs and rules prose for srd51.json.
// Replaces hardcoded lists in packages/app/src/components/builders/*.tsx
// and packages/app/src/engine/sheet-text.ts.

import type { ExhaustionLevel2014, Records2014, ToolCategory2014 } from "../src/format/srd51-schema.ts";
import { SRD51_TOOL_COSTS } from "./srd51-costs.ts";
import { SRD51_MISSING_EQUIPMENT_WEIGHTS } from "./srd51-weights.ts";

export const ABILITIES_2014: Records2014["abilities"][] = [
  { key: "str", name: "Strength", abbr: "STR" },
  { key: "dex", name: "Dexterity", abbr: "DEX" },
  { key: "con", name: "Constitution", abbr: "CON" },
  { key: "int", name: "Intelligence", abbr: "INT" },
  { key: "wis", name: "Wisdom", abbr: "WIS" },
  { key: "cha", name: "Charisma", abbr: "CHA" },
];

export const SKILLS_2014: Records2014["skills"][] = [
  { key: "acrobatics", name: "Acrobatics", ability: "dex" },
  { key: "animal-handling", name: "Animal Handling", ability: "wis" },
  { key: "arcana", name: "Arcana", ability: "int" },
  { key: "athletics", name: "Athletics", ability: "str" },
  { key: "deception", name: "Deception", ability: "cha" },
  { key: "history", name: "History", ability: "int" },
  { key: "insight", name: "Insight", ability: "wis" },
  { key: "intimidation", name: "Intimidation", ability: "cha" },
  { key: "investigation", name: "Investigation", ability: "int" },
  { key: "medicine", name: "Medicine", ability: "wis" },
  { key: "nature", name: "Nature", ability: "int" },
  { key: "perception", name: "Perception", ability: "wis" },
  { key: "performance", name: "Performance", ability: "cha" },
  { key: "persuasion", name: "Persuasion", ability: "cha" },
  { key: "religion", name: "Religion", ability: "int" },
  { key: "sleight-of-hand", name: "Sleight of Hand", ability: "dex" },
  { key: "stealth", name: "Stealth", ability: "dex" },
  { key: "survival", name: "Survival", ability: "wis" },
];

export const DAMAGE_TYPES_2014: Records2014["damageTypes"][] = [
  { key: "acid", name: "Acid" },
  { key: "bludgeoning", name: "Bludgeoning" },
  { key: "cold", name: "Cold" },
  { key: "fire", name: "Fire" },
  { key: "force", name: "Force" },
  { key: "lightning", name: "Lightning" },
  { key: "necrotic", name: "Necrotic" },
  { key: "piercing", name: "Piercing" },
  { key: "poison", name: "Poison" },
  { key: "psychic", name: "Psychic" },
  { key: "radiant", name: "Radiant" },
  { key: "slashing", name: "Slashing" },
  { key: "thunder", name: "Thunder" },
];

export const CONDITIONS_2014: Records2014["conditions"][] = [
  {
    key: "blinded",
    name: "Blinded",
    rules: ["You cannot see. A check that needs sight fails.", "Attacks against you have advantage. Your attacks have disadvantage."],
  },
  {
    key: "charmed",
    name: "Charmed",
    rules: ["You cannot attack the charmer or target it with harmful effects.", "The charmer has advantage on social checks with you."],
  },
  {
    key: "deafened",
    name: "Deafened",
    rules: ["You cannot hear. A check that needs hearing fails."],
  },
  {
    key: "frightened",
    name: "Frightened",
    rules: ["Disadvantage on checks and attacks while the source of fear is in sight.", "You cannot move closer to the source of fear by choice."],
  },
  {
    key: "grappled",
    name: "Grappled",
    rules: ["Your speed is 0, and no bonus to speed applies.", "It ends when the grappler is incapacitated, or when an effect takes you out of its reach."],
  },
  {
    key: "incapacitated",
    name: "Incapacitated",
    rules: ["You cannot take actions or reactions."],
  },
  {
    key: "invisible",
    name: "Invisible",
    rules: [
      "Others cannot see you without magic or a special sense; you count as heavily obscured.",
      "Attacks against you have disadvantage. Your attacks have advantage.",
    ],
  },
  {
    key: "paralyzed",
    name: "Paralyzed",
    rules: [
      "You are incapacitated, and you cannot move or speak.",
      "You fail Strength and Dexterity saves. Attacks against you have advantage.",
      "A hit from within 5 feet is a critical hit.",
    ],
  },
  {
    key: "petrified",
    name: "Petrified",
    rules: [
      "You turn to stone with the nonmagical things you wear and carry. You stop aging.",
      "You are incapacitated, cannot move or speak, and know nothing around you.",
      "You fail Strength and Dexterity saves. Attacks against you have advantage.",
      "You resist all damage. Poison and disease cannot affect you; any you have already is suspended.",
    ],
  },
  {
    key: "poisoned",
    name: "Poisoned",
    rules: ["Disadvantage on attack rolls and ability checks."],
  },
  {
    key: "prone",
    name: "Prone",
    rules: [
      "You can only crawl, unless you stand up. Your attacks have disadvantage.",
      "Attacks from within 5 feet have advantage against you; attacks from farther away have disadvantage.",
    ],
  },
  {
    key: "restrained",
    name: "Restrained",
    rules: [
      "Your speed is 0, and no bonus to speed applies.",
      "Attacks against you have advantage. Your attacks have disadvantage.",
      "Disadvantage on Dexterity saves.",
    ],
  },
  {
    key: "stunned",
    name: "Stunned",
    rules: [
      "You are incapacitated, cannot move, and can speak only falteringly.",
      "You fail Strength and Dexterity saves. Attacks against you have advantage.",
    ],
  },
  {
    key: "unconscious",
    name: "Unconscious",
    rules: [
      "You are incapacitated, cannot move or speak, and know nothing around you.",
      "You drop what you hold and fall prone.",
      "You fail Strength and Dexterity saves. Attacks against you have advantage.",
      "A hit from within 5 feet is a critical hit.",
    ],
  },
];

export const EXHAUSTION_LEVELS_2014: ExhaustionLevel2014[] = [
  { level: 1, text: "Disadvantage on ability checks" },
  { level: 2, text: "Speed halved" },
  { level: 3, text: "Disadvantage on attack rolls and saving throws" },
  { level: 4, text: "Hit point maximum halved" },
  { level: 5, text: "Speed reduced to 0" },
  { level: 6, text: "Death" },
];

export const DEATH_SAVE_RULES_2014: string[] = [
  "At the start of each of your turns at 0 hit points, roll a d20.",
  "10 or higher is a success. 9 or lower is a failure.",
  "A 1 counts as two failures. A 20 gives you back 1 hit point.",
  "Three successes: you are stable. Three failures: you die.",
  "Damage at 0 hit points is one failure, or two from a critical hit.",
];

export const EXOTIC_LANGUAGES_2014: ReadonlySet<string> = new Set([
  "abyssal",
  "celestial",
  "draconic",
  "deep-speech",
  "infernal",
  "primordial",
  "sylvan",
  "undercommon",
]);

interface ToolDef {
  key: string;
  name: string;
  toolCategory: ToolCategory2014;
}

const TOOL_DEFS: readonly ToolDef[] = [
  // Musical instruments (10)
  { key: "bagpipes", name: "Bagpipes", toolCategory: "musical-instrument" },
  { key: "drum", name: "Drum", toolCategory: "musical-instrument" },
  { key: "dulcimer", name: "Dulcimer", toolCategory: "musical-instrument" },
  { key: "flute", name: "Flute", toolCategory: "musical-instrument" },
  { key: "lute", name: "Lute", toolCategory: "musical-instrument" },
  { key: "lyre", name: "Lyre", toolCategory: "musical-instrument" },
  { key: "horn", name: "Horn", toolCategory: "musical-instrument" },
  { key: "pan-flute", name: "Pan Flute", toolCategory: "musical-instrument" },
  { key: "shawm", name: "Shawm", toolCategory: "musical-instrument" },
  { key: "viol", name: "Viol", toolCategory: "musical-instrument" },
  // Artisan's tools (17)
  { key: "alchemists-supplies", name: "Alchemist's Supplies", toolCategory: "artisans-tools" },
  { key: "brewers-supplies", name: "Brewer's Supplies", toolCategory: "artisans-tools" },
  { key: "calligraphers-supplies", name: "Calligrapher's Supplies", toolCategory: "artisans-tools" },
  { key: "carpenters-tools", name: "Carpenter's Tools", toolCategory: "artisans-tools" },
  { key: "cartographers-tools", name: "Cartographer's Tools", toolCategory: "artisans-tools" },
  { key: "cobblers-tools", name: "Cobbler's Tools", toolCategory: "artisans-tools" },
  { key: "cooks-utensils", name: "Cook's Utensils", toolCategory: "artisans-tools" },
  { key: "glassblowers-tools", name: "Glassblower's Tools", toolCategory: "artisans-tools" },
  { key: "jewelers-tools", name: "Jeweler's Tools", toolCategory: "artisans-tools" },
  { key: "leatherworkers-tools", name: "Leatherworker's Tools", toolCategory: "artisans-tools" },
  { key: "masons-tools", name: "Mason's Tools", toolCategory: "artisans-tools" },
  { key: "painters-supplies", name: "Painter's Supplies", toolCategory: "artisans-tools" },
  { key: "potters-tools", name: "Potter's Tools", toolCategory: "artisans-tools" },
  { key: "smiths-tools", name: "Smith's Tools", toolCategory: "artisans-tools" },
  { key: "tinkers-tools", name: "Tinker's Tools", toolCategory: "artisans-tools" },
  { key: "weavers-tools", name: "Weaver's Tools", toolCategory: "artisans-tools" },
  { key: "woodcarvers-tools", name: "Woodcarver's Tools", toolCategory: "artisans-tools" },
  // Miscellaneous tools (6)
  { key: "disguise-kit", name: "Disguise Kit", toolCategory: "misc-tool" },
  { key: "forgery-kit", name: "Forgery Kit", toolCategory: "misc-tool" },
  { key: "herbalism-kit", name: "Herbalism Kit", toolCategory: "misc-tool" },
  { key: "navigators-tools", name: "Navigator's Tools", toolCategory: "misc-tool" },
  { key: "poisoners-kit", name: "Poisoner's Kit", toolCategory: "misc-tool" },
  { key: "thieves-tools", name: "Thieves' Tools", toolCategory: "misc-tool" },
  // Gaming sets (4)
  { key: "dice-set", name: "Dice Set", toolCategory: "gaming-set" },
  { key: "dragonchess-set", name: "Dragonchess Set", toolCategory: "gaming-set" },
  { key: "playing-card-set", name: "Playing Card Set", toolCategory: "gaming-set" },
  { key: "three-dragon-ante-set", name: "Three-Dragon Ante Set", toolCategory: "gaming-set" },
  // Vehicles (2)
  { key: "water-vehicles", name: "Water Vehicles", toolCategory: "vehicle" },
  { key: "land-vehicles", name: "Land Vehicles", toolCategory: "vehicle" },
];

export const TOOL_CATEGORY_BY_KEY: ReadonlyMap<string, ToolCategory2014> = new Map(TOOL_DEFS.map((t) => [t.key, t.toolCategory]));

export const TOOLS_2014: Records2014["tools"][] = TOOL_DEFS.map((t) => {
  const weight = SRD51_MISSING_EQUIPMENT_WEIGHTS[t.key];
  const cost = SRD51_TOOL_COSTS[t.key];
  return { ...t, ...(weight !== undefined ? { weight } : {}), ...(cost !== undefined ? { cost } : {}) };
});

export const WEAPON_PROPERTIES_2014: Records2014["weaponProperties"][] = [
  { key: "ammunition", name: "Ammunition" },
  { key: "finesse", name: "Finesse" },
  { key: "heavy", name: "Heavy" },
  { key: "light", name: "Light" },
  { key: "loading", name: "Loading" },
  { key: "range", name: "Range" },
  { key: "reach", name: "Reach" },
  { key: "special", name: "Special" },
  { key: "thrown", name: "Thrown" },
  { key: "two-handed", name: "Two-Handed" },
  { key: "versatile", name: "Versatile" },
];

export const SIZES_2014: Records2014["sizes"][] = [
  { key: "tiny", name: "Tiny", carryFactor: 0.5 },
  { key: "small", name: "Small", carryFactor: 1 },
  { key: "medium", name: "Medium", carryFactor: 1 },
  { key: "large", name: "Large", carryFactor: 2 },
  { key: "huge", name: "Huge", carryFactor: 4 },
  { key: "gargantuan", name: "Gargantuan", carryFactor: 8 },
];

export const CREATURE_TYPES_2014: Records2014["creatureTypes"][] = [
  { key: "aberration", name: "Aberration" },
  { key: "beast", name: "Beast" },
  { key: "celestial", name: "Celestial" },
  { key: "construct", name: "Construct" },
  { key: "dragon", name: "Dragon" },
  { key: "elemental", name: "Elemental" },
  { key: "fey", name: "Fey" },
  { key: "fiend", name: "Fiend" },
  { key: "giant", name: "Giant" },
  { key: "humanoid", name: "Humanoid" },
  { key: "monstrosity", name: "Monstrosity" },
  { key: "ooze", name: "Ooze" },
  { key: "plant", name: "Plant" },
  { key: "swarm-of-tiny-beasts", name: "Swarm of Tiny Beasts" },
  { key: "undead", name: "Undead" },
];

export const ALIGNMENTS_2014: Records2014["alignments"][] = [
  // 9 character alignments (exact Contract C3 DMV keys)
  { key: "lawful-good", name: "Lawful Good", kind: "character" },
  { key: "lawful-neutral", name: "Lawful Neutral", kind: "character" },
  { key: "lawful-evil", name: "Lawful Evil", kind: "character" },
  { key: "neutral-good", name: "Neutral Good", kind: "character" },
  { key: "neutral", name: "Neutral", kind: "character" },
  { key: "neutral-evil", name: "Neutral Evil", kind: "character" },
  { key: "chaotic-good", name: "Chaotic Good", kind: "character" },
  { key: "chaotic-neutral", name: "Chaotic Neutral", kind: "character" },
  { key: "chaotic-evil", name: "Chaotic Evil", kind: "character" },
  // 7 monster-only alignment expressions from SRD 5.1 monsters
  { key: "any-alignment", name: "Any alignment", kind: "monster" },
  { key: "any-chaotic-alignment", name: "Any chaotic alignment", kind: "monster" },
  { key: "any-evil-alignment", name: "Any evil alignment", kind: "monster" },
  { key: "any-non-good-alignment", name: "Any non-good alignment", kind: "monster" },
  { key: "any-non-lawful-alignment", name: "Any non-lawful alignment", kind: "monster" },
  { key: "neutral-good-50-or-neutral-evil-50", name: "Neutral good (50%) or neutral evil (50%)", kind: "monster" },
  { key: "unaligned", name: "Unaligned", kind: "monster" },
];

const CR_XP: readonly [key: string, value: number, label: string, xp: number][] = [
  ["0", 0, "0", 10],
  ["1-8", 0.125, "1/8", 25],
  ["1-4", 0.25, "1/4", 50],
  ["1-2", 0.5, "1/2", 100],
  ["1", 1, "1", 200],
  ["2", 2, "2", 450],
  ["3", 3, "3", 700],
  ["4", 4, "4", 1100],
  ["5", 5, "5", 1800],
  ["6", 6, "6", 2300],
  ["7", 7, "7", 2900],
  ["8", 8, "8", 3900],
  ["9", 9, "9", 5000],
  ["10", 10, "10", 5900],
  ["11", 11, "11", 7200],
  ["12", 12, "12", 8400],
  ["13", 13, "13", 10000],
  ["14", 14, "14", 11500],
  ["15", 15, "15", 13000],
  ["16", 16, "16", 15000],
  ["17", 17, "17", 18000],
  ["18", 18, "18", 20000],
  ["19", 19, "19", 22000],
  ["20", 20, "20", 25000],
  ["21", 21, "21", 33000],
  ["22", 22, "22", 41000],
  ["23", 23, "23", 50000],
  ["24", 24, "24", 62000],
  ["25", 25, "25", 75000],
  ["26", 26, "26", 90000],
  ["27", 27, "27", 105000],
  ["28", 28, "28", 120000],
  ["29", 29, "29", 135000],
  ["30", 30, "30", 155000],
];

export const CHALLENGE_RATINGS_2014: Records2014["challengeRatings"][] = CR_XP.map(([key, value, label, xp]) => ({
  key,
  value,
  label,
  xp,
}));

export const MAGIC_ITEM_TYPES_2014_CATALOG: Records2014["magicItemTypes"][] = [
  { key: "wondrous-item", name: "Wondrous Item" },
  { key: "weapon", name: "Weapon" },
  { key: "armor", name: "Armor" },
  { key: "ring", name: "Ring" },
  { key: "wand", name: "Wand" },
  { key: "rod", name: "Rod" },
  { key: "scroll", name: "Scroll" },
  { key: "potion", name: "Potion" },
  { key: "other", name: "Other" },
];

export const MAGIC_ITEM_RARITIES_2014_CATALOG: Records2014["magicItemRarities"][] = [
  { key: "common", name: "Common" },
  { key: "uncommon", name: "Uncommon" },
  { key: "rare", name: "Rare" },
  { key: "very-rare", name: "Very Rare" },
  { key: "legendary", name: "Legendary" },
  { key: "artifact", name: "Artifact" },
  { key: "varies", name: "Varies" },
];

export const FEAT_PREREQUISITES_2014: Records2014["featPrerequisites"][] = [
  { key: "spellcasting", name: "The ability to cast at least one spell" },
  ...ABILITIES_2014.map((a) => ({ key: `orcpub.dnd.e5.character/${a.key}`, name: `${a.name} 13 or higher` })),
  { key: "light", name: "Proficiency with light armor" },
  { key: "medium", name: "Proficiency with medium armor" },
  { key: "heavy", name: "Proficiency with heavy armor" },
];

/** Corrected names of equipment whose name in @pubdoor/dmv is misspelled. The key stays, because saved characters have it. */
export const SRD51_EQUIPMENT_NAMES: Readonly<Record<string, string>> = { vestements: "Vestments" };
