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
  /** The visible name, after the chevron. A click on it does the same as a click on the chevron. */
  children: ReactNode;
};

/** The name and the state, as a screen reader reads the chevron: "Short pause, open". */
export const chevronName = (name: string, open: boolean) => `${name}, ${open ? "open" : "closed"}`;

/**
 * A chevron before the visible name, in one bare button. The chevron points to the right when the row is closed and
 * down when it is open. The name is in the button, so a click on it does the same, and it is one Tab stop.
 */
export function ChevronButton({ name, open, onOpenChange, children }: ChevronButtonProps) {
  return (
    <Button
      variant="bare"
      className="ui-chevron-button"
      data-open={open ? "" : undefined}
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

/** The props of a row that a ChevronButton closes: the state, and the change. Without `onOpenChange` the row has no chevron. */
export type ClosesProps = {
  /** False when the row is closed. True by default. */
  open?: boolean;
  /** Gives the row its chevron. It gets the new state; the owner sets `open`. */
  onOpenChange?: (open: boolean) => void;
};

/**
 * The name of a row: in a ChevronButton when the row closes, else as it is. `name` is the accessible name of the
 * chevron.
 */
export function ClosingName({ name, open = true, onOpenChange, children }: ClosesProps & { name: string; children: ReactNode }) {
  if (!onOpenChange) return children;
  return (
    <ChevronButton name={name} open={open} onOpenChange={onOpenChange}>
      {children}
    </ChevronButton>
  );
}
