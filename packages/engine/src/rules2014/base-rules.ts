// Base values and universal rules for a built 2014 character (ORC-539).
// Implements ability scoring, HP/Hit Dice, AC options, attacks, weight,
// carrying capacity, coinage, and informational encumbrance.

import type { Base, Modifier, Reader } from "../core/modifiers.ts";
import {
  type Ability2014,
  abilityModifier2014,
  type Built2014,
  CARRY_SIZE_FACTORS,
  COIN_GP,
  COIN_KEYS,
  COINS_PER_POUND,
  type Coins,
  clampAbilityScore,
  type EncumbranceStatus2014,
  forEachAbility2014,
  type HitPointsLevel2014,
  MAX_ABILITY_SCORE,
  MAX_ATTUNED_ITEMS_2014,
  m2014,
  type Size2014,
  SKILLS_2014,
  type Skill2014,
} from "./built.ts";
import { type AcSummary2014, computeArmorClass2014, computeUnarmedAttack2014, computeWeaponAttack2014 } from "./combat.ts";
import { pactSlots2014, type SlotContribution2014, spellSlots2014 } from "./spell-slots.ts";

/** Returns a complete five-coin record with missing denominations defaulted to 0. */
export function normalizeCoins(partial?: Partial<Coins>): Coins {
  return {
    cp: partial?.cp ?? 0,
    sp: partial?.sp ?? 0,
    ep: partial?.ep ?? 0,
    gp: partial?.gp ?? 0,
    pp: partial?.pp ?? 0,
  };
}

/** Rounds a floating-point sum to 6 decimal places to eliminate IEEE 754 noise. */
function roundWeight(value: number): number {
  return Math.round(value * 1_000_000) / 1_000_000;
}

/** Rounds gold value to 2 decimal places (copper precision). */
function roundGold(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Computes total gold value of `coins` using `COIN_GP`. */
export function computeGoldValue(coins: Coins): number {
  let total = 0;
  for (const key of COIN_KEYS) total += coins[key] * COIN_GP[key];
  return roundGold(total);
}

/** Computes total coin weight in pounds (50 coins = 1 lb.). */
export function computeCoinWeight(coins: Coins): number {
  let count = 0;
  for (const key of COIN_KEYS) count += coins[key];
  return count / COINS_PER_POUND;
}

/** Computes informational encumbrance status without altering speed or rolls (ORC-528). */
export function computeEncumbranceStatus2014(input: {
  totalWeight: number;
  strength: number;
  effectiveSize: Size2014;
  variantEncumbrance: boolean;
}): EncumbranceStatus2014 {
  const factor = CARRY_SIZE_FACTORS[input.effectiveSize];
  const maxCarry = input.strength * 15 * factor;
  if (input.totalWeight > maxCarry) return "over-capacity";
  if (!input.variantEncumbrance) return "normal";
  if (input.totalWeight > input.strength * 10 * factor) return "heavily-encumbered";
  if (input.totalWeight > input.strength * 5 * factor) return "encumbered";
  return "normal";
}

function dedupeCapAttuned(requests: readonly string[]): string[] {
  const active: string[] = [];
  const seen = new Set<string>();
  for (const key of requests) {
    if (seen.has(key)) continue;
    seen.add(key);
    if (active.length < MAX_ATTUNED_ITEMS_2014) active.push(key);
  }
  return active;
}

const AC_DEPS = ["abilityModifiers", "armorClassFormulas", "wornArmorStats", "shieldStats", "carriedArmors", "acBonuses"] as const;

function acSummary(q: Reader<Built2014>): AcSummary2014 {
  return computeArmorClass2014({
    modifiers: q("abilityModifiers"),
    formulas: q("armorClassFormulas"),
    wornArmor: q("wornArmorStats"),
    shield: q("shieldStats"),
    carriedArmors: q("carriedArmors"),
    bonuses: q("acBonuses"),
  });
}

function slotContributionsOf(q: Reader<Built2014>): SlotContribution2014[] {
  const levels = q("classLevels");
  return q("spellcasting").map((entry) => ({
    classKey: entry.classKey,
    progression: entry.progression,
    level: levels[entry.classKey] ?? 0,
  }));
}

/** Base values and derived calculations for `Built2014`. */
export const base2014: Base<Built2014> = {
  // Identity
  name: "",
  race: null,
  subrace: null,
  size: "medium",
  creatureType: "humanoid",
  background: null,
  alignment: null,
  speed: 30,
  speeds: {},
  darkvision: 0,

  // Abilities
  baseAbilities: forEachAbility2014(() => 10),
  abilityIncreases: [],
  abilityMinimums: [],
  abilityMinimumBoosts: [],
  abilities: m2014.derived(["baseAbilities", "abilityIncreases", "abilityMinimums", "abilityMinimumBoosts"], (q) => {
    const raw = q("baseAbilities");
    const scores: Record<Ability2014, number> = {
      str: clampAbilityScore(raw.str),
      dex: clampAbilityScore(raw.dex),
      con: clampAbilityScore(raw.con),
      int: clampAbilityScore(raw.int),
      wis: clampAbilityScore(raw.wis),
      cha: clampAbilityScore(raw.cha),
    };
    for (const { ability, amount, max } of q("abilityIncreases").toSorted((a, b) => a.max - b.max)) {
      const cap = Math.min(MAX_ABILITY_SCORE, max);
      if (amount >= 0) {
        scores[ability] = Math.max(scores[ability], Math.min(cap, scores[ability] + amount));
      } else {
        scores[ability] = clampAbilityScore(scores[ability] + amount);
      }
    }
    const boosts = q("abilityMinimumBoosts");
    for (const { ability, minimum, source } of q("abilityMinimums")) {
      let effective = minimum;
      for (const boost of boosts) {
        if (boost.ability === ability && boost.sources.includes(source)) {
          effective = Math.max(effective, Math.min(boost.max, effective + boost.amount));
        }
      }
      scores[ability] = Math.min(MAX_ABILITY_SCORE, Math.max(scores[ability], effective));
    }
    return scores;
  }),
  abilityModifiers: m2014.derived(["abilities"], (q) => forEachAbility2014((ability) => abilityModifier2014(q("abilities")[ability]))),

  // Classes, HP, and Hit Dice
  classes: [],
  classLevels: {},
  subclasses: {},
  hitDice: {},
  totalLevel: m2014.derived(["classLevels"], (q) => Object.values(q("classLevels")).reduce((sum, lvl) => sum + lvl, 0)),
  proficiencyBonusModifier: 0,
  proficiencyBonus: m2014.derived(
    ["totalLevel", "proficiencyBonusModifier"],
    (q) => 2 + Math.floor((Math.max(q("totalLevel"), 1) - 1) / 4) + q("proficiencyBonusModifier"),
  ),
  hitPointsMethod: "average",
  hitPointRolls: [],
  hitPointsPerLevel: m2014.derived(["hitPointRolls", "abilityModifiers"], (q) => {
    const conModifier = q("abilityModifiers").con;
    return q("hitPointRolls").map(
      (roll): HitPointsLevel2014 => ({
        classKey: roll.classKey,
        level: roll.level,
        die: roll.die,
        base: roll.base,
        conModifier,
        total: Math.max(1, roll.base + conModifier),
      }),
    );
  }),
  classHitPoints: m2014.derived(["hitPointsPerLevel"], (q) => {
    const totals: Record<string, number> = {};
    for (const entry of q("hitPointsPerLevel")) {
      totals[entry.classKey] = (totals[entry.classKey] ?? 0) + entry.total;
    }
    return totals;
  }),
  maxHitPoints: m2014.derived(["hitPointsPerLevel"], (q) => q("hitPointsPerLevel").reduce((sum, entry) => sum + entry.total, 0)),
  hitPointDice: m2014.derived(["classLevels", "hitDice"], (q) => {
    const dice: Record<string, number> = {};
    const hitDice = q("hitDice");
    for (const [classKey, level] of Object.entries(q("classLevels"))) {
      const die = hitDice[classKey];
      if (!die || level <= 0) continue;
      const label = `d${die}`;
      dice[label] = (dice[label] ?? 0) + level;
    }
    return dice;
  }),

  // Proficiencies and defenses
  savingThrowProficiencies: [],
  saveBonuses: m2014.derived(["abilityModifiers"], (q) => q("abilityModifiers")),
  saveAdvantages: [],
  skillProficiencies: [],
  expertise: [],
  skillBonuses: m2014.derived(
    ["abilityModifiers"],
    (q) => Object.fromEntries(Object.entries(SKILLS_2014).map(([skill, ability]) => [skill, q("abilityModifiers")[ability]])) as Record<Skill2014, number>,
  ),
  passivePerception: m2014.derived(["skillBonuses"], (q) => 10 + q("skillBonuses").perception),
  toolProficiencies: [],
  weaponProficiencies: [],
  armorProficiencies: [],
  languages: [],
  resistances: [],
  immunities: [],
  vulnerabilities: [],
  conditionImmunities: [],

  // Armor Class and attacks
  wornArmor: null,
  wornArmorStats: null,
  shield: null,
  shieldStats: null,
  carriedArmors: [],
  acBonuses: [],
  armorClassFormulas: [],
  armorClassOptions: m2014.derived(AC_DEPS, (q) => acSummary(q).options),
  armorClassFormula: m2014.derived(AC_DEPS, (q) => acSummary(q).bestKey),
  baseArmorClass: m2014.derived(AC_DEPS, (q) => acSummary(q).baseAc),
  armorClass: m2014.derived(AC_DEPS, (q) => acSummary(q).armorClass),
  initiative: m2014.derived(["abilityModifiers"], (q) => q("abilityModifiers").dex),
  attacksPerAction: 1,
  twoWeaponFighting: false,
  mainHandWeapon: null,
  offHandWeapon: null,
  weapons: [],
  weaponDamageBonuses: {},
  unarmedAttacks: [],
  weaponAttacks: m2014.derived(
    [
      "weapons",
      "unarmedAttacks",
      "abilities",
      "proficiencyBonus",
      "weaponProficiencies",
      "weaponDamageBonuses",
      "twoWeaponFighting",
      "mainHandWeapon",
      "offHandWeapon",
    ],
    (q) => {
      const scores = q("abilities");
      const proficiencyBonus = q("proficiencyBonus");
      const attacks = q("weapons").map((weapon) =>
        computeWeaponAttack2014(weapon, {
          scores,
          proficiencyBonus,
          weaponProficiencies: q("weaponProficiencies"),
          weaponDamageBonuses: q("weaponDamageBonuses"),
          twoWeaponFighting: q("twoWeaponFighting"),
          mainHandWeapon: q("mainHandWeapon"),
          offHandWeapon: q("offHandWeapon"),
        }),
      );
      const unarmed = q("unarmedAttacks").map((entry) => computeUnarmedAttack2014(entry, scores, proficiencyBonus));
      return [...attacks, ...unarmed];
    },
  ),
  cantripAttacks: [],
  specialAttacks: [],

  // Features and resources
  features: [],
  resources: [],

  // Spellcasting
  spellcasterSources: [],
  spellcasting: [],
  innateSpells: [],
  preparedSpells: {},
  cantripDamageBonuses: [],
  spellSlots: m2014.derived(["spellcasting", "classLevels"], (q) => spellSlots2014(slotContributionsOf(q))),
  pactSlots: m2014.derived(["spellcasting", "classLevels"], (q) => pactSlots2014(slotContributionsOf(q))),
  spellAttackBonus: 0,
  spellSaveDcBonus: 0,

  // Equipment, weight, and magic items
  inventory: [],
  magicItems: [],
  attunedRequests: [],
  attunedItems: m2014.derived(["attunedRequests"], (q) => dedupeCapAttuned(q("attunedRequests"))),
  itemUses: [],
  coins: { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 },
  totalGoldValue: m2014.derived(["coins"], (q) => computeGoldValue(normalizeCoins(q("coins")))),
  totalWeight: m2014.derived(["inventory", "coins"], (q) => {
    let itemWeight = 0;
    for (const item of q("inventory")) {
      if (item.isPackContainer) continue;
      itemWeight += (item.weight ?? 0) * item.quantity;
    }
    return roundWeight(itemWeight + computeCoinWeight(normalizeCoins(q("coins"))));
  }),
  carryingSizeOverride: null,
  variantEncumbrance: false,
  carryingCapacity: m2014.derived(["abilities", "size", "carryingSizeOverride"], (q) => {
    const effectiveSize = q("carryingSizeOverride") ?? q("size");
    return q("abilities").str * 15 * CARRY_SIZE_FACTORS[effectiveSize];
  }),
  encumbranceStatus: m2014.derived(["totalWeight", "abilities", "size", "carryingSizeOverride", "variantEncumbrance"], (q) =>
    computeEncumbranceStatus2014({
      totalWeight: q("totalWeight"),
      strength: q("abilities").str,
      effectiveSize: q("carryingSizeOverride") ?? q("size"),
      variantEncumbrance: q("variantEncumbrance"),
    }),
  ),
};

function withBonus<K extends string>(scores: Readonly<Record<K, number>>, keys: readonly K[], bonus: number): Record<K, number> {
  const result: Record<K, number> = { ...scores };
  for (const key of new Set(keys)) {
    if (key in result) result[key] += bonus;
  }
  return result;
}

/** Universal 2014 rules applied to every character (emits structured contributions). */
export const RULES_2014: readonly Modifier<Built2014>[] = [
  m2014.update("coins", (current) => normalizeCoins(current), { name: "Normalize coins" }),
  m2014.update("saveBonuses", (scores, q) => withBonus(scores, q("savingThrowProficiencies"), q("proficiencyBonus")), {
    deps: ["savingThrowProficiencies", "proficiencyBonus"],
    when: (q) => q("savingThrowProficiencies").length > 0,
    name: "Proficiency Bonus",
  }),
  m2014.update("skillBonuses", (bonuses, q) => withBonus(bonuses, q("skillProficiencies"), q("proficiencyBonus")), {
    deps: ["skillProficiencies", "proficiencyBonus"],
    when: (q) => q("skillProficiencies").length > 0,
    name: "Proficiency Bonus",
  }),
  m2014.update(
    "skillBonuses",
    (bonuses, q) =>
      withBonus(
        bonuses,
        q("expertise").filter((skill) => q("skillProficiencies").includes(skill)),
        q("proficiencyBonus"),
      ),
    {
      deps: ["expertise", "skillProficiencies", "proficiencyBonus"],
      when: (q) => q("expertise").some((skill) => q("skillProficiencies").includes(skill)),
      name: "Expertise",
    },
  ),
];
