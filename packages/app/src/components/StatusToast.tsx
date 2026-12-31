// The status toast of the sheet page (ORC-326, docs/design/sheet-interactivity.md
// "The status toast"): the text of the last action, and the concentration note
// after Damage with a concentration mark (ORC-322). It is at the top of the
// screen and takes no space in the sheet, so a text that comes and goes moves
// nothing. The route gives the text and the note in the play props. The text
// of a cast has an Undo button (ORC-502). The note of a new level takes the
// place of the concentration note (ORC-607). The note of a form that ended by
// itself is under the concentration note (ORC-663).

import { Toast } from "@orc-alchemy/ui";
import type { RefObject } from "react";
import { concentrationNoteText } from "../engine/conditions.ts";
import type { SheetPlay } from "../engine/sheet-play.ts";
import { LEVEL_UP_NOTE, levelUpToastNote } from "../level-up/level-up-note.ts";
import { useMarkName } from "../state/character.ts";

export function StatusToast({
  play,
  heading,
  onOpen,
}: {
  play: Pick<SheetPlay, "status" | "statusKey" | "statusRefused" | "onUndo" | "concentrationNote" | "onDismissNote" | "levelUpNote" | "formNote">;
  /** The heading of the sheet. It gets the focus when the element that had it is gone, for example with a level that Undo removes. */
  heading: RefObject<HTMLElement | null>;
  /** The button "Open" of the add of a custom item, which opens the item in the Inventory popup (ORC-559). */
  onOpen?: () => void;
}) {
  const note = play.concentrationNote ?? null;
  const levelUpNote = play.levelUpNote ?? null;
  const { formNote } = play;
  const name = useMarkName(note?.spell ?? "");
  return (
    <Toast
      status={play.status}
      statusKey={play.statusKey ?? 0}
      tone={play.statusRefused ? "error" : "status"}
      action={play.onUndo ? { label: "Undo", onClick: play.onUndo } : onOpen ? { label: "Open", onClick: onOpen } : null}
      fallbackFocus={heading}
      secondNoteName="Form note"
      secondNote={
        formNote
          ? {
              text: formNote.text,
              action: { label: "Undo", onClick: formNote.onUndo },
              dismiss: { name: "Dismiss the form note", onClick: formNote.onDismiss },
            }
          : null
      }
      noteName={levelUpNote ? LEVEL_UP_NOTE : "Concentration note"}
      note={
        levelUpNote
          ? levelUpToastNote(levelUpNote)
          : note && {
              text: concentrationNoteText(name, note.dc),
              dismiss: { name: "Dismiss the concentration note", onClick: play.onDismissNote },
            }
      }
    />
  );
}
