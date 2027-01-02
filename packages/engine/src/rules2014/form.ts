// The values of a 2014 character in the form of a creature (docs/design/wild-shape.md "The table of the values" and
// "Armor Class"). A keeping form (Wild Shape, Shapechange) keeps the features and the proficiencies of the character, so
// the entity builds a second time with the body of the creature. A replacing form has only the stat block. Each value
// that this file does not name is the normal one.

import type { Applied, Contributions, GrantSource, Modifier, ModifierGrant, Reader } from "../core/modifiers.ts";
import type { MonsterRecord2014 } from "../format/srd51-monster-schema.ts";
import { isKeepingForm, type PlayForm } from "../play/state.ts";
import { proficientSaves2014, proficientSkills2014 } from "./base-rules.ts";
import { type AbilityIncrease2014, type AcBonusEntry2014, ADD_ORDER_2014, type Built2014, type Entity2014, m2014 } from "./built.ts";
import { bestOption, computeArmorClass2014, isFormulaOption, samePair } from "./combat.ts";
import {
  type Ability2014,
  type ArmorClassFormula2014,
  abilityModifier2014,
  forEachAbility2014,
  proficiencyBonusAt2014,
  SKILLS_2014,
  type Skill2014,
  UNARMORED_2014,
} from "./constants.ts";
import {
  type CreatureSenses2014,
  readCreatureConditions2014,
  readCreatureDamageTypes2014,
  readCreatureSenses2014,
  readCreatureSpeed2014,
} from "./creature-texts.ts";
import type { Evaluation2014 } from "./evaluate.ts";
import { entityOfForm2014, itemsOfForm2014 } from "./form-items.ts";
import { LATE_ORDER_2014 } from "./inventory-rows.ts";
import { itemIdentity2014 } from "./item-facts.ts";

/** What the sheet shows of a form besides the values that each character has. */
export interface FormValues2014 {
  /** The flying speed hovers. */
  hover?: true;
  /** The senses as the stat block has them, with their notes. `darkvision` also has what an item that the form wears adds. */
  senses: CreatureSenses2014["senses"];
  /** The speed as printed, only when the engine cannot read it. The sheet shows this text: `speed` is 0 and `speeds` is empty. */
  speedText?: string;
  /** The senses as printed, only when the engine cannot read them. The sheet shows this text: `darkvision` is 0 and `senses` is empty. */
  sensesText?: string;
}

/** The key of the row of the stat block in `armorClassOptions`. With a Shield that the form wears, it is "form+<key of the shield>". */
export const FORM_AC_KEY = "form";

/** The body of the creature for the second build. */
interface FormBody {
  /** The values that the build starts from. */
  base: Pick<Built2014, "speed" | "speeds" | "darkvision">;
  modifiers: Modifier<Built2014>[];
  /** A modifier of a choice as it counts in the form, or null when it does not. */
  adapt: (modifier: Modifier<Built2014>) => Modifier<Built2014> | null;
}

type Rebuild = (entity: Entity2014, body: FormBody) => Applied<Built2014>;

type Changes = Partial<Built2014>;

const MIND: readonly Ability2014[] = ["int", "wis", "cha"];
/** The values that a keeping form takes from the second build as they are. */
const FROM_SECOND = [
  "abilities",
  "abilityModifiers",
  "initiative",
  "wornArmor",
  "wornArmorStats",
  "shield",
  "shieldStats",
  "limitedConditionImmunities",
  "saveAdvantages",
  "weaponAttacks",
  "specialAttacks",
  "attacksPerAction",
  "criticalHitMinimum",
] as const satisfies readonly (keyof Built2014)[];
const saveOf = ({ savingThrows, abilities }: MonsterRecord2014, ability: Ability2014) => savingThrows?.[ability] ?? abilityModifier2014(abilities[ability]);
const skillOf = ({ skills, abilities }: MonsterRecord2014, skill: Skill2014) => skills?.[skill] ?? abilityModifier2014(abilities[SKILLS_2014[skill]]);
const union = (...lists: (readonly string[])[]): string[] => [...new Set(lists.flat())];

function forEachSkill(value: (skill: Skill2014) => number): Record<Skill2014, number> {
  const skills = Object.keys(SKILLS_2014) as Skill2014[];
  return Object.fromEntries(skills.map((skill) => [skill, value(skill)])) as Record<Skill2014, number>;
}

type Grant = GrantSource | ModifierGrant | undefined;
const CLASS_RECORDS = ["classes", "subclasses", "invocations", "boons"];
const isOfItem = (grant: Grant): boolean => grant?.recordType === "magicItems";
/** True for a grant of a class or of an item. A race and a feat do not change the speeds and the Armor Class of a form. */
const isOfClassOrItem = (grant: Grant): boolean => isOfItem(grant) || CLASS_RECORDS.includes(grant?.recordType ?? "");

/** The speeds and the senses of the stat block. */
function movementAndSenses({ speed: speedText, senses: sensesText = "" }: MonsterRecord2014): FormBody["base"] & { form: FormValues2014 } {
  const speed = readCreatureSpeed2014(speedText);
  const senses = readCreatureSenses2014(sensesText);
  return {
    speed: speed?.walk ?? 0,
    speeds: speed?.speeds ?? {},
    darkvision: senses?.senses.darkvision?.range ?? 0,
    form: {
      ...(speed?.hover && { hover: true }),
      senses: senses?.senses ?? {},
      ...(!speed && { speedText }),
      ...(!senses && { sensesText }),
    },
  };
}

const defensesOf = (creature: MonsterRecord2014) => ({
  resistances: readCreatureDamageTypes2014(creature.damageResistances),
  immunities: readCreatureDamageTypes2014(creature.damageImmunities),
  vulnerabilities: readCreatureDamageTypes2014(creature.damageVulnerabilities),
  conditionImmunities: readCreatureConditions2014(creature.conditionImmunities),
});

/** The note of the Armor Class. Some of the SRD texts have it in brackets. */
const armorNoteOf = ({ armorNotes = "" }: MonsterRecord2014): string => armorNotes.trim().replace(/^\((.*)\)$/, "$1");

/** Armor that somebody made: not natural armor, and not a spell such as "15 with mage armor". */
const MADE_ARMOR = /(?<!\b(?:natural|mage) )\barmor\b|\b(?:leather|mail|chain shirt|breastplate|plate|splint|barding)\b/i;

const HEAVY_ARMOR = /\b(?:(?:chain|ring) mail|splint|(?<!half )plate)\b/i;

/** What the note of the stat block says that the creature wears. The form counts as wearing it. */
function creatureWears(creature: MonsterRecord2014): { armor: boolean; heavyArmor: boolean; shield: boolean } {
  const note = armorNoteOf(creature);
  return { armor: MADE_ARMOR.test(note), heavyArmor: HEAVY_ARMOR.test(note), shield: /\bshield\b/i.test(note) };
}

/** The Armor Class of the stat block as a formula: "Brown Bear (natural armor)". A creature that has a shield cannot use one more. */
function formulaOf(creature: MonsterRecord2014): ArmorClassFormula2014 {
  const note = armorNoteOf(creature);
  const name = note ? `${creature.name} (${note})` : creature.name;
  return { key: FORM_AC_KEY, name, base: creature.armorClass, abilities: [], shield: !creatureWears(creature).shield };
}

/** The formulas that count in a form: those of a class and of an item, but none that its armor or its shield rules out. */
function formulasInForm({ armorClassFormulas = [] }: Contributions<Built2014>, wears: { armor: boolean; shield: boolean }): ArmorClassFormula2014[] {
  if (wears.armor) return [];
  const formulas = armorClassFormulas.flatMap(({ grant, to }) => (isOfClassOrItem(grant) ? to.slice(-1) : []));
  return wears.shield ? formulas.filter((formula) => formula.shield) : formulas;
}

/** The bonuses to the Armor Class that count with what the form wears, on each row: also on that of the stat block. */
function acBonusesInForm(bonuses: readonly AcBonusEntry2014[], wears: { armor: boolean; shield: boolean }): AcBonusEntry2014[] {
  const counted = bonuses.filter(({ unarmoredOnly }) => !unarmoredOnly || !(wears.armor || wears.shield));
  return wears.armor ? counted.map((bonus) => ({ ...bonus, armoredOnly: false })) : counted;
}

/** The rows of the Armor Class in a keeping form, and the one that shows. */
function armorClassInForm({ creature, shownAc }: PlayForm, { built, contributions }: Applied<Built2014>): Changes {
  const { wornArmorStats: armor, shieldStats: shield, abilityModifiers: modifiers } = built;
  const own = creatureWears(creature);
  const wears = { armor: own.armor || armor !== null, shield: own.shield || shield !== null };
  const bonuses = acBonusesInForm(built.acBonuses, wears);
  const rowsOf = (formulas: ArmorClassFormula2014[], carried: (typeof armor)[]) => {
    const { options, bases } = computeArmorClass2014({ modifiers, formulas, carriedArmors: carried.filter((item) => item !== null), bonuses });
    // The form does not take the Shield off, so a row that has it replaces the one without it.
    const inUse = options.filter((row) => !isFormulaOption(row, UNARMORED_2014.key) && !(shield && bases.has(`${row.key}+${shield.key}`)));
    return inUse.map((row) => ({ row, base: bases.get(row.key) ?? row.ac }));
  };
  const rows = [...rowsOf([formulaOf(creature)], [shield]), ...rowsOf(formulasInForm(contributions, wears), [armor, shield])];
  const options = rows.map(({ row }) => row);
  const isOfCreature = (row: (typeof options)[number]) => isFormulaOption(row, FORM_AC_KEY);
  const picked = options.filter((row) =>
    typeof shownAc === "object" ? !isOfCreature(row) && samePair(row, shownAc) : shownAc === FORM_AC_KEY && isOfCreature(row),
  );
  const shown = bestOption(picked.length > 0 ? picked : options);
  return {
    armorClassOptions: options,
    armorClassFormula: shown.key,
    baseArmorClass: rows.find(({ row }) => row === shown)?.base ?? shown.ac,
    armorClass: shown.ac,
  };
}

/** A modifier of a speed or of Darkvision as it counts in a form. A speed that a feature sets counts only when it is higher. */
function adaptMovement(modifier: Modifier<Built2014>): Modifier<Built2014> | null {
  const { key, grant, order, apply } = modifier;
  if (key === "darkvision") return isOfItem(grant) ? modifier : null;
  if (key !== "speed" && key !== "speeds") return modifier;
  if (!isOfClassOrItem(grant)) return null;
  if (key === "speeds" || order === ADD_ORDER_2014) return modifier;
  return { ...modifier, apply: (current, q) => Math.max(current, apply(current, q) as number) };
}

/**
 * The body for the second build. The scores and the movement are those of the creature. An item that the form wears
 * changes them, and a class feature changes the speeds. The increases, the race and the feats of the character do not.
 */
function bodyOf(creature: MonsterRecord2014, { speed, speeds, darkvision }: FormBody["base"], normal: Built2014, worn: ReadonlySet<string>): FormBody {
  const late = { order: LATE_ORDER_2014, name: "Form" };
  const isWorn = ({ grant }: AbilityIncrease2014) => {
    const [list = "", key = ""] = isOfItem(grant) ? (grant?.choicePath ?? []) : [];
    return worn.has(itemIdentity2014(list, key));
  };
  const { str, dex, con } = creature.abilities;
  const { int, wis, cha } = normal.abilities;
  const wears = creatureWears(creature);
  const isUnarmored = !wears.armor && !wears.shield;
  const allowsSpeed = { always: true, "no-heavy-armor": !wears.heavyArmor, "unarmored-no-shield": isUnarmored };
  return {
    base: { speed, speeds, darkvision },
    modifiers: [
      m2014.update("baseAbilities", (scores) => ({ ...scores, str, dex, con }), late),
      m2014.update("abilityIncreases", (increases) => increases.filter(isWorn), late),
      // The mind is the normal one, also with the score of an item that merged.
      m2014.update("abilities", (scores) => ({ ...scores, int, wis, cha }), late),
      // The spell save DC has it too, also with the bonus of an item that merged.
      m2014.set("proficiencyBonus", normal.proficiencyBonus, late),
      m2014.update("conditionalSpeedBonuses", (bonuses) => bonuses.filter(({ condition }) => allowsSpeed[condition]), late),
      ...(isUnarmored ? [] : [m2014.set("martialArtsDie", null, late)]),
    ],
    adapt: adaptMovement,
  };
}

/** The values that a form changes, and the contributions to those that a build gave. */
interface FormChanges {
  changes: Changes;
  contributions: Contributions<Built2014>;
}

/** The parts of an object with these keys. */
const pick = <T extends object>(from: T, keys: readonly (keyof T & string)[]): Partial<T> =>
  Object.fromEntries(keys.flatMap((key) => (key in from ? [[key, from[key]]] : []))) as Partial<T>;

function keepingForm(form: PlayForm, normal: Evaluation2014, entity: Entity2014, rebuild: Rebuild): FormChanges {
  const { creature } = form;
  const worn = itemsOfForm2014(normal.built.inventory, form.unmerged);
  const movement = movementAndSenses(creature);
  const second = rebuild(entityOfForm2014(entity, normal.built, worn), bodyOf(creature, movement, normal.built, worn));
  const { built } = second;
  const read: Reader<Built2014> = (key) => built[key];
  const [saves, skills] = [proficientSaves2014(read), proficientSkills2014(read)];
  // A bonus that is no proficiency, such as that of a worn Ring of Protection, adds to the number of the stat block too.
  const higher = (own: number, proficient: number, printed: number) => Math.max(own, printed + own - proficient);
  const skillBonuses = forEachSkill((skill) => higher(built.skillBonuses[skill], skills[skill], skillOf(creature, skill)));
  const defenses = defensesOf(creature);
  const { speedText, sensesText } = movement.form;
  // Nothing adds to a number that the engine cannot read.
  const taken = [
    ...FROM_SECOND,
    ...(speedText === undefined ? (["speed", "speeds"] as const) : []),
    ...(sensesText === undefined ? (["darkvision"] as const) : []),
  ];
  const changes: Changes = {
    ...movement,
    ...pick(built, taken),
    saveBonuses: forEachAbility2014((ability) => higher(built.saveBonuses[ability], saves[ability], saveOf(creature, ability))),
    skillBonuses,
    // The difference is what a feat such as Observant adds to the passive score alone.
    passivePerception: built.passivePerception - built.skillBonuses.perception + skillBonuses.perception,
    passiveInvestigation: built.passiveInvestigation - built.skillBonuses.investigation + skillBonuses.investigation,
    ...armorClassInForm(form, second),
    resistances: union(built.resistances, defenses.resistances),
    immunities: union(built.immunities, defenses.immunities),
    vulnerabilities: union(built.vulnerabilities, defenses.vulnerabilities),
    conditionImmunities: union(built.conditionImmunities, defenses.conditionImmunities),
  };
  return { changes, contributions: pick(second.contributions, taken) };
}

function replacingForm({ source, creature, keeps = [] }: PlayForm, { built }: Evaluation2014): Changes {
  const normalOnes: readonly Ability2014[] = source === "animal-shapes" ? MIND : keeps;
  const isNormal = (ability: Ability2014) => normalOnes.includes(ability);
  const abilities = forEachAbility2014((ability) => (isNormal(ability) ? built.abilities : creature.abilities)[ability]);
  const abilityModifiers = forEachAbility2014((ability) => abilityModifier2014(abilities[ability]));
  /** On an ability that stays normal, the higher of its modifier and the number of the stat block. */
  const numberOn = (ability: Ability2014, printed: number) => (isNormal(ability) ? Math.max(abilityModifiers[ability], printed) : printed);
  const skillBonuses = forEachSkill((skill) => numberOn(SKILLS_2014[skill], skillOf(creature, skill)));
  const { key, name, base } = formulaOf(creature);
  return {
    abilities,
    abilityModifiers,
    // The bonus of a challenge rating follows the same steps as that of a level.
    proficiencyBonus: proficiencyBonusAt2014(creature.challenge),
    saveBonuses: forEachAbility2014((ability) => numberOn(ability, saveOf(creature, ability))),
    saveAdvantages: [],
    skillBonuses,
    passivePerception: 10 + skillBonuses.perception,
    passiveInvestigation: 10 + skillBonuses.investigation,
    initiative: abilityModifiers.dex,
    wornArmor: null,
    wornArmorStats: null,
    shield: null,
    shieldStats: null,
    armorClassOptions: [{ key, name, armor: null, shield: null, ac: base }],
    armorClassFormula: key,
    baseArmorClass: base,
    armorClass: base,
    ...movementAndSenses(creature),
    ...defensesOf(creature),
    limitedConditionImmunities: [],
    weaponAttacks: [],
    specialAttacks: [],
    attacksPerAction: 1,
    criticalHitMinimum: 20,
  };
}

/** The evaluation of a character in a form, from its normal evaluation. `rebuild` builds an entity with the body of the creature. */
export function evaluateInForm2014(form: PlayForm, normal: Evaluation2014, entity: Entity2014, rebuild: Rebuild): Evaluation2014 {
  const { changes, contributions }: FormChanges = isKeepingForm(form)
    ? keepingForm(form, normal, entity, rebuild)
    : { changes: replacingForm(form, normal), contributions: {} };
  const { built, selections, problems } = normal;
  const unchanged = Object.fromEntries(Object.entries(normal.contributions).filter(([key]) => !(key in changes)));
  return { built: { ...built, ...changes }, selections, problems, contributions: { ...unchanged, ...contributions } };
}
