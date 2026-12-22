// The list to add from of the Inventory popup (ORC-559, docs/design/inventory.md "Add an item" and "Keyboard and screen
// reader"), with its panel: "+ Add item" in the bar changes the two panes of the popup to these.
//
// * The start view has the row "A custom item" and a row for each type with its count, and no item row: the list has
//   more than 1,000 items. A type row shows the items of the type; "All types" goes back.
// * The search "Search all items" searches all types. With text, the first row is the text as a custom item.
// * A row has the name, "have 2" when the character has the item, and a plus that adds it with no read. A magic item
//   name with more base items has no plus: its panel has the field "Base item".
// * A click on a row shows the item in the panel, with "In the inventory: 2" and "Add to the inventory". The row of a
//   custom item opens the form "Custom item".
//
// As the list of the character, it is a list of buttons with a roving tabindex: the arrow keys move between the rows,
// and Tab goes from a row to its plus.
import { Button, Label, ListRow, Select } from "@orc-alchemy/ui";
import { type ReactNode, type RefObject, useId, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { ItemView, useItemLine, type ViewedItem } from "../items/ItemView.tsx";
import { compendiumLink, homebrewLink, type InventoryItem } from "../items/inventory.ts";
import {
  ADD_TYPES,
  type AddOption,
  type AddRow,
  type AddType,
  addCounts,
  baseItemsCount,
  haveOption,
  haveRow,
  searchAddRows,
  TYPE_MORE,
} from "../items/item-adds.ts";
import { useAddRows } from "../items/use-add-rows.ts";
import { BoxTag } from "./BoxTag.tsx";
import { CUSTOM_ITEM, CustomItemForm, newCustomFields } from "./CustomItemForm.tsx";
import type { ItemControls } from "./InventoryItemControls.tsx";
import { HOMEBREW_LINE, PANEL_HEADING, PANEL_HEADING_CLASS } from "./InventoryItemPanel.tsx";
import { useItemHeadingLevel } from "./item-headings.ts";
import { ListSearch, rowMoves, StickyGroup, useFocusReturn } from "./list-parts.tsx";

// The classes of the two panes, which the list of the character and the list to add from share. With `twoViews`, as on a
// phone, one pane shows at a time, in the full width. In a narrow popup the list gives way first: the item pane keeps
// 290px, the width of its count with the minus and the plus.
export const panesGrid = (twoViews: boolean) =>
  `grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)] ${twoViews ? "grid-cols-[minmax(0,1fr)]" : "grid-cols-[minmax(240px,min(340px,100%-290px))_minmax(0,1fr)]"}`;
export const listPane = (twoViews: boolean) =>
  `col-start-1 row-start-1 min-h-0 scroll-pt-12 overflow-y-auto pb-10 ${twoViews ? "px-4" : "border-r border-rule-strong pr-4 pl-[18px]"}`;
export const itemPane = (twoViews: boolean) =>
  `row-start-1 min-h-0 overflow-y-auto pt-[18px] pb-10 ${twoViews ? "col-start-1 px-4" : "col-start-2 pr-[22px] pl-[26px]"}`;

/** The attribute that marks a row button of the list to add from, with its id. */
const ADD_ROW = "data-add-row";
/** The attribute of the search field "Search all items". */
export const ADD_SEARCH = "data-add-search";

/** The rows of the start view. */
const CUSTOM_ROW = "A custom item";
/** The row of a typed name: '"shrine water" as a custom item'. */
const typedRow = (name: string) => `"${name}" as a custom item`;

/** What the panel shows: a row of the list, or the form of a custom item with its name. */
type Shown = { row: AddRow } | { custom: string } | null;

/**
 * The two panes of the list to add from: the list at the left, the item or the form of a custom item at the right. On a
 * phone they are two views. `onAdded` counts each add of this visit, for "2 items added" in the bar.
 */
export function InventoryAddPanes({
  items,
  controls,
  onAdded,
  panes,
  twoViews,
}: {
  items: readonly InventoryItem[];
  controls: ItemControls;
  onAdded: () => void;
  /** The ref of the element of the panes, for the frame that holds them. */
  panes: RefObject<HTMLDivElement>;
  /** True when the list and the item are two views, as on a phone. */
  twoViews: boolean;
}) {
  const rows = useAddRows();
  const [query, setQuery] = useState("");
  const [view, setView] = useState<AddType | null>(null);
  const [shown, setShown] = useState<Shown>(null);
  const [itemView, setItemView] = useState(false);
  const show = (next: Shown) => {
    setShown(next);
    if (twoViews) setItemView(next !== null);
  };
  const addOption = (option: AddOption) => {
    controls.onAddItem?.(option, haveOption(items, option));
    onAdded();
  };
  const addCustom = (fields: ReturnType<typeof newCustomFields>) => {
    controls.onAddCustom?.(fields);
    onAdded();
    show(null);
  };
  // The focus goes to the search field when the list shows, and to the heading of the panel in the item view.
  useLayoutEffect(() => {
    const target = itemView
      ? panes.current?.querySelector<HTMLElement>(`[data-pane=item] [${PANEL_HEADING}], [data-pane=item] :is(h3, h4)`)
      : panes.current?.querySelector<HTMLElement>(`[${ADD_SEARCH}] input`);
    target?.focus({ preventScroll: true });
  }, [itemView, panes]);
  // The form of a custom item goes at its add and at its Cancel. Beside the list, the focus then goes to the search field.
  useFocusReturn(shown, () => panes.current?.querySelector<HTMLElement>(`[${ADD_SEARCH}] input`));
  return (
    <div ref={panes} className={panesGrid(twoViews)}>
      <div data-pane="list" hidden={twoViews && itemView} className={listPane(twoViews)}>
        <AddList
          rows={rows}
          items={items}
          query={query}
          onQueryChange={setQuery}
          view={view}
          onView={setView}
          shown={shown}
          onShow={show}
          onAdd={addOption}
          onAddCustom={(name) => addCustom(newCustomFields(name))}
        />
      </div>
      <div data-pane="item" hidden={twoViews && !itemView} className={itemPane(twoViews)}>
        {twoViews && itemView && (
          <Button variant="link" icon="left" className="mb-3 font-sans text-[13px] max-[719px]:min-h-10" onClick={() => show(null)}>
            Back to the list
          </Button>
        )}
        {shown && "row" in shown && (
          <AddPanel
            key={shown.row.id}
            row={shown.row}
            items={items}
            onAdd={(option) => {
              addOption(option);
              if (twoViews) show(null);
            }}
          />
        )}
        {shown && "custom" in shown && (
          <CustomItemForm
            key={shown.custom}
            title={CUSTOM_ITEM}
            start={newCustomFields(shown.custom)}
            submit="Add to the inventory"
            onSubmit={addCustom}
            onCancel={() => show(null)}
          />
        )}
      </div>
    </div>
  );
}

interface AddListProps {
  rows: AddRow[] | null;
  items: readonly InventoryItem[];
  query: string;
  onQueryChange: (query: string) => void;
  view: AddType | null;
  onView: (view: AddType | null) => void;
  shown: Shown;
  onShow: (shown: Shown) => void;
  onAdd: (option: AddOption) => void;
  onAddCustom: (name: string) => void;
}

/** The item rows of the list: of the search, to its limit, or of the type that shows. `more` when the limit cut the rows. */
function listedRows(rows: AddRow[] | null, typed: string, view: AddType | null): { rows: AddRow[]; more: boolean } {
  if (rows === null) return { rows: [], more: false };
  if (typed !== "") return searchAddRows(rows, typed);
  return { rows: view ? rows.filter((row) => row.type === view) : [], more: false };
}

/** The list: the search, then the start view, the items of a type, or the rows of the search. */
function AddList({ rows, items, query, onQueryChange, view, onView, shown, onShow, onAdd, onAddCustom }: AddListProps) {
  const box = useRef<HTMLDivElement>(null);
  const [focused, setFocused] = useState<string | null>(null);
  // A type row and "All types" go with their click: the focus goes to the first row of the type, or back to the type row.
  useFocusReturn(view === null, () => box.current?.querySelector<HTMLElement>(`[${ADD_ROW}]`));
  useFocusReturn(view, (type) => box.current?.querySelector<HTMLElement>(`[${ADD_ROW}="type/${type}"]`));
  const typed = query.trim();
  const { rows: matches, more } = listedRows(rows, typed, view);
  const counts = addCounts(rows ?? []);
  // The ids of the rows in their order, for the Tab stop.
  const ids =
    typed !== ""
      ? ["typed", ...matches.map((row) => row.id)]
      : view
        ? matches.map((row) => row.id)
        : ["custom", ...ADD_TYPES.map((type) => `type/${type.type}`)];
  const tabStop = focused !== null && ids.includes(focused) ? focused : ids[0];
  const shownId = shown === null ? null : "row" in shown ? shown.row.id : shown.custom === "" ? "custom" : "typed";
  const rowProps = (id: string, label: string, onClick: () => void) => ({
    [ADD_ROW]: id,
    tabIndex: id === tabStop ? 0 : -1,
    "aria-label": label,
    "aria-current": id === shownId ? ("true" as const) : undefined,
    onClick,
    onFocus: () => setFocused(id),
    currentLook: "tint" as const,
    className: "gap-x-2 py-[5px] pr-1.5 pl-1.5 max-[719px]:min-h-10",
  });
  const plus = (id: string, name: string, onClick: () => void) => (
    <Button
      variant="plain"
      icon="plus"
      aria-label={`Add ${name}`}
      tabIndex={id === tabStop ? 0 : -1}
      className="h-8 w-9 flex-none justify-center max-[719px]:h-10"
      onClick={onClick}
    />
  );
  const itemRow = (row: AddRow) => {
    const have = haveRow(items, row);
    const single = row.options.length === 1 ? row.options[0] : undefined;
    const label = [row.name, have > 0 && `have ${have}`, !single && baseItemsCount(row), row.homebrew && HOMEBREW_LINE].filter(Boolean).join(", ");
    return (
      <AddLine key={row.id} add={single && plus(row.id, row.name, () => onAdd(single))}>
        <ListRow {...rowProps(row.id, label, () => onShow({ row }))}>
          <span className={`min-w-0 [overflow-wrap:anywhere] ${row.id === shownId ? "font-semibold" : ""}`}>{row.name}</span>
          <span aria-hidden="true" className="flex items-center gap-1.5 font-sans text-[13px] whitespace-nowrap text-ink-muted">
            {have > 0 && <span>have {have}</span>}
            {!single && <span>{baseItemsCount(row)}</span>}
            {row.homebrew && <BoxTag>{HOMEBREW_LINE}</BoxTag>}
          </span>
        </ListRow>
      </AddLine>
    );
  };
  return (
    <>
      <ListSearch label="Search all items" mark={ADD_SEARCH} query={query} onQueryChange={onQueryChange} rows={box} rowAttribute={ADD_ROW} />
      {typed === "" && view !== null && (
        <Button variant="link" icon="left" className="mt-2 font-sans text-[13px] max-[719px]:min-h-10" onClick={() => onView(null)}>
          All types
        </Button>
      )}
      <div ref={box} onKeyDown={rowMoves(ADD_ROW)}>
        {typed !== "" ? (
          <>
            <ul role="list" className="pt-2">
              <AddLine add={plus("typed", typed, () => onAddCustom(typed))}>
                <ListRow {...rowProps("typed", typedRow(typed), () => onShow({ custom: typed }))}>
                  <span className="min-w-0 [overflow-wrap:anywhere]">{typedRow(typed)}</span>
                </ListRow>
              </AddLine>
            </ul>
            {ADD_TYPES.map(({ type, heading }) => (
              <AddGroup key={type} heading={heading}>
                {matches.filter((row) => row.type === type).map(itemRow)}
              </AddGroup>
            ))}
            {more && <p className="pt-2 pl-1.5 font-sans text-[13px] text-ink-muted">{TYPE_MORE}</p>}
          </>
        ) : view !== null ? (
          <AddGroup heading={ADD_TYPES.find((type) => type.type === view)?.heading ?? ""}>{matches.map(itemRow)}</AddGroup>
        ) : (
          <ul role="list" className="pt-2">
            <AddLine>
              <ListRow {...rowProps("custom", CUSTOM_ROW, () => onShow({ custom: "" }))}>
                <span>{CUSTOM_ROW}</span>
              </ListRow>
            </AddLine>
            {ADD_TYPES.map(({ type, heading }) => (
              <AddLine key={type}>
                <ListRow {...rowProps(`type/${type}`, `${heading} ${counts.get(type) ?? 0}`, () => onView(type))}>
                  <span>{heading}</span>
                  <span aria-hidden="true" className="font-sans text-[13px] tabular-nums text-ink-muted">
                    {rows === null ? "" : (counts.get(type) ?? 0)}
                  </span>
                </ListRow>
              </AddLine>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}

/** A line of the list: the row, and the plus at its end when the row has one. */
function AddLine({ add, children }: { add?: ReactNode; children: ReactNode }) {
  return (
    <li className="flex items-center">
      <div className="min-w-0 flex-1">{children}</div>
      {add}
    </li>
  );
}

/** A group of rows under a heading that sticks; an empty group has no heading. */
function AddGroup({ heading, children }: { heading: string; children: ReactNode[] }) {
  return children.length === 0 ? null : <StickyGroup heading={heading}>{children}</StickyGroup>;
}

/** The text of the quantity of the panel: "In the inventory: 2". */
export const inTheInventory = (have: number) => `In the inventory: ${have}`;

/**
 * The panel of a row: the name, the type line, "In the inventory: 2", the field "Base item" of a magic item with more
 * base items, the item view, the link to the Compendium, and "Add to the inventory". An engine item outside SRD 5.1 has no
 * link.
 */
function AddPanel({ row, items, onAdd }: { row: AddRow; items: readonly InventoryItem[]; onAdd: (option: AddOption) => void }) {
  const headingId = useId();
  const Heading = `h${useItemHeadingLevel()}` as const;
  const [key, setKey] = useState(row.options[0]!.key);
  const option = row.options.find((o) => o.key === key) ?? row.options[0]!;
  const view: ViewedItem = row.record ? { list: option.list, key: option.key, record: row.record } : { list: option.list, key: option.key };
  const line = useItemLine(view);
  // The row of a magic item is its name, and so is the entry.
  const link = row.record
    ? homebrewLink(row.record, row.name)
    : compendiumLink(option.list, option.key, row.name, row.name === option.name ? undefined : row.name);
  return (
    <article aria-labelledby={headingId}>
      <div className="mb-1 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
        <Heading id={headingId} tabIndex={-1} {...{ [PANEL_HEADING]: "" }} className={PANEL_HEADING_CLASS}>
          {row.name}
        </Heading>
        {row.homebrew && <BoxTag>{HOMEBREW_LINE}</BoxTag>}
      </div>
      {line && <p className="mb-3 italic">{line}</p>}
      <p className="mb-3 tabular-nums">{inTheInventory(haveOption(items, option))}</p>
      {row.options.length > 1 && (
        <label className="mb-4 grid max-w-xs gap-1">
          <Label>Base item</Label>
          <Select aria-label="Base item" value={option.key} onValueChange={setKey} options={row.options.map((o) => [o.key, o.base] as [string, string])} />
        </label>
      )}
      <ItemView key={option.key} item={view} weight={option.weight} loadIndex withoutLine weightDash />
      <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-rule pt-3 font-sans text-[13.5px]">
        {link && (
          <Link to={link.to} className="underline underline-offset-2 max-[719px]:inline-block max-[719px]:py-2.5">
            {link.text}
          </Link>
        )}
        <Button variant="solid" className="ml-auto max-[719px]:min-h-10" onClick={() => onAdd(option)}>
          Add to the inventory
        </Button>
      </div>
    </article>
  );
}
