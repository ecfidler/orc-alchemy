// The list of the Inventory popup (ORC-556, docs/design/inventory.md "The list" and "Keyboard and screen reader"): the
// search field, then one group for each heading, with a heading that sticks and one row for each item.
//
// As the list of the Spells panel (SpellList.tsx), it is a list of buttons with a roving tabindex, under real headings.
// The arrow keys, Home and End move the focus between the rows; Enter or a click shows the item in the panel.
import { ListRow } from "@orc-alchemy/ui";
import { useRef } from "react";
import { countReading, countText, type InventoryGroup, type InventoryItem } from "../items/inventory.ts";
import { BoxTag } from "./BoxTag.tsx";
import { ListSearch, rowMoves, StickyGroup } from "./list-parts.tsx";

/** The attribute that marks a row button, with the identity of its item. */
export const ITEM_ROW = "data-item-row";
/** The attribute that marks the part with the search field. */
export const SEARCH = "data-item-search";

/** The texts of the list. */
export const NO_ITEMS = "This character has no items.";
export const NO_MATCH = "No items match.";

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
  return (
    <>
      <ListSearch label="Search items" mark={SEARCH} query={query} onQueryChange={onQueryChange} rows={rowsBox} rowAttribute={ITEM_ROW} />
      {empty ? <p className="py-3">{NO_ITEMS}</p> : groups.length === 0 && <p className="py-3">{NO_MATCH}</p>}
      <div ref={rowsBox} onKeyDown={rowMoves(ITEM_ROW)}>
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
  return (
    <StickyGroup heading={group.heading}>
      {group.items.map((item) => (
        <li key={item.identity}>
          <Row item={item} selected={item.identity === selected} tabStop={item.identity === tabStop} onPick={onPick} onFocusRow={onFocusRow} />
        </li>
      ))}
    </StickyGroup>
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
