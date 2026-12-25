// A change of the play state from the sheet (docs/design/sheet-interactivity.md, "The record"): the shape that each
// action gives, how it goes to the stored entity, and the actions that have no text of their own. The rules are the ones
// of the play state in @orc-alchemy/engine. The actions with a text are in the files of their controls: conditions.ts,
// hit-points.ts, hit-dice.ts, rest.ts and cast.ts.
import type { CastUndo } from "./cast.ts";
import { type Character2014, characterOf, withPlay } from "./character-2014.ts";
import type { ConcentrationNote } from "./conditions.ts";
import type { Content, Engine, StrictEntity } from "./engine.ts";
import { type DeathSaves, engine2014, type PlayState } from "./engine-2014.ts";
import type { SlotGroup } from "./spells.ts";

/** What an action gives: the next play state, the text of the status toast, the concentration note, and the undo of a cast. */
export interface PlayChange {
  play: PlayState;
  /** "" for an action that changes nothing, and for one with no text. */
  status: string;
  note?: ConcentrationNote;
  undo?: CastUndo;
}

/** An action of the sheet: what it makes of the play state of a character. */
export type PlayAction = (play: PlayState, character: Character2014) => PlayChange;

/** The stored entity after an action on its play state, with the text of the action. An entity that does not change stays the same object. */
export function applyPlay(
  e: Engine,
  entity: StrictEntity,
  content: Content | undefined,
  action: PlayAction,
): { entity: StrictEntity } & Omit<PlayChange, "play"> {
  const character = characterOf(entity, content);
  const { play, ...said } = action(character.play, character);
  return { entity: withPlay(e, entity, play, character), ...said };
}

/** Sets the two counts of the death saves (ORC-315). */
export const deathSavesChange =
  (saves: DeathSaves): PlayAction =>
  (play) => ({ play: engine2014().setDeathSaves(play, saves), status: "" });

/** Sets inspiration, or removes it (ORC-324). */
export const inspirationChange =
  (inspiration: boolean): PlayAction =>
  (play) => ({ play: { ...play, inspiration }, status: "" });

/** Sets the spent uses of a feature, a resource, an item or a spell by the id of its count (ORC-316, ORC-467, ORC-469). */
export const usesChange =
  (id: string, spent: number): PlayAction =>
  (play, character) => {
    const count = engine2014()
      .playCounts(character)
      .find((c) => c.id === id);
    return { play: count ? engine2014().setSpent(play, count, spent) : play, status: "" };
  };

/** The slots of a group for the engine: the regular slots of a level, or the Pact Magic slots. */
export const slotPickOf = (group: SlotGroup) => (group === "pact" ? { kind: "pact" as const } : { kind: "regular" as const, level: group });

/** Sets the spent slots of a group (ORC-282, ORC-283). */
export const slotsChange =
  (group: SlotGroup, spent: number): PlayAction =>
  (play, character) => ({ play: engine2014().setSlotsSpent(play, slotPickOf(group), spent, character), status: "" });
