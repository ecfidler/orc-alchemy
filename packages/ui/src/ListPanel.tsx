import { Input } from "@base-ui/react/input";
import { type KeyboardEvent, type ReactNode, useEffect, useId, useRef, useState } from "react";
import { Dialog } from "./Dialog.tsx";
import { LockIcon, PixelIcon, type PixelIconName } from "./Icon.tsx";
import { ListRow } from "./ListRow.tsx";
import { ListNone, moveInList } from "./list-keys.tsx";

/** One row of a ListPanel. */
export type ListPanelItem<T> = {
  value: T;
  /** The name. It shows on the row and names the row's button. The `aside` and the `unavailable` text describe the button. */
  label: string;
  /** A short text, small under the name, for example the name of the collection that the item comes from. */
  aside?: string;
  /**
   * Why the option cannot be picked. The row then has the lock icon and a dimmed name, and the text describes its
   * button. A click still shows the option in the panel, where the owner's `action` gives the reason.
   */
  unavailable?: string;
};

/** Where a ListPanel shows the detail of an item: in the panel beside the list, or in the modal of a narrow part. */
export type ListPanelPlace = "panel" | "modal";

export type ListPanelProps<T> = {
  /** The name of the list, for example "Recipes". */
  label: string;
  /** The rows, in the order they show. */
  items: readonly ListPanelItem<T>[];
  /**
   * A last row that does not scroll with the list and that the search does not filter, for example an entry that
   * makes a new option. `icon` shows at its start.
   */
  fixedRow?: ListPanelItem<T> & { icon?: PixelIconName };
  /** The value of the row that the panel shows first. The panel then shows it, and its row has the focus at the mount. */
  defaultCurrent?: T | null;
  /** False when the row of `defaultCurrent` does not take the focus at the mount, for a list that is one part of a page. */
  focusCurrent?: boolean;
  /**
   * With no `defaultCurrent`, the panel shows the first item at the mount, so it does not open empty (ORC-488). The
   * focus does not move to its row.
   */
  showFirst?: boolean;
  /**
   * The value of the picked row, or the values of the picked rows of a list with more than one pick: each is bold and has
   * the check icon. With a list, T must not be an array.
   */
  picked?: T | null | readonly T[];
  /** A search field above the list, which filters by name. `placeholder` gives the count, for example "Search 42 recipes". */
  search?: { placeholder: string };
  /** The content of the panel for an item: the name, the text and the facts. It scrolls. In the modal, the title names the item. */
  detail: (item: ListPanelItem<T>, place: ListPanelPlace) => ReactNode;
  /** The row at the bottom of the panel for an item, for example a reason and a Choose button. It does not scroll. */
  action: (item: ListPanelItem<T>, place: ListPanelPlace) => ReactNode;
  /**
   * What gets the focus when a pick closes the modal of a narrow part, for an owner that shows the pick outside the list.
   * Without it, or for null, the row of the item gets the focus. It runs at the close, as `finalFocus` of a Dialog.
   */
  focusAfterPick?: (value: T) => HTMLElement | null;
  /** The text of the panel before a click on a row, for example "Select a recipe to read about it." */
  emptyText: string;
};

const ROW = ".ui-list-panel-row";

/**
 * A list with a detail panel: the list at the left, 250px wide, and the panel at the right. The two have one fixed
 * height, 440px, so a change of the current row moves nothing. A click on a row shows it in the panel and gives the
 * row `aria-current` and the tint look of ListRow; it picks nothing. The owner's `action` row at the bottom of the panel makes the pick.
 *
 * When the part is narrower than 560px, the list has the full width and a height of 400px, the panel does not show,
 * and a click on a row opens the detail in a modal (`Dialog`), with the action in its footer. When the item gets picked,
 * or loses its pick, the modal closes and the focus goes to its row, or to `focusAfterPick`.
 *
 * Tab goes through the rows, and Up and Down, Home and End move between them, as in a `ListModal`. Down in the search
 * field goes to the first row, and Up on the first row goes back to the field.
 */
export function ListPanel<T>({
  label,
  items,
  fixedRow,
  defaultCurrent = null,
  focusCurrent = true,
  showFirst = false,
  picked = null,
  search,
  detail,
  action,
  focusAfterPick,
  emptyText,
}: ListPanelProps<T>) {
  const id = useId();
  const [current, setCurrent] = useState<T | null>(defaultCurrent ?? (showFirst ? (items[0]?.value ?? null) : null));
  const [query, setQuery] = useState("");
  const [modal, setModal] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLElement>(null);
  const scroll = useRef<HTMLDivElement>(null);
  const all = fixedRow ? [...items, fixedRow] : items;
  const item = current === null ? undefined : all.find((i) => Object.is(i.value, current));
  const q = search ? query.trim().toLowerCase() : "";
  const shown = q ? items.filter((i) => i.label.toLowerCase().includes(q)) : items;

  const currentRow = () => root.current?.querySelector<HTMLElement>(`${ROW}[aria-current]`) ?? null;
  const isPicked = (value: T | null) => value !== null && (Array.isArray(picked) ? picked.some((p) => Object.is(value, p)) : Object.is(value, picked));

  // The current row has the focus at the mount, for example when the list opens again on the picked option.
  // biome-ignore lint/correctness/useExhaustiveDependencies: only at the mount (see the comment in the effect).
  useEffect(() => {
    if (defaultCurrent === null || !focusCurrent) return;
    currentRow()?.focus();
    // Only at the mount: a later defaultCurrent does not move the focus.
  }, []);

  // A new item starts at the top of the panel.
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new current item is the trigger; the effect does not read it.
  useEffect(() => {
    if (scroll.current) scroll.current.scrollTop = 0;
  }, [current]);

  // The action of the modal picked its item or removed the pick: the list shows that, so the modal closes.
  const shownPick = useRef({ current, isPicked: isPicked(current) });
  const closedByPick = useRef(false);
  useEffect(() => {
    const last = shownPick.current;
    shownPick.current = { current, isPicked: isPicked(current) };
    if (!modal || !Object.is(last.current, current) || last.isPicked === shownPick.current.isPicked) return;
    closedByPick.current = shownPick.current.isPicked;
    setModal(false);
  });
  const modalFocus = () => (closedByPick.current && current !== null && focusAfterPick?.(current)) || currentRow();

  /** True when the part is narrow: the panel does not show, so the detail opens in a modal. */
  const narrow = () => panel.current !== null && getComputedStyle(panel.current).display === "none";

  function show(value: T) {
    setCurrent(value);
    if (!narrow()) return;
    closedByPick.current = false;
    setModal(true);
  }

  const onKeyDown = (event: KeyboardEvent) => moveInList(event, root.current, ROW, "ui-list-panel-search");

  const row = (i: ListPanelItem<T>, n: number, icon?: PixelIconName) => {
    const locked = i.unavailable !== undefined;
    const reasonId = `${id}-r${n}`;
    const asideId = `${id}-a${n}`;
    const described = [i.aside && asideId, locked && reasonId].filter(Boolean).join(" ");
    return (
      <ListRow
        // The row that the panel shows has the tint: the ink fill would read as a pick (ORC-488).
        currentLook="tint"
        className="ui-list-panel-row"
        data-unavailable={locked ? "" : undefined}
        data-picked={isPicked(i.value) ? "" : undefined}
        aria-label={i.label}
        aria-current={current !== null && Object.is(i.value, current) ? "true" : undefined}
        aria-describedby={described || undefined}
        onClick={() => show(i.value)}
      >
        <span className="ui-list-panel-mark">{locked ? <LockIcon /> : isPicked(i.value) ? <PixelIcon name="check" /> : icon && <PixelIcon name={icon} />}</span>
        <span className="ui-list-panel-name">{i.label}</span>
        {i.aside && (
          <span id={asideId} className="ui-list-panel-aside">
            {i.aside}
          </span>
        )}
        {locked && (
          <span id={reasonId} hidden>
            {i.unavailable}
          </span>
        )}
      </ListRow>
    );
  };

  return (
    <div ref={root} className="ui-list-panel">
      <div className="ui-list-panel-grid">
        <div className="ui-list-panel-list" onKeyDown={onKeyDown}>
          {search && (
            <Input
              type="search"
              aria-label="Search"
              placeholder={search.placeholder}
              autoComplete="off"
              value={query}
              onValueChange={setQuery}
              className="ui-list-panel-search"
            />
          )}
          <div className="ui-list-panel-rows">
            {shown.length === 0 ? (
              <ListNone hasItems={items.length > 0} emptyText="Nothing to pick." />
            ) : (
              <ul aria-label={label} className="ui-list-panel-ul">
                {shown.map((i, n) => (
                  <li key={`${n}:${i.label}`}>{row(i, n)}</li>
                ))}
              </ul>
            )}
          </div>
          {fixedRow && <div className="ui-list-panel-fixed">{row(fixedRow, all.length - 1, fixedRow.icon)}</div>}
        </div>
        <section ref={panel} className="ui-list-panel-detail" aria-label={item?.label}>
          {item ? (
            <>
              <div ref={scroll} className="ui-list-panel-scroll">
                {detail(item, "panel")}
              </div>
              <div className="ui-list-panel-act">{action(item, "panel")}</div>
            </>
          ) : (
            <p className="ui-list-panel-empty">{emptyText}</p>
          )}
        </section>
      </div>
      <Dialog
        open={modal && item !== undefined}
        onOpenChange={setModal}
        title={item?.label ?? label}
        actions={item && action(item, "modal")}
        finalFocus={modalFocus}
      >
        {item && detail(item, "modal")}
      </Dialog>
    </div>
  );
}
