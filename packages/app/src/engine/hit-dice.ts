// The Hit dice box (ORC-317, docs/design/sheet-interactivity.md "Hit dice"): the dice as the sheet shows them, the roll of
// a die, and Spend and Regain of the Hit dice popup with their texts. The engine has the rules. The Short rest dialog
// (ORC-318) shows the same dice.

import type { Character2014 } from "./character-2014.ts";
import { engine2014, type PlayState } from "./engine-2014.ts";
import type { PlayAction } from "./play-change.ts";

/** The hit dice of one die size. */
export interface HitDie {
  /** The die size: 10 for a d10. */
  die: number;
  /** The hit dice of this size: the sum of the levels of the classes with this die. */
  total: number;
  /** The dice of this size that are not spent: from 0 to `total`. */
  left: number;
}

/** An action of the Hit dice popup. `roll` is the number on the die, a whole number from 1 to the die size. */
export type HitDiceAction = { kind: "spend"; die: number; roll: number } | { kind: "regain"; die: number };

/** The text of a die size: "d10". The engine names a die so too. */
export const dieName = (die: number) => `d${die}`;

/** The hit dice of a character, the largest die first. */
export const hitDiceOf = (play: PlayState, character: Character2014): HitDie[] =>
  engine2014()
    .hitDice(play, character)
    .map(({ size, total, left }) => ({ die: size, total, left }));

/** A roll of the Roll field: a whole number from 1 to the die size, or null for another value. */
export const validRoll = (roll: number | null | undefined, die: number): number | null =>
  typeof roll === "number" && engine2014().isHitDieRoll(roll, dieName(die)) ? roll : null;

/** A roll of the die, for Roll for me. `random` gives a number from 0 up to 1, as Math.random does. */
export function rollDie(die: number, random: () => number = Math.random): number {
  return Math.min(die, Math.max(1, 1 + Math.floor(random() * die)));
}

/** A signed term: "+ 2", "− 1" with the minus sign U+2212. */
const term = (n: number) => (n < 0 ? `− ${-n}` : `+ ${n}`);

/**
 * The status text of Spend: "Hit die d10: 7 + 2 = 9 healed.", "Hit die d6:
 * 4 − 1 = 3 healed.", and when the sum is below 0, "Hit die d6: 1 − 2 = −1,
 * 0 healed."
 */
export function spendStatus(die: number, roll: number, conModifier: number, healing: number): string {
  const sum = roll + conModifier;
  const result = sum < 0 ? `−${-sum}, ${healing}` : `${healing}`;
  return `Hit die ${dieName(die)}: ${roll} ${term(conModifier)} = ${result} healed.`;
}

/** An action of the Hit dice popup. An action that cannot be done, such as Spend with no die left, changes nothing and gives "". */
export const hitDiceChange =
  (action: HitDiceAction): PlayAction =>
  (play, character) => {
    const die = dieName(action.die);
    if (action.kind === "regain") {
      const next = engine2014().regainHitDie(play, die, character);
      return { play: next, status: next === play ? "" : `Hit die ${die} regained.` };
    }
    const spent = engine2014().spendHitDie(play, { die, roll: action.roll }, character);
    if (!spent) return { play, status: "" };
    const modifier = engine2014().hitDieModifier(character, play.form);
    return { play: spent.play, status: spendStatus(action.die, action.roll, modifier, spent.healing) };
  };
