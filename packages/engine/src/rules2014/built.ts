// Built 2014 (SRD 5.1) character sheet and entity types
// (docs/design/2014-engine.md, section "The facade and Built2014").

import type { StrictEntity } from "../core/entity.ts";
import { type GrantSource, modifiersFor } from "../core/modifiers.ts";
import type {
  FeatureCost2014,
  ItemRecharge,
  LimitedConditionImmunity2014,
  ResourceUnit2014,
  RestRule2014,
  ShortRestRecoveryKind2014,
  SpeedBonusCondition2014,
} from "../format/srd51-schema.ts";
import type {
  Ability2014,
  AbilityScores2014,
  ArmorClassFormula2014,
  Coins,
  HitPointsMethod2014,
  Size2014,
  Skill2014,
  SpecialSpeedKind2014,
} from "./constants.ts";
import type { FormValues2014 } from "./form.ts";
import type { InventoryItem2014, ItemEntityValues2014, ItemUsesEntry2014 } from "./item-types.ts";
import type { PendingFeature2014, PendingPickFact2014, PendingResource2014, PendingResourceOption2014, SlotCostTag2014 } from "./resources.ts";
import type { PactSlots2014, SpellProgression2014 } from "./spell-slots.ts";

export * from "./constants.ts";
export * from "./item-types.ts";
export type { FeatureCost2014, PactSlots2014, ResourceUnit2014, RestRule2014, ShortRestRecoveryKind2014, SpeedBonusCondition2014, SpellProgression2014 };

/** The texts and the numbers that the player writes on the sheet. No rule reads them. */
export interface CharacterDetails2014 {
  playerName?: string;
  xps?: number;
  age?: string;
  sex?: string;
  height?: string;
  weight?: string;
  hair?: string;
  eyes?: string;
  skin?: string;
  personalityTrait1?: string;
  personalityTrait2?: string;
  ideals?: string;
  bonds?: string;
  flaws?: string;
  description?: string;
  notes?: string;
  imageUrl?: string;
  factionName?: string;
  factionImageUrl?: string;
}

/** Free values stored on a plain JSON 2014 character entity. */
export interface EntityValues2014 extends ItemEntityValues2014 {
  name?: string;
  hitPointsMethod?: HitPointsMethod2014;
  /** Direct prepared spell keys per class (ORC-120). */
  preparedSpells?: Readonly<Record<string, readonly string[]>>;
  details?: CharacterDetails2014;
  /** The values of an imported character that the engine does not know, by their stored key without "~:". */
  other?: Readonly<Record<string, unknown>>;
}

/** Stored 2014 character entity: plain typed JSON with no Transit tags. */
export type Entity2014 = StrictEntity<EntityValues2014>;

/** Ability score increase with provenance. */
export interface AbilityIncrease2014 {
  ability: Ability2014;
  amount: number;
  max: number;
  source: string;
  grant?: GrantSource;
}

/** The kinds of value that a Custom Origin slot holds. */
export type OriginSlotKind2014 = "ability" | "language" | "skill" | "tool" | "weapon";

/** One Custom Origin pick: the race's value `from` that the character does not have, and `to` in its place. */
export interface OriginSwap2014 {
  /** The path of the slot's selection, joined with "/". */
  slot: string;
  kind: OriginSlotKind2014;
  from: string;
  /** Not the kind of the slot when a weapon became a tool. */
  toKind: OriginSlotKind2014;
  to: string;
  /** The increase of an ability slot. */
  amount?: number;
}

/** Ability score minimum floor (for example Gauntlets of Ogre Power). */
export interface AbilityMinimum2014 {
  ability: Ability2014;
  minimum: number;
  source: string;
}

/** Boost applied on top of matching ability minimums. */
export interface AbilityMinimumBoost2014 {
  ability: Ability2014;
  amount: number;
  max: number;
  sources: readonly string[];
  source: string;
}

/** Raw per-level HP roll/average input before applying CON modifier. */
export interface HitPointRoll2014 {
  classKey: string;
  level: number;
  die: number;
  base: number;
}

/** Evaluated per-level HP record including CON modifier and minimum-1 floor. */
export interface HitPointsLevel2014 {
  classKey: string;
  level: number;
  die: number;
  base: number;
  conModifier: number;
  total: number;
}

/** One candidate AC option computed for the character. */
export interface ArmorClassOption2014 {
  key: string;
  name: string;
  armor: string | null;
  shield: string | null;
  ac: number;
}

/** Armor or shield statistics carried or worn by the character. */
export interface ArmorStats2014 {
  key: string;
  name: string;
  category: "light" | "medium" | "heavy" | "shield";
  baseAc: number;
  dexLimit: number | null;
  strength?: number;
  stealthDisadvantage?: boolean;
  magicalAcBonus?: number;
  /** false: a magic armor or shield that is not in use, because its stored flag is off or it needs attunement and is not attuned. It is an AC option, and never worn. */
  equipped?: false;
}

/** Non-armor AC bonus (for example Ring of Protection, Defense Fighting Style, Bracers of Defense). */
export interface AcBonusEntry2014 {
  value: number;
  unarmoredOnly?: boolean;
  armoredOnly?: boolean;
  source: string;
}

/** Weapon statistics carried or wielded by the character. */
export interface WeaponStats2014 {
  key: string;
  name: string;
  category: "simple" | "martial" | "ammunition";
  melee: boolean;
  ranged: boolean;
  damage?: { count: number; die: number; type: string };
  versatile?: { count: number; die: number };
  properties: readonly string[];
  range?: readonly [number, number];
  thrownRange?: readonly [number, number];
  subtype?: string;
  baseWeapon?: string;
  magicalAttackBonus?: number;
  magicalDamageBonus?: number;
  magicalDamageType?: string;
  magicalFinesse?: boolean;
}

/** Unarmed attack granted by a magic item or feature (for example Demon Armor claws). */
export interface UnarmedAttackEntry2014 {
  name: string;
  attackBonus: number;
  damageBonus: number;
  damage: { count: number; die: number; type: string };
  source: string;
}

/** Computed weapon attack line for the 2014 character sheet. */
export interface WeaponAttack2014 {
  key: string;
  name: string;
  attackBonus: number;
  damage: string;
  damageDice: string;
  damageModifier: number;
  versatileDamage?: string;
  versatileDice?: string;
  offHandDamage?: string;
  offHandDamageModifier?: number;
  damageType: string;
  properties: readonly string[];
  range?: readonly [number, number];
  proficient: boolean;
  magicBonus: number;
}

/** Structured cantrip attack row computed from SRD 5.1/pack `attack` metadata (ORC-540). */
export interface CantripAttack2014 {
  key: string;
  name: string;
  source: string;
  attackType?: "melee" | "ranged";
  attackBonus?: number;
  save?: Ability2014;
  saveDc?: number;
  damage: string;
  damageDice: string;
  damageModifier: number;
  damageType: string;
  beams?: number;
}

/** Feature-granted damage bonus for cantrips (for example Agonizing Blast). */
export interface CantripDamageBonus2014 {
  /** Specific cantrip key, or omitted to apply to all cantrips. */
  spell?: string;
  /** Ability modifier added to damage (for example `"cha"` for Agonizing Blast). */
  ability?: Ability2014;
  /** Flat damage bonus added to damage. */
  flat?: number;
  source: string;
}

/** Supported area shapes for 2014 special attacks. */
export type SpecialAttackAreaShape2014 = "cone" | "line" | "cube" | "sphere" | "cylinder";

/** Area-of-effect geometry for an area special attack. */
export interface SpecialAttackAreaGeometry2014 {
  shape: SpecialAttackAreaShape2014;
  /** Length, radius, or side dimension in feet. */
  size: number;
  /** Width in feet (for example a 5-foot-wide line). */
  width?: number;
  /** Height in feet (for example a cylinder). */
  height?: number;
  /** Origin range in feet (0 or omitted for self). */
  range?: number;
}

interface SpecialAttackBase2014 {
  key: string;
  name: string;
  source: string;
  damage?: string;
  damageType?: string;
  save?: Ability2014;
  saveDc?: number;
  halfOnSave?: boolean;
  text?: string;
}

export interface MeleeSpecialAttack2014 extends SpecialAttackBase2014 {
  kind: "melee";
  attackBonus?: number;
  reach?: number;
}

export interface RangedSpecialAttack2014 extends SpecialAttackBase2014 {
  kind: "ranged";
  attackBonus?: number;
  range: readonly [number, number];
}

export interface AreaSpecialAttack2014 extends SpecialAttackBase2014 {
  kind: "area";
  area: SpecialAttackAreaGeometry2014;
}

/** Typed melee, ranged, or area special attack (for example Breath Weapon). */
export type SpecialAttack2014 = MeleeSpecialAttack2014 | RangedSpecialAttack2014 | AreaSpecialAttack2014;

/** Action-economy section of a feature on the 2014 sheet. */
export type FeatureSection2014 = "action" | "bonus-action" | "reaction" | "trait";

/** Evaluated uses attached to a feature. */
export interface FeatureUses2014 {
  amount: number | "unlimited";
  recharge: ItemRecharge;
}

/** One feature or trait on the 2014 character sheet. */
export interface Feature2014 {
  id: string;
  name: string;
  text: string;
  source: string;
  level?: number;
  pickGroup?: string;
  section: FeatureSection2014;
  uses?: FeatureUses2014;
  /** The values that the level, an ability or the proficiency bonus gives the feature, such as the dice of Sneak Attack. */
  facts?: readonly ResourceFactValue2014[];
  cost?: FeatureCost2014;
  resourceId?: string;
}

/** One evaluated fact on a class resource or a feature (for example Rage damage `+2`). */
export interface ResourceFactValue2014 {
  label: string;
  value: string;
}

/** Link between a class resource and a feature that spends from or modifies it. */
export interface ResourceOptionLink2014 {
  featureId: string;
  featureName: string;
  cost?: FeatureCost2014;
}

/** One class or pack resource pool (ORC-240). */
export interface Resource2014 {
  id: string;
  key: string;
  classKey: string;
  name: string;
  source: string;
  sources: readonly string[];
  memberIds: readonly string[];
  sharedKey?: string;
  max: number | "unlimited";
  recharge: ItemRecharge;
  unit: ResourceUnit2014;
  rest: readonly RestRule2014[];
  die?: number;
  facts: readonly ResourceFactValue2014[];
  options: readonly ResourceOptionLink2014[];
  replaces: readonly string[];
  text?: string;
  gained?: number;
}

/** Bonus hit points per level in a class (for example Draconic Resilience). */
export interface HpPerLevelBonus2014 {
  classKey: string;
  amount: number;
  source: string;
}

/** Conditional or unconditional walking speed bonus (for example Fast Movement, Unarmored Movement). */
export interface ConditionalSpeedBonus2014 {
  amount: number;
  condition: SpeedBonusCondition2014;
  source: string;
}

/** Ability-based bonus applied to all saving throws (for example Paladin Aura of Protection). */
export interface SaveBonusAbility2014 {
  ability: Ability2014;
  min: number;
  source: string;
}

/** A feature that gives back spell slots at a Short Rest: Arcane Recovery or Natural Recovery. */
export interface ShortRestRecovery2014 {
  kind: ShortRestRecoveryKind2014;
  /** The id of the feature whose use the recovery spends. */
  featureId: string;
  classKey: string;
  source: string;
}

/** How a 2014 spellcasting class acquires its spell list. */
export type KnownMode2014 = "schedule" | "all" | "acquire";

/** Structured casting-cost metadata for an Eldritch Invocation spell (replaces `INVOCATION_SPELLS`). */
export interface InvocationSpellCost2014 {
  featureId: string;
  featureName: string;
  usesPactSlot: boolean;
  uses?: FeatureUses2014;
}

/** Structured special spell entry on a class (invocations, Mystic Arcanum, always-prepared, ritual-only, at-will). */
export interface ClassSpellEntry2014 {
  spell: string;
  source: string;
  level?: number;
  alwaysPrepared?: boolean;
  ritualOnly?: boolean;
  atWill?: boolean;
  uses?: FeatureUses2014;
  invocationCost?: InvocationSpellCost2014;
  mysticArcanumLevel?: number;
  castNote?: string;
}

/** Class spellcasting summary for one 2014 caster class (ORC-540). */
export interface ClassSpellcasting2014 {
  classKey: string;
  ability: Ability2014;
  progression: SpellProgression2014;
  saveDc: number;
  attackBonus: number;
  knownMode: KnownMode2014;
  preparedFactor?: 1 | 2;
  preparedCount?: number;
  maxSpellLevel: number;
  cantrips: readonly string[];
  spells: readonly string[];
  spellbook?: readonly string[];
  prepared: readonly string[];
  alwaysPrepared: readonly string[];
  ritualOnly: readonly string[];
  atWill: readonly string[];
  specialSpells: readonly ClassSpellEntry2014[];
}

/** Racial or feat innate spell entry with computed save DC and attack bonus (ORC-540, ORC-494). */
export interface InnateSpell2014 {
  spell: string;
  source: string;
  ability: Ability2014;
  saveDc: number;
  attackBonus: number;
  castLevel?: number;
  atWill?: boolean;
  ritualOnly?: boolean;
  uses?: FeatureUses2014;
  castNote?: string;
}

/** Informational encumbrance status (ORC-528). */
export type EncumbranceStatus2014 = "normal" | "encumbered" | "heavily-encumbered" | "over-capacity";

/** Computed 2014 character sheet returned by `evaluate2014`. */
export interface Built2014 {
  // Identity
  name: string;
  race: string | null;
  subrace: string | null;
  size: Size2014;
  creatureType: string;
  background: string | null;
  alignment: string | null;
  speed: number;
  speeds: Readonly<Partial<Record<SpecialSpeedKind2014, number>>>;
  darkvision: number;
  /** The Custom Origin picks of the race and subrace, in the order of the entity. */
  originSwaps: readonly OriginSwap2014[];

  // Abilities
  baseAbilities: AbilityScores2014;
  abilityIncreases: readonly AbilityIncrease2014[];
  abilityMinimums: readonly AbilityMinimum2014[];
  abilityMinimumBoosts: readonly AbilityMinimumBoost2014[];
  abilities: AbilityScores2014;
  abilityModifiers: AbilityScores2014;

  // Classes, HP, and Hit Dice
  classes: readonly string[];
  classLevels: Readonly<Record<string, number>>;
  subclasses: Readonly<Record<string, string>>;
  pactBoon: string | null;
  hitDice: Readonly<Record<string, number>>;
  totalLevel: number;
  proficiencyBonusModifier: number;
  proficiencyBonus: number;
  hitPointsMethod: HitPointsMethod2014;
  hitPointRolls: readonly HitPointRoll2014[];
  hitPointsPerLevel: readonly HitPointsLevel2014[];
  classHitPoints: Readonly<Record<string, number>>;
  maxHitPoints: number;
  hitPointDice: Readonly<Record<string, number>>;

  // Proficiencies and defenses
  savingThrowProficiencies: readonly Ability2014[];
  saveBonuses: AbilityScores2014;
  saveAdvantages: readonly { against: string; source: string }[];
  skillProficiencies: readonly Skill2014[];
  skillGrants: readonly Skill2014[];
  expertise: readonly Skill2014[];
  skillBonuses: Readonly<Record<Skill2014, number>>;
  passivePerception: number;
  passiveInvestigation: number;
  toolProficiencies: readonly string[];
  /** Each grant of a tool proficiency, also a second one of the same tool. */
  toolGrants: readonly string[];
  toolExpertise: readonly string[];
  /** The grants of "proficiency, or expertise when another source gives the proficiency", such as "skill:stealth". */
  proficiencyUpgrades: readonly string[];
  weaponProficiencies: readonly string[];
  armorProficiencies: readonly string[];
  languages: readonly string[];
  resistances: readonly string[];
  immunities: readonly string[];
  vulnerabilities: readonly string[];
  conditionImmunities: readonly string[];
  /** The immunities that count against some creatures only. They are not in `conditionImmunities`. */
  limitedConditionImmunities: readonly LimitedConditionImmunity2014[];

  // Armor Class and attacks
  wornArmor: string | null;
  wornArmorStats: ArmorStats2014 | null;
  shield: string | null;
  shieldStats: ArmorStats2014 | null;
  carriedArmors: readonly ArmorStats2014[];
  acBonuses: readonly AcBonusEntry2014[];
  armorClassFormulas: readonly ArmorClassFormula2014[];
  armorClassOptions: readonly ArmorClassOption2014[];
  armorClassFormula: string;
  baseArmorClass: number;
  armorClass: number;
  initiative: number;
  attacksPerAction: number;
  /** The lowest d20 roll of a weapon attack that is a critical hit: 20, or lower for a Champion. */
  criticalHitMinimum: number;
  twoWeaponFighting: boolean;
  /** Two-weapon fighting works with one-handed melee weapons that are not light. */
  dualWieldOneHanded: boolean;
  weapons: readonly WeaponStats2014[];
  weaponDamageBonuses: Readonly<Record<string, number>>;
  unarmedAttacks: readonly UnarmedAttackEntry2014[];
  weaponAttacks: readonly WeaponAttack2014[];
  cantripAttacks: readonly CantripAttack2014[];
  specialAttacks: readonly SpecialAttack2014[];

  // Features and resources
  features: readonly Feature2014[];
  resources: readonly Resource2014[];

  // Class mechanic accumulators (resolved by RULES_2014 / combat)
  pendingFeatures: readonly PendingFeature2014[];
  pendingPickFacts: readonly PendingPickFact2014[];
  pendingResources: readonly PendingResource2014[];
  pendingResourceOptions: readonly PendingResourceOption2014[];
  slotCostTags: readonly SlotCostTag2014[];
  hpPerLevelBonuses: readonly HpPerLevelBonus2014[];
  archeryBonus: number;
  duelingBonus: number;
  conditionalSpeedBonuses: readonly ConditionalSpeedBonus2014[];
  jackOfAllTrades: boolean;
  remarkableAthlete: boolean;
  allSaveBonusAbilities: readonly SaveBonusAbility2014[];
  martialArtsDie: number | null;
  sneakAttackDice: number;
  shortRestRecoveries: readonly ShortRestRecovery2014[];

  // Spellcasting
  /** Active class or innate spellcasting sources (input for item prerequisites). */
  spellcasterSources: readonly string[];
  spellcasting: readonly ClassSpellcasting2014[];
  innateSpells: readonly InnateSpell2014[];
  preparedSpells: Readonly<Record<string, readonly string[]>>;
  cantripDamageBonuses: readonly CantripDamageBonus2014[];
  spellSlots: readonly number[];
  pactSlots: PactSlots2014 | null;
  spellAttackBonus: number;
  spellSaveDcBonus: number;

  // Equipment, weight, and magic items
  inventory: readonly InventoryItem2014[];
  /** The keys of the magic items in use. An unequipped one is only in `inventory`. */
  magicItems: readonly string[];
  /** The keys of all attuned magic items: also more than `MAX_ATTUNED_ITEMS_2014`, which the app marks. */
  attunedItems: readonly string[];
  itemUses: readonly ItemUsesEntry2014[];
  coins: Coins;
  totalGoldValue: number;
  totalWeight: number;
  carryingSizeOverride: Size2014 | null;
  variantEncumbrance: boolean;
  carryingCapacity: number;
  encumbranceStatus: EncumbranceStatus2014;

  /** Only for a character in the form of a creature (form.ts). */
  form?: FormValues2014;
}

/** Modifier constructors typed for `Built2014`. */
export const m2014 = modifiersFor<Built2014>();

/** Standard modifier order for additive adjustments applied after `set` modifiers. */
export const ADD_ORDER_2014 = 1;
