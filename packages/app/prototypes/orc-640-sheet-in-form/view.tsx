// PROTOTYPE (ORC-640), throwaway: what the copies of the sheet parts know about the form, and the mark on a changed value.
import { createContext, type ReactNode, useCallback, useContext, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Sheet } from "../../src/engine/sheet.ts";
import type { Monster } from "../orc-639-wild-shape-popup/monsters.ts";
import type { FormState } from "./form-sheet.ts";

export type MarkLook = "star" | "line" | "arrow";
export type HpLook = "caption" | "row" | "column";
export type PlaceLook = "strip" | "token" | "header";
export type TabLook = "full" | "cut" | "short";
export type CastLook = "panel" | "row" | "muted";

export interface Looks {
  mark: MarkLook;
  hp: HpLook;
  place: PlaceLook;
  tab: TabLook;
  cast: CastLook;
}

export interface FormView {
  looks: Looks;
  form: FormState;
  monster: Monster;
  /** The name of the way: "Wild Shape". */
  title: string;
  /** "Wild Shape - Wolf". */
  name: string;
  /** Wild Shape and Shapechange: the class features stay and the form can wear items. */
  keeps: boolean;
  /** The sheet with the own values. */
  own: Sheet;
  /** Why the character cannot cast in this form, or null. */
  noCast: string | null;
  /** The equipped items, which the form can wear. */
  equipped: string[];
  setWorn: (names: string[]) => void;
  setSpent: (name: string, spent: number) => void;
  turnBack: () => void;
  /** Opens the popup for a new form, with no cost. */
  changeForm?: () => void;
  /** "Keep the form without concentration", for True Polymorph. */
  keepForm?: () => void;
  /** Opens the tab of the form and shows it. */
  openTab: () => void;
  /** Changes each time that the tab must open. */
  tabKey: number;
}

export const FormContext = createContext<FormView | null>(null);
export const useForm = () => useContext(FormContext);

/** The two lines of the popup at a marked number (the words of Ethan, 2026-12-31). */
export const NORMAL_VALUE = "Normal Value:";
export const modifiedBy = (title: string) => `Value modified by ${title}`;

/** The own value in a small popup, on a hover, on the keyboard focus and on a tap. `off` hides it, for example while a menu is open. */
export function useTip(text: string | null) {
  const id = useId();
  const title = useForm()?.title ?? "";
  const anchor = useRef<HTMLElement | null>(null);
  const [at, setAt] = useState<{ x: number; y: number } | null>(null);
  const show = useCallback(() => {
    const box = anchor.current?.getBoundingClientRect();
    if (box) setAt({ x: box.left + box.width / 2, y: box.bottom });
  }, []);
  const hide = useCallback(() => setAt(null), []);
  useEffect(() => {
    if (!at) return;
    const press = (event: Event) => anchor.current?.contains(event.target as Node) || hide();
    const key = (event: KeyboardEvent) => event.key === "Escape" && hide();
    document.addEventListener("pointerdown", press, true);
    document.addEventListener("keydown", key);
    document.addEventListener("scroll", hide, true);
    return () => {
      document.removeEventListener("pointerdown", press, true);
      document.removeEventListener("keydown", key);
      document.removeEventListener("scroll", hide, true);
    };
  }, [at, hide]);
  const tip =
    text !== null && at
      ? createPortal(
          <div
            id={id}
            role="tooltip"
            data-own-tip=""
            className="own-tip"
            style={{ left: Math.min(Math.max(at.x, 110), window.innerWidth - 110), top: at.y + 6 }}
          >
            {modifiedBy(title)}
            <br />
            {NORMAL_VALUE} <b>{text}</b>
          </div>,
          document.body,
        )
      : null;
  const events =
    text === null
      ? {}
      : {
          onPointerEnter: (event: React.PointerEvent) => event.pointerType !== "touch" && show(),
          onPointerLeave: (event: React.PointerEvent) => event.pointerType !== "touch" && hide(),
          onFocus: (event: React.FocusEvent) => (event.target as Element).matches(":focus-visible") && show(),
          onBlur: hide,
          onClick: show,
        };
  return { anchor, tip, events, hide };
}

/** A number with the mark, when the own value is another one. `arrow`: the number to compare for the arrow. */
export function Mark({ now, own, children }: { now: number; own: number; children: ReactNode }) {
  const view = useForm();
  if (!view || now === own) return children;
  return (
    <span className="own-mark" data-look={view.looks.mark} data-way={now > own ? "up" : "down"}>
      {children}
    </span>
  );
}

/** A box around a control that has its own click, for example an ability box: a hover, the focus and a tap show the own value too. */
export function OwnTip({ own, className, children }: { own: string | null; className?: string; children: ReactNode }) {
  const { anchor, tip, events } = useTip(own);
  return (
    <div ref={anchor as React.RefObject<HTMLDivElement>} className={className} {...events}>
      {children}
      {tip}
    </div>
  );
}

/** Text with a marked number, as a bare button that shows the own value. Without `own`, only the text. */
export function OwnButton({ own, label, className = "", children }: { own: string | null; label: string; className?: string; children: ReactNode }) {
  const { anchor, tip, events } = useTip(own);
  const title = useForm()?.title ?? "";
  if (own === null) return <span className={className}>{children}</span>;
  return (
    <>
      <button
        type="button"
        ref={anchor as React.RefObject<HTMLButtonElement>}
        aria-label={`${label}. ${modifiedBy(title)}. ${NORMAL_VALUE} ${own}`}
        className={`own-button ${className}`}
        {...events}
      >
        {children}
      </button>
      {tip}
    </>
  );
}
