// The note of a failed save (docs/design/spells-panel.md "A failed save"). The
// shell shows it at the top of the app, and the Spells panel shows it under
// its header. The two use this part, so the text and the "Try again" button
// have one home.
import { AlertNote, Button } from "@orc-alchemy/ui";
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

/** The alert note of a failed save. Its "Try again" button saves the pending changes of the open character again. */
export function SaveFailedNote() {
  return (
    <AlertNote tone="failed">
      <b>Saving to this browser failed.</b> Recent changes may not be kept.{" "}
      <Button variant="link" onClick={() => flushAutosave().catch(console.error)}>
        Try again
      </Button>
    </AlertNote>
  );
}
