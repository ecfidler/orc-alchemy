// A change of the play state from the sheet (docs/design/sheet-interactivity.md, "The record"): the shape that each
// action gives, how it goes to the stored play state, and the actions that have no text of their own. The rules are the ones
// of the play state in @orc-alchemy/engine. The actions with a text are in the files of their controls: conditions.ts,
// hit-points.ts, hit-dice.ts, rest.ts and cast.ts.
import { type Character2014, characterOf, type PlayedEntity, playToStore } from "./character-2014.ts";
import { type ConcentrationNote, concentrationEnded } from "./conditions.ts";
import { type Content, type DeathSaves, engine2014, type PlayState, type StoredPlay } from "./engine-2014.ts";
import { withFormEnd } from "./form-end.ts";
import { sameJson } from "./same-json.ts";
import type { SlotGroup } from "./spells.ts";

/**
 * What the Undo button of the toast of an action needs (ORC-502, sheet-interactivity.md "Undo a cast"; wild-shape.md "Undo
 * of a form"). The status toast keeps it while it shows the text of the action. It is not a general undo stack: only the
 * last cast or form has an undo.
 */
export interface PlayUndo {
  /** The status text after the undo. */
  text: string;
  /** The play state before the action. */
  play: PlayState;
}

/** What an action gives: the next play state, the text of the status toast, the concentration note, and the undo of a cast or of a form. */
export interface PlayChange {
  play: PlayState;
  /** "" for an action that changes nothing, and for one with no text. */
  status: string;
  note?: ConcentrationNote;
  undo?: PlayUndo;
  /** The action ended a form by itself: its text is a note that stays, with its undo, until the next change (ORC-663). */
  stays?: boolean;
  /** The action gives back each slot, also the stored ones past the slots of the character. */
  clearsSlots?: boolean;
  /** The action sets the hit points. At the maximum they are full, also when the record has a number above it. */
  setsHitPoints?: boolean;
}

/** An action of the sheet: what it makes of the play state of a character. */
export type PlayAction = (play: PlayState, character: Character2014) => PlayChange;

/** What an action gives the status toast: its text, if the text stays, the concentration note after Damage, and the undo of a cast or of a form (ORC-502). */
export type Said = Pick<PlayChange, "status" | "note" | "undo" | "stays">;

/** The stored play state after an action, with the text of the action. A play state that does not change stays the same object. */
export function applyPlay(played: PlayedEntity, content: Content | undefined, action: PlayAction): { play: StoredPlay } & Said {
  const { play: stored } = played;
  const character = characterOf(played, content);
  const { play, clearsSlots, setsHitPoints, ...said } = action(character.play, character);
  const start = clearsSlots ? { ...character, storedPlay: { ...stored, slotsSpent: { regular: {}, pact: 0 } } } : character;
  const next = playToStore(play, start, setsHitPoints);
  return { play: sameJson(next, stored) ? stored : next, ...said };
}

/**
 * The Undo button of the toast (ORC-502): the play state is again as it was before the action. Any other sheet change ends
 * the undo (the sheet page takes it away), so nothing else changed since then.
 */
export const undoChange =
  ({ text, play: before }: PlayUndo): PlayAction =>
  () => ({ play: before, status: text });

/** Sets the two counts of the death saves (ORC-315). It has a text only when the third failure ends a form. */
export const deathSavesChange =
  (saves: DeathSaves): PlayAction =>
  (play, character) => {
    const next = engine2014().setDeathSaves(play, saves);
    return withFormEnd(play, { play: next, status: concentrationEnded(play, next, character).trim() });
  };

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
      .find((count) => count.id === id);
    return { play: count ? engine2014().setSpent(play, count, spent) : play, status: "" };
  };

/** The slots of a group for the engine: the regular slots of a level, or the Pact Magic slots. */
export const slotPickOf = (group: SlotGroup) => (group === "pact" ? { kind: "pact" as const } : { kind: "regular" as const, level: group });

/** Sets the spent slots of a group (ORC-282, ORC-283). */
export const slotsChange =
  (group: SlotGroup, spent: number): PlayAction =>
  (play, character) => ({ play: engine2014().setSlotsSpent(play, slotPickOf(group), spent, character), status: "" });
