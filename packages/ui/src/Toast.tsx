import { type FocusEvent, type PointerEvent, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Button, XButton } from "./Button.tsx";

/** The time in ms that a status text shows, when the pointer and the focus are not on the toast. */
export const TOAST_DURATION = 6000;
/**
 * The time in ms of the fade at the end. With `prefers-reduced-motion: reduce` there is no fade, and the text stays for
 * this time. It must be the same as the time of the `ui-toast-out` animation in toast.css.
 */
const FADE_OUT_MS = 200;

/** A button of the toast. `label` is its text; `name` is its accessible name when the label alone does not say what it acts on. */
export interface ToastAction {
  label: string;
  name?: string;
  onClick: () => void;
}

/** A note of the toast: its text and its one action, for example "Dismiss". */
export interface ToastNote {
  text: ReactNode;
  action: ToastAction;
}

/** The look of a status text: "status" for what an action did, "error" for a refusal (ORC-372). */
export type ToastTone = "status" | "error";

export interface ToastProps {
  /** The status text: what the last action did. "" shows no status. */
  status: string;
  /**
   * The one action of the status, for example "Undo", or null. Its button shows with the status, before the X, and
   * goes with it. After a click, the focus goes back as after the X. Give a new `statusKey` with a new action.
   */
  action?: ToastAction | null;
  /** Changes with each new status text, also for the same text, so that it shows again and a screen reader says it again. */
  statusKey: number;
  /** The note above the status, or null. It stays until the owner takes it away, for example after its action. */
  note?: ToastNote | null;
  /** The name of the status region of the note, for example "Concentration note". */
  noteName?: string;
  /** The time in ms that the status shows. */
  duration?: number;
  /**
   * "status" (the default): what an action did, on the plain surface. "error": a refusal, for example "The value is
   * from 1 to 20.", on the danger red (ORC-372).
   */
  tone?: ToastTone;
}

type Phase = "open" | "leaving" | "closed";

/**
 * A toast at the bottom centre of the screen, above the safe area. It takes no space in the page, so a text that
 * comes and goes moves nothing. It shows one status text, which hides after `duration`, and one note above it,
 * which stays. Only its buttons take taps: a tap on the text or the note goes to the page under it (ORC-486). The
 * status does not hide while the pointer is on a button of the toast or the focus is in it; the time starts again
 * when they leave. A refusal (tone "error") shows above the popups and menus. A new `statusKey` replaces the text and
 * starts the time again. The X of the status ("Dismiss the message") hides it at once (ORC-372). The status can have one `action`
 * button before the X, for example "Undo". The status and the note are polite live regions that are always in the
 * page; the X and the action are out of the region, so a screen reader does not read them with the text. The toast is in a portal at the end of the body.
 */
export function Toast({ status, statusKey, action = null, note = null, noteName = "Note", duration = TOAST_DURATION, tone = "status" }: ToastProps) {
  const root = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const held = hover || focus;
  // The key of the status that the time hid, and how far: "leaving" during the fade, then "closed".
  const [hidden, setHidden] = useState<{ key: number; phase: Exclude<Phase, "open"> } | null>(null);
  const phase: Phase = status === "" ? "closed" : hidden?.key === statusKey ? hidden.phase : "open";

  useEffect(() => {
    if (phase !== "open" || held) return;
    const timer = setTimeout(() => setHidden({ key: statusKey, phase: "leaving" }), duration);
    return () => clearTimeout(timer);
  }, [phase, held, statusKey, duration]);
  useEffect(() => {
    if (phase !== "leaving") return;
    const timer = setTimeout(() => setHidden({ key: statusKey, phase: "closed" }), FADE_OUT_MS);
    return () => clearTimeout(timer);
  }, [phase, statusKey]);

  // The element that had the focus before it came into the toast. After the note's action takes the note away, or the
  // X or the action of the status hides it, the focus goes back to it, so it does not fall to the body. `restore` is the
  // part whose button took the click; for the status, with the key of that status, because its action replaces it.
  const cameFrom = useRef<HTMLElement | null>(null);
  const restore = useRef<{ from: "note" } | { from: "status"; key: number } | null>(null);
  useLayoutEffect(() => {
    const clicked = restore.current;
    if (clicked === null) return;
    // Wait until the button that took the click is gone.
    if (clicked.from === "note" ? note !== null && phase !== "closed" : phase !== "closed" && statusKey === clicked.key) return;
    restore.current = null;
    const active = document.activeElement;
    if ((active === null || active === document.body) && cameFrom.current?.isConnected) cameFrom.current.focus();
    if (!root.current?.contains(document.activeElement)) setFocus(false);
  }, [note, phase, statusKey]);
  // A click on the note's action, or on the X or the action of the status, takes away the element under the pointer,
  // and the browser can then send no pointerleave. When the note or the status goes away, or the action replaces the
  // status, the toast is held only if the pointer is still on it. The test is a hit test at the last point of the
  // pointer, because `:hover` can stay on the parent of the removed element.
  const pointer = useRef<{ x: number; y: number } | null>(null);
  const statusShown = phase === "closed" ? null : statusKey;
  useLayoutEffect(() => {
    if (note !== null && statusShown !== null) return;
    const at = pointer.current;
    // jsdom has no elementFromPoint.
    const under = at && document.elementFromPoint?.(at.x, at.y);
    if (!(under && root.current?.contains(under))) setHover(false);
  }, [note, statusShown]);

  const track = (event: PointerEvent) => {
    pointer.current = { x: event.clientX, y: event.clientY };
  };
  const hold = (event: PointerEvent) => {
    track(event);
    setHover(true);
    // A pointer that comes back during the fade keeps the text.
    setHidden((last) => (last?.phase === "leaving" ? null : last));
  };
  const onFocus = (event: FocusEvent) => {
    if (!focus && event.relatedTarget instanceof HTMLElement && !root.current?.contains(event.relatedTarget)) cameFrom.current = event.relatedTarget;
    setFocus(true);
  };
  const onBlur = (event: FocusEvent) => {
    if (!(event.relatedTarget instanceof Node && root.current?.contains(event.relatedTarget))) setFocus(false);
  };

  return createPortal(
    <div
      ref={root}
      className="ui-toast"
      onPointerEnter={hold}
      onPointerMove={track}
      onPointerDown={track}
      onPointerLeave={() => setHover(false)}
      onFocus={onFocus}
      onBlur={onBlur}
    >
      {/* aria-live too: a modal dialog hides the rest of the page from a screen reader, but not a live region. */}
      <div role="status" aria-live="polite" aria-label={noteName} data-toast-note="" className="ui-toast-region">
        {note && (
          <div className="ui-toast-note">
            <div className="ui-toast-note-paper">
              <p className="ui-toast-note-text">{note.text}</p>{" "}
              <Button
                size="small"
                aria-label={note.action.name}
                onClick={() => {
                  restore.current = { from: "note" };
                  note.action.onClick();
                }}
              >
                {note.action.label}
              </Button>
            </div>
          </div>
        )}
      </div>
      <div className="ui-toast-line">
        <div role="status" aria-live="polite" data-toast-status="" data-tone={tone === "error" ? "error" : undefined} className="ui-toast-region">
          {phase !== "closed" && (
            // The key makes a new element for each status, so the same text shows again with its fade in.
            <p key={statusKey} className="ui-toast-status" data-leaving={phase === "leaving" ? "" : undefined}>
              {status}
            </p>
          )}
        </div>
        {phase !== "closed" && action && (
          <Button
            key={`action-${statusKey}`}
            size="small"
            aria-label={action.name}
            className="ui-toast-action"
            onClick={() => {
              restore.current = { from: "status", key: statusKey };
              action.onClick();
            }}
          >
            {action.label}
          </Button>
        )}
        {phase !== "closed" && (
          <XButton
            key={statusKey}
            size="small"
            aria-label="Dismiss the message"
            className="ui-toast-x"
            onClick={() => {
              restore.current = { from: "status", key: statusKey };
              setHidden({ key: statusKey, phase: "closed" });
            }}
          />
        )}
      </div>
    </div>,
    document.body,
  );
}
