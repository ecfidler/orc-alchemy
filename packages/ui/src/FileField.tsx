import { type DragEvent, type ReactNode, useId, useRef, useState } from "react";
import { PixelIcon } from "./Icon.tsx";

export type FileFieldProps = {
  /** The text of the button, and the name of the file input, for example "Load a file". */
  label: string;
  /** Gets the chosen or dropped file. While the promise that it gives is on its way, the field is busy and takes no other file. */
  onFile: (file: File) => void | Promise<void>;
  /** The file types that the file dialog shows, as the `accept` of a file input, for example ".csv". A dropped file is not checked. */
  accept?: string;
  /** A line under the button that says which file to choose, for example "A .csv file from the bank". It describes the input. */
  hint?: ReactNode;
  disabled?: boolean;
  /** Layout classes, for example a width. */
  className?: string;
};

/** True when the drag holds files, not text or a link. */
const hasFiles = (event: DragEvent) => event.dataTransfer.types.includes("Files");

/**
 * A box that takes one file: a button that opens the file dialog, or a file
 * dropped on the box. The button is a label around a native file input that
 * only a screen reader sees, so the input has the focus, the keys and the
 * name, and a test can set its files. The input is cleared after each
 * choice, so the same file can be chosen again. While `onFile` is on its
 * way, the button has the pressed look and the box says which file it reads.
 */
export function FileField({ label, onFile, accept, hint, disabled = false, className }: FileFieldProps) {
  const hintId = useId();
  const [busy, setBusy] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  // dragenter and dragleave fire for each part of the box, so a count tells when the drag leaves the box itself.
  const depth = useRef(0);
  const off = disabled || busy !== null;

  async function take(file: File | undefined) {
    if (!file || off) return;
    setBusy(file.name);
    try {
      await onFile(file);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div
      className={className ? `ui-file-field ${className}` : "ui-file-field"}
      data-over={over ? "" : undefined}
      onDragEnter={(event) => {
        if (!hasFiles(event)) return;
        event.preventDefault();
        depth.current += 1;
        if (!off) setOver(true);
      }}
      onDragOver={(event) => {
        if (!hasFiles(event)) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = off ? "none" : "copy";
      }}
      onDragLeave={() => {
        depth.current = Math.max(0, depth.current - 1);
        if (depth.current === 0) setOver(false);
      }}
      onDrop={(event) => {
        if (!hasFiles(event)) return;
        event.preventDefault();
        depth.current = 0;
        setOver(false);
        void take(event.dataTransfer.files[0]);
      }}
    >
      <div className="ui-file-field-row">
        <label
          className="ui-button ui-file-field-button"
          data-variant="ghost"
          data-size="normal"
          data-disabled={disabled ? "" : undefined}
          aria-busy={busy !== null || undefined}
        >
          <input
            type="file"
            accept={accept}
            // Busy does not disable the input, so it keeps the focus; a click then opens no dialog.
            disabled={disabled}
            aria-label={label}
            aria-describedby={hint ? hintId : undefined}
            aria-busy={busy !== null || undefined}
            className="ui-file-field-input"
            onClick={(event) => {
              if (busy !== null) event.preventDefault();
            }}
            onChange={(event) => {
              const input = event.target;
              const file = input.files?.[0];
              input.value = "";
              void take(file);
            }}
          />
          <PixelIcon name="import" />
          {label}
        </label>
        {busy === null && (
          <span className="ui-file-field-drop" aria-hidden="true" hidden={disabled}>
            or drop the file here
          </span>
        )}
        <span role="status" className="ui-file-field-busy">
          {busy !== null && `Reading ${busy}…`}
        </span>
      </div>
      {hint && (
        <p id={hintId} className="ui-file-field-hint">
          {hint}
        </p>
      )}
    </div>
  );
}
