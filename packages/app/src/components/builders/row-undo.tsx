// The delete of a row of a list (ORC-489, docs/design/homebrew-forms.md
// "Delete of a row"): the X removes the row at once, and a blue note with
// Undo puts it back, as the Remove of a modifier does. A wrong click then
// costs one more click, and not the changes of the form.
import { AlertNote, Button } from "@orc-alchemy/ui";
import { type ReactNode, useEffect, useRef, useState } from "react";

interface Removed<T> {
  text: string;
  row: T;
  index: number;
}

/**
 * The X and the Undo note of a list. `rows` is the list now, and `setRows` stores a new list. `remove(index, text)` is
 * for the X of a row: text is the note, such as "Removed spell 2.". `note` is the note of the last removed row, or
 * null: put it directly before the add button of the list. After the X the focus is on Undo. Undo puts the row back at
 * its place, or at the end of a list that is shorter now. After Undo or Dismiss the focus is on the add button.
 */
export function useRowUndo<T>(rows: T[], setRows: (rows: T[]) => void): { remove: (index: number, text: string) => void; note: ReactNode } {
  const [last, setLast] = useState<Removed<T> | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const toUndo = useRef(false);
  useEffect(() => {
    if (!toUndo.current) return;
    toUndo.current = false;
    box.current?.querySelector<HTMLElement>(".ui-alert-note-message button")?.focus();
  });
  const remove = (index: number, text: string) => {
    setLast({ text, row: rows[index], index });
    setRows(rows.filter((_, i) => i !== index));
    toUndo.current = true;
  };
  // The note goes away, so the focus goes to the add button after it.
  const close = () => {
    const next = box.current?.nextElementSibling;
    if (next instanceof HTMLElement) next.focus();
    setLast(null);
  };
  const note = last && (
    <div ref={box} className="mt-[10px]">
      <AlertNote tone="info" onDismiss={close}>
        {last.text}{" "}
        <Button
          variant="link"
          onClick={() => {
            const at = Math.min(last.index, rows.length);
            setRows([...rows.slice(0, at), last.row, ...rows.slice(at)]);
            close();
          }}
        >
          Undo
        </Button>
      </AlertNote>
    </div>
  );
  return { remove, note };
}

/** The muted line under a row that holds an empty select: the row saves, and it gives the character nothing (ORC-489). */
export function NotComplete({ className }: { className?: string }) {
  return <p className={`text-[14.5px] text-ink-muted ${className ?? ""}`}>Not complete. This row gives nothing.</p>;
}

/**
 * The classes of row n of a list whose rows have the same fields as the row above when `same` is true: at 720px and
 * wider, the labels of such a row do not show, because the labels of the first row of the run are above them
 * (ORC-489). Each select keeps its accessible name. A narrow page keeps each label, because a row wraps there.
 */
export const rowLabels = (same: boolean) => (same ? "min-[720px]:[&_.ui-label]:hidden" : "");
