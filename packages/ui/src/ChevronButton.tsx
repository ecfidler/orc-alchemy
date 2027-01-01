// The chevron that closes and opens a row (ORC-473, docs/design/features-and-traits.md "Closed entries" and "Keyboard
// and screen reader"): one button with the chevron and the visible name.
import type { ReactNode } from "react";
import { Button } from "./Button.tsx";

export type ChevronButtonProps = {
  /** The name of the row. The accessible name of the button is the name and the state: "{name}, open" or "{name}, closed". */
  name: string;
  /** True when the row is open. */
  open: boolean;
  /** Gets the new state after a click: false closes the row, true opens it. */
  onOpenChange: (open: boolean) => void;
  /** True when the row opens above the button, for example in a bar at the bottom: the chevron of the closed row points up. */
  opensUp?: boolean;
  /** The visible name, after the chevron. A click on it does the same as a click on the chevron. Without it, the button is the chevron alone. */
  children?: ReactNode;
};

/** The name and the state, as a screen reader reads the chevron: "Short pause, open". */
export const chevronName = (name: string, open: boolean) => `${name}, ${open ? "open" : "closed"}`;

/**
 * A chevron before the visible name, in one bare button. The chevron points to the right when the row is closed and
 * down when it is open; with `opensUp` it points up when the row is closed. The name is in the button, so a click on it does the same, and it is one Tab stop.
 */
export function ChevronButton({ name, open, onOpenChange, opensUp = false, children }: ChevronButtonProps) {
  return (
    <Button
      variant="bare"
      className={children === undefined ? "ui-chevron-button ui-chevron-alone ui-tap-area" : "ui-chevron-button"}
      data-open={open ? "" : undefined}
      data-opens-up={opensUp ? "" : undefined}
      aria-label={chevronName(name, open)}
      onClick={() => onOpenChange(!open)}
    >
      <svg aria-hidden="true" width="10" height="10" viewBox="0 0 10 10" className="ui-chevron">
        <path d="M3 1.5 7 5 3 8.5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {children}
    </Button>
  );
}

/**
 * The props of a row that a ChevronButton closes: the state, and the change. Without `onOpenChange` the row has no
 * chevron. With `onOpenPopup` the name is a button of its own, and the chevron alone closes the row.
 */
export type ClosesProps = {
  /** False when the row is closed. True by default. */
  open?: boolean;
  /** Gives the row its chevron. It gets the new state; the owner sets `open`. */
  onOpenChange?: (open: boolean) => void;
  /** Makes the name a button that opens a dialog, beside the chevron. Without it, a click on the name closes the row. */
  onOpenPopup?: () => void;
};

/**
 * The name of a row: in a ChevronButton when the row closes, else as it is. `name` is the accessible name of the
 * chevron. With `onOpenPopup` (ORC-562) the name is a button beside the chevron: two Tab stops, "{name}, open" and
 * "{name}". On a screen with no hover the name has a dotted line under it.
 */
export function ClosingName({ name, open = true, onOpenChange, onOpenPopup, children }: ClosesProps & { name: string; children: ReactNode }) {
  if (onOpenPopup) {
    return (
      <span className="ui-chevron-name">
        {onOpenChange && <ChevronButton name={name} open={open} onOpenChange={onOpenChange} />}
        <Button variant="plain" className="ui-name-button ui-touch-underline ui-tap-area" aria-haspopup="dialog" onClick={onOpenPopup}>
          {children}
        </Button>
      </span>
    );
  }
  if (!onOpenChange) return children;
  return (
    <ChevronButton name={name} open={open} onOpenChange={onOpenChange}>
      {children}
    </ChevronButton>
  );
}
