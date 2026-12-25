// The limits of the play state that a control shows, and the AC pick of an old character. The play state itself is in the
// record of the character (character-2014.ts), and its rules are in the engine.
import type { Engine2014, Entity2014 } from "./engine-2014.ts";
import { engine2014 } from "./engine-2014.ts";

// The limits are the ones of the engine, and the type checks it. A 2024 sheet shows them with no 2014 engine loaded.
/** The highest count of successes and of failures of the death saves. */
export const DEATH_SAVE_LIMIT: Engine2014["MAX_DEATH_SAVES"] = 3;
/** The highest exhaustion level: death. */
export const EXHAUSTION_LIMIT: Engine2014["MAX_EXHAUSTION"] = 6;

/** The armor and shield that the Armor Class box shows, as item keys; null for none of the two. */
export interface AcPick {
  armor: string | null;
  shield: string | null;
}

/**
 * The AC pick of a character saved before ORC-557; null without one, which means the worn armor. The pair can be one
 * that is not in the table "AC by armor": the caller ignores it.
 */
export const acPick = (entity: Entity2014): AcPick | null => entity.values?.acPick ?? null;

/** Writes the AC pick; null removes it, so that the worn armor shows. */
export const setAcPick = (entity: Entity2014, pick: AcPick | null): Entity2014 => engine2014().setValue(entity, "acPick", pick ?? undefined);
