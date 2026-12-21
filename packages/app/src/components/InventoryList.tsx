// The list of the Inventory popup (ORC-556, docs/design/inventory.md "The list" and "Keyboard and screen reader"): the
// search field, then one group for each heading, with a heading that sticks and one row for each item.
//
// As the list of the Spells panel (SpellList.tsx), it is a list of buttons with a roving tabindex, under real headings.
// The arrow keys, Home and End move the focus between the rows; Enter or a click shows the item in the panel.
import { Button, Label, ListRow, TextInput } from "@orc-alchemy/ui";
import { type KeyboardEvent, useId, useRef } from "react";
import { countReading, countText, type InventoryGroup, type InventoryItem } from "../items/inventory.ts";
import { BoxTag } from "./BoxTag.tsx";

/** The attribute that marks a row button, with the identity of its item. */
export const ITEM_ROW = "data-item-row";
/** The attribute that marks the part with the search field. */
export const SEARCH = "data-item-search";

/** The texts of the list. */
export const NO_ITEMS = "This character has no items.";
export const NO_MATCH = "No items match.";

/** The moves of the arrow keys, Home and End, from the row at `at` of `count` rows. */
const MOVES: Record<string, (at: number, count: number) => number> = {
  ArrowDown: (at, count) => Math.min(count - 1, at + 1),
  ArrowUp: (at) => Math.max(0, at - 1),
  Home: () => 0,
  End: (_, count) => count - 1,
};

/** The name of an item with its quantity: "Dagger ×2". A quantity of 1 has no count. */
export const nameWithQuantity = (item: InventoryItem) => (item.quantity === 1 ? item.name : `${item.name} ×${item.quantity}`);

/** The tag of a row: "Attuned" or "Left out"; none for the other items. */
const tagOf = (item: InventoryItem) => (item.leftOut ? "Left out" : item.attuned ? "Attuned" : null);

export interface InventoryListProps {
  /** All items, to tell an empty character from a search with no match. */
  empty: boolean;
  /** The groups after the search. */
  groups: InventoryGroup[];
  query: string;
  onQueryChange: (query: string) => void;
  /** The identity of the item in the panel, or null. */
  selected: string | null;
  /** The identity of the row that is the Tab stop of the list. */
  tabStop: string | null;
  /** The user clicks a row, or presses Enter on it. */
  onPick: (item: InventoryItem) => void;
  /** A row gets the focus. */
  onFocusRow: (item: InventoryItem) => void;
}

export function InventoryList({ empty, groups, query, onQueryChange, selected, tabStop, onPick, onFocusRow }: InventoryListProps) {
  const rowsBox = useRef<HTMLDivElement>(null);
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const move = MOVES[event.key];
    const row = (event.target as HTMLElement).closest<HTMLElement>(`[${ITEM_ROW}]`);
    if (!move || row === null) return;
    const rows = [...event.currentTarget.querySelectorAll<HTMLElement>(`[${ITEM_ROW}]`)];
    event.preventDefault();
    rows[move(rows.indexOf(row), rows.length)]?.focus();
  };
  // In the search field: Down and Enter go to the first row. Escape clears a field with text, and does not close the
  // popup; a second Escape closes it.
  const onSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape" && query !== "") {
      event.preventDefault();
      event.stopPropagation();
      onQueryChange("");
      return;
    }
    if (event.key !== "ArrowDown" && event.key !== "Enter") return;
    const first = rowsBox.current?.querySelector<HTMLElement>(`[${ITEM_ROW}]`);
    if (!first) return;
    event.preventDefault();
    first.focus();
  };
  return (
    <>
      {/* The search field scrolls with the list. With text, a clear button is over its right end, outside the label. */}
      <div className="relative pt-3 pb-1" {...{ [SEARCH]: "" }}>
        <label className="grid gap-1">
          <Label>Search items</Label>
          <TextInput
            width="full"
            value={query}
            onValueChange={onQueryChange}
            onKeyDown={onSearchKeyDown}
            className={`max-[600px]:min-h-10 ${query ? "pr-10" : ""}`}
          />
        </label>
        {query && (
          <Button
            variant="plain"
            icon="x"
            aria-label="Clear the search"
            className="absolute right-px bottom-[5px] h-8 w-9 justify-center max-[600px]:h-10"
            onClick={(event) => {
              onQueryChange("");
              // The focus goes back to the field, as the button goes.
              event.currentTarget.parentElement?.querySelector("input")?.focus();
            }}
          />
        )}
      </div>
      {empty ? <p className="py-3">{NO_ITEMS}</p> : groups.length === 0 && <p className="py-3">{NO_MATCH}</p>}
      <div ref={rowsBox} onKeyDown={onKeyDown}>
        {groups.map((group) => (
          <ItemGroup key={group.heading} group={group} selected={selected} tabStop={tabStop} onPick={onPick} onFocusRow={onFocusRow} />
        ))}
      </div>
    </>
  );
}

/** A group: its heading, which sticks at the top of the list while the group scrolls, and its rows. */
function ItemGroup({
  group,
  selected,
  tabStop,
  onPick,
  onFocusRow,
}: Pick<InventoryListProps, "selected" | "tabStop" | "onPick" | "onFocusRow"> & { group: InventoryGroup }) {
  const headingId = useId();
  return (
    <div role="group" aria-labelledby={headingId}>
      <h3 id={headingId} className="sticky top-0 z-[2] border-b-[1.5px] border-ink bg-paper pt-3.5 pb-[3px]">
        <Label>{group.heading}</Label>
      </h3>
      {/* role="list": without bullets, Safari does not name a ul as a list. */}
      <ul role="list">
        {group.items.map((item) => (
          <li key={item.identity}>
            <Row item={item} selected={item.identity === selected} tabStop={item.identity === tabStop} onPick={onPick} onFocusRow={onFocusRow} />
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * A row: the name with the quantity, then the blue mark of the uses that are left and the tag "Attuned" or "Left out".
 * The mark is not a control. The row reads its count in words: "Staff of Fire, 7 of 10 charges left, Attuned". The
 * item in the panel has the tint and a bold name. A left out item has a muted name.
 */
function Row({
  item,
  selected,
  tabStop,
  onPick,
  onFocusRow,
}: {
  item: InventoryItem;
  selected: boolean;
  tabStop: boolean;
  onPick: (item: InventoryItem) => void;
  onFocusRow: (item: InventoryItem) => void;
}) {
  const tag = tagOf(item);
  const label = [nameWithQuantity(item), item.count && countReading(item.count), tag].filter(Boolean).join(", ");
  return (
    <ListRow
      currentLook="tint"
      {...{ [ITEM_ROW]: item.identity }}
      tabIndex={tabStop ? 0 : -1}
      aria-current={selected ? "true" : undefined}
      aria-label={label}
      onClick={() => onPick(item)}
      onFocus={() => onFocusRow(item)}
      className="gap-x-2 py-[5px] pr-1.5 pl-1.5 max-[600px]:min-h-10"
    >
      <span className={`min-w-0 [overflow-wrap:anywhere] ${item.leftOut ? "text-ink-muted" : ""} ${selected ? "font-semibold" : ""}`}>
        {item.name}
        {item.quantity !== 1 && <span className="tabular-nums"> ×{item.quantity}</span>}
      </span>
      {(item.count || tag) && (
        <span aria-hidden="true" className="flex items-center gap-1.5">
          {item.count && (
            <span className="rounded-full border-[1.5px] border-info bg-bubble px-2 font-sans text-[13px] leading-[17px] whitespace-nowrap tabular-nums">
              {countText(item.count)}
            </span>
          )}
          {tag && <BoxTag>{tag}</BoxTag>}
        </span>
      )}
    </ListRow>
  );
}
