// Concentration: the save after damage, and its end.
// Spec: docs/design/2014-engine.md ("Concentration") and
// docs/design/wild-shape.md ("A form that ends by itself").

import type { PlayedCharacter } from "./character.ts";
import { type PlayState, withoutForm } from "./state.ts";

/** The highest DC of the save in SRD 5.2.1. SRD 5.1 has no highest DC. */
const MAX_SAVE_DC_2024 = 30;

/** The DC of the Constitution save to keep concentration after damage: half the damage, at least 10. */
export function concentrationSaveDc(damage: number, rules: PlayedCharacter["rules"]): number {
  const dc = Math.max(10, Math.floor(damage / 2));
  return rules === "2024" ? Math.min(MAX_SAVE_DC_2024, dc) : dc;
}

/**
 * Starts the concentration on a spell, or ends it with null. The concentration before it ends, also one on the same spell,
 * and a form that it carried ends with it.
 */
export const setConcentration = (play: PlayState, spell: string | null): PlayState => ({
  ...(play.form?.ownCast ? withoutForm(play) : play),
  concentration: spell,
});

/** Ends concentration. */
export const endConcentration = (play: PlayState): PlayState => (play.concentration === null ? play : setConcentration(play, null));
