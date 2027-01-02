// The app-owned character sheet (ORC-48, rules option E). Components render
// a Sheet and never read the engine's built character; toSheet is the
// adapter from the 2014 engine, and sheet-2024.ts the one from the 2024
// engine. Numbers stay numbers and components format them; only the
// ready-to-print attack text is formatted here.

import { circleOf } from "../forms/circle.ts";
import type { InventoryItem } from "../items/inventory.ts";
import type { Unlimited } from "../resources/amount.ts";
import { type SheetResources, sheetResources } from "../resources/sheet-resources.ts";
import { srdCatalogs } from "./catalogs.ts";
import { type Character2014, characterOf, normalCharacter, type UnbuiltCharacter } from "./character-2014.ts";
import { type ConditionMenuEntry, type RollDisadvantage, speedAt, statusOf } from "./conditions.ts";
import { raceNames } from "./custom-origin.ts";
import type { ActiveCondition, CastWay, Content, DeathSaves, PrepareKind } from "./engine-2014.ts";
import type { FeatureCost, FeatureSource, SheetFeatureGroup, SheetFeatureType } from "./feature-identity.ts";
import { type HitDie, hitDiceOf } from "./hit-dice.ts";
import { armorRows, cantripRows, speedsOf, weaponRows } from "./sheet-combat.ts";
import { equipmentOf } from "./sheet-equipment.ts";
import { toFeatureSections, toSpecialAttacks } from "./sheet-features-2014.ts";
import type { SheetForm } from "./sheet-form.ts";
import { classNameOf, classRecordsOf, itemNameOf, languageNameOf, namedItem, originNameOf } from "./sheet-records.ts";
import { toSpellcasting } from "./sheet-spellcasting.ts";
import { characterStyle, type SheetStyle } from "./sheet-style.ts";
import { ABILITIES, blankToNull, byName, capitalized, keyToName } from "./sheet-text.ts";
import type { SlotGroup, SpentSlotGroups } from "./spells.ts";

export type Ability = "str" | "dex" | "con" | "int" | "wis" | "cha";

/** A content key with its display name. */
export interface Named {
  key: string;
  name: string;
}

export interface SheetClass extends Named {
  level: number;
  hitDie: number;
  subclass: string | null;
}

export interface SheetAbility {
  ability: Ability;
  score: number;
  modifier: number;
  save: number;
  saveProficient: boolean;
}

export interface SheetSkill extends Named {
  ability: Ability;
  bonus: number;
  proficient: boolean;
  expertise: boolean;
}

export interface ArmorClassOption {
  armor: Named | null;
  shield: Named | null;
  ac: number;
  /** The worn pair: the row has the tag "worn" (ORC-325). */
  worn: boolean;
  /** The row whose AC the Armor Class box shows: it has the dot and bold text (ORC-325). */
  shown: boolean;
}

export interface Speed {
  feet: number;
  /** null for the plain walking speed; "unarmored", "Hide armor", "swim", "fly" otherwise. */
  label: string | null;
}

/** The damage of an attack: the dice with the modifier, "2d6+3", and the name of the damage type, "Slashing" ("" for none). */
export interface AttackDamage {
  dice: string;
  type: string;
}

export interface WeaponAttack extends Named {
  attackBonus: number;
  damageModifier: number;
  offHandDamageModifier: number | null;
  proficient: boolean;
  /** 2014: only for a weapon with a damage die. */
  damage?: AttackDamage;
  /** 2014: the damage of a versatile weapon in two hands, such as "1d10+3". */
  versatileDamage?: string;
  /** 2014: the damage in the off hand of a weapon with an off-hand modifier, such as "1d6" (ORC-485). */
  offHandDamage?: string;
  /** 2024: the name of the mastery property when the character has the mastery of the weapon, such as "Graze". */
  mastery?: string;
}

/** A row of Attacks for a cantrip: the spell attack bonus, or the save and its DC, and the damage for the character level. */
export interface CantripAttack extends Named {
  /** The spell attack bonus of the source, for a cantrip with a spell attack roll; null for a save cantrip. */
  attackBonus: number | null;
  /** The save of the target and the spell save DC of the source, for a save cantrip; null for an attack roll. */
  save: { ability: Ability; dc: number } | null;
  /** The damage for the character level. */
  damage: AttackDamage | null;
  /** The number of beams, for a cantrip that makes more beams in place of more dice, such as Eldritch Blast. */
  beams: number | null;
}

/** A feature, action, or special attack, ready to print. */
export interface SheetFeature {
  /** The identity of the feature: the id of the 2014 engine, for example "class/fighter/second-wind"; 2024: featureId in sheet-2024.ts. */
  id: string;
  /** The Feature source. */
  source: FeatureSource;
  /** The level of the class that gives a class feature (features-and-traits.md, "The level of a feature"), or null. */
  level: number | null;
  /** Action, bonus action, reaction, or none. */
  type: SheetFeatureType;
  /** The pick group of a pick, or the resource group of an option (resources/resources.ts), or none. */
  group?: SheetFeatureGroup;
  /** What the feature spends, when it is an option with a cost (resources/sheet-resources.ts). */
  cost?: FeatureCost;
  /**
   * Set for a feature of a druid circle that gives forms of Wild Shape (forms/circle.ts): its cost button opens the popup
   * that picks a form, at this creature, and spends nothing. `uses` is the cost of the button when the feature has a cost
   * that the player chooses.
   */
  forms?: { creature?: string; uses: number };
  name: string;
  /** The text. 2014: Markdown, with the marks `[[type:key|text]]` of the content for a link. */
  text: string;
  /** 2014: the values of the character that the text names only as a rule, such as the dice of Sneak Attack. */
  facts?: readonly { label: string; value: string }[];
  /**
   * For a limited-use feature: how many uses and when they come back ("Short rest", "Dawn", "Once per turn"), or null for
   * no unit. The amount is 1 or more, or Unlimited (an app amount, ORC-476); with 0 or fewer uses a feature has no `uses`.
   */
  uses?: {
    amount: number | Unlimited;
    recharge: string | null;
    /**
     * The unit of the recharge, such as "long-rest", or null for none; "day" is a dawn. A rest reads it. The spent
     * count is under the id of the feature (spent.ts).
     */
    units: string | null;
    /** The name of what the uses are of: the feature. */
    name: string;
    /** The spent uses from the play state, from 0 to `amount`: a count above the amount reads as all spent. */
    spent: number;
    /** 2024: each rest that gives uses back and how many, when a rest gives back fewer than all or two rests apply. */
    recover?: { rest: string; amount: number | "all" }[];
  };
  /**
   * 2024: the category of the feat that gives the feature, such as "Origin feat". When the feature has another
   * name than the feat, the feat name comes first: "Grappler, General feat".
   */
  category?: string;
}

export interface SheetItem extends Named {
  quantity: number;
  equipped: boolean;
}

export interface Spellcaster {
  /** The class or race name, such as "Wizard" or "High Elf". */
  name: string;
  ability: Ability;
  saveDc: number;
  attackBonus: number;
  /** True for a class that prepares spells, such as a cleric or a wizard. */
  prepares: boolean;
  /** Spells it can prepare per day, or null when it does not prepare or the count is not known. */
  canPrepare: number | null;
}

/**
 * A known spell. A component shows the name from its spell record (see
 * spells.ts), and `name` for a spell with no record there.
 */
export interface KnownSpell extends Named {
  /** The class or race name it is known through. */
  source: string;
  ability: Ability;
  /**
   * How the spell takes part in preparing: "can-change" for a leveled spell of a class that prepares; "always" for one
   * that is always prepared, such as a domain spell, which is not in the prepared count; "known" for a leveled spell of
   * another source, such as a sorcerer or a race; and "cantrip".
   */
  prepareKind: PrepareKind;
  /** The ways to cast the spell now, also those with nothing left (castEligibility of the engine). The 2024 sheet has none: it has no casts. */
  ways: readonly CastWay[];
  /** Always prepared, or in the entity's prepared spells, for a class that prepares; never for a cantrip. */
  prepared: boolean;
  /**
   * How the spell can be cast, such as "at will", "ritual only" or "once per long rest"; null for a spell that is
   * cast with the slots of its class.
   */
  castNote: string | null;
  /** The uses of a spell with uses of its own, such as a Mystic Arcanum or the spell of a race. */
  uses?: SpellUses;
}

/** The uses of a spell. The id of the count is the one of the spell, or the one of the invocation that gives it (spent.ts). */
export interface SpellUses extends Omit<NonNullable<SheetFeature["uses"]>, "amount"> {
  id: string;
  amount: number;
}

/** The prepare count of one class that prepares: its prepared spells against its limit. */
export interface PrepareCount {
  /** The class name, for example "Cleric": the `source` of its spells. */
  className: string;
  /** The prepared spells of the class that count: not the always-prepared spells, and not the cantrips. */
  prepared: number;
  /** The spells that the class can prepare; null when the limit is not known. */
  limit: number | null;
  /** Under the limit, at it, over it, or "no-limit" for a class with no known limit, as some homebrew classes. */
  state: "under" | "at" | "over" | "no-limit";
  /** The number of spells to remove to come back to the limit: 0 unless the state is "over". */
  remove: number;
  /**
   * The picks left of the class (ORC-504): the spells to prepare, or minus the spells to remove; null when the limit is
   * not known. A class with fewer spells than its limit can prepare only those: a wizard with 1 spell in the spellbook
   * and a limit of 3 has 1. The heading mark of the builder and the step rail read this number.
   */
  left: number | null;
}

/** Sets the spent slots of a group to `spent`: the other slots of a spell level (ORC-282), or the pact slots (ORC-283). */
export type SpendSlots = (group: SlotGroup, spent: number) => void;

/** A known spell by its source and key, for example the spell that the user opens the Spells panel at. */
export type SpellRef = Pick<KnownSpell, "key" | "source">;

/** Prepares a spell of a class that prepares, or stops preparing it (ORC-287). The source of the spell is the class. */
export type PrepareSpell = (spell: SpellRef, prepared: boolean) => void;

/** Opens the Spells panel at a spell, or at the top of its list without one (ORC-285). */
export type OpenSpells = (spell?: SpellRef) => void;

export interface Spellcasting extends SpentSlotGroups {
  casters: Spellcaster[];
  /** Level 0 is cantrips. Spells sorted by key within a level; a component sorts them by the name it shows. */
  byLevel: { level: number; spells: KnownSpell[] }[];
  /** The prepare count of each class that prepares, in the order of the classes. Empty on the 2024 sheet, which cannot prepare. */
  prepareCounts: PrepareCount[];
  /** Class name to how it gets known spells; "all" when it knows its whole spell list, as a cleric. */
  knownModes: Record<string, string>;
  /** 2024: true when a rule blocks spellcasting, such as wearing armor without training (SRD 5.2.1 p92, p104). */
  blocked?: true;
}

export interface Sheet {
  name: string | null;
  /** The portrait's image URL. */
  portrait: string | null;
  playerName: string | null;
  factionName: string | null;
  /** The faction's image URL. */
  factionImage: string | null;
  race: string | null;
  subrace: string | null;
  background: string | null;
  alignment: string | null;
  classes: SheetClass[];
  totalLevel: number;
  /** The tape, the accent color and the sticker: what the player chose, else the default of the first class (ORC-646). */
  style: SheetStyle;
  xp: number | null;

  /** In the order str, dex, con, int, wis, cha. */
  abilities: SheetAbility[];
  proficiencyBonus: number;
  initiative: number;
  passivePerception: number;
  /** All 18 skills, sorted by name. */
  skills: SheetSkill[];

  /** The AC that the Armor Class box shows: the AC of the worn pair; with none, or no match, the best combination (ORC-557). */
  armorClass: number;
  armorClassOptions: ArmorClassOption[];
  /** The hit point maximum that shows: the engine value, halved from exhaustion level 4 (ORC-323). */
  maxHitPoints: number;
  /** The hit point maximum of the engine, before exhaustion. The hit point rules write null (full) only at it. */
  baseMaxHitPoints: number;
  /**
   * The current hit points that show: the lower of the stored value and the
   * maximum that shows (ORC-119). null is full hit points: the record has no
   * value.
   */
  currentHitPoints: number | null;
  /** The temporary hit points, 0 when there are none (play state). */
  tempHitPoints: number;
  /** The death save counts (play state). */
  deathSaves: DeathSaves;
  /** The exhaustion level, from 0 to 6 (play state). Its effects are in the speeds, the maximum and the death saves (ORC-323). */
  exhaustion: number;
  /** The spell key of the concentration mark, or null (play state). */
  concentration: string | null;
  /** True when the character has inspiration (play state). No rest changes it (ORC-324). */
  inspiration: boolean;
  /** The conditions that apply, in the order of the Add condition menu, then the automatic Unconscious of 0 hit points. */
  conditions: readonly ActiveCondition[];
  /** The entries of the Add condition menu. */
  conditionMenu: ConditionMenuEntry[];
  /** The causes of disadvantage on each kind of roll: the disadvantage marks (ORC-500). */
  disadvantage: RollDisadvantage;
  /**
   * The hit dice by die size, the largest die first, with the dice left
   * (play state). Two classes with the same die size share one entry.
   */
  hitDice: HitDie[];
  /** The speeds that show: a condition can set each to 0 (ORC-322), and exhaustion can halve them (ORC-323). */
  speeds: Speed[];
  /** The cause of a change of the speeds, for the caption under the speed, such as "Restrained"; null for none. */
  speedCause: string | null;
  darkvision: number;

  numberOfAttacks: number;
  /** The lowest d20 roll of a weapon attack that is a critical hit: 20, or lower for a Champion. */
  criticalHitMinimum: number;
  weaponAttacks: WeaponAttack[];
  /** The attack cantrips, by name. */
  cantripAttacks: CantripAttack[];
  specialAttacks: SheetFeature[];

  resistances: string[];
  immunities: string[];
  conditionImmunities: string[];
  vulnerabilities: string[];

  languages: string[];
  tools: (Named & { bonus: number; expertise: boolean })[];
  weaponProficiencies: string[];
  armorProficiencies: string[];

  /** null when the character knows no spells. */
  spellcasting: Spellcasting | null;

  /** Each list sorted by name, case-insensitive. */
  features: { actions: SheetFeature[]; bonusActions: SheetFeature[]; reactions: SheetFeature[]; traits: SheetFeature[] };
  /** The resources of a 2014 character, with their spent counts (ORC-469). A sheet without them has no resource. */
  resources?: SheetResources;
  /** 2014: the character of the engine. The rest dialogs read what a rest does to it (rest.ts). */
  character?: Character2014;
  /** 2014: the form of a creature that the character is in, on the sheet page (sheet-form.ts). The other pages show the normal values. */
  form?: SheetForm;
  /**
   * The items with a count, with options or with Consumable, by name: the item rows of "Features & traits" (ORC-562).
   * sheetWithItems (items/sheet-items.ts) adds them on the sheet page. A sheet without an Inventory has none.
   */
  items?: InventoryItem[];

  equipment: {
    weapons: SheetItem[];
    armor: SheetItem[];
    magicItems: SheetItem[];
    other: SheetItem[];
    treasure: SheetItem[];
  };

  /** Blank fields are null. */
  details: {
    personalityTraits: string[];
    ideals: string | null;
    bonds: string | null;
    flaws: string | null;
    description: string | null;
    age: string | null;
    sex: string | null;
    height: string | null;
    weight: string | null;
    hair: string | null;
    eyes: string | null;
    skin: string | null;
    notes: string | null;
  };
}

/** The classes of the character, in the order of the builder. */
const classesOf = (character: Character2014): SheetClass[] =>
  character.built.classes.map((key) => ({
    key,
    name: classNameOf(character, key),
    level: character.built.classLevels[key] ?? 0,
    hitDie: classRecordsOf(character, key).record?.hitDie ?? 0,
    subclass: subclassNameOf(character, key),
  }));

function subclassNameOf(character: Character2014, classKey: string): string | null {
  const key = character.built.subclasses[classKey];
  return key === undefined ? null : (classRecordsOf(character, classKey).subclass?.name ?? keyToName(key));
}

/** The parts of the sheet that a play action changes, with the effects of the exhaustion and the conditions. */
function playParts(character: Character2014) {
  const { built, play } = character;
  const status = statusOf(play, character);
  return {
    ...status,
    baseMaxHitPoints: built.maxHitPoints,
    currentHitPoints: play.currentHp >= status.maxHitPoints ? null : play.currentHp,
    tempHitPoints: play.tempHp,
    deathSaves: { ...play.deathSaves },
    inspiration: play.inspiration,
    hitDice: hitDiceOf(play, character),
  };
}

function detailsOf({ entity }: Character2014): Pick<Sheet, "portrait" | "playerName" | "factionName" | "factionImage" | "xp" | "details"> {
  const details = entity.values?.details ?? {};
  return {
    portrait: blankToNull(details.imageUrl),
    playerName: blankToNull(details.playerName),
    factionName: blankToNull(details.factionName),
    factionImage: blankToNull(details.factionImageUrl),
    xp: details.xps ?? null,
    details: {
      personalityTraits: [blankToNull(details.personalityTrait1), blankToNull(details.personalityTrait2)].filter((trait) => trait !== null),
      ideals: blankToNull(details.ideals),
      bonds: blankToNull(details.bonds),
      flaws: blankToNull(details.flaws),
      description: blankToNull(details.description),
      age: blankToNull(details.age),
      sex: blankToNull(details.sex),
      height: blankToNull(details.height),
      weight: blankToNull(details.weight),
      hair: blankToNull(details.hair),
      eyes: blankToNull(details.eyes),
      skin: blankToNull(details.skin),
      notes: blankToNull(details.notes),
    },
  };
}

const ALL_WEAPONS: readonly string[] = ["simple", "martial"];

/** The name of a damage type or of a condition. A stat block can have a text with a condition in place of a key, and it stays as printed. */
const defenseName = (value: string) => (value.includes(" ") ? capitalized(value) : keyToName(value));

/** The defenses of the character, or of its form. */
export const defensesOf = ({ built }: Pick<Character2014, "built">) => ({
  resistances: built.resistances.map(defenseName),
  immunities: built.immunities.map(defenseName),
  conditionImmunities: [
    ...built.limitedConditionImmunities.map(({ condition, against }) => `${keyToName(condition)} (by ${against})`),
    ...built.conditionImmunities.map(defenseName),
  ],
  vulnerabilities: built.vulnerabilities.map(defenseName),
});

/** The scores and the bonuses of the character, or of its form. */
export function numbersOf({ built }: Pick<Character2014, "built">) {
  const skills = {
    bonuses: built.skillBonuses as Readonly<Record<string, number>>,
    proficient: new Set<string>(built.skillProficiencies),
    expertise: new Set<string>(built.expertise),
  };
  return {
    abilities: ABILITIES.map((ability) => ({
      ability,
      score: built.abilities[ability],
      modifier: built.abilityModifiers[ability],
      save: built.saveBonuses[ability],
      saveProficient: built.savingThrowProficiencies.includes(ability),
    })),
    proficiencyBonus: built.proficiencyBonus,
    initiative: built.initiative,
    passivePerception: built.passivePerception,
    skills: srdCatalogs().skills.map(({ key, name, ability }) => ({
      key,
      name,
      ability,
      bonus: skills.bonuses[key] ?? 0,
      proficient: skills.proficient.has(key),
      expertise: skills.expertise.has(key),
    })),
  };
}

/** The proficiencies, with the names of their records. */
function proficienciesOf(character: Character2014) {
  const { built } = character;
  const expertise = new Set(built.toolExpertise);
  // With the simple and the martial weapons, a proficiency with one weapon says nothing more.
  const weapons = ALL_WEAPONS.every((group) => built.weaponProficiencies.includes(group)) ? ALL_WEAPONS : built.weaponProficiencies.toSorted();
  return {
    languages: built.languages.map((key) => languageNameOf(character, key)).sort(),
    tools: byName(
      built.toolProficiencies.map((key) => ({
        ...namedItem(character, key),
        bonus: built.proficiencyBonus * (expertise.has(key) ? 2 : 1),
        expertise: expertise.has(key),
      })),
    ),
    weaponProficiencies: weapons.map((key) => itemNameOf(character, key)),
    armorProficiencies: built.armorProficiencies.map(keyToName).sort(),
  };
}

/**
 * The 2014 character of the engine (character-2014.ts) as a Sheet. It has the normal values, also for a character in the
 * form of a creature: `sheetInForm` (sheet-form.ts) puts the values of the form over it.
 */
export function toSheet(given: Character2014): Sheet {
  const character = normalCharacter(given);
  const { built } = character;
  const classes = classesOf(character);
  const features = toFeatureSections(character);
  return {
    ...detailsOf(character),
    ...playParts(character),
    ...proficienciesOf(character),
    ...defensesOf(character),
    ...numbersOf(character),
    name: blankToNull(built.name),
    ...raceNames(originNameOf(character, "races", built.race), originNameOf(character, "subraces", built.subrace), built),
    background: originNameOf(character, "backgrounds", built.background),
    alignment: blankToNull(built.alignment === null ? null : keyToName(built.alignment)),
    classes,
    totalLevel: built.totalLevel,
    style: characterStyle(character.entity),

    ...armorRows(character),
    speeds: speedsOf(character).map((speed) => ({ ...speed, feet: speedAt(character, speed.feet) })),
    darkvision: built.darkvision,

    numberOfAttacks: built.attacksPerAction,
    criticalHitMinimum: built.criticalHitMinimum,
    weaponAttacks: weaponRows(built),
    cantripAttacks: cantripRows(built),
    specialAttacks: toSpecialAttacks(character),

    spellcasting: toSpellcasting(character),
    features,
    resources: sheetResources(character, features, circleOf(character)),
    character: given,
    equipment: equipmentOf(character),
  };
}

/** The sheet of a 2014 character, with its content (characterContent in custom.ts), with the normal values. With no play state, it has full hit points and nothing spent. */
export const sheetOf = (character: UnbuiltCharacter, content?: Content): Sheet => toSheet(characterOf(character, content));
