// The limits of a play state: the hit points and the amounts of the built
// character.

import type { Built2014 } from "../rules2014/built.ts";
import type { PlayState } from "./state.ts";

/** What the character has of each count. */
export type PlayLimits2014 = Pick<Built2014, "maxHitPoints" | "hitPointDice" | "spellSlots" | "pactSlots"> & {
  /** The amounts of the spent counts by id. A count with no amount here has no limit, and an unlimited one is not spent. */
  amounts: ReadonlyMap<string, number | "unlimited">;
};

/** The counts, each one at most its limit. A count of 0 has no entry. */
function limited(counts: Readonly<Record<string, number>>, limitOf: (key: string) => number): Record<string, number> {
  const entries = Object.entries(counts).map(([key, count]) => [key, Math.min(count, limitOf(key))] as const);
  return Object.fromEntries(entries.filter(([, count]) => count > 0));
}

/** The maximum hit points of a 2014 character. Exhaustion level 4 halves them. */
export const maxHitPointsAt2014 = (maxHitPoints: number, exhaustion: number): number => (exhaustion >= 4 ? Math.floor(maxHitPoints / 2) : maxHitPoints);

/** The play state of a 2014 character with no count above its limit. */
export function withinLimits2014(play: PlayState, { amounts, ...built }: PlayLimits2014): PlayState {
  const amountOf = (id: string) => {
    const amount = amounts.get(id);
    return amount === "unlimited" ? 0 : (amount ?? Number.POSITIVE_INFINITY);
  };
  return {
    ...play,
    currentHp: Math.min(play.currentHp, Math.max(0, maxHitPointsAt2014(built.maxHitPoints, play.exhaustion))),
    hitDiceSpent: limited(play.hitDiceSpent, (die) => built.hitPointDice[die] ?? 0),
    spent: limited(play.spent, amountOf),
    slotsSpent: {
      regular: limited(play.slotsSpent.regular, (level) => built.spellSlots[Number(level) - 1] ?? 0),
      pact: Math.min(play.slotsSpent.pact, built.pactSlots?.count ?? 0),
    },
  };
}
