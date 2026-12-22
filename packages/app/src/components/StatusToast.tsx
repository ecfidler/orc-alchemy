// The status toast of the sheet page (ORC-326, docs/design/sheet-interactivity.md
// "The status toast"): the text of the last action, and the concentration note
// after Damage with a concentration mark (ORC-322). It is at the bottom of the
// screen and takes no space in the sheet, so a text that comes and goes moves
// nothing. The route gives the text and the note in the play props. The text
// of a cast has an Undo button (ORC-502).
import { Toast } from "@orc-alchemy/ui";
import { concentrationNoteText } from "../engine/conditions.ts";
import type { SheetPlay } from "../engine/sheet-play.ts";
import { useMarkName } from "../state/spell-records.ts";

export function StatusToast({
  play,
  onOpen,
}: {
  play: Pick<SheetPlay, "status" | "statusKey" | "statusRefused" | "onUndo" | "concentrationNote" | "onDismissNote">;
  /** The button "Open" of the add of a custom item, which opens the item in the Inventory popup (ORC-559). */
  onOpen?: () => void;
}) {
  const note = play.concentrationNote ?? null;
  const name = useMarkName(note?.spell ?? "");
  return (
    <Toast
      status={play.status}
      statusKey={play.statusKey ?? 0}
      tone={play.statusRefused ? "error" : "status"}
      action={play.onUndo ? { label: "Undo", onClick: play.onUndo } : onOpen ? { label: "Open", onClick: onOpen } : null}
      noteName="Concentration note"
      note={
        note && {
          text: concentrationNoteText(name, note.dc),
          action: { label: "Dismiss", name: "Dismiss the concentration note", onClick: play.onDismissNote },
        }
      }
    />
  );
}
