import { type FocusEvent, type PointerEvent, type ReactNode, type RefObject, useEffect, useLayoutEffect, useRef, useState } from "react";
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

/**
 * A note of the toast: its text and its buttons. `dismiss` gives it an X that only closes it, with `name` as the
 * accessible name, for example "Dismiss the concentration note". `action` is for a button that does something else, for
 * example "Try again". The owner takes the note away after the click.
 */
export interface ToastNote {
  text: ReactNode;
  dismiss?: { name: string; onClick: () => void };
  action?: ToastAction;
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
  /** The note above the status, or null. It stays until the owner takes it away, for example after a click on its X. */
  note?: ToastNote | null;
  /** A second note under the first one, or null: for an action that gives two. It stays as the first one does. */
  secondNote?: ToastNote | null;
  /**
   * Gets the focus after a click on a button of the note or the status, when the element that had the focus before is
   * gone, for example because the action removed it. The page does not scroll to it.
   */
  fallbackFocus?: RefObject<HTMLElement | null>;
  /** The name of the status region of the note, for example "Concentration note". */
  noteName?: string;
  /** The name of the status region of the second note. */
  secondNoteName?: string;
  /** The time in ms that the status shows. */
  duration?: number;
  /**
   * "status" (the default): what an action did, on a blue note. "error": a refusal, for example "The value is from 1 to
   * 20.", on a red note (ORC-372).
   */
  tone?: ToastTone;
}

type Phase = "open" | "leaving" | "closed";

/** The line of a note: its live region, which is always there, then its buttons. `press` takes the click on one of them. */
function NoteLine({ note, name, press }: { note: ToastNote | null; name: string; press: (act: () => void) => () => void }) {
  return (
    <div className="ui-toast-line">
      <div role="status" aria-live="polite" aria-label={name} data-toast-note="" className="ui-toast-region">
        {note && <p className="ui-toast-paper ui-toast-note">{note.text}</p>}
      </div>
      {note?.action && (
        <Button onClick={press(note.action.onClick)} aria-label={note.action.name} className="ui-toast-action">
          {note.action.label}
        </Button>
      )}
      {note?.dismiss && <XButton onClick={press(note.dismiss.onClick)} icon aria-label={note.dismiss.name} className="ui-toast-x" />}
    </div>
  );
}

/**
 * A toast at the top centre of the screen, below the safe area. Its status text and its note are two sticky notes with a
 * folded corner (ORC-578). It takes no space in the page, so a text that comes and goes moves nothing. It shows one
 * status text, which hides after `duration`, and one note above it, which stays, with room for a second one between them. Only its buttons take taps: a tap on
 * the text or the note goes to the page under it (ORC-486). The status does not hide while the pointer is on a button
 * of the toast or the focus is in it; the time starts again when they leave. A refusal (tone "error") shows above the
 * popups and menus. A new `statusKey` replaces the text and starts the time again. The X that closes the status or the
 * note is the same one, at the middle of the right side (ORC-578). The X of the status hides it at once (ORC-372). The
 * status and the note can each have one `action` button before the X, for example "Undo". The two are polite live
 * regions that are always in the page; the X and the action are out of the region, so a screen reader does not read them
 * with the text. The toast is in a portal at the end of the body.
 */
export function Toast({
  status,
  statusKey,
  action = null,
  note = null,
  noteName = "Note",
  secondNote = null,
  secondNoteName = "Second note",
  fallbackFocus,
  duration = TOAST_DURATION,
  tone = "status",
}: ToastProps) {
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

  // The element that had the focus before it came into the toast. After the X or the action takes the note away or
  // hides the status, the focus goes back to it, so it does not fall to the body. `restore` is the
  // part whose button took the click; for the status, with the key of that status, because its action replaces it.
  const cameFrom = useRef<HTMLElement | null>(null);
  const restore = useRef<{ from: "note" | "secondNote" } | { from: "status"; key: number } | null>(null);
  useLayoutEffect(() => {
    const clicked = restore.current;
    if (clicked === null) return;
    // Wait until the button that took the click is gone.
    const isThere = clicked.from === "status" ? statusKey === clicked.key : (clicked.from === "note" ? note : secondNote) !== null;
    if (isThere && phase !== "closed") return;
    restore.current = null;
    const active = document.activeElement;
    if ((active === null || active === document.body) && cameFrom.current) {
      if (cameFrom.current.isConnected) cameFrom.current.focus();
      else fallbackFocus?.current?.focus({ preventScroll: true });
    }
    if (!root.current?.contains(document.activeElement)) setFocus(false);
  }, [note, secondNote, phase, statusKey, fallbackFocus]);
  // A click on the X or the action of the note or the status takes away the element under the pointer,
  // and the browser can then send no pointerleave. When a note or the status goes away, or the action replaces the
  // status, the toast is held only if the pointer is still on it. The test is a hit test at the last point of the
  // pointer, because `:hover` can stay on the parent of the removed element.
  const pointer = useRef<{ x: number; y: number } | null>(null);
  const statusShown = phase === "closed" ? null : statusKey;
  useLayoutEffect(() => {
    if (note !== null && secondNote !== null && statusShown !== null) return;
    const at = pointer.current;
    // jsdom has no elementFromPoint.
    const under = at && document.elementFromPoint?.(at.x, at.y);
    if (!(under && root.current?.contains(under))) setHover(false);
  }, [note, secondNote, statusShown]);

  // The point of the last click on a button of the toast. After the note goes, the status moves up and its X comes under a
  // pointer that did not move, so the pointer holds the status again only when it leaves this point (ORC-578).
  const resting = useRef<{ x: number; y: number } | null>(null);

  const track = (event: PointerEvent) => {
    pointer.current = { x: event.clientX, y: event.clientY };
  };
  const hold = (event: PointerEvent) => {
    track(event);
    if (resting.current?.x === event.clientX && resting.current.y === event.clientY) return;
    resting.current = null;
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

  /** The click on a button of the note or the status: the focus goes back, and the pointer lets go of the toast. */
  const press = (from: NonNullable<typeof restore.current>, act: () => void) => () => {
    restore.current = from;
    resting.current = pointer.current;
    setHover(false);
    act();
  };

  return createPortal(
    <div
      ref={root}
      className="ui-toast"
      onPointerEnter={hold}
      onPointerMove={hold}
      onPointerDown={track}
      onPointerLeave={() => setHover(false)}
      onFocus={onFocus}
      onBlur={onBlur}
    >
      {/* aria-live too: a modal dialog hides the rest of the page from a screen reader, but not a live region. */}
      <NoteLine note={note} name={noteName} press={(act) => press({ from: "note" }, act)} />
      <NoteLine note={secondNote} name={secondNoteName} press={(act) => press({ from: "secondNote" }, act)} />
      <div className="ui-toast-line">
        <div role="status" aria-live="polite" data-toast-status="" data-tone={tone === "error" ? "error" : undefined} className="ui-toast-region">
          {phase !== "closed" && (
            // The key makes a new element for each status, so the same text shows again with its fade in.
            <p key={statusKey} className="ui-toast-paper ui-toast-status" data-leaving={phase === "leaving" ? "" : undefined}>
              {status}
            </p>
          )}
        </div>
        {phase !== "closed" && action && (
          <Button
            key={`action-${statusKey}`}
            aria-label={action.name}
            className="ui-toast-action"
            onClick={press({ from: "status", key: statusKey }, action.onClick)}
          >
            {action.label}
          </Button>
        )}
        {phase !== "closed" && (
          <XButton
            key={statusKey}
            icon
            aria-label="Dismiss the message"
            className="ui-toast-x"
            onClick={press({ from: "status", key: statusKey }, () => setHidden({ key: statusKey, phase: "closed" }))}
          />
        )}
      </div>
    </div>,
    document.body,
  );
}
