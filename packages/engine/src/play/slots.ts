// The spell slots: the regular ones by level, and the Pact Magic slots apart
// from them.
// Spec: docs/design/2014-engine.md ("Spell casting, preparation, and
// upcasting").

import type { PlayedCharacter } from "./character.ts";
import { wholeNumber, withCount } from "./numbers.ts";
import type { PlayState } from "./state.ts";

/** The slots of one spell level, or the Pact Magic slots. */
export interface SlotPool {
  kind: "regular" | "pact";
  level: number;
  total: number;
  left: number;
}

/** The slots of a level or higher: the regular ones, the lowest level first, then the Pact Magic slots. */
export function slotPools(play: PlayState, { built }: PlayedCharacter, minLevel = 1): SlotPool[] {
  const pool = (kind: SlotPool["kind"], level: number, total: number, spent = 0): SlotPool => ({ kind, level, total, left: Math.max(0, total - spent) });
  const regular = built.spellSlots.map((total, i) => pool("regular", i + 1, total, play.slotsSpent.regular[i + 1]));
  const pact = built.pactSlots ? [pool("pact", built.pactSlots.level, built.pactSlots.count, play.slotsSpent.pact)] : [];
  return [...regular, ...pact].filter(({ total, level }) => total > 0 && level >= minLevel);
}

/** Names a pool: a regular level, or the Pact Magic slots. */
export type SlotPick = { kind: "regular"; level: number } | { kind: "pact" };

/** True for the pool that a pick names. */
export const isPickedPool = (pick: SlotPick, pool: Pick<SlotPool, "kind" | "level">): boolean =>
  pool.kind === pick.kind && (pick.kind === "pact" || pool.level === pick.level);

/** Sets the spent slots of a pool, from 0 to its total. A pool that the character does not have changes nothing. */
export function setSlotsSpent(play: PlayState, pick: SlotPick, spent: number, character: PlayedCharacter): PlayState {
  const pool = slotPools(play, character).find((option) => isPickedPool(pick, option));
  if (!pool) return play;
  const count = Math.min(pool.total, wholeNumber(spent));
  const { regular, pact } = play.slotsSpent;
  return { ...play, slotsSpent: pool.kind === "pact" ? { regular, pact: count } : { regular: withCount(regular, String(pool.level), count), pact } };
}

/** Spends a slot, for a spell or for a feature with a slot cost, such as Divine Smite. Null when no slot of the pool is left. */
export function spendSlot(play: PlayState, pick: SlotPick, character: PlayedCharacter): PlayState | null {
  const pool = slotPools(play, character).find((option) => isPickedPool(pick, option));
  return pool && pool.left > 0 ? setSlotsSpent(play, pick, pool.total - pool.left + 1, character) : null;
}
