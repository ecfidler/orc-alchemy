// Pure 2014 Armor Class and weapon attack calculations (ORC-539).
// Separated from `base-rules.ts` to keep each module small and low-complexity.

import {
  type AbilityScores2014,
  type AcBonusEntry2014,
  type ArmorClassFormula2014,
  type ArmorClassOption2014,
  type ArmorStats2014,
  abilityModifier2014,
  NATURAL_ARMOR_LIZARDFOLK,
  NATURAL_ARMOR_TORTLE,
  UNARMORED_2014,
  type UnarmedAttackEntry2014,
  type WeaponAttack2014,
  type WeaponStats2014,
} from "./built.ts";

/** Computes the base AC of an unarmored or natural-armor formula. */
export function formulaValue2014(formula: ArmorClassFormula2014, modifiers: AbilityScores2014): number {
  return formula.abilities.reduce((sum, ability) => sum + modifiers[ability], formula.base);
}

/** Computes the AC of a piece of body armor (including any magical AC bonus). */
export function armorValue2014(armor: ArmorStats2014, modifiers: AbilityScores2014): number {
  const dexTerm = armor.dexLimit === 0 ? 0 : Math.min(modifiers.dex, armor.dexLimit ?? Number.POSITIVE_INFINITY);
  return armor.baseAc + dexTerm + (armor.magicalAcBonus ?? 0);
}

/** Computes the AC bonus of a shield (base AC + any magical AC bonus). */
export function shieldValue2014(shield: ArmorStats2014): number {
  return shield.baseAc + (shield.magicalAcBonus ?? 0);
}

function splitAcBonuses(bonuses: readonly AcBonusEntry2014[]): { always: number; unarmoredOnly: number; armoredOnly: number } {
  let always = 0;
  let unarmoredOnly = 0;
  let armoredOnly = 0;
  for (const bonus of bonuses) {
    if (bonus.unarmoredOnly) unarmoredOnly += bonus.value;
    else if (bonus.armoredOnly) armoredOnly += bonus.value;
    else always += bonus.value;
  }
  return { always, unarmoredOnly, armoredOnly };
}

function dedupeFormulas(formulas: readonly ArmorClassFormula2014[]): ArmorClassFormula2014[] {
  const seen = new Set<string>([UNARMORED_2014.key]);
  const all: ArmorClassFormula2014[] = [UNARMORED_2014];
  for (const formula of formulas) {
    if (seen.has(formula.key)) continue;
    seen.add(formula.key);
    all.push(formula);
  }
  return all;
}

function collectArmors(worn: ArmorStats2014 | null, carried: readonly ArmorStats2014[]): ArmorStats2014[] {
  const byKey = new Map<string, ArmorStats2014>();
  for (const item of carried) {
    if (item.category !== "shield") byKey.set(item.key, item);
  }
  if (worn && worn.category !== "shield") byKey.set(worn.key, worn);
  return [...byKey.values()];
}

function collectShields(wielded: ArmorStats2014 | null, carried: readonly ArmorStats2014[]): ArmorStats2014[] {
  const byKey = new Map<string, ArmorStats2014>();
  for (const item of carried) {
    if (item.category === "shield") byKey.set(item.key, item);
  }
  if (wielded && wielded.category === "shield") byKey.set(wielded.key, wielded);
  return [...byKey.values()];
}

export interface AcSummary2014 {
  options: ArmorClassOption2014[];
  bestKey: string;
  baseAc: number;
  armorClass: number;
}

function isFormulaOption(opt: ArmorClassOption2014, formulaKey: string): boolean {
  return opt.armor === null && (opt.key === formulaKey || opt.key.startsWith(`${formulaKey}+`));
}

/**
 * Computes all valid `armorClassOptions` across unarmored formulas, natural
 * armor, and carried/worn armor & shield pairs, then selects the default active
 * AC (respecting `wornArmor` / `shield` when equipped, otherwise picking the
 * highest valid unarmored/natural-armor formula; Tortle wins over Lizardfolk
 * when both apply).
 */
export function computeArmorClass2014(input: {
  modifiers: AbilityScores2014;
  formulas: readonly ArmorClassFormula2014[];
  wornArmor: ArmorStats2014 | null;
  shield: ArmorStats2014 | null;
  carriedArmors: readonly ArmorStats2014[];
  bonuses: readonly AcBonusEntry2014[];
}): AcSummary2014 {
  const { modifiers, formulas, wornArmor, shield, carriedArmors, bonuses } = input;
  const { always, unarmoredOnly, armoredOnly } = splitAcBonuses(bonuses);
  const allFormulas = dedupeFormulas(formulas);
  const armors = collectArmors(wornArmor, carriedArmors);
  const shields = collectShields(shield, carriedArmors);

  const options: ArmorClassOption2014[] = [];
  const baseByKey = new Map<string, number>();

  for (const formula of allFormulas) {
    const base = formulaValue2014(formula, modifiers);
    options.push({ key: formula.key, name: formula.name, armor: null, shield: null, ac: base + always + unarmoredOnly });
    baseByKey.set(formula.key, base);
    if (formula.shield) {
      for (const s of shields) {
        const key = `${formula.key}+${s.key}`;
        options.push({
          key,
          name: `${formula.name} + ${s.name}`,
          armor: null,
          shield: s.key,
          ac: base + shieldValue2014(s) + always,
        });
        baseByKey.set(key, base);
      }
    }
  }

  for (const armor of armors) {
    const base = armorValue2014(armor, modifiers);
    options.push({ key: armor.key, name: armor.name, armor: armor.key, shield: null, ac: base + always + armoredOnly });
    baseByKey.set(armor.key, base);
    for (const s of shields) {
      const key = `${armor.key}+${s.key}`;
      options.push({
        key,
        name: `${armor.name} + ${s.name}`,
        armor: armor.key,
        shield: s.key,
        ac: base + shieldValue2014(s) + always + armoredOnly,
      });
      baseByKey.set(key, base);
    }
  }

  const targetArmor = wornArmor?.key ?? null;
  const targetShield = shield?.key ?? null;
  let candidates = options.filter((opt) => opt.armor === targetArmor && opt.shield === targetShield);
  if (candidates.length === 0 && targetShield !== null) {
    candidates = options.filter((opt) => opt.armor === targetArmor && opt.shield === null);
  }
  if (candidates.length === 0) candidates = options;

  // Tortle natural armor (flat 17) takes precedence over Lizardfolk (13 + DEX) when both apply.
  if (candidates.some((opt) => isFormulaOption(opt, NATURAL_ARMOR_TORTLE.key))) {
    const withoutLizardfolk = candidates.filter((opt) => !isFormulaOption(opt, NATURAL_ARMOR_LIZARDFOLK.key));
    if (withoutLizardfolk.length > 0) candidates = withoutLizardfolk;
  }

  let best = candidates[0];
  for (let i = 1; i < candidates.length; i += 1) {
    if (candidates[i].ac > best.ac) best = candidates[i];
  }

  return {
    options,
    bestKey: best.key,
    baseAc: baseByKey.get(best.key) ?? best.ac,
    armorClass: best.ac,
  };
}

function signed(bonus: number): string {
  return bonus === 0 ? "" : bonus > 0 ? `+${bonus}` : `${bonus}`;
}

function formatDice(roll: { count: number; die: number }): string {
  return roll.die === 1 ? `${roll.count}` : `${roll.count}d${roll.die}`;
}

/** True when `weaponProficiencies` grants proficiency with `weapon`. */
export function isProficient2014(weapon: Pick<WeaponStats2014, "key" | "category" | "baseWeapon" | "subtype">, proficiencies: readonly string[]): boolean {
  return (
    proficiencies.includes(weapon.category) ||
    proficiencies.includes(weapon.key) ||
    (weapon.baseWeapon !== undefined && proficiencies.includes(weapon.baseWeapon)) ||
    (weapon.subtype !== undefined && proficiencies.includes(weapon.subtype))
  );
}

/** True when `weapon` qualifies as a 2014 Monk weapon (shortswords or simple melee weapons without heavy/two-handed). */
export function isMonkWeapon2014(weapon: Pick<WeaponStats2014, "key" | "category" | "melee" | "properties" | "baseWeapon" | "subtype">): boolean {
  if (weapon.key === "shortsword" || weapon.baseWeapon === "shortsword" || weapon.subtype === "shortsword") return true;
  return weapon.category === "simple" && weapon.melee && !weapon.properties.includes("two-handed") && !weapon.properties.includes("heavy");
}

function weaponAbilityModifier(weapon: WeaponStats2014, scores: AbilityScores2014, monkWeapon: boolean): number {
  const str = abilityModifier2014(scores.str);
  const dex = abilityModifier2014(scores.dex);
  if (monkWeapon || weapon.magicalFinesse || weapon.properties.includes("finesse")) return Math.max(str, dex);
  if (weapon.ranged && !weapon.melee) return dex;
  return str;
}

function upgradeDieForMartialArts<T extends { count: number; die: number }>(roll: T | undefined, martialArtsDie: number | null): T | undefined {
  if (!roll || martialArtsDie === null) return roll;
  return roll.count === 1 && roll.die < martialArtsDie ? { ...roll, die: martialArtsDie } : roll;
}

function duelingBonusFor(weapon: WeaponStats2014, duelingBonus: number, offHandWeapon: string | null, shield: string | null): number {
  const offHandIsWeapon = offHandWeapon !== null && offHandWeapon !== "shield" && offHandWeapon !== shield;
  if (duelingBonus === 0 || !weapon.melee || weapon.properties.includes("two-handed") || offHandIsWeapon) return 0;
  return duelingBonus;
}

function martialArtsDieForWeapon(weapon: WeaponStats2014, martialArtsDie: number | null | undefined): number | null {
  return martialArtsDie !== undefined && martialArtsDie !== null && isMonkWeapon2014(weapon) ? martialArtsDie : null;
}

function extraWeaponDamage(weapon: WeaponStats2014, bonuses: Readonly<Record<string, number>>): number {
  const direct = bonuses[weapon.key] ?? 0;
  const fromBase = weapon.baseWeapon && weapon.baseWeapon !== weapon.key ? (bonuses[weapon.baseWeapon] ?? 0) : 0;
  return direct + fromBase;
}

function formatDamageLine(dice: string, modifier: number): string {
  return dice ? `${dice}${signed(modifier)}` : "";
}

/** Computes a single weapon attack entry for the 2014 sheet. */
export function computeWeaponAttack2014(
  weapon: WeaponStats2014,
  context: {
    scores: AbilityScores2014;
    proficiencyBonus: number;
    weaponProficiencies: readonly string[];
    weaponDamageBonuses: Readonly<Record<string, number>>;
    twoWeaponFighting: boolean;
    mainHandWeapon: string | null;
    offHandWeapon: string | null;
    shield?: string | null;
    archeryBonus?: number;
    duelingBonus?: number;
    martialArtsDie?: number | null;
  },
): WeaponAttack2014 {
  const proficient = isProficient2014(weapon, context.weaponProficiencies);
  const activeMartialArtsDie = martialArtsDieForWeapon(weapon, context.martialArtsDie);
  const abilityMod = weaponAbilityModifier(weapon, context.scores, activeMartialArtsDie !== null);
  const magicAttack = weapon.magicalAttackBonus ?? 0;
  const archery = weapon.ranged && !weapon.melee ? (context.archeryBonus ?? 0) : 0;
  const magicDamage = (weapon.magicalDamageBonus ?? 0) + extraWeaponDamage(weapon, context.weaponDamageBonuses);
  const attackBonus = abilityMod + (proficient ? context.proficiencyBonus : 0) + magicAttack + archery;

  const effectiveDamage = upgradeDieForMartialArts(weapon.damage, activeMartialArtsDie);
  const effectiveVersatile = upgradeDieForMartialArts(weapon.versatile, activeMartialArtsDie);
  const damageDice = effectiveDamage ? formatDice(effectiveDamage) : "";
  const damageType = weapon.magicalDamageType ?? weapon.damage?.type ?? "";
  const fullDamageMod = abilityMod + magicDamage;
  const dueling = duelingBonusFor(weapon, context.duelingBonus ?? 0, context.offHandWeapon, context.shield ?? null);

  const isExplicitOffHand = context.offHandWeapon === weapon.key && context.mainHandWeapon !== weapon.key;
  const hasOffHandLine = isExplicitOffHand || weapon.properties.includes("light");
  const offHandAbilityMod = context.twoWeaponFighting ? abilityMod : Math.min(0, abilityMod);
  const offHandDamageModifier = offHandAbilityMod + magicDamage;
  const offHandDamage = formatDamageLine(damageDice, offHandDamageModifier);

  const activeDamageMod = isExplicitOffHand ? offHandDamageModifier : fullDamageMod + dueling;
  const damage = formatDamageLine(damageDice, activeDamageMod);

  const versatileDice = effectiveVersatile ? formatDice(effectiveVersatile) : undefined;
  const versatileDamage = versatileDice ? formatDamageLine(versatileDice, fullDamageMod) : undefined;
  const range = weapon.range ?? weapon.thrownRange;

  return {
    key: weapon.key,
    name: weapon.name,
    attackBonus,
    damage,
    damageDice,
    damageModifier: activeDamageMod,
    ...(versatileDice ? { versatileDice, versatileDamage } : {}),
    ...(hasOffHandLine ? { offHandDamage, offHandDamageModifier } : {}),
    damageType,
    properties: weapon.properties,
    ...(range ? { range } : {}),
    proficient,
    magicBonus: Math.max(magicAttack, weapon.magicalDamageBonus ?? 0),
  };
}

/** Computes a Monk's Martial Arts unarmed strike row (uses max of STR/DEX, proficient, bludgeoning). */
export function computeMartialArtsUnarmed2014(die: number, scores: AbilityScores2014, proficiencyBonus: number): WeaponAttack2014 {
  const abilityMod = Math.max(abilityModifier2014(scores.str), abilityModifier2014(scores.dex));
  const damageDice = `1d${die}`;
  return {
    key: "unarmed-strike",
    name: "Unarmed Strike",
    attackBonus: abilityMod + proficiencyBonus,
    damage: `${damageDice}${signed(abilityMod)}`,
    damageDice,
    damageModifier: abilityMod,
    damageType: "bludgeoning",
    properties: [],
    proficient: true,
    magicBonus: 0,
  };
}

/** Computes a weapon attack row from a magic-item unarmed attack entry (for example Demon Armor claws). */
export function computeUnarmedAttack2014(
  entry: UnarmedAttackEntry2014,
  scores: AbilityScores2014,
  proficiencyBonus: number,
  martialArtsDie: number | null = null,
): WeaponAttack2014 {
  const str = abilityModifier2014(scores.str);
  const abilityMod = martialArtsDie !== null ? Math.max(str, abilityModifier2014(scores.dex)) : str;
  const effectiveDamage = upgradeDieForMartialArts(entry.damage, martialArtsDie) ?? entry.damage;
  const damageDice = formatDice(effectiveDamage);
  const damageModifier = abilityMod + entry.damageBonus;
  return {
    key: `${entry.source}/unarmed`,
    name: entry.name,
    attackBonus: abilityMod + proficiencyBonus + entry.attackBonus,
    damage: `${damageDice}${signed(damageModifier)}`,
    damageDice,
    damageModifier,
    damageType: effectiveDamage.type,
    properties: [],
    proficient: true,
    magicBonus: Math.max(entry.attackBonus, entry.damageBonus),
  };
}
