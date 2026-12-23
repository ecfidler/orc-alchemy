// Base values and universal rules for a built 2014 character (ORC-539).
// Implements ability scoring, HP/Hit Dice, AC options, attacks, weight,
// carrying capacity, coinage, and informational encumbrance.

import type { Base, Modifier, Reader } from "../core/modifiers.ts";
import {
  ABILITIES_2014,
  type Ability2014,
  ADD_ORDER_2014,
  abilityModifier2014,
  type Built2014,
  CARRY_SIZE_FACTORS,
  COIN_GP,
  COIN_KEYS,
  COINS_PER_POUND,
  type Coins,
  clampAbilityScore,
  type EncumbranceStatus2014,
  type Feature2014,
  forEachAbility2014,
  type HitPointsLevel2014,
  MAX_ABILITY_SCORE,
  MAX_ATTUNED_ITEMS_2014,
  m2014,
  type Size2014,
  SKILLS_2014,
  type Skill2014,
} from "./built.ts";
import { type AcSummary2014, computeArmorClass2014, computeMartialArtsUnarmed2014, computeUnarmedAttack2014, computeWeaponAttack2014 } from "./combat.ts";
import { type ResolveFeaturesInput2014, resolveFeaturesAndResources2014 } from "./resources.ts";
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
  pactBoon: null,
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
  classHitPoints: m2014.derived(["hitPointsPerLevel", "hpPerLevelBonuses", "classLevels"], (q) => {
    const totals: Record<string, number> = {};
    for (const entry of q("hitPointsPerLevel")) {
      totals[entry.classKey] = (totals[entry.classKey] ?? 0) + entry.total;
    }
    const levels = q("classLevels");
    for (const bonus of q("hpPerLevelBonuses")) {
      const lvl = levels[bonus.classKey] ?? 0;
      if (lvl > 0) totals[bonus.classKey] = (totals[bonus.classKey] ?? 0) + lvl * bonus.amount;
    }
    return totals;
  }),
  maxHitPoints: m2014.derived(["hitPointsPerLevel", "hpPerLevelBonuses", "classLevels", "totalLevel"], (q) => {
    let total = q("hitPointsPerLevel").reduce((sum, entry) => sum + entry.total, 0);
    const levels = q("classLevels");
    const charLevel = q("totalLevel");
    for (const bonus of q("hpPerLevelBonuses")) {
      const count = bonus.classKey === "*" ? charLevel : (levels[bonus.classKey] ?? 0);
      total += count * bonus.amount;
    }
    return total;
  }),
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
  skillGrants: [],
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
      "shield",
      "archeryBonus",
      "duelingBonus",
      "martialArtsDie",
      "wornArmorStats",
      "shieldStats",
    ],
    (q) => {
      const scores = q("abilities");
      const proficiencyBonus = q("proficiencyBonus");
      const activeMartialArtsDie = !q("wornArmorStats") && !q("shieldStats") ? q("martialArtsDie") : null;
      const seenWeapons = new Set<string>();
      const uniqueWeapons = q("weapons").filter((weapon) => {
        if (seenWeapons.has(weapon.key)) return false;
        seenWeapons.add(weapon.key);
        return true;
      });
      const attacks = uniqueWeapons.map((weapon) =>
        computeWeaponAttack2014(weapon, {
          scores,
          proficiencyBonus,
          weaponProficiencies: q("weaponProficiencies"),
          weaponDamageBonuses: q("weaponDamageBonuses"),
          twoWeaponFighting: q("twoWeaponFighting"),
          mainHandWeapon: q("mainHandWeapon"),
          offHandWeapon: q("offHandWeapon"),
          shield: q("shield"),
          archeryBonus: q("archeryBonus"),
          duelingBonus: q("duelingBonus"),
          martialArtsDie: activeMartialArtsDie,
        }),
      );
      const unarmed = q("unarmedAttacks").map((entry) => computeUnarmedAttack2014(entry, scores, proficiencyBonus, activeMartialArtsDie));
      const martialArtsStrike = activeMartialArtsDie !== null ? [computeMartialArtsUnarmed2014(activeMartialArtsDie, scores, proficiencyBonus)] : [];
      return [...attacks, ...unarmed, ...martialArtsStrike];
    },
  ),
  cantripAttacks: [],
  specialAttacks: [],

  // Features and resources
  features: [],
  resources: [],

  // Class mechanic accumulators
  pendingFeatures: [],
  pendingResources: [],
  slotCostTags: [],
  hpPerLevelBonuses: [],
  archeryBonus: 0,
  duelingBonus: 0,
  conditionalSpeedBonuses: [],
  jackOfAllTrades: false,
  remarkableAthlete: false,
  allSaveBonusAbilities: [],
  martialArtsDie: null,
  sneakAttackDice: 0,
  shortRestRecoveries: [],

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

const PHYSICAL_ABILITIES = new Set<Ability2014>(["str", "dex", "con"]);

function activeConditionalSpeedBonus(q: Reader<Built2014>): number {
  const armor = q("wornArmorStats");
  const shield = q("shieldStats");
  let total = 0;
  for (const bonus of q("conditionalSpeedBonuses")) {
    if (bonus.condition === "always") total += bonus.amount;
    else if (bonus.condition === "no-heavy-armor" && armor?.category !== "heavy") total += bonus.amount;
    else if (bonus.condition === "unarmored-no-shield" && !armor && !shield) total += bonus.amount;
  }
  return total;
}

function halfProficiencyCheckBonus(jackOfAllTrades: boolean, remarkableAthlete: boolean, ability: Ability2014, pb: number): number {
  const joat = jackOfAllTrades ? Math.floor(pb / 2) : 0;
  const ra = remarkableAthlete && PHYSICAL_ABILITIES.has(ability) ? Math.ceil(pb / 2) : 0;
  return Math.max(joat, ra);
}

function applyHalfProficiencyToSkills(bonuses: Readonly<Record<Skill2014, number>>, q: Reader<Built2014>): Record<Skill2014, number> {
  const proficient = new Set(q("skillProficiencies"));
  const joat = q("jackOfAllTrades");
  const ra = q("remarkableAthlete");
  const pb = q("proficiencyBonus");
  const result: Record<Skill2014, number> = { ...bonuses };
  for (const [skill, ability] of Object.entries(SKILLS_2014) as [Skill2014, Ability2014][]) {
    if (proficient.has(skill)) continue;
    result[skill] += halfProficiencyCheckBonus(joat, ra, ability, pb);
  }
  return result;
}

function allSaveAbilityBonus(q: Reader<Built2014>): number {
  const mods = q("abilityModifiers");
  let total = 0;
  for (const entry of q("allSaveBonusAbilities")) {
    total += Math.max(entry.min, mods[entry.ability]);
  }
  return total;
}

const FEATURE_RESOLVE_DEPS = [
  "pendingFeatures",
  "pendingResources",
  "slotCostTags",
  "classLevels",
  "totalLevel",
  "proficiencyBonus",
  "abilityModifiers",
] as const;

function buildFeatureResolveInput(existingFeatures: readonly Feature2014[], q: Reader<Built2014>): ResolveFeaturesInput2014 {
  return {
    existingFeatures,
    pendingFeatures: q("pendingFeatures"),
    pendingResources: q("pendingResources"),
    slotCostTags: q("slotCostTags"),
    classLevels: q("classLevels"),
    totalLevel: q("totalLevel"),
    proficiencyBonus: q("proficiencyBonus"),
    abilityModifiers: q("abilityModifiers"),
  };
}

/** Universal 2014 rules applied to every character (emits structured contributions). */
export const RULES_2014: readonly Modifier<Built2014>[] = [
  m2014.update("coins", (current) => normalizeCoins(current), { name: "Normalize coins" }),
  m2014.add("speed", (q) => activeConditionalSpeedBonus(q), {
    deps: ["conditionalSpeedBonuses", "wornArmorStats", "shieldStats"],
    when: (q) => activeConditionalSpeedBonus(q) !== 0,
    order: ADD_ORDER_2014,
    name: "Speed Bonus",
  }),
  m2014.update("saveBonuses", (scores, q) => withBonus(scores, q("savingThrowProficiencies"), q("proficiencyBonus")), {
    deps: ["savingThrowProficiencies", "proficiencyBonus"],
    when: (q) => q("savingThrowProficiencies").length > 0,
    name: "Proficiency Bonus",
  }),
  m2014.update("saveBonuses", (scores, q) => withBonus(scores, ABILITIES_2014, allSaveAbilityBonus(q)), {
    deps: ["allSaveBonusAbilities", "abilityModifiers"],
    when: (q) => q("allSaveBonusAbilities").length > 0 && allSaveAbilityBonus(q) !== 0,
    order: ADD_ORDER_2014,
    name: "Aura of Protection",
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
  m2014.update("skillBonuses", (bonuses, q) => applyHalfProficiencyToSkills(bonuses, q), {
    deps: ["jackOfAllTrades", "remarkableAthlete", "skillProficiencies", "proficiencyBonus"],
    when: (q) => q("jackOfAllTrades") || q("remarkableAthlete"),
    order: ADD_ORDER_2014,
    name: "Half Proficiency",
  }),
  m2014.add("initiative", (q) => halfProficiencyCheckBonus(q("jackOfAllTrades"), q("remarkableAthlete"), "dex", q("proficiencyBonus")), {
    deps: ["jackOfAllTrades", "remarkableAthlete", "proficiencyBonus"],
    when: (q) => q("jackOfAllTrades") || q("remarkableAthlete"),
    order: ADD_ORDER_2014,
    name: "Half Proficiency",
  }),
  m2014.update("features", (current, q) => resolveFeaturesAndResources2014(buildFeatureResolveInput(current, q)).features, {
    deps: FEATURE_RESOLVE_DEPS,
    when: (q) => q("pendingFeatures").length > 0 || q("pendingResources").length > 0 || q("slotCostTags").length > 0,
    order: ADD_ORDER_2014,
    name: "Class Features and Resources",
  }),
  m2014.update("resources", (current, q) => [...current, ...resolveFeaturesAndResources2014(buildFeatureResolveInput(q("features"), q)).resources], {
    deps: ["features", ...FEATURE_RESOLVE_DEPS],
    when: (q) => q("pendingResources").length > 0,
    order: ADD_ORDER_2014,
    name: "Class Resources",
  }),
];
