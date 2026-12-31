// What the status toast of the sheet page shows (docs/design/sheet-interactivity.md "The status toast"): the text of the
// last action with what the toast keeps for it, and the note of a form that ended by itself (ORC-663,
// docs/design/wild-shape.md "A form that ends by itself").
import { useState } from "react";
import type { ConcentrationNote } from "../engine/conditions.ts";
import { type PlayUndo, type Said, undoChange } from "../engine/play-change.ts";
import type { SheetPlay, UndoNote } from "../engine/sheet-play.ts";
import { useCharacter } from "../state/character.ts";
import { changePlay } from "../state/sheet-change.ts";

/**
 * What a toast of the sheet keeps with its text: the concentration note, the undo of a cast or of a form, the undo of a change of an
 * item (a remove, a Use, the way back to the source of the uses) as one sheet change, and the added item.
 */
export type StatusParts = { note?: ConcentrationNote; undo?: PlayUndo; itemUndo?: () => void; item?: string };

/** The parts that go with the text of the toast. */
const NO_UNDO = { undo: undefined, itemUndo: undefined, item: undefined };

/**
 * The toast of the character `id` (ORC-326): what the last action changed, also a cast in the Spells panel. It starts
 * empty, and it belongs to its character. Each action gives the text a new key, so that the toast shows a text that is the
 * same as the last one again, and a screen reader reads it again. The concentration note comes with Damage; the next
 * action, or its X, removes it (ORC-322). A refusal (ORC-486), for example an empty Amount field, shows on a red note and
 * keeps the note of the last action. The text of a cast keeps what the cast changed, for its Undo button (ORC-502), and the
 * text of the remove of an item keeps the item (ORC-558). Each other action takes it away.
 *
 * The note of a form that ended by itself is in memory only. As the note of a new level, it has no timer and goes with the
 * next change of the character (`changes` of the store).
 */
export function useSheetStatus(id: string | undefined) {
  const [status, setStatus] = useState<{ id: string | undefined; text: string; key: number; refused?: boolean } & StatusParts>({
    id: undefined,
    text: "",
    key: 0,
  });
  const [ended, setEnded] = useState<{ text: string; undo?: PlayUndo; changes: number } | null>(null);
  const changes = useCharacter((state) => state.changes);
  const text = status.id === id ? status.text : "";
  // The undo and the item of the toast stay only while the toast of this character shows its text.
  const { undo, itemUndo, item } = text !== "" ? status : NO_UNDO;

  const say = (said: string, parts: StatusParts = {}) => setStatus((last) => ({ id, text: said, key: last.key + 1, ...parts }));
  /** Shows what a change of the play state says. */
  const tell = ({ status: said, note, undo: before, stays }: Said) => {
    if (!stays) return say(said, { note, undo: before });
    say("", { note });
    setEnded({ text: said, undo: before, changes: useCharacter.getState().changes });
  };
  const undoPlay = (before: PlayUndo) => tell(changePlay(undoChange(before)));

  const formNote: UndoNote | null =
    ended && ended.changes === changes ? { text: ended.text, onUndo: () => ended.undo && undoPlay(ended.undo), onDismiss: () => setEnded(null) } : null;
  const play: Pick<SheetPlay, "status" | "statusKey" | "statusRefused" | "onUndo" | "concentrationNote" | "onDismissNote" | "statusItem" | "formNote"> = {
    status: text,
    statusKey: status.key,
    statusRefused: status.refused,
    // The Undo of a change of an item has no text of its own: the item is back as it was.
    onUndo: undo
      ? () => undoPlay(undo)
      : itemUndo &&
        (() => {
          itemUndo();
          say("");
        }),
    concentrationNote: status.id === id ? status.note : undefined,
    onDismissNote: () => setStatus((last) => ({ ...last, ...NO_UNDO, note: undefined })),
    statusItem: item,
    formNote,
  };
  return {
    say,
    tell,
    refuse: (said: string) => setStatus((last) => ({ ...last, ...NO_UNDO, id, text: said, key: last.key + 1, refused: true })),
    /** A change of the spent slots keeps the text of the toast, but it is the next action, so it takes the note and the undo away. */
    dropNote: play.onDismissNote,
    /** A rest dialog covers the sheet: its status text hides, and the notes stay (ORC-486). */
    hideText: () => setStatus((last) => ({ ...last, ...NO_UNDO, id, text: "", key: last.key + 1, refused: false })),
    play,
  };
}
