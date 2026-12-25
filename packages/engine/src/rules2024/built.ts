// The built 2024 character (ORC-225). This file and base-rules.ts are the
// 2024 counterpart of dnd/e5/template_base.cljc. base-rules.ts has the base
// (the values before any choice and the values derived from others) and the
// rules that every character has (`base`, `RULES`). The names are 2024
// names: `species`, not `race`.

import type { z } from "zod";
import { type Modifier, modifiersFor } from "../core/modifiers.ts";
import { nameToKey } from "../core/template.ts";
import { parseReference } from "../format/keys.ts";
import {
  ABILITY_KEYS,
  type Armor,
  type FEAT_CATEGORIES,
  type Recovery as RecoverySchema,
  type Size as SizeSchema,
  type SKILL_KEYS,
  type WEAPON_MASTERIES,
  type Weapon,
} from "../format/schema.ts";
import type { PactSlots } from "./spell-slots.ts";
import type { ClassSpellcasting, SpellMarks, SpellNumbers } from "./spellcasting.ts";

// The words that the content format also uses come from its schema, so that the two cannot differ.

export const ABILITIES = ABILITY_KEYS;
export type Ability = (typeof ABILITIES)[number];
/** The sizes of a creature (SRD 5.2.1 p176). */
export type Size = z.infer<typeof SizeSchema>;

export type AbilityScores = Readonly<Record<Ability, number>>;

/** Each skill and its ability (SRD 5.2.1 p9). */
export const SKILLS = {
  acrobatics: "dex",
  "animal-handling": "wis",
  arcana: "int",
  athletics: "str",
  deception: "cha",
  history: "int",
  insight: "wis",
  intimidation: "cha",
  investigation: "int",
  medicine: "wis",
  nature: "int",
  perception: "wis",
  performance: "cha",
  persuasion: "cha",
  religion: "int",
  "sleight-of-hand": "dex",
  stealth: "dex",
  survival: "wis",
} as const satisfies Record<(typeof SKILL_KEYS)[number], Ability>;
export type Skill = keyof typeof SKILLS;

/** An increase to one ability score. It cannot raise the score above `max`. */
export interface AbilityIncrease {
  ability: Ability;
  amount: number;
  max: number;
  source: string;
}

/** A floor on one ability score from an item or feature such as Gauntlets of Ogre Power. */
export interface AbilityMinimum {
  ability: Ability;
  minimum: number;
  source: string;
}

/** A boost added to matching ability minimums, such as Hammer of Thunderbolts with a Belt of Giant Strength. */
export interface AbilityMinimumBoost {
  ability: Ability;
  amount: number;
  max: number;
  sources: readonly string[];
  source: string;
}

/** A modification to Unarmed Strike from an item or feature such as Demon Armor. */
export interface UnarmedStrikeModifier {
  die?: number;
  damageType?: string;
  attackBonus?: number;
  damageBonus?: number;
  source: string;
}

/** The movement speeds of a character. */
export const SPEED_KINDS = ["walk", "climb", "swim", "fly", "burrow"] as const;
export type SpeedKind = (typeof SPEED_KINDS)[number];
export type SpecialSpeedKind = Exclude<SpeedKind, "walk">;

export type FeatCategory = (typeof FEAT_CATEGORIES)[number];

export interface FeatTaken {
  key: string;
  name: string;
  category: FeatCategory;
}

/** An Eldritch Invocation that the character knows (SRD 5.2.1 p71 to p74). */
export interface InvocationTaken {
  /** The reference of the invocation record, for example `srd52:agonizing-blast`. */
  key: string;
  name: string;
  /** The reference of the chosen Warlock cantrip, when the invocation binds to a cantrip. */
  cantrip?: string;
  /** The reference of the chosen feat, when a repeatable invocation grants a feat choice. */
  feat?: string;
}

/** What a rest restores: a number of uses, or all of them (the `recover` of the content format). */
export type Recovery = z.infer<typeof RecoverySchema>;

/**
 * The uses of a feature and how they come back. A 2024 feature can have two
 * rules: Second Wind regains one use on a Short Rest and all on a Long Rest.
 */
export interface Uses {
  amount: number;
  recover: readonly Recovery[];
}

export interface Feature {
  key: string;
  name: string;
  summary: string;
  /** The key of the class, species, background or feat that grants it. */
  source: string;
  /** The class level that grants it, for a class feature. */
  level?: number;
  uses?: Uses;
}

/**
 * A way to calculate the base Armor Class without armor: `base` plus the
 * modifiers of `abilities`. Unarmored Defense is one (SRD 5.2.1 p28).
 */
export interface ArmorClassFormula {
  key: string;
  name: string;
  base: number;
  abilities: readonly Ability[];
  /** False when the formula does not apply with a Shield, as for the Monk (SRD 5.2.1 p50). */
  shield: boolean;
}

/** The base calculation of every character: 10 plus the Dexterity modifier (SRD 5.2.1 p177). */
export const UNARMORED: ArmorClassFormula = { key: "unarmored", name: "Unarmored: 10 + Dexterity modifier", base: 10, abilities: ["dex"], shield: true };

/** The key of `armorClassFormula` when the character wears armor. */
export const WORN_ARMOR = "armor";

export function formulaValue(formula: ArmorClassFormula, modifiers: AbilityScores): number {
  return formula.abilities.reduce((sum, ability) => sum + modifiers[ability], formula.base);
}

/** The modifier that gives `baseArmorClass` when `formula` is the base calculation in use. */
export function formulaModifier(formula: ArmorClassFormula): Modifier<Built2024> {
  return m.add("baseArmorClass", (q) => formulaValue(formula, q("abilityModifiers")), {
    deps: ["abilityModifiers", "armorClassFormula"],
    when: (q) => q("armorClassFormula") === formula.key,
    name: formula.name,
  });
}

/**
 * A spell that a trait gives, always prepared, with the ability of its
 * casts, the save DC and attack bonus of that ability, and the marks of its
 * record. It does not count against the prepared count of a class. The
 * spells of the classes are in `spellcasting`.
 */
export interface GrantedSpell extends SpellMarks, SpellNumbers {
  /** The spell reference, for example `srd52:misty-step`. */
  spell: string;
  /** The reference of the record that gives it. */
  source: string;
  /** The class whose spell list the spell came from, when the record lets the player choose a list (Magic Initiate). */
  list?: string;
  ability: Ability;
  /** True when the trait lets the character cast the spell at will without a spell slot, as with Spell Mastery (SRD 5.2.1 p79). */
  atWill?: true;
  /** The casts without a spell slot, when the trait gives some. */
  uses?: Uses;
}

/**
 * A feature that gives back spell slots once per Long Rest, when the
 * character finishes a Short Rest: a combined level of up to half the class
 * level, rounded up, and no slot of level 6 or higher (SRD 5.2.1 p46, p78).
 */
export interface SlotRecoveryFeature {
  /** The key of the feature, for example `srd52:wizard/arcane-recovery`. */
  featureId: string;
  /** The reference of the class whose level sets the limit. */
  classKey: string;
}

/**
 * The Beast Shapes row of Wild Shape at the class level (SRD 5.2.1 p42):
 * how many Beast forms the character knows, the highest Challenge Rating of
 * a form, whether a form can have a Fly Speed, and the known Beast form
 * references (ORC-236).
 */
export interface WildShape {
  knownForms: number;
  maxChallengeRating: number;
  flySpeed: boolean;
  /** Monster record references of the chosen Beast forms, for example `srd52-monsters:wolf`. */
  forms: readonly string[];
}

/** An attack that forces a saving throw, such as Breath Weapon (SRD 5.2.1 p84). */
export interface SavingThrowAttack {
  key: string;
  name: string;
  source: string;
  save: Ability;
  dc: number;
  /** For example "2d10". */
  damage: string;
  /** A damage type reference, for example `srd52:fire`. */
  damageType: string;
}

/** A row of the armor table, for the armor that the character wears (SRD 5.2.1 p92). `key` is the reference of the record. */
export type ArmorStats = z.infer<typeof Armor> & { key: string; name: string };

/**
 * A row of the weapons table, for a weapon that the character uses (SRD
 * 5.2.1 p90 to p91). `key` is the reference of the record, and `damageType`
 * is the reference of the damage type record.
 */
export type WeaponStats = z.infer<typeof Weapon> & {
  key: string;
  name: string;
  damageType: string;
  /** The reference of the base weapon record, for a magic weapon built on an SRD or homebrew weapon. */
  baseWeapon?: string;
  /** Additional weapon references whose proficiency counts for this weapon, for example Shortsword for Sun Blade. */
  proficientWith?: readonly string[];
  attackBonus?: number;
  damageBonus?: number;
};

export type WeaponMastery = (typeof WEAPON_MASTERIES)[number];

/** An item that the character carries. `source` is the record whose starting equipment gave it. */
export interface InventoryItem {
  /** The reference of the equipment record. */
  item: string;
  quantity: number;
  source?: string;
}

/** The attack line of a weapon that the character uses (SRD 5.2.1 p90). */
export interface WeaponAttack {
  /** The reference of the weapon record, or `UNARMED_STRIKE`. */
  weapon: string;
  name: string;
  attackBonus: number;
  /** For example "2d6+3". */
  damage: string;
  /** The damage with two hands, for a Versatile weapon. */
  versatileDamage?: string;
  /** A damage type reference, for example `srd52:slashing`. */
  damageType: string;
  /** Property keys, for example "finesse". */
  properties: readonly string[];
  /** Feet: the normal range and the long range, for a Ranged or Thrown weapon. */
  range?: readonly [number, number];
  /** The mastery property, when the character has the mastery of the weapon. */
  mastery: WeaponMastery | null;
  /** True for a Heavy weapon without Strength 13 (Melee) or Dexterity 13 (Ranged): Disadvantage on the attack rolls (SRD 5.2.1 p89). */
  disadvantage: boolean;
}

/** The built 2024 character: every value that `evaluate` computes from the choices. */
export interface Built2024 {
  name: string;
  species: string | null;
  /** The key of the lineage, legacy or ancestry chosen in the species, for example "drow". */
  lineage: string | null;
  creatureType: string;
  size: Size;
  /** Feet. */
  speed: number;
  /** Special movement speeds in feet, for example `{ swim: 40, climb: 30 }`. */
  speeds: Readonly<Partial<Record<SpecialSpeedKind, number>>>;
  /** Feet, 0 without Darkvision. */
  darkvision: number;
  background: string | null;

  baseAbilities: AbilityScores;
  abilityIncreases: readonly AbilityIncrease[];
  abilityMinimums: readonly AbilityMinimum[];
  abilityMinimumBoosts: readonly AbilityMinimumBoost[];
  abilities: AbilityScores;
  abilityModifiers: AbilityScores;

  /** Class keys, the first class first. */
  classes: readonly string[];
  classLevels: Readonly<Record<string, number>>;
  /** Class key to subclass key. */
  subclasses: Readonly<Record<string, string>>;
  /** Class key to the size of its Hit Point Die. */
  hitDice: Readonly<Record<string, number>>;
  /**
   * Class key to the class columns of the table row at its class level, for
   * example `{ "rage-damage-bonus": 2 }` or `{ "sneak-attack": "1d6" }`.
   */
  classColumns: Readonly<Record<string, Readonly<Record<string, number | string>>>>;
  totalLevel: number;
  proficiencyBonus: number;

  /**
   * The Hit Points of each level without the Constitution modifier: the
   * full die at level 1 of the first class, then the fixed or rolled number.
   */
  hitPointsPerLevel: readonly number[];
  /** The number of Hit Point Dice of each size, for example `{ d10: 3 }`. */
  hitPointDice: Readonly<Record<string, number>>;
  maxHitPoints: number;

  savingThrowProficiencies: readonly Ability[];
  saveBonuses: AbilityScores;
  skillProficiencies: readonly Skill[];
  /** The skills with Expertise. Expertise counts only with the proficiency. */
  expertise: readonly Skill[];
  skillBonuses: Readonly<Record<Skill, number>>;
  passivePerception: number;
  toolProficiencies: readonly string[];
  /** Weapon categories: "simple" and "martial". */
  weaponProficiencies: readonly string[];
  /** Armor categories: "light", "medium", "heavy" and "shield". */
  armorTraining: readonly string[];
  /** Language references, for example `srd52:common`. */
  languages: readonly string[];
  /** Damage type references, for example `srd52:fire`. */
  resistances: readonly string[];
  /** Condition references, for example `srd52:poisoned`. */
  conditionImmunities: readonly string[];

  /** Sizes above the character's size for the carrying capacity: 1 for Powerful Build (SRD 5.2.1 p86). */
  carryingSizeBonus: number;
  /** Pounds. */
  carryingCapacity: number;
  /** Pounds. */
  dragLiftPush: number;

  feats: readonly FeatTaken[];
  features: readonly Feature[];
  spells: readonly GrantedSpell[];
  /** The spellcasting ability that the player chose for the spells of a record, by a key of that record. */
  spellcastingAbilities: Readonly<Record<string, Ability>>;
  /** One entry for each caster class, in the order of the classes: the save DC, the counts, the cantrips and the prepared spells (ORC-229). */
  spellcasting: readonly ClassSpellcasting[];
  /** The shared spell slots of spell levels 1 to 9. The Pact Magic slots are not in them. */
  spellSlots: readonly number[];
  /** The Pact Magic slots, or null without Pact Magic. */
  pactSlots: PactSlots | null;
  /** Flat bonus added to spell attack rolls across all casters and granted spells. */
  spellAttackBonus: number;
  /** Flat bonus added to spell save DCs across all casters and granted spells. */
  spellSaveDcBonus: number;
  /**
   * True when a rule blocks spellcasting, such as wearing armor without
   * training (SRD 5.2.1 p92, p104). The character keeps the spells, save DC,
   * and attack bonus.
   */
  spellcastingBlocked: boolean;
  /** The features that give back spell slots at a Short Rest: Arcane Recovery and Natural Recovery. */
  shortRestRecoveries: readonly SlotRecoveryFeature[];
  /** The Beast Shapes row of Wild Shape, or null without Wild Shape. */
  wildShape: WildShape | null;
  /** The references of the Metamagic options that the character knows (SRD 5.2.1 p66). */
  metamagic: readonly string[];
  /** The Eldritch Invocations that the character knows (SRD 5.2.1 p71 to p74). */
  invocations: readonly InvocationTaken[];

  /** The reference of the worn armor. */
  wornArmor: string | null;
  /** The armor table row of the worn armor. */
  wornArmorStats: ArmorStats | null;
  /** The category of the worn armor, for a rule such as "while you aren't wearing Heavy armor" (SRD 5.2.1 p29). */
  wornArmorCategory: ArmorStats["category"] | null;
  /** True when the worn armor gives Disadvantage on Dexterity (Stealth) checks (SRD 5.2.1 p92). */
  stealthDisadvantage: boolean;
  /** True when Heavy Armor Strength requirements do not reduce walking speed, for example Mithral Armor or Boots of Striding and Springing. */
  ignoreArmorStrengthPenalty: boolean;
  shield: boolean;
  /**
   * True when the character wears Light, Medium or Heavy armor without
   * training: Disadvantage on D20 Tests with Strength or Dexterity, and no
   * spellcasting (SRD 5.2.1 p92, p104). Sets `spellcastingBlocked`, while
   * `spellcasting` and `spells` keep the spells, save DC, and attack bonus.
   */
  armorWithoutTraining: boolean;
  /** The unarmored formulas that features give, beside `UNARMORED`. */
  armorClassFormulas: readonly ArmorClassFormula[];
  /** The key of the base calculation in use: `WORN_ARMOR`, or the key of the best unarmored formula that applies. */
  armorClassFormula: string;
  /**
   * The value of the base calculation in use. Its contribution names the
   * armor or the formula. The contributions of `armorClass` are the parts
   * after it, so the parts of the Armor Class are the two lists together.
   */
  baseArmorClass: number;
  /** The best formula without armor and without a shield. */
  unarmoredArmorClass: number;
  /** The base calculation, then the Shield and the other bonuses. */
  armorClass: number;
  initiative: number;

  /** The references of the weapons whose mastery properties the character can use. */
  weaponMasteries: readonly string[];
  /** The weapons that the character uses. */
  weapons: readonly WeaponStats[];
  /** Flat damage bonuses keyed by weapon reference, for example Bracers of Archery for Longbow and Shortbow. */
  weaponDamageBonuses: Readonly<Record<string, number>>;
  /** Added to attack rolls with Ranged weapons. */
  rangedAttackBonus: number;
  attacksPerAction: number;
  /**
   * The die of Martial Arts, for example 6 for 1d6, or 0 without Martial
   * Arts (SRD 5.2.1 p50). Without armor and a Shield, the Monk weapons and
   * the Unarmed Strike use it: see `weaponAttacks`.
   */
  martialArtsDie: number;
  /** Modifications to Unarmed Strike from items or features such as Demon Armor. */
  unarmedStrikes: readonly UnarmedStrikeModifier[];
  /** The lowest d20 roll that is a Critical Hit. */
  criticalHitMinimum: number;
  weaponAttacks: readonly WeaponAttack[];
  savingThrowAttacks: readonly SavingThrowAttack[];

  /** The items that the character carries. */
  inventory: readonly InventoryItem[];
  /** References of the magic items that the character possesses. */
  magicItems: readonly string[];
  /** References of the magic items to which the character is attuned. */
  attunedItems: readonly string[];
  /** Gold pieces. */
  gold: number;
  /** The tools that the player chose in the typed tool field of a record, by the reference of the record. Starting equipment reads them. */
  chosenTools: Readonly<Record<string, readonly string[]>>;
}

/** The modifier constructors for the built 2024 character. */
export const m = modifiersFor<Built2024>();

/**
 * The `order` of an `add` to a value that a `set` can change, for example
 * the Speed of a species: after the modifiers of the same value that have
 * no order, so that the `set` does not hide the `add`.
 */
export const ADD_ORDER = 1;

export function abilityModifier(score: number): number {
  return Math.floor((score - 10) / 2);
}

/** The key of a feature, a formula or an attack of a source: the key of the source, then the key of the name. */
export function traitKey(source: string, name: string): string {
  return `${source}/${nameToKey(name)}`;
}

/** A value for each ability. */
export function forEachAbility(value: (ability: Ability) => number): AbilityScores {
  return Object.fromEntries(ABILITIES.map((ability) => [ability, value(ability)])) as AbilityScores;
}

function signed(bonus: number): string {
  return bonus === 0 ? "" : bonus > 0 ? `+${bonus}` : `${bonus}`;
}

/** Whether the character has proficiency with a weapon: by its category, or by the weapon itself, as the Rogue has with the Rapier. */
export function isProficient(weapon: Pick<WeaponStats, "key" | "category" | "baseWeapon" | "proficientWith">, proficiencies: readonly string[]): boolean {
  return (
    proficiencies.includes(weapon.category) ||
    proficiencies.includes(weapon.key) ||
    proficiencies.includes(parseReference(weapon.key).key) ||
    (weapon.baseWeapon !== undefined && (proficiencies.includes(weapon.baseWeapon) || proficiencies.includes(parseReference(weapon.baseWeapon).key))) ||
    (weapon.proficientWith?.some((ref) => proficiencies.includes(ref) || proficiencies.includes(parseReference(ref).key)) ?? false)
  );
}

function dice({ count, die }: { count: number; die: number }): string {
  return die === 1 ? `${count}` : `${count}d${die}`;
}

/** The `weapon` of the Unarmed Strike line of Martial Arts. It is not a reference, because no record has it. */
export const UNARMED_STRIKE = "unarmed-strike";

/** A Monk weapon: a Simple Melee weapon, or a Martial Melee weapon that has the Light property (SRD 5.2.1 p50). */
export function isMonkWeapon(weapon: Pick<WeaponStats, "category" | "ranged" | "properties">): boolean {
  return !weapon.ranged && (weapon.category === "simple" || weapon.properties.includes("light"));
}

/** The score that a Heavy weapon needs: Strength for a Melee weapon, Dexterity for a Ranged weapon (SRD 5.2.1 p89). */
const HEAVY_MINIMUM = 13;

/**
 * The attack line of a weapon (SRD 5.2.1 p89, p90, p177). A Finesse weapon
 * uses the better of Strength and Dexterity, a Ranged weapon Dexterity,
 * and any other weapon Strength. The Dart is Ranged and Finesse, so Finesse
 * comes first. The ability modifier adds to the attack roll and to the
 * damage, and the Proficiency Bonus adds to the attack roll only.
 */
export function weaponAttack(
  weapon: WeaponStats,
  scores: AbilityScores,
  proficiency: number,
  { rangedBonus, mastery, martialArtsDie = 0 }: { rangedBonus: number; mastery: boolean; martialArtsDie?: number },
): WeaponAttack {
  const str = abilityModifier(scores.str);
  const dex = abilityModifier(scores.dex);
  // Martial Arts (p50): a Monk weapon can use Dexterity, and the Martial Arts die in place of a smaller die.
  const martialArts = martialArtsDie > 0 && isMonkWeapon(weapon);
  const ability = weapon.properties.includes("finesse") || martialArts ? Math.max(str, dex) : weapon.ranged ? dex : str;
  const damageDie = (roll: { count: number; die: number }) =>
    martialArts && roll.count === 1 && martialArtsDie > roll.die ? { count: 1, die: martialArtsDie } : roll;
  const heavyScore = weapon.ranged ? scores.dex : scores.str;
  const damageModifier = ability + (weapon.damageBonus ?? 0);
  return {
    weapon: weapon.key,
    name: weapon.name,
    attackBonus: ability + proficiency + (weapon.ranged ? rangedBonus : 0) + (weapon.attackBonus ?? 0),
    damage: `${dice(damageDie(weapon.damage))}${signed(damageModifier)}`,
    ...(weapon.versatile ? { versatileDamage: `${dice(damageDie(weapon.versatile))}${signed(damageModifier)}` } : {}),
    damageType: weapon.damageType,
    properties: weapon.properties,
    ...(weapon.range ? { range: weapon.range } : {}),
    mastery: mastery ? weapon.mastery : null,
    disadvantage: weapon.properties.includes("heavy") && heavyScore < HEAVY_MINIMUM,
  };
}

/**
 * The Unarmed Strike attack line (SRD 5.2.1 p50, p190): uses Strength, or the
 * better of Strength and Dexterity when `useDex` is true (Martial Arts), plus
 * the Proficiency Bonus and any item bonuses.
 */
export function unarmedStrike(
  scores: AbilityScores,
  proficiency: number,
  die: number,
  {
    damageType = "srd52:bludgeoning",
    attackBonus = 0,
    damageBonus = 0,
    useDex = true,
  }: { damageType?: string; attackBonus?: number; damageBonus?: number; useDex?: boolean } = {},
): WeaponAttack {
  const str = abilityModifier(scores.str);
  const ability = useDex ? Math.max(str, abilityModifier(scores.dex)) : str;
  return {
    weapon: UNARMED_STRIKE,
    name: "Unarmed Strike",
    attackBonus: ability + proficiency + attackBonus,
    damage: `${dice({ count: 1, die })}${signed(ability + damageBonus)}`,
    damageType,
    properties: [],
    mastery: null,
    disadvantage: false,
  };
}
