// Curated SRD 5.1 magic-item and gear uses, consumption flags, exclusions,
// and replaced engine feature IDs (ORC-527).

import type { ItemUses } from "../src/format/srd51-schema.ts";
import { DRAGON_SCALE_COLORS, ONE_DAWN, swordVariants, THREE_CHARGES_DAWN } from "./srd51-magic-item-shared.ts";
import { MAGIC_ITEM_USES_PART2 } from "./srd51-magic-item-uses-part2.ts";

/**
 * Six items of @pubdoor/dmv with uses that are not in the SRD 5.1. They stay out
 * of srd51-source/ and srd51.json (ORC-527). docs/design/compendium.md names the
 * other names outside SRD 5.1, which the content keeps.
 */
export const EXCLUDED_NON_SRD_MAGIC_ITEMS = [
  "driftglobe",
  "sending-stones",
  "rod-of-the-pact-keeper-1",
  "rod-of-the-pact-keeper-2",
  "rod-of-the-pact-keeper-3",
  "cloak-of-invisibility",
] as const;

/** Seventeen single-use mundane gear items from ORC-527 (bare DMV keys). */
export const CONSUMED_EQUIPMENT = [
  "acid",
  "alchemist-s-fire",
  "antitoxin",
  "arrow",
  "blowgun-needle",
  "crossbow-bolt",
  "sling-bullet",
  "firearm-bullet",
  "ball-bearings",
  "caltrops",
  "candle",
  "holy-water",
  "oil",
  "poison-basic",
  "potion-of-healing",
  "rations-1-day-",
  "torch",
] as const;

export const CONSUMED_EQUIPMENT_SET: ReadonlySet<string> = new Set(CONSUMED_EQUIPMENT);

/** Counted mundane gear uses (Healer's kit: 10 uses, no automatic recharge). */
export const EQUIPMENT_USES: Readonly<Record<string, ItemUses>> = {
  "healer-s-kit": { unit: "use", amount: 10, recharge: "none", recover: "all" },
};

/** Single-use SRD 5.1 magic items marked with `consumed: true` (potions, scroll, magic ammo, single-use wondrous). */
export const CONSUMED_MAGIC_ITEMS = [
  // Magic ammunition (16)
  "arrow-1",
  "blowgun-needle-1",
  "crossbow-bolt-1",
  "firearm-bullet-1",
  "sling-bullet-1",
  "arrow-2",
  "blowgun-needle-2",
  "crossbow-bolt-2",
  "firearm-bullet-2",
  "sling-bullet-2",
  "arrow-3",
  "blowgun-needle-3",
  "crossbow-bolt-3",
  "firearm-bullet-3",
  "sling-bullet-3",
  "arrow-of-slaying",
  // Potions, oils, and philter (28)
  "oil-of-etherealness",
  "oil-of-sharpness",
  "oil-of-slipperiness",
  "philter-of-love",
  "potion-of-animal-friendship",
  "potion-of-clairvoyance",
  "potion-of-climbing",
  "potion-of-diminution",
  "potion-of-flying",
  "potion-of-gaseous-form",
  "potion-of-hill-giant-strength",
  "potion-of-frost-giant-strength",
  "potion-of-stone-giant-strength",
  "potion-of-fire-giant-strength",
  "potion-of-cloud-giant-strength",
  "potion-of-storm-giant-strength",
  "potion-of-growth",
  "potion-of-healing",
  "potion-of-greater-healing",
  "potion-of-superior-healing",
  "potion-of-supreme-healing",
  "potion-of-heroism",
  "potion-of-invisibility",
  "potion-of-mind-reading",
  "potion-of-poison",
  "potion-of-resistance",
  "potion-of-speed",
  "potion-of-water-breathing",
  // Scroll (1)
  "spell-scroll",
  // Single-use wondrous items (7)
  "bead-of-force",
  "dust-of-disappearance",
  "dust-of-sneezing-and-choking",
  "elemental-gem",
  "feather-token",
  "manual-of-golems",
  "universal-solvent",
] as const;

export const CONSUMED_MAGIC_ITEM_SET: ReadonlySet<string> = new Set(CONSUMED_MAGIC_ITEMS);

/**
 * SRD 5.1 magic items whose uses cannot be modeled cleanly by `ItemUses`
 * (time budgets, spell storage, random multi-pool tables, exhaustion push-your-luck,
 * century study books). Each entry gives the reason (ORC-527 check #3).
 */
export const TEXT_ONLY_MAGIC_ITEMS: Readonly<Record<string, string>> = {
  "alchemy-jug": "Daily liquid output varies by liquid type from 1/2 oz to 8 gallons, and DMV omits the liquid table.",
  "boots-of-speed": "Uses a 10-minute cumulative time budget per long rest rather than discrete charges.",
  "candle-of-invocation": "Uses a 4-hour cumulative burn-time budget in 1-minute increments (or destroys itself to cast gate).",
  "deck-of-many-things": "Cards reappear in the deck after drawing (except Fool and Jester), so there is no fixed use count.",
  "efreeti-bottle": "First opening rolls randomly for a permanent outcome (hostile, 3/day service, or three wishes).",
  "helm-of-brilliance": "Tracks four separate random gem pools (1d10 diamonds, 2d10 rubies, 3d10 fire opals, 4d10 opals) that gate passive traits.",
  "horn-of-blasting": "Unlimited uses with a 20 percent explosion risk per activation.",
  "ioun-stone-reserve-": "Stores up to 3 levels of cast spells refilled by spellcasting rather than a recharging use pool.",
  "manual-of-bodily-health": "Requires 48 hours of downtime study and regains magic after 100 years (1 century).",
  "manual-of-gainful-exercise": "Requires 48 hours of downtime study and regains magic after 100 years (1 century).",
  "manual-of-quickness-of-action": "Requires 48 hours of downtime study and regains magic after 100 years (1 century).",
  "ring-of-spell-storing": "Stores up to 5 levels of cast spells refilled by spellcasting rather than a recharging use pool.",
  "ring-of-x-ray-vision": "No fixed cap; repeat uses before a long rest require a DC 15 Constitution save or inflict exhaustion.",
  "robe-of-useful-items": "Holds 12 fixed distinct object patches plus 4d4 random distinct patches rather than fungible charges.",
  "tome-of-clear-thought": "Requires 48 hours of downtime study and regains magic after 100 years (1 century).",
  "tome-of-clear-thought-read-with-modifiers-": "Represents an already-read Tome of Clear Thought; its magic returns after 100 years.",
  "tome-of-leadership-and-influence": "Requires 48 hours of downtime study and regains magic after 100 years (1 century).",
  "tome-of-leadership-and-influence-read-with-modifiers-": "Represents an already-read Tome of Leadership and Influence; its magic returns after 100 years.",
  "tome-of-understanding": "Requires 48 hours of downtime study and regains magic after 100 years (1 century).",
  "tome-of-understanding-read-with-modifiers-": "Represents an already-read Tome of Understanding; its magic returns after 100 years.",
  "winged-boots": "Uses a 4-hour cumulative flight time budget (1-minute minimum) that recovers 2 hours per 12 hours unused.",
};

/**
 * Explicit SRD 5.1 citations for items whose option tables DMV omitted from its text
 * (ORC-527 check #2).
 */
export const SRD51_TABLE_CITATIONS: Readonly<Record<string, { citation: string; expectedText: string }>> = {
  "cube-of-force": {
    citation: "SRD 5.1, Magic Items: Cube of Force (Cube of Force Faces table)",
    expectedText: "Face 1 (1 charge), Face 2 (2 charges), Face 3 (3 charges), Face 4 (4 charges), Face 5 (5 charges), Face 6 (0 charges)",
  },
  "necklace-of-prayer-beads": {
    citation: "SRD 5.1, Magic Items: Necklace of Prayer Beads (table)",
    expectedText:
      "Bead of Blessing (Bless), Bead of Curing (Cure Wounds or Lesser Restoration), Bead of Favor (Greater Restoration), Bead of Smiting (Branding Smite), Bead of Summons (Planar Ally), Bead of Wind Walking (Wind Walk)",
  },
};

/**
 * The 15 SRD counted engine features replaced by `uses` (plus the 6 non-SRD items = 21 total in ORC-527).
 * Dragon Scale Mail variants get 10 distinct IDs (ORC-527 fix #7).
 */
export const REPLACED_ENGINE_FEATURES: Readonly<Record<string, string[]>> = {
  "cape-of-the-mountebank": ["cape-of-the-mountebank/cape-of-the-mountebank"],
  "circlet-of-blasting": ["circlet-of-blasting/circlet-of-blasting"],
  "cloak-of-arachnida": ["cloak-of-arachnida/cloak-of-arachnida"],
  "cloak-of-the-bat": ["cloak-of-the-bat/cloak-of-the-bat"],
  "eyes-of-charming": ["eyes-of-charming/eyes-of-charming"],
  ...Object.fromEntries(DRAGON_SCALE_COLORS.map((color) => [`dragon-scale-mail-${color}`, [`dragon-scale-mail-${color}/dragon-sense`]])),
};

const MAGIC_ITEM_USES_PART1: Readonly<Record<string, ItemUses>> = {
  "armor-of-invulnerability": ONE_DAWN,
  "bag-of-beans": { unit: "bean", amount: 12, recharge: "none", recover: "all" },
  "bag-of-tricks": { unit: "use", amount: 3, recharge: "dawn", recover: "all" },
  "bowl-of-commanding-water-elementals": ONE_DAWN,
  "brazier-of-commanding-fire-elementals": ONE_DAWN,
  "cape-of-the-mountebank": { ...ONE_DAWN, options: [{ name: "Dimension Door", cost: 1 }] },
  "censer-of-controlling-air-elementals": ONE_DAWN,
  "chime-of-opening": { unit: "use", amount: 10, recharge: "none", recover: "all" },
  "circlet-of-blasting": { ...ONE_DAWN, options: [{ name: "Scorching Ray", cost: 1, note: "+5 spell attack bonus" }] },
  "cloak-of-arachnida": { ...ONE_DAWN, options: [{ name: "Web", cost: 1, note: "Save DC 13, twice normal area" }] },
  "cloak-of-the-bat": {
    ...ONE_DAWN,
    options: [
      {
        name: "Polymorph",
        cost: 1,
        note: "Transform into a bat",
        form: { creature: "bat", spell: "polymorph", keeps: ["int", "wis", "cha"] },
      },
    ],
  },
  "crystal-ball-of-telepathy": { ...ONE_DAWN, options: [{ name: "Suggestion", cost: 1, note: "Save DC 17" }] },
  "cube-of-force": {
    unit: "charge",
    amount: 36,
    recharge: "dawn",
    recover: "1d20",
    options: [
      { name: "Face 1", cost: 1, note: "Blocks gases, wind, and fog" },
      { name: "Face 2", cost: 2, note: "Blocks nonliving matter" },
      { name: "Face 3", cost: 3, note: "Blocks living matter" },
      { name: "Face 4", cost: 4, note: "Blocks spell effects" },
      { name: "Face 5", cost: 5, note: "Blocks everything" },
      { name: "Face 6", cost: 0, note: "Deactivates the barrier" },
    ],
  },
  "cubic-gate": {
    ...THREE_CHARGES_DAWN,
    options: [
      { name: "Gate", cost: 1 },
      { name: "Plane Shift", cost: 1, note: "Save DC 17" },
    ],
  },
  "dagger-of-venom": ONE_DAWN,
  "deck-of-illusions": { unit: "card", amount: 34, recharge: "none", recover: "all" },
  ...Object.fromEntries(DRAGON_SCALE_COLORS.map((color) => [`dragon-scale-mail-${color}`, ONE_DAWN])),
  "dust-of-dryness": { unit: "pinch", amount: 10, recharge: "none", recover: "all" },
  "eyes-of-charming": {
    unit: "charge",
    amount: 3,
    recharge: "dawn",
    recover: "all",
    options: [{ name: "Charm Person", cost: 1, note: "Save DC 13" }],
  },
  "figurine-of-wondrous-power-bronze-griffon": { unit: "use", amount: 1, recharge: "5 days", recover: "all" },
  "figurine-of-wondrous-power-ebony-fly": { unit: "use", amount: 1, recharge: "2 days", recover: "all" },
  "figurine-of-wondrous-power-golden-lions": { unit: "use", amount: 1, recharge: "7 days", recover: "all" },
  "figurine-of-wondrous-power-ivory-goats": {
    unit: "charge",
    amount: 24,
    recharge: "7 days",
    recover: "all",
    options: [
      { name: "Goat of Traveling", cost: 1, note: "1 charge per hour in beast form" },
      { name: "Goat of Travail", uses: { amount: 1, recharge: "30 days", recover: "all" } },
      { name: "Goat of Terror", uses: { amount: 1, recharge: "15 days", recover: "all" } },
    ],
  },
  "figurine-of-wondrous-power-marble-elephant": { unit: "use", amount: 1, recharge: "7 days", recover: "all" },
  "figurine-of-wondrous-power-obsidian-steed": { unit: "use", amount: 1, recharge: "5 days", recover: "all" },
  "figurine-of-wondrous-power-onyx-dog": { unit: "use", amount: 1, recharge: "7 days", recover: "all" },
  "figurine-of-wondrous-power-serpentine-owl": { unit: "use", amount: 1, recharge: "2 days", recover: "all" },
  "figurine-of-wondrous-power-silver-raven": { unit: "use", amount: 1, recharge: "2 days", recover: "all" },
  ...swordVariants("frost-brand", { unit: "use", amount: 1, recharge: "1 hour", recover: "all" }),
  "gem-of-brightness": {
    unit: "charge",
    amount: 50,
    recharge: "none",
    recover: "all",
    options: [
      { name: "Bright Light", cost: 0 },
      { name: "Beam", cost: 1, note: "Save DC 15 vs blinded" },
      { name: "Cone", cost: 5, note: "30-foot cone, save DC 15 vs blinded" },
    ],
  },
  "gem-of-seeing": THREE_CHARGES_DAWN,
  "hammer-of-thunderbolts": { unit: "charge", amount: 5, recharge: "dawn", recover: "1d4 + 1" },
  "helm-of-telepathy": { ...ONE_DAWN, options: [{ name: "Suggestion", cost: 1, note: "Save DC 13" }] },
  "helm-of-teleportation": { ...THREE_CHARGES_DAWN, options: [{ name: "Teleport", cost: 1 }] },
  "silver-horn-of-valhalla": { unit: "use", amount: 1, recharge: "7 days", recover: "all" },
  "brass-horn-of-valhalla": { unit: "use", amount: 1, recharge: "7 days", recover: "all" },
  "bronze-horn-of-valhalla": { unit: "use", amount: 1, recharge: "7 days", recover: "all" },
  "iron-horn-of-valhalla": { unit: "use", amount: 1, recharge: "7 days", recover: "all" },
  "ioun-stone-absorption-": { unit: "spell level", amount: 20, recharge: "none", recover: "all" },
  "ioun-stone-greater-absorption-": { unit: "spell level", amount: 50, recharge: "none", recover: "all" },
  "iron-bands-of-binding": ONE_DAWN,
  "javelin-of-lightning": ONE_DAWN,
  ...swordVariants("luck-blade", {
    unit: "charge",
    amount: 3,
    recharge: "none",
    recover: "all",
    options: [
      { name: "Wish", cost: 1, note: "At most once per dawn" },
      { name: "Luck", uses: { amount: 1, recharge: "dawn", recover: "all" } },
    ],
  }),
  "mace-of-terror": THREE_CHARGES_DAWN,
  "marvelous-pigments": { unit: "pot", amount: 4, recharge: "none", recover: "all" },
  "medallion-of-thoughts": { ...THREE_CHARGES_DAWN, options: [{ name: "Detect Thoughts", cost: 1, note: "Save DC 13" }] },
  "necklace-of-fireballs": {
    unit: "bead",
    amount: 9,
    recharge: "none",
    recover: "all",
    options: [{ name: "Fireball", cost: "chosen", note: "3rd-level + 1 level per extra bead" }],
  },
  "necklace-of-prayer-beads": {
    unit: "bead",
    amount: 6,
    recharge: "dawn",
    recover: "all",
    options: [
      { name: "Bead of Blessing", uses: { amount: 1, recharge: "dawn", recover: "all" }, note: "Bless" },
      { name: "Bead of Curing", uses: { amount: 1, recharge: "dawn", recover: "all" }, note: "Cure Wounds (2nd) or Lesser Restoration" },
      { name: "Bead of Favor", uses: { amount: 1, recharge: "dawn", recover: "all" }, note: "Greater Restoration" },
      { name: "Bead of Smiting", uses: { amount: 1, recharge: "dawn", recover: "all" }, note: "Branding Smite" },
      { name: "Bead of Summons", uses: { amount: 1, recharge: "dawn", recover: "all" }, note: "Planar Ally" },
      { name: "Bead of Wind Walking", uses: { amount: 1, recharge: "dawn", recover: "all" }, note: "Wind Walk" },
    ],
  },
  ...swordVariants("nine-lives-stealer", { unit: "charge", amount: 9, recharge: "none", recover: "all" }),
  oathbow: ONE_DAWN,
  "pearl-of-power": ONE_DAWN,
  "pipes-of-haunting": THREE_CHARGES_DAWN,
  "pipes-of-the-sewers": {
    ...THREE_CHARGES_DAWN,
    options: [{ name: "Swarm of Rats", cost: { min: 1, max: 3 } }],
  },
  "plate-armor-of-etherealness": ONE_DAWN,
};

/** All SRD 5.1 magic items with structured `uses`. */
export const MAGIC_ITEM_USES: Readonly<Record<string, ItemUses>> = {
  ...MAGIC_ITEM_USES_PART1,
  ...MAGIC_ITEM_USES_PART2,
};
