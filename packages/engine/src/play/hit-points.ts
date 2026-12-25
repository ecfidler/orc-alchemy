// Damage, healing, temporary hit points and death saves. Each rule gives the
// next play state. Damage of 0 and healing of 0 give the same object.
// Spec: docs/design/2014-engine.md ("Hit points, death saves, and Hit Dice").

import type { PlayedCharacter } from "./character.ts";
import { concentrationSaveDc } from "./concentration.ts";
import { currentHitPoints, hasHitPoints, isDead, maxHitPointsAt } from "./conditions.ts";
import { wholeNumber } from "./numbers.ts";
import { type DeathSaves, MAX_DEATH_SAVES, NO_DEATH_SAVES, type PlayState } from "./state.ts";

/**
 * What damage does:
 * - `none`: no damage.
 * - `hurt`: fewer hit points or temporary hit points, and no change of the death saves.
 * - `down`: from above 0 hit points to 0.
 * - `death-save-failure`: one failed death save at 0 hit points, or two for a critical hit.
 * - `no-longer-stable`: the same for a Stable character, whose three successes are gone.
 * - `instant-death`: the damage past 0 hit points is the hit point maximum or more.
 */
export type DamageOutcome = "none" | "hurt" | "down" | "death-save-failure" | "no-longer-stable" | "instant-death";

export interface DamageResult {
  play: PlayState;
  outcome: DamageOutcome;
  /** The damage that the temporary hit points took. */
  fromTemp: number;
  /** The Constitution save that keeps concentration, or null with none to make. */
  concentrationSave: { spell: string; dc: number } | null;
  /** The spell whose concentration ended at 0 hit points, or null. */
  concentrationEnded: string | null;
}

/** The outcome and the death saves after damage of `left` points past the temporary hit points. */
function damageOutcome(
  play: PlayState,
  left: number,
  critical: boolean,
  character: PlayedCharacter,
): Pick<DamageResult, "outcome"> & Pick<PlayState, "deathSaves"> {
  const { deathSaves } = play;
  const current = currentHitPoints(play, character);
  const max = maxHitPointsAt(character, play.exhaustion);
  if (left === 0 || left < current) return { outcome: "hurt", deathSaves };
  if (isDead(play) || !hasHitPoints(character)) return { outcome: "hurt", deathSaves };
  if (left - current >= max) return { outcome: "instant-death", deathSaves: { successes: 0, failures: MAX_DEATH_SAVES } };
  if (current > 0) return { outcome: "down", deathSaves };
  const failures = Math.min(MAX_DEATH_SAVES, deathSaves.failures + (critical ? 2 : 1));
  const stable = deathSaves.successes >= MAX_DEATH_SAVES;
  return stable
    ? { outcome: "no-longer-stable", deathSaves: { successes: 0, failures } }
    : { outcome: "death-save-failure", deathSaves: { ...deathSaves, failures } };
}

/** Damage: from the temporary hit points first, then from the hit points, which stop at 0. */
export function damage(play: PlayState, amount: number, character: PlayedCharacter, { critical = false }: { critical?: boolean } = {}): DamageResult {
  const hit = wholeNumber(amount);
  if (hit === 0) return { play, outcome: "none", fromTemp: 0, concentrationSave: null, concentrationEnded: null };
  const fromTemp = Math.min(play.tempHp, hit);
  const left = hit - fromTemp;
  const { outcome, deathSaves } = damageOutcome(play, left, critical, character);
  const currentHp = left === 0 || !hasHitPoints(character) ? play.currentHp : Math.max(0, currentHitPoints(play, character) - left);
  const spell = play.concentration;
  const ends = hasHitPoints(character) && currentHp === 0;
  return {
    play: { ...play, currentHp, tempHp: play.tempHp - fromTemp, deathSaves, concentration: ends ? null : spell },
    outcome,
    fromTemp,
    concentrationSave: spell === null || ends ? null : { spell, dc: concentrationSaveDc(hit, character.rules) },
    concentrationEnded: ends ? spell : null,
  };
}

/** Healing, at most to the hit point maximum. It clears the death saves, also those of a dead character. */
export function heal(play: PlayState, amount: number, character: PlayedCharacter): PlayState {
  const healed = wholeNumber(amount);
  if (healed === 0) return play;
  return setHitPoints(play, currentHitPoints(play, character) + healed, character);
}

/** Sets the hit points, at most to the maximum. Above 0 clears the death saves, and 0 ends concentration. A character with no maximum does not change. */
export function setHitPoints(play: PlayState, amount: number, character: PlayedCharacter): PlayState {
  if (!hasHitPoints(character)) return play;
  const currentHp = Math.min(maxHitPointsAt(character, play.exhaustion), wholeNumber(amount));
  return currentHp > 0 ? { ...play, currentHp, deathSaves: NO_DEATH_SAVES } : { ...play, currentHp, concentration: null };
}

/** Sets the temporary hit points in place of the old ones, also when there are fewer. 0 takes them away. */
export const setTempHitPoints = (play: PlayState, amount: number): PlayState => ({ ...play, tempHp: wholeNumber(amount) });

/** Sets the death saves, each count from 0 to 3. */
export function setDeathSaves(play: PlayState, { successes, failures }: DeathSaves): PlayState {
  const limited = (count: number) => Math.min(MAX_DEATH_SAVES, wholeNumber(count));
  return { ...play, deathSaves: { successes: limited(successes), failures: limited(failures) } };
}
