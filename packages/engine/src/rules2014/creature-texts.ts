// Strict readers for the parts of a 2014 stat block that are texts: the speed, the senses, the attacks and the lists of
// damage types and conditions (docs/design/wild-shape.md "How the numbers are made"). A text must match in full. A
// reader gives null for any other text, and the sheet then shows the text, because a wrong number is worse.

import { CONDITION_KEYS } from "../play/state.ts";
import { DAMAGE_TYPES_2014, type SpecialSpeedKind2014 } from "./constants.ts";

/** The speeds of a creature in feet. */
export interface CreatureSpeed2014 {
  walk: number;
  speeds: Partial<Record<SpecialSpeedKind2014, number>>;
  hover?: true;
}

const WALK = /^(\d+) ft\.$/i;
const OTHER_SPEED = /^(fly|swim|climb|burrow) (\d+) ft\.$/i;
const HOVER_SPEED = /^(fly) (\d+) ft\. \(hover\)$/i;

/** Reads "30 ft., climb 20 ft., fly 60 ft. (hover)". */
export function readCreatureSpeed2014(text: string): CreatureSpeed2014 | null {
  const [first, ...others] = text.trim().split(", ");
  const walk = WALK.exec(first);
  if (!walk) return null;
  const result: CreatureSpeed2014 = { walk: Number(walk[1]), speeds: {} };
  for (const part of others) {
    const hover = HOVER_SPEED.exec(part);
    const match = hover ?? OTHER_SPEED.exec(part);
    if (!match) return null;
    const kind = match[1].toLowerCase() as SpecialSpeedKind2014;
    if (result.speeds[kind] !== undefined) return null;
    result.speeds[kind] = Number(match[2]);
    if (hover) result.hover = true;
  }
  return result;
}

export type SenseKind2014 = "blindsight" | "darkvision" | "tremorsense" | "truesight";

/** A special sense: its range in feet, and its note, such as "blind beyond this radius". */
export interface CreatureSense2014 {
  range: number;
  note?: string;
}

export interface CreatureSenses2014 {
  senses: Partial<Record<SenseKind2014, CreatureSense2014>>;
  /** Absent when the text does not have it. */
  passivePerception?: number;
}

const SENSE = /^(blindsight|darkvision|tremorsense|truesight) (\d+) ft\.(?: \(([^()]+)\))?$/i;
const PASSIVE = /^passive perception (\d+)$/i;

/** Reads "blindsight 60 ft. (blind beyond this radius), passive Perception 14". An empty text has no senses. */
export function readCreatureSenses2014(text: string): CreatureSenses2014 | null {
  const result: CreatureSenses2014 = { senses: {} };
  if (text.trim() === "") return result;
  for (const part of text.trim().split(", ")) {
    if (result.passivePerception !== undefined) return null;
    const passive = PASSIVE.exec(part);
    if (passive) {
      result.passivePerception = Number(passive[1]);
      continue;
    }
    const sense = SENSE.exec(part);
    const kind = sense?.[1].toLowerCase() as SenseKind2014 | undefined;
    if (!sense || !kind || result.senses[kind]) return null;
    result.senses[kind] = { range: Number(sense[2]), ...(sense[3] && { note: sense[3] }) };
  }
  return result;
}

/** Damage of an attack: "7 (2d4 + 2) piercing damage". */
export interface CreatureDamage2014 {
  average: number;
  /** "2d4+2". Absent for a flat number. */
  dice?: string;
  type: string;
}

/** An attack of a creature, with its numbers as printed. */
export interface CreatureAttack2014 {
  kind: "melee" | "ranged" | "melee-or-ranged";
  with: "weapon" | "spell";
  attackBonus: number;
  /** "reach 5 ft.", "range 30/120 ft." or "reach 5 ft. or range 20/60 ft." */
  reach: string;
  /** "one target" */
  target: string;
  damage: CreatureDamage2014;
  /** The damage of "plus 7 (2d6) fire damage", when nothing limits it. */
  extraDamage?: CreatureDamage2014;
  /** The text after the damage; "" for none. */
  rest: string;
}

const ATTACK_HEADER = /^(?:melee or ranged|melee|ranged) (?:weapon|spell) attack:/i;
const REACH = String.raw`reach \d+ ft\.`;
const RANGE = String.raw`range \d+(?:/\d+)? ft\.`;
/** The average, the dice, the flat number and the type. The SRD also has a dash for the minus sign. */
const DAMAGE = String.raw`(?:(\d+) \((\d+d\d+(?: [+\-–−] \d+)?)\)|(\d+)) (${DAMAGE_TYPES_2014.join("|")}) damage`;
const ATTACK = new RegExp(
  String.raw`^(melee or ranged|melee|ranged) (weapon|spell) attack: ([+\-–−]\d+) to hit, ((?:${REACH} or )?${RANGE}|${REACH}), ([^.]+)\. hit: ${DAMAGE}(?![\w-])`,
  "i",
);
// A condition can follow the second damage, and it then belongs to the text.
const EXTRA_DAMAGE = new RegExp(`^,? plus ${DAMAGE}(?=[.,]|$)`, "i");

const plainMinus = (text: string) => text.replace(/[–−]/g, "-");

function damageOf([average, dice, flat, type]: readonly string[]): CreatureDamage2014 {
  return { average: Number(average ?? flat), ...(dice && { dice: plainMinus(dice).replaceAll(" ", "").toLowerCase() }), type: type.toLowerCase() };
}

/** True for the text of an attack, also when readCreatureAttack2014 cannot read it. */
export const isCreatureAttack2014 = (text: string): boolean => ATTACK_HEADER.test(text.trim());

/** Reads "Melee Weapon Attack: +4 to hit, reach 5 ft., one target. Hit: 7 (2d4 + 2) piercing damage. If the target…". */
export function readCreatureAttack2014(text: string): CreatureAttack2014 | null {
  const trimmed = text.trim();
  const match = ATTACK.exec(trimmed);
  if (!match) return null;
  const [all, kind, source, bonus, reach, target, ...damage] = match;
  const after = trimmed.slice(all.length);
  const extra = EXTRA_DAMAGE.exec(after);
  return {
    kind: kind.toLowerCase().replaceAll(" ", "-") as CreatureAttack2014["kind"],
    with: source.toLowerCase() as CreatureAttack2014["with"],
    attackBonus: Number(plainMinus(bonus)),
    reach,
    target,
    damage: damageOf(damage),
    ...(extra && { extraDamage: damageOf(extra.slice(1)) }),
    rest: after.slice(extra?.[0].length ?? 0).replace(/^[.,]?\s*/, ""),
  };
}

/**
 * Reads a list such as "cold, fire; bludgeoning, piercing, and slashing from nonmagical attacks". A part that is a plain
 * list gives its keys. Any other part has a condition, and it stays one text as printed.
 */
function readList(text: string | undefined, keys: readonly string[]): string[] {
  const parts = (text ?? "").split(";").map((part) => part.trim());
  return parts.flatMap((part) => {
    if (part === "") return [];
    const words = part.toLowerCase().split(/, ?/);
    return words.every((word) => keys.includes(word)) ? words : [part];
  });
}

/** The keys and the texts of the resistances, the immunities or the vulnerabilities of a creature. */
export const readCreatureDamageTypes2014 = (text: string | undefined): string[] => readList(text, DAMAGE_TYPES_2014);

const CONDITIONS: readonly string[] = [...CONDITION_KEYS, "exhaustion"];

/** The keys and the texts of the condition immunities of a creature. */
export const readCreatureConditions2014 = (text: string | undefined): string[] => readList(text, CONDITIONS);
