// Curated SRD 5.1 costs (in gp; 1 sp = 0.1 gp, 1 cp = 0.01 gp) missing from @pubdoor/dmv (ORC-554).
// Source: SRD 5.1 Armor, Weapons, Equipment Packs and Tools tables. Each table is keyed by DMV key.
// A bundle item keeps the bundle price, as the DMV records do (Arrows (20) = 1 gp, with bundleQuantity 20).

/** Missing armor costs (13 items, SRD 5.1 Armor table). The 7 magic shields keep no cost. */
export const SRD51_MISSING_ARMOR_COSTS: Readonly<Record<string, number>> = {
  padded: 5,
  leather: 10,
  studded: 45,
  hide: 10,
  "chain-shirt": 50,
  "scale-mail": 50,
  breastplate: 400,
  "half-plate": 750,
  "ring-mail": 30,
  "chain-mail": 75,
  splint: 200,
  plate: 1500,
  shield: 10,
};

/** Missing weapon costs (37 items, SRD 5.1 Weapons table). */
export const SRD51_MISSING_WEAPON_COSTS: Readonly<Record<string, number>> = {
  club: 0.1,
  dagger: 2,
  greatclub: 0.2,
  handaxe: 5,
  javelin: 0.5,
  "light-hammer": 2,
  mace: 5,
  quarterstaff: 0.2,
  sickle: 1,
  spear: 1,
  "crossbow-light": 25,
  dart: 0.05,
  shortbow: 25,
  sling: 0.1,
  battleaxe: 10,
  flail: 10,
  glaive: 20,
  greataxe: 30,
  greatsword: 50,
  halberd: 20,
  lance: 10,
  longsword: 15,
  maul: 10,
  morningstar: 15,
  pike: 5,
  rapier: 25,
  scimitar: 25,
  shortsword: 10,
  trident: 5,
  "war-pick": 5,
  warhammer: 15,
  whip: 2,
  blowgun: 10,
  "crossbow-hand": 75,
  "crossbow-heavy": 50,
  longbow: 50,
  net: 1,
};

/** Missing equipment pack costs (7 items, SRD 5.1 Equipment Packs). */
export const SRD51_PACK_COSTS: Readonly<Record<string, number>> = {
  "burglars-pack": 16,
  "diplomats-pack": 39,
  "dungeoneers-pack": 12,
  "entertainers-pack": 40,
  "explorers-pack": 10,
  "priests-pack": 19,
  "scholars-pack": 40,
};

/** Missing artisan's tools costs (17 items, SRD 5.1 Tools table). */
export const SRD51_ARTISANS_TOOL_COSTS: Readonly<Record<string, number>> = {
  "alchemists-supplies": 50,
  "brewers-supplies": 20,
  "calligraphers-supplies": 10,
  "carpenters-tools": 8,
  "cartographers-tools": 15,
  "cobblers-tools": 5,
  "cooks-utensils": 1,
  "glassblowers-tools": 30,
  "jewelers-tools": 25,
  "leatherworkers-tools": 5,
  "masons-tools": 10,
  "painters-supplies": 10,
  "potters-tools": 10,
  "smiths-tools": 20,
  "tinkers-tools": 50,
  "weavers-tools": 1,
  "woodcarvers-tools": 1,
};

/** Missing miscellaneous tools, kits and gaming sets costs (8 items, SRD 5.1 Tools table). */
export const SRD51_MISC_TOOL_COSTS: Readonly<Record<string, number>> = {
  "disguise-kit": 25,
  "forgery-kit": 15,
  "herbalism-kit": 5,
  "navigators-tools": 25,
  "poisoners-kit": 50,
  "thieves-tools": 25,
  "dice-set": 0.1,
  "playing-card-set": 0.5,
};

/** Missing musical instrument costs (10 items, SRD 5.1 Tools table). */
export const SRD51_MUSICAL_INSTRUMENT_COSTS: Readonly<Record<string, number>> = {
  bagpipes: 30,
  drum: 6,
  dulcimer: 25,
  flute: 2,
  lute: 35,
  lyre: 30,
  horn: 3,
  "pan-flute": 12,
  shawm: 2,
  viol: 30,
};

/** Missing costs of items that SRD 5.1 prices under another name (3 items). */
export const SRD51_ALIASED_EQUIPMENT_COSTS: Readonly<Record<string, number>> = {
  // The Entertainer's Pack gives "2 costumes"; the Adventuring Gear table prices them as "Clothes, costume".
  costume: 5,
  // "Holy symbol" is a heading of the Adventuring Gear table; each variant (Amulet, Emblem, Reliquary) costs 5 gp.
  "holy-symbol": 5,
  // The Acolyte gives a prayer book; the Adventuring Gear table prices it as "Book".
  "prayer-book": 25,
};

/** The tools that are also rows of the tools catalog (17 + 8 + 10 = 35 items). */
export const SRD51_TOOL_COSTS: Readonly<Record<string, number>> = {
  ...SRD51_ARTISANS_TOOL_COSTS,
  ...SRD51_MISC_TOOL_COSTS,
  ...SRD51_MUSICAL_INSTRUMENT_COSTS,
};

/** Combined missing equipment costs (7 packs + 35 tools + 3 aliases = 45 items). */
export const SRD51_MISSING_EQUIPMENT_COSTS: Readonly<Record<string, number>> = {
  ...SRD51_PACK_COSTS,
  ...SRD51_TOOL_COSTS,
  ...SRD51_ALIASED_EQUIPMENT_COSTS,
};

/** The weapon, armor and equipment keys that get no cost, because SRD 5.1 gives none. */
export const SRD51_NO_COST_KEYS: Readonly<Record<string, string>> = {
  // Weapons and armor that are not in SRD 5.1.
  "firearm-hand": "DMV homebrew firearm; not in SRD 5.1",
  "firearm-burst": "DMV homebrew firearm; not in SRD 5.1",
  "firearm-long": "DMV homebrew firearm; not in SRD 5.1",
  "spiked-armor": "Not in the SRD 5.1 Armor table",
  // Equipment that is not in SRD 5.1.
  "monster-hunters-pack": "Not in the SRD 5.1 Equipment Packs",
  "dragonchess-set": "Not in the SRD 5.1 Tools table (it gives only the dice set and the playing card set)",
  "three-dragon-ante-set": "Not in the SRD 5.1 Tools table (it gives only the dice set and the playing card set)",
  // Tool proficiencies, not items.
  "water-vehicles": "A tool proficiency; the Tools table refers to Mounts and Vehicles, which prices each vehicle",
  "land-vehicles": "A tool proficiency; the Tools table refers to Mounts and Vehicles, which prices each vehicle",
  // Pack and background contents that are not rows of the Adventuring Gear table.
  "alms-box": "Priest's Pack content; no row in the Adventuring Gear table",
  censer: "Priest's Pack content; no row in the Adventuring Gear table",
  incense: "Priest's Pack content; no row in the Adventuring Gear table",
  vestements: "Priest's Pack content; no row in the Adventuring Gear table",
  "bag-of-sand": "Scholar's Pack content; no row in the Adventuring Gear table",
  "knife-small": "Scholar's Pack content; no row in the Adventuring Gear table",
  string: "Burglar's Pack content; no row in the Adventuring Gear table",
  "prayer-wheel": "Acolyte background equipment; no row in the Adventuring Gear table",
  purse: "DMV background equipment; no row in the Adventuring Gear table",
  "wooden-stake": "Monster Hunter's Pack content (not SRD 5.1); no row in the Adventuring Gear table",
};

/** Records whose DMV cost has no row in SRD 5.1. The importer keeps the DMV value. */
export const DMV_COSTS_OUTSIDE_SRD51: readonly string[] = ["firearm-bullet"];

/** A price line of the SRD 5.1 Equipment Packs text: "Burglar's Pack (16 gp)." The name and the cost are groups 1 to 3. */
export const PACK_LINE = /^(.+?) \((\d[\d,]*) (gp|sp|cp)\)\./;
