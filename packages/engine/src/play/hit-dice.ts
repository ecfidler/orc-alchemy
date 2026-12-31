// Hit Dice (Hit Point Dice in 2024): the dice that are left, a die spent to
// heal, and the dice that a Long Rest gives back.
// Spec: docs/design/2014-engine.md ("Hit points, death saves, and Hit Dice"
// and "Short Rest, Long Rest, and Dawn") and docs/design/wild-shape.md ("Hit
// points in a form").

import { abilityModifier2014 } from "../rules2014/constants.ts";
import type { PlayedCharacter } from "./character.ts";
import { heal } from "./hit-points.ts";
import { withCount } from "./numbers.ts";
import type { PlayForm, PlayState } from "./state.ts";

/** The Hit Dice of one size. */
export interface HitDieCount {
  /** For example "d10". */
  die: string;
  size: number;
  total: number;
  left: number;
}

const dieSize = (die: string): number => Number(die.slice(1));

/** The Hit Dice of the character, the largest first, or those of the form. A spent count above the total means that all are spent. */
export function hitDice(play: PlayState, { built }: PlayedCharacter): HitDieCount[] {
  if (play.form) {
    const { creature, hitDiceSpent } = play.form;
    const { die, dieCount: total } = creature.hitPoints;
    return [{ die: `d${die}`, size: die, total, left: Math.max(0, total - hitDiceSpent) }];
  }
  return Object.entries(built.hitPointDice)
    .filter(([, total]) => total > 0)
    .map(([die, total]) => ({ die, size: dieSize(die), total, left: Math.max(0, total - (play.hitDiceSpent[die] ?? 0)) }))
    .sort((a, b) => b.size - a.size);
}

/** The Constitution modifier that a die adds: the one of the form, in one. */
export const hitDieModifier = ({ built }: PlayedCharacter, form?: PlayForm): number =>
  form ? abilityModifier2014(form.creature.abilities.con) : built.abilityModifiers.con;

/** The hit points that a die heals: the roll plus the Constitution modifier, at least 0 in 2014 and at least 1 in 2024. */
export const hitDieHealing = (roll: number, character: PlayedCharacter, form?: PlayForm): number =>
  Math.max(character.rules === "2024" ? 1 : 0, roll + hitDieModifier(character, form));

/** True for a whole number from 1 to the size of the die. */
export const isHitDieRoll = (roll: number, die: string): boolean => Number.isInteger(roll) && roll >= 1 && roll <= dieSize(die);

/** A spent die, with the number on it. */
export interface HitDieRoll {
  die: string;
  roll: number;
}

function withSpent(play: PlayState, { die, total, left }: HitDieCount, change: number): PlayState {
  const spent = total - left + change;
  return play.form ? { ...play, form: { ...play.form, hitDiceSpent: spent } } : { ...play, hitDiceSpent: withCount(play.hitDiceSpent, die, spent) };
}

/**
 * Spends a Hit Die and heals. Null when no die of that size is left, or when the roll is not one of the die. It works
 * at full hit points too.
 */
export function spendHitDie(play: PlayState, { die, roll }: HitDieRoll, character: PlayedCharacter): { play: PlayState; healing: number } | null {
  const count = hitDice(play, character).find((dice) => dice.die === die);
  if (!count || count.left === 0 || !isHitDieRoll(roll, die)) return null;
  const healing = hitDieHealing(roll, character, play.form);
  return { play: heal(withSpent(play, count, 1), healing, character), healing };
}

/** Gives back a spent Hit Die, with no change of the hit points. */
export function regainHitDie(play: PlayState, die: string, character: PlayedCharacter): PlayState {
  const count = hitDice(play, character).find((dice) => dice.die === die);
  return count && count.left < count.total ? withSpent(play, count, -1) : play;
}

/** Gives back the Hit Dice of a Long Rest, those of the form in one. */
export function regainLongRestDice(play: PlayState, character: PlayedCharacter): PlayState {
  const back = hitDiceBack(play, character);
  return hitDice(play, character).reduce((next, count) => withSpent(next, count, -(back[count.die] ?? 0)), play);
}

/** The Hit Dice that a Long Rest gives back, by die: half of all dice and at least one in 2014, the largest first, and all in 2024. */
export function hitDiceBack(play: PlayState, character: PlayedCharacter): Record<string, number> {
  const dice = hitDice(play, character);
  const total = dice.reduce((sum, count) => sum + count.total, 0);
  let budget = character.rules === "2024" ? total : Math.max(1, Math.floor(total / 2));
  const back: Record<string, number> = {};
  for (const { die, total: all, left } of dice) {
    const count = Math.min(budget, all - left);
    if (count > 0) back[die] = count;
    budget -= count;
  }
  return back;
}
