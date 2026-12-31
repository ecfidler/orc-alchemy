// The parts that the lists of buttons with a roving tabindex share (ORC-559): the moves of the arrow keys, Home and End,
// the row that Tab goes to, the search field above the rows, the group with a heading that sticks, the box of a row, and
// the classes of the two panes of a wide popup. The Inventory, the Spells panel and the popup of the forms use them.
import { Button, Checkbox, Label, TextInput } from "@orc-alchemy/ui";
import { type KeyboardEvent, type ReactNode, type RefObject, useId, useLayoutEffect, useRef } from "react";
import { useItemHeadingLevel } from "./item-headings.ts";

/**
 * The classes of the two panes of a wide popup, a list and what its selected row shows, which are two views at 600px and
 * less. The owner adds the rows of the grid. scroll-pt-12 keeps a row that gets the focus out from under a heading that sticks.
 */
export const PANES = "grid min-h-0 flex-1 grid-cols-[minmax(240px,340px)_minmax(0,1fr)] max-[600px]:grid-cols-[minmax(0,1fr)]";
export const LIST_PANE = "min-h-0 scroll-pt-12 overflow-y-auto border-r border-rule-strong pr-4 pb-10 pl-[18px] max-[600px]:border-r-0 max-[600px]:px-4";
export const VIEW_PANE = "min-h-0 overflow-y-auto pt-[18px] pr-[22px] pb-10 pl-[26px] max-[600px]:px-4";

/** The row that Tab goes to: the focused row while it shows, else the selected row while it shows, else the first row. */
export const tabStopOf = (shown: readonly string[], focused: string | null, selected: string | null) =>
  [focused, selected].find((key) => key !== null && shown.includes(key)) ?? shown[0] ?? null;

/** The keys that move the focus in a list, and where each goes from the row at `at` of `count` rows. */
const MOVES: Record<string, (at: number, count: number) => number> = {
  ArrowDown: (at, count) => Math.min(count - 1, at + 1),
  ArrowUp: (at) => Math.max(0, at - 1),
  Home: () => 0,
  End: (_, count) => count - 1,
};

/**
 * The key handler of a list whose rows have the attribute `rowAttribute`: the arrow keys, Home and End move the focus
 * between the rows. With `nameAttribute`, which holds the name of a row, a letter or a digit goes to the next row whose
 * name starts with it, from the row after this one. A key on a part that is not a row does nothing.
 */
export const rowMoves = (rowAttribute: string, nameAttribute?: string) => (event: KeyboardEvent<HTMLElement>) => {
  const row = (event.target as HTMLElement).closest<HTMLElement>(`[${rowAttribute}]`);
  if (row === null) return;
  const rows = [...event.currentTarget.querySelectorAll<HTMLElement>(`[${rowAttribute}]`)];
  const at = rows.indexOf(row);
  const move = MOVES[event.key];
  const next = move ? rows[move(at, rows.length)] : nameAttribute && typedRow(event, [...rows.slice(at + 1), ...rows.slice(0, at)], nameAttribute);
  if (!move && !next) return;
  event.preventDefault();
  if (next) next.focus();
};

/** The first of the rows whose name starts with the letter or the digit of the key. */
function typedRow({ key, ctrlKey, metaKey, altKey }: KeyboardEvent, rows: HTMLElement[], nameAttribute: string): HTMLElement | undefined {
  if (key.length !== 1 || !/\p{L}|\p{N}/u.test(key) || ctrlKey || metaKey || altKey) return undefined;
  return rows.find((row) => row.getAttribute(nameAttribute)?.toLocaleLowerCase().startsWith(key.toLocaleLowerCase()));
}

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

/** The box at the left of a row. */
export interface RowBox {
  checked: boolean;
  /** The name of the box, for example "Prepared: Bless". */
  name: string;
  /** True: the box cannot change, for example the box of an always-prepared spell. */
  disabled?: boolean;
  /** True while the change of the box is on its way (the ui Checkbox `busy`). */
  busy?: boolean;
  /** The text that describes the box, for example why it is disabled. */
  description?: string;
  onChange: (checked: boolean) => void;
}

/**
 * The box of a row, at the left of the row, over its padding: in prepare mode a filled box is a prepared spell, and
 * the box of an always-prepared spell is filled and cannot change. The tap area is 28px; with `tall`, for a row that is
 * 40px high under 720px, it is 40px high there. A description of the box is hidden text.
 */
export function RowCheckbox({ box, tall = false }: { box: RowBox; tall?: boolean }) {
  const descriptionId = useId();
  return (
    // The mouse down does not move the focus, so the focus stays on the list or where it was.
    <span className={`absolute top-[11px] left-1.5 z-[1] flex ${tall ? "max-[719px]:top-[13px]" : ""}`} onMouseDown={(event) => event.preventDefault()}>
      <Checkbox
        aria-label={box.name}
        aria-describedby={box.description ? descriptionId : undefined}
        checked={box.checked}
        disabled={box.disabled}
        busy={box.busy}
        tabIndex={-1}
        onCheckedChange={box.onChange}
        // The tap area: 28px. The inset is from the inner edge of the 1.5px border of the 14px box.
        className={`relative before:absolute before:-inset-[8.5px] before:content-[''] ${tall ? "max-[719px]:before:-inset-y-[14.5px]" : ""}`}
      />
      {box.description && (
        <span id={descriptionId} hidden>
          {box.description}
        </span>
      )}
    </span>
  );
}

/**
 * The key handlers of a row button with a box: Space changes a box that can change, and does not click the row, thus the
 * key down and the key up are both stopped.
 */
export function spaceOnBox(box: RowBox | undefined) {
  const onKey = (event: KeyboardEvent<HTMLButtonElement>, down: boolean) => {
    if (!box || box.disabled || event.key !== " ") return;
    event.preventDefault();
    if (down && !event.repeat) box.onChange(!box.checked);
  };
  return {
    onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => onKey(event, true),
    onKeyUp: (event: KeyboardEvent<HTMLButtonElement>) => onKey(event, false),
  };
}
