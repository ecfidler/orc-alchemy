// The note with Undo after a new level (ORC-607, docs/design/level-up.md "The note with Undo"), which the sheet and the
// builder show at the place of the concentration note.
import type { ToastNote } from "@orc-alchemy/ui";
import { useCallback, useState } from "react";
import type { StrictEntity } from "../engine/engine.ts";
import { useCharacter } from "../state/character.ts";

/** The name of the region of the note, for a screen reader. */
export const LEVEL_UP_NOTE = "Level up note";

/** What the Level up popup gives at its end. */
export interface LevelUpEnd {
  /** The character with the level and its play state (levelUpEnd), and its custom content. */
  entity: StrictEntity;
  custom: object | undefined;
  /** The text of the note: "Wren Calloway is now level 3." */
  text: string;
}

export interface LevelUpNoteState {
  /** The note for the toast, or null. */
  note: ToastNote | null;
  /** Gives the open character the level, as one change, and shows the note. */
  end: (end: LevelUpEnd) => void;
  /** Hides the note while the Level up popup is open. */
  cover: (covered: boolean) => void;
}

/**
 * The note of the last new level on this page. It has no timer: it goes with its X, with the next change of the
 * character (`changes` of the store), and with the page. Undo puts back the character from before the level, with its
 * play state and its custom content, as one change. That copy is in memory only. `save` is the kind of change of the
 * page, and `say` shows a text in its status toast; it does not have to stay the same.
 */
export function useLevelUpNote(save: "sheetChangeWithCustom" | "updateWithCustom", say: (text: string) => void): LevelUpNoteState {
  const [last, setLast] = useState<{ text: string; before: Pick<LevelUpEnd, "entity" | "custom">; changes: number } | null>(null);
  const [covered, cover] = useState(false);
  const changes = useCharacter((state) => state.changes);
  const end = useCallback(
    ({ entity, custom, text }: LevelUpEnd) => {
      const before = useCharacter.getState();
      if (before.entity === null) return;
      before[save](custom, () => entity);
      setLast({ text, before: { entity: before.entity, custom: before.custom }, changes: useCharacter.getState().changes });
    },
    [save],
  );
  if (last === null || last.changes !== changes || covered) return { note: null, end, cover };
  const undo = () => {
    useCharacter.getState()[save](last.before.custom, () => last.before.entity);
    say("Level up undone.");
  };
  const note = {
    text: last.text,
    action: { label: "Undo", name: "Undo the level", onClick: undo },
    dismiss: { name: "Dismiss the level up note", onClick: () => setLast(null) },
  };
  return { note, end, cover };
}
