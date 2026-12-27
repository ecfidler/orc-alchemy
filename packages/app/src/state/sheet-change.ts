// The sheet change with the text of its status toast, which the handlers of the sheet page and
// the writes of the Inventory (items/inventory-writes.ts) share (ORC-558), and the change of the play state (ORC-543).
import { characterContent } from "../engine/custom.ts";
import { engine, type StrictEntity } from "../engine/engine.ts";
import { applyPlay, type PlayAction, type PlayChange } from "../engine/play-change.ts";
import { useCharacter } from "./character.ts";
import { useHomebrew } from "./homebrew.ts";

/** What an action gives the status toast: its text, the concentration note after Damage, and the undo of a cast (ORC-502). */
export type Said = Omit<PlayChange, "play">;

/**
 * Applies `apply` as one sheet change: it saves at once. Returns what `apply` gave with the new entity, such as the undo
 * of a remove; null when the sheet change did not apply it.
 */
export function changeWith<R extends { entity: StrictEntity }>(apply: (entity: StrictEntity) => R): R | null {
  const results: R[] = [];
  useCharacter.getState().sheetChange((entity) => {
    const result = apply(entity);
    results.push(result);
    return result.entity;
  });
  return results.at(-1) ?? null;
}

/**
 * Applies `apply` as one sheet change: it saves at once. Returns the text of
 * the status toast that `apply` gives, its concentration note, and its undo.
 */
export function changeWithStatus(apply: (entity: StrictEntity) => { entity: StrictEntity } & Said): Said {
  const result = changeWith(apply);
  if (result === null) return { status: "" };
  const { entity: _entity, ...said } = result;
  return said;
}

/**
 * Applies an action to the play state of the open character as one sheet change: it saves at once. The action gets the
 * play state of the record as it is now. Returns what it gives the status toast.
 */
export const changePlay = (action: PlayAction): Said =>
  changeWithStatus((entity) => applyPlay(engine(), entity, characterContent(useHomebrew.getState().content, useCharacter.getState().custom), action));
