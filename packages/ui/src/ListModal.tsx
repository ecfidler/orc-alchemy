import { Dialog } from "@base-ui/react/dialog";
import { Input } from "@base-ui/react/input";
import { type KeyboardEvent, type RefObject, useId, useRef, useState } from "react";
import { LockIcon, PixelIcon } from "./Icon.tsx";
import { ListRow } from "./ListRow.tsx";
import { ListNone, moveInList } from "./list-keys.tsx";
import { useRefocus } from "./refocus.ts";
import { useScrollFade } from "./scroll-fade.ts";

/** One row of a ListModal or one option of a Picker. */
export type ListItem<T> = {
  value: T;
  /** The name. It shows on the row, names the row's button, and is the token's text in a Picker. */
  label: string;
  /** A short example under the name. It describes the row's button. */
  example?: string;
  /** In a Picker, a short note after the token's text, for example "not in your content". The row of the list does not show it. */
  note?: string;
  /** The small heading above the row. Rows of one group must be next to each other. */
  group?: string;
  /**
   * Why the row cannot be picked. The row then has the lock icon and a
   * dimmed name, and shows this text small at its right in the place of the
   * mark. It is disabled, but it keeps the focus and the arrow keys, and the
   * text describes its button.
   */
  unavailable?: string;
  /**
   * The row's pick is on its way: the app does the work after the next paint. The row is `aria-busy` and has the
   * pressed look until the owner takes it away, in the render that shows the pick. In a Picker, a picked option's
   * token X is busy in the same way.
   */
  busy?: boolean;
};

type ListModalBase<T> = {
  open: boolean;
  /** Gets false from the X, Done, Escape, a click outside, and a pick that closes the modal. */
  onOpenChange: (open: boolean) => void;
  /** The heading, for example "Add a part". It names the dialog. */
  title: string;
  /** The rows, in the order they show. */
  items: readonly ListItem<T>[];
  /** Gets the value of the row that the user clicks. */
  onPick: (value: T) => void;
  /**
   * The element that gets the focus when the modal closes. By default, the
   * element that had the focus before it opened. A function runs at the
   * close, so it can find an element that the pick made, for example a
   * new token's X when the add button has gone. The rest of the page is
   * still inert then, so find the element with a ref or a DOM query, not
   * by its role.
   */
  finalFocus?: RefObject<HTMLElement | null> | (() => HTMLElement | null);
  /** The line that shows when `items` is empty. */
  emptyText?: string;
  /** The mark at the end of each row, "Add" by default, for example "Choose" in a list that picks one value for a slot. */
  mark?: string;
  /** A search field above the list, which filters by name, example or group. docs/design/homebrew-forms.md, "Picker", gives one to a list of more than about 20 rows. */
  search?: boolean;
};

export type ListModalProps<T> = ListModalBase<T> &
  (
    | {
        /** Not set: a pick closes the modal. The modal has no footer. */
        stayOpen?: false;
        picked?: never;
        pickedText?: never;
      }
    | {
        /** The modal stays open after a pick. Its footer shows `picked` and a Done button. */
        stayOpen: true;
        /** The number of picks, shown in the footer. */
        picked: number;
        /** The footer text for `picked`, for example `(n) => \`${n} on the form\``. By default it is "3 picked". */
        pickedText?: (picked: number) => string;
      }
  );

const ROW = ".ui-list-row";

/** The rows that match the search text, by name, example or group, in runs of one group. */
function sections<T>(items: readonly ListItem<T>[], query: string) {
  const q = query.trim().toLowerCase();
  const match = (item: ListItem<T>) => !q || [item.label, item.example, item.group].some((text) => text?.toLowerCase().includes(q));
  const runs: { group?: string; rows: ListItem<T>[] }[] = [];
  for (const item of items.filter(match)) {
    const last = runs[runs.length - 1];
    if (last && last.group === item.group) last.rows.push(item);
    else runs.push({ group: item.group, rows: [item] });
  }
  return runs;
}

/**
 * A modal list, with Base UI Dialog inside: a title, a close X, and one
 * list that scrolls. Each row is a button with the name, an optional short
 * example and a mark, "Add" by default. A row with `unavailable` is locked: it
 * shows the lock icon and the reason in the place of the mark, and a click does
 * nothing. The X, Escape and a click outside close it. On
 * a narrow screen (600px and less) it fills the screen.
 *
 * By default a pick calls `onPick` and closes the modal. With `stayOpen`,
 * the modal stays open: the caller takes the picked row out of `items`, and
 * the focus goes to the next row. Its footer shows the number of picks,
 * which a screen reader reads, and a Done button. In either mode, `search`
 * adds a search field.
 *
 * The focus goes to the search field, or else to the first row, when the
 * modal opens. Up and Down move between the rows, and Home and End go to
 * the first and last row. The owner sets `open`, so the caller can open
 * and close the modal itself. A Picker uses it this way.
 */
export function ListModal<T>(props: ListModalProps<T>) {
  const { open, onOpenChange, title, finalFocus } = props;
  const popup = useRef<HTMLDivElement>(null);
  return (
    <Dialog.Root open={open} onOpenChange={(next) => onOpenChange(next)}>
      <Dialog.Portal>
        <Dialog.Backdrop className="ui-backdrop" />
        <Dialog.Popup
          ref={popup}
          className="ui-list-modal"
          initialFocus={() => popup.current?.querySelector<HTMLElement>(`.ui-list-search, ${ROW}`) ?? true}
          finalFocus={typeof finalFocus === "function" ? () => finalFocus() : (finalFocus ?? true)}
        >
          <div className="ui-list-head">
            <Dialog.Title className="ui-list-title">{title}</Dialog.Title>
            <Dialog.Close aria-label="Close" title="Close" className="ui-x-button ui-modal-x" />
          </div>
          <ListBody {...props} popup={popup} />
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** The search field, the rows and the footer. It mounts with the popup, so the search text is new at each open. */
function ListBody<T>({
  items,
  onPick,
  onOpenChange,
  emptyText = "Nothing is left to add.",
  mark = "Add",
  search,
  popup,
  ...props
}: ListModalProps<T> & { popup: RefObject<HTMLDivElement | null> }) {
  const [query, setQuery] = useState("");
  const id = useId();
  const refocus = useRefocus(popup, ROW, () => popup.current?.querySelector<HTMLElement>(".ui-list-search, .ui-list-done"));
  const runs = sections(items, search ? query : "");
  // Each edge of the list with more rows past it has the scroll cue, a shade (ORC-512).
  const body = useRef<HTMLDivElement>(null);
  useScrollFade(body);
  const pick = (value: T) => {
    onPick(value);
    if (!props.stayOpen) return onOpenChange(false);
    // The pick was the last row that the search text shows (ORC-489): the text goes, so the list does not say "Nothing
    // matches" while it has rows, and the focus goes to the search field for the next word.
    if (search && query.trim() !== "" && runs.length === 1 && runs[0].rows.length === 1) {
      setQuery("");
      popup.current?.querySelector<HTMLElement>(".ui-list-search")?.focus();
    }
  };
  const onKeyDown = (event: KeyboardEvent) => moveInList(event, popup.current, ROW, "ui-list-search");
  let row = 0;
  // Stable keys, so a picked row's button unmounts and the focus moves on to the next row. A run's key counts the earlier runs of its group, and a row's key counts the earlier rows with its group and label.
  const seen = new Map<string, number>();
  const nth = (key: string) => {
    seen.set(key, (seen.get(key) ?? -1) + 1);
    return `${key}#${seen.get(key)}`;
  };
  return (
    <>
      {search && (
        <div className="ui-list-search-row">
          <Input
            type="search"
            aria-label="Search"
            placeholder="Search"
            autoComplete="off"
            value={query}
            onValueChange={setQuery}
            onKeyDown={onKeyDown}
            className="ui-input ui-list-search"
          />
        </div>
      )}
      <div ref={body} className="ui-list-body ui-scroll-fade" onKeyDown={onKeyDown} onClickCapture={(e) => refocus(e.target)}>
        {runs.length === 0 && <ListNone hasItems={items.length > 0} emptyText={emptyText} />}
        {runs.map((run, r) => {
          const headingId = `${id}-g${r}`;
          const group = run.group ?? "";
          return (
            <div key={nth(`run:${group}`)}>
              {run.group && (
                <div id={headingId} className="ui-list-group">
                  {run.group}
                </div>
              )}
              <ul className="ui-list" aria-labelledby={run.group ? headingId : undefined}>
                {run.rows.map((item) => {
                  const exampleId = `${id}-e${row}`;
                  const reasonId = `${id}-r${row++}`;
                  const locked = item.unavailable !== undefined;
                  const described = [item.example && exampleId, locked && reasonId].filter(Boolean).join(" ");
                  return (
                    <li key={nth(`row:${item.group ?? ""}:${item.label}`)}>
                      <ListRow
                        data-example={item.example ? "" : undefined}
                        data-unavailable={locked ? "" : undefined}
                        aria-busy={item.busy || undefined}
                        aria-label={item.label}
                        aria-describedby={described || undefined}
                        disabled={locked}
                        focusableWhenDisabled={locked}
                        onClick={() => {
                          if (!locked) pick(item.value);
                        }}
                      >
                        <span className="ui-list-name">
                          {locked && <LockIcon className="ui-list-lock" />}
                          {item.label}
                        </span>
                        {item.example && (
                          <span id={exampleId} className="ui-list-example">
                            {item.example}
                          </span>
                        )}
                        {locked ? (
                          <span id={reasonId} className="ui-list-reason">
                            {item.unavailable}
                          </span>
                        ) : (
                          <span className="ui-list-add" aria-hidden="true">
                            {mark}
                          </span>
                        )}
                      </ListRow>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </div>
      {props.stayOpen && (
        <div className="ui-list-foot">
          <span role="status" className="ui-list-count">
            {(props.pickedText ?? ((n: number) => `${n} picked`))(props.picked)}
          </span>
          <Dialog.Close data-variant="solid" data-size="normal" className="ui-button ui-list-done">
            <PixelIcon name="check" />
            Done
          </Dialog.Close>
        </div>
      )}
    </>
  );
}
