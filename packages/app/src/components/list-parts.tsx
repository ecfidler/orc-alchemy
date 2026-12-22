// The parts that the lists of buttons with a roving tabindex share (ORC-559): the moves of the arrow keys, Home and End,
// the search field above the rows, and the group with a heading that sticks. The list of the Inventory and the list to
// add from use them; the list of the Spells panel uses the moves.
import { Button, Label, TextInput } from "@orc-alchemy/ui";
import { type KeyboardEvent, type ReactNode, type RefObject, useId, useLayoutEffect, useRef } from "react";
import { useItemHeadingLevel } from "./item-headings.ts";

/** The keys that move the focus in a list, and where each goes from the row at `at` of `count` rows. */
export const MOVES: Record<string, (at: number, count: number) => number> = {
  ArrowDown: (at, count) => Math.min(count - 1, at + 1),
  ArrowUp: (at) => Math.max(0, at - 1),
  Home: () => 0,
  End: (_, count) => count - 1,
};

/**
 * The key handler of a list whose rows have the attribute `rowAttribute`: the arrow keys, Home and End move the focus
 * between the rows. A key on a part that is not a row does nothing.
 */
export const rowMoves = (rowAttribute: string) => (event: KeyboardEvent<HTMLElement>) => {
  const move = MOVES[event.key];
  const row = (event.target as HTMLElement).closest<HTMLElement>(`[${rowAttribute}]`);
  if (!move || row === null) return;
  const rows = [...event.currentTarget.querySelectorAll<HTMLElement>(`[${rowAttribute}]`)];
  event.preventDefault();
  rows[move(rows.indexOf(row), rows.length)]?.focus();
};

/**
 * When `value` goes away (it was there, and now it is null, undefined or false), gives the focus to the target if the
 * focus is lost: no element has it, as after a click that takes its own button away. A focus that is on an element stays
 * there. It looks one time, at the render that takes the value away, and never at a later render. `target` gets the
 * value that went.
 */
export function useFocusReturn<T>(value: T, target: (gone: NonNullable<T>) => HTMLElement | null | undefined) {
  const last = useRef(value);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the target is read only when the value goes away.
  useLayoutEffect(() => {
    const gone = last.current;
    last.current = value;
    if (!gone || value) return;
    const active = document.activeElement;
    if (active === null || active === document.body || !active.isConnected) target(gone)?.focus({ preventScroll: true });
  }, [value]);
}

export interface ListSearchProps {
  label: string;
  /** The attribute that marks the part with the field. */
  mark: string;
  query: string;
  onQueryChange: (query: string) => void;
  /** The box of the rows, and the attribute of a row: Down and Enter go to the first row. */
  rows: RefObject<HTMLElement | null>;
  rowAttribute: string;
}

/**
 * The search field of a list, which scrolls with the list. With text, a clear button is over its right end, outside the
 * label. In the field, Down and Enter go to the first row. Escape clears a field with text, and does not close the
 * popup; a second Escape closes it.
 */
export function ListSearch({ label, mark, query, onQueryChange, rows, rowAttribute }: ListSearchProps) {
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape" && query !== "") {
      event.preventDefault();
      event.stopPropagation();
      onQueryChange("");
      return;
    }
    if (event.key !== "ArrowDown" && event.key !== "Enter") return;
    const first = rows.current?.querySelector<HTMLElement>(`[${rowAttribute}]`);
    if (!first) return;
    event.preventDefault();
    first.focus();
  };
  return (
    <div className="relative pt-3 pb-1" {...{ [mark]: "" }}>
      <label className="grid gap-1">
        <Label>{label}</Label>
        <TextInput width="full" value={query} onValueChange={onQueryChange} onKeyDown={onKeyDown} className={`max-[719px]:min-h-10 ${query ? "pr-10" : ""}`} />
      </label>
      {query && (
        <Button
          variant="plain"
          icon="x"
          aria-label="Clear the search"
          className="absolute right-px bottom-[5px] h-8 w-9 justify-center max-[719px]:h-10"
          onClick={(event) => {
            onQueryChange("");
            // The focus goes back to the field, as the button goes.
            event.currentTarget.parentElement?.querySelector("input")?.focus();
          }}
        />
      )}
    </div>
  );
}

/** A group of rows: its heading, which sticks at the top of the list while the group scrolls, and its rows, each in an li. */
export function StickyGroup({ heading, children }: { heading: string; children: ReactNode }) {
  const headingId = useId();
  const Heading = `h${useItemHeadingLevel()}` as const;
  return (
    <div role="group" aria-labelledby={headingId}>
      <Heading id={headingId} className="sticky top-0 z-[2] border-b-[1.5px] border-ink bg-paper pt-3.5 pb-[3px]">
        <Label>{heading}</Label>
      </Heading>
      {/* role="list": without bullets, Safari does not name a ul as a list. */}
      <ul role="list">{children}</ul>
    </div>
  );
}
