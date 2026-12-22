import type { ReactNode } from "react";

const TONE_LABEL = { act: "Action needed", failed: "Failed", info: "Note" } as const;

/** The alert notes at the top of the page column, in the order given. */
export function AlertNotes({ children }: { children: ReactNode }) {
  return <div className="ui-alert-notes">{children}</div>;
}

/**
 * A flat note the width of the page column. The tone gives the meaning:
 * "act" (yellow) when the user must act, "failed" (red) when something
 * failed, "info" (blue) for information. An "info" note always has a
 * dismiss button; the other tones have none. A button or link in the
 * message is its action. `dismissName` is the accessible name of the
 * dismiss button, "Dismiss" by default, for a page with more than one
 * note.
 */
export function AlertNote(props: { children: ReactNode } & ({ tone: "act" | "failed" } | { tone: "info"; onDismiss: () => void; dismissName?: string })) {
  const { tone, children } = props;
  return (
    <div className="ui-alert-note" data-tone={tone} role={tone === "info" ? "status" : "alert"}>
      <span className="ui-alert-note-tone">{TONE_LABEL[tone]}</span>
      <span className="ui-alert-note-message">{children}</span>
      {props.tone === "info" && (
        <button type="button" className="ui-alert-note-dismiss" aria-label={props.dismissName ?? "Dismiss"} onClick={props.onDismiss}>
          ×
        </button>
      )}
    </div>
  );
}
