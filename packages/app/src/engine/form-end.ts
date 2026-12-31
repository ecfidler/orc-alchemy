// The texts of a form that ends by itself (ORC-663, docs/design/wild-shape.md "A form that ends by itself" and "Undo of a
// form"): the actions that can end a form add them to their own text.
import type { PlayForm, PlayState } from "./engine-2014.ts";
import type { PlayChange } from "./play-change.ts";

/** The text of a form that starts, or that Undo puts back: "Transformed: Wolf." */
export const transformedText = ({ creature }: Pick<PlayForm, "creature">) => `Transformed: ${creature.name}.`;

/** The text of a form that ended: "Turned back from Wolf." */
export const turnedBackText = ({ creature }: Pick<PlayForm, "creature">) => `Turned back from ${creature.name}.`;

/** The texts as one, without the empty ones. */
export const sentences = (...texts: readonly string[]) => texts.filter(Boolean).join(" ");

/** The note of a form that ended stays, and has an Undo. `undone` is the first part of the text after the Undo. */
export const formEndNote = (before: PlayState, form: PlayForm, undone = ""): Pick<PlayChange, "undo" | "stays"> => ({
  undo: { text: sentences(undone, transformedText(form)), play: before },
  stays: true,
});

/**
 * The change of an action that can end a form. When the form of `before` ended, the text also says so, it stays, and it has
 * an Undo. `undone` is the first part of the text after the Undo: "Unconscious removed."
 */
export function withFormEnd(before: PlayState, change: PlayChange, undone = ""): PlayChange {
  const { form } = before;
  if (!form || change.play.form) return change;
  return { ...change, status: sentences(change.status, turnedBackText(form)), ...formEndNote(before, form, undone) };
}
