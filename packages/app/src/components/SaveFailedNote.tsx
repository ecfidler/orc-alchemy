// The note of a failed save (docs/design/spells-panel.md "A failed save"). The
// shell shows it at the top of the app, and the Spells panel shows it under
// its header. The two use this part, so the text and the "Try again" button
// have one home.
import { AlertNote, Button } from "@orc-alchemy/ui";
import { useState } from "react";
import { flushAutosave } from "../state/character.ts";
import { useStorage } from "../storage/characters.ts";

/**
 * True while the note of a failed save shows: a save failed, and the storage
 * is not in memory and not outdated. In those two states the shell shows its
 * own note, which tells the user what to do.
 */
export function useSaveFailed(): boolean {
  return useStorage((state) => state.failed && !state.inMemory && !state.outdated);
}

/**
 * The alert note of a failed save. Its "Try again" button saves the pending changes of the open character again. The
 * button is busy while the save runs, and a click then does nothing. When the save fails again, the second sentence
 * changes, so the alert speaks again and the user knows that the retry ran. Each later failure puts the sentence in
 * again, so the alert speaks each time (ORC-487).
 */
export function SaveFailedNote() {
  const [busy, setBusy] = useState(false);
  const [failures, setFailures] = useState(0);
  const retry = () => {
    if (busy) return;
    setBusy(true);
    flushAutosave()
      .catch((error) => {
        console.error(error);
        setFailures((count) => count + 1);
      })
      .finally(() => setBusy(false));
  };
  return (
    <AlertNote tone="failed">
      <b>Saving to this browser failed.</b>{" "}
      <span key={failures}>{failures > 0 ? "Still not saved. Your changes stay on this screen while it is open." : "Recent changes may not be kept."}</span>{" "}
      <Button variant="link" aria-busy={busy || undefined} onClick={retry}>
        Try again
      </Button>
    </AlertNote>
  );
}
