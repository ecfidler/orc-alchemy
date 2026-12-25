// The sheet change with the text of its status toast, which the handlers of the sheet page and
// the writes of the Inventory (items/inventory-writes.ts) share (ORC-558), and the change of the play state (ORC-543).
import { evaluationOf, type PlayedEntity } from "../engine/character-2014.ts";
import { characterContent } from "../engine/custom.ts";
import { applyPlay, type PlayAction, type Said } from "../engine/play-change.ts";
import type { SpellRef } from "../engine/sheet.ts";
import { setPrepared } from "../engine/spells.ts";
import { useCharacter } from "./character.ts";
import { useHomebrew } from "./homebrew.ts";

/** What the open character builds against now. */
const openContent = () => characterContent(useHomebrew.getState().content, useCharacter.getState().custom);

/**
 * Applies `apply` as one sheet change: it saves at once. `apply` gives what it changes, the entity, the play state or
 * the two, with other values, such as the undo of a remove. Returns the other values.
 */
export function changeWith<R extends Partial<PlayedEntity>>(apply: (character: PlayedEntity) => R): Omit<R, keyof PlayedEntity> | null {
  const results: R[] = [];
  useCharacter.getState().sheetChange((character) => {
    const result = apply(character);
    results.push(result);
    const { entity = character.entity, play = character.play } = result;
    return { entity, play };
  });
  const [result] = results;
  if (result === undefined) return null;
  const { entity: _entity, play: _play, ...others } = result;
  return others;
}

/**
 * Applies `apply` as one sheet change: it saves at once. Returns the text of
 * the status toast that `apply` gives, its concentration note, and its undo.
 */
export const changeWithStatus = (apply: (character: PlayedEntity) => Partial<PlayedEntity> & Said): Said => changeWith(apply) ?? { status: "" };

/**
 * Applies an action to the play state of the open character as one sheet change: it saves at once. The action gets the
 * play state of the record as it is now. Returns what it gives the status toast.
 */
export const changePlay = (action: PlayAction): Said => changeWithStatus((character) => applyPlay(character, openContent(), action));

/** Prepares a spell of a class, or stops preparing it, as one sheet change (ORC-287). */
export const prepareSpell = (spell: SpellRef, prepared: boolean) =>
  useCharacter.getState().sheetChange(({ entity }) => ({ entity: setPrepared(evaluationOf(entity, openContent()), spell.source, spell.key, prepared) }));
