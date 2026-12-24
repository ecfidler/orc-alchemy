// The delete of a row of a list (ORC-489, docs/design/homebrew-forms.md
// "Delete of a row"): the X removes the row at once, and a blue note with
// Undo puts it back, as the Remove of a modifier does. A wrong click then
// costs one more click, and not the changes of the form.
import { AlertNote, Button } from "@orc-alchemy/ui";
import { type ReactNode, useRef, useState } from "react";
import { useAfterRender } from "./fields.tsx";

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
 * `clear()` takes the note away with no Undo and does not move the focus, for an edit after which Undo can break a
 * rule of the list (ORC-512). `name` ends the names of Undo and of the dismiss button, for a page with more than one
 * list: "Undo, Wand of Embers".
 */
export function useRowUndo<T>(
  rows: T[],
  setRows: (rows: T[]) => void,
  name?: string,
): {
  remove: (index: number, text: string) => void;
  clear: () => void;
  note: ReactNode;
} {
  const [last, setLast] = useState<Removed<T> | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const afterRender = useAfterRender();
  const remove = (index: number, text: string) => {
    setLast({ text, row: rows[index], index });
    setRows(rows.filter((_, i) => i !== index));
    afterRender(() => box.current?.querySelector<HTMLElement>(".ui-alert-note-message button")?.focus());
  };
  // The note goes away, so the focus goes to the add button after it.
  const close = () => {
    const next = box.current?.nextElementSibling;
    if (next instanceof HTMLElement) next.focus();
    setLast(null);
  };
  const note = last && (
    <div ref={box} className="mt-[10px]">
      <AlertNote tone="info" onDismiss={close} dismissName={name && `Dismiss, ${name}`}>
        {last.text}{" "}
        <Button
          variant="link"
          aria-label={name && `Undo, ${name}`}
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
  return { remove, clear: () => setLast(null), note };
}
