import { useEffect, useRef, useState } from "react";
import { sendNote } from "./host.ts";

type Status = "idle" | "sending" | "sent" | "copied" | "failed";

const STATUS_TEXT: Record<Status, string> = {
  idle: "",
  sending: "Sending...",
  sent: "Sent to the thread.",
  copied: "This page cannot send it, so the note is on the clipboard. Paste it in the thread.",
  failed: "This page cannot send or copy the note. Copy the text below and paste it in the thread.",
};

/**
 * The note on the current variant. Send posts it as a comment to the Claude thread that watches the Artifact, with
 * the variant and its state, so the note needs no "in variant B, after I opened the dialog".
 */
export function NotePanel({
  variantLabel,
  compose,
  anchor,
  onClose,
}: {
  variantLabel: string;
  compose: (note: string) => string;
  anchor: () => Element;
  onClose: () => void;
}) {
  const [note, setNote] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const field = useRef<HTMLTextAreaElement>(null);

  useEffect(() => field.current?.focus(), []);

  const send = async () => {
    setStatus("sending");
    const result = await sendNote(compose(note), anchor());
    setStatus(result);
    if (result === "sent") setNote("");
  };

  return (
    <section className="proto-note" aria-label="Note on this variant" onKeyDown={(event) => event.key === "Escape" && onClose()}>
      <label htmlFor="proto-note-text">
        Note on <b>{variantLabel}</b>. The variant and its state go with it.
      </label>
      <textarea id="proto-note-text" ref={field} rows={3} value={note} onChange={(event) => setNote(event.target.value)} />
      <div className="proto-note-row">
        <button type="button" className="proto-button solid" disabled={status === "sending" || note.trim() === ""} onClick={send}>
          Send note
        </button>
        <button type="button" className="proto-button" onClick={onClose}>
          Close
        </button>
        <span role="status">{STATUS_TEXT[status]}</span>
      </div>
      {status === "failed" && <textarea readOnly rows={6} value={compose(note)} aria-label="The note to copy" />}
    </section>
  );
}
