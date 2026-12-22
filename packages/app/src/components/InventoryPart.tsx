// The parts of the Inventory that its two frames share (ORC-556, ORC-565, docs/design/inventory.md "The Inventory"): the
// boxes Weight, Attuned and Gold, the bar, and the list of the items at the left with the item panel at the right. The
// popup of the sheet (InventoryPopup.tsx) and the Equipment step of the builder (BuilderInventory.tsx) render them, each
// in its own frame. On a phone, and in a narrow frame, the list and the item are two views.
//
// The panel changes the item through `controls` (ORC-557, ORC-558). The bar holds "+ Add item", which changes the panes
// to the list to add from (ORC-559, InventoryAddList.tsx); there the bar has a solid "Done" and the count of this visit.
// Edit of a custom item opens its form in place of the panel. The boxes Weight and Gold open the weight popup and the
// coin popup (ORC-564).
import { Button, Label } from "@orc-alchemy/ui";
import { type ReactNode, type RefObject, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { CompendiumIndex } from "../compendium/index.ts";
import { useCompendium } from "../compendium/use-compendium.ts";
import { ATTUNEMENT_LIMIT, attunedText, OVER_THE_LIMIT } from "../items/equipped.ts";
import { type Inventory, type InventoryItem, inventoryGroups } from "../items/inventory.ts";
import { customFieldsOf } from "../items/item-adds.ts";
import { weightLineText } from "../items/weight.ts";
import { usePhone } from "../state/phone.ts";
import { CoinPopup } from "./CoinPopup.tsx";
import { CustomItemForm, changeTitle } from "./CustomItemForm.tsx";
import { InventoryAddPanes, itemPane, listPane, panesGrid } from "./InventoryAddList.tsx";
import type { ItemControls } from "./InventoryItemControls.tsx";
import { InventoryItemPanel, PANEL_HEADING } from "./InventoryItemPanel.tsx";
import { InventoryList, ITEM_ROW, SEARCH } from "./InventoryList.tsx";
import { BOX_RING } from "./sheet-parts.tsx";
import { WEIGHT, WeightPopup, weightName } from "./WeightPopup.tsx";

/** The text of the panel with no item. */
export const NO_ITEM = "Select an item to read it.";

const HEADER_BOX =
  "grid min-w-[92px] justify-items-center rounded-md border-[1.5px] border-rule-strong bg-paper-raised px-3 pt-1 pb-[3px] text-center max-[600px]:min-w-0 max-[600px]:px-2 @max-[420px]/inventory:min-w-0 @max-[420px]/inventory:px-2";

/** What a box of the header shows. */
interface HeaderBoxParts {
  label: string;
  mark: string | null;
  danger?: boolean;
  children: ReactNode;
}

/** The parts of a box: the place of its mark, the value, and the label under it. The mark is text, in the danger colour. */
function BoxParts({ label, labelId, mark, danger = false, children }: HeaderBoxParts & { labelId?: string }) {
  return (
    <>
      {/* The place of the mark is there with no mark, so a mark moves nothing. */}
      <span className="min-h-[17px] font-sans text-[10.5px] leading-[1.6] font-semibold tracking-[0.06em] text-danger uppercase">{mark}</span>
      <span className={`text-[19px] leading-[1.15] tabular-nums max-[600px]:text-[17px] ${danger ? "text-danger" : ""}`}>{children}</span>
      <Label id={labelId}>{label}</Label>
    </>
  );
}

/** A box of the header that opens nothing. */
function HeaderBox(props: HeaderBoxParts) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id} className={HEADER_BOX}>
      <BoxParts {...props} labelId={id} />
    </div>
  );
}

/** The three boxes of the header. Weight and Gold are buttons; with no `onCoin`, Gold only shows its value. */
export function InventoryBoxes({ inventory, onCoin }: { inventory: Inventory; onCoin?: ItemControls["onCoin"] }) {
  const { weight, attunement, coins } = inventory;
  const gold = inventory.gold.toLocaleString("en-US");
  return (
    <div className="flex flex-wrap gap-2 max-[600px]:gap-1.5">
      <WeightPopup
        weight={weight}
        trigger={
          // On a phone, the text is a little to the left, so a long mark stays clear of the touch mark in the corner.
          <Button variant="bare" aria-label={weightName(weight)} className={`${HEADER_BOX} ${BOX_RING} max-[600px]:pr-3 max-[600px]:pl-1`}>
            <BoxParts label={WEIGHT} mark={weight.mark}>
              {weightLineText(weight.total, weight.capacity)}
            </BoxParts>
          </Button>
        }
      />
      <HeaderBox label="Attuned" mark={attunement.over ? OVER_THE_LIMIT : null} danger={attunement.count > ATTUNEMENT_LIMIT}>
        {attunedText(attunement.count)}
      </HeaderBox>
      {onCoin ? (
        <CoinPopup
          coins={coins}
          onCoin={onCoin}
          trigger={
            <Button variant="bare" aria-label={`Gold, ${gold}`} className={`${HEADER_BOX} ${BOX_RING}`}>
              <BoxParts label="Gold" mark={null}>
                {gold}
              </BoxParts>
            </Button>
          }
        />
      ) : (
        <HeaderBox label="Gold" mark={null}>
          {gold}
        </HeaderBox>
      )}
    </div>
  );
}

/** The text of the count of the adds of this visit: "2 items added". */
export const addedText = (count: number) => `${count} ${count === 1 ? "item" : "items"} added`;

export interface InventoryBodyProps {
  inventory: Inventory;
  /** The identity of the item that the panel shows at the open. */
  at?: string;
  /** A new value shows the item of `at` in the panel, with the list of the character (ORC-559). */
  openKey?: number;
  /** True starts in the list to add from. */
  startAdding?: boolean;
  /** The element of the panes, for the frame that gives the focus at the open. */
  panes: RefObject<HTMLDivElement>;
  /** The handlers of the controls of the panel (InventoryItemPanel); without one, the panel does not show its control. */
  controls?: ItemControls;
  /**
   * The body is a part of a page, not of a dialog (ORC-565): it starts with the first item in the panel, and where the
   * list and the item are two views, with the list. It takes no focus at the open.
   */
  inPage?: boolean;
  /** True when the frame is too narrow for two panes side by side, thus the list and the item are two views, as on a phone. */
  narrow?: boolean;
}

/**
 * The bar and the two panes. In a dialog on a phone, an open with an item shows the item view, with "Back to the list".
 * In the list to add from, the panes are InventoryAddPanes.
 */
export function InventoryBody({ inventory, at, openKey, startAdding = false, panes, controls = {}, inPage = false, narrow = false }: InventoryBodyProps) {
  const phone = usePhone();
  const twoViews = phone || narrow;
  // The item view of the two panels has links to the Compendium. While the index loads, and when it cannot load, they
  // show as text.
  const { index } = useCompendium();
  const canAdd = controls.onAddItem !== undefined || controls.onAddCustom !== undefined;
  const [adding, setAdding] = useState(startAdding && canAdd);
  const [added, setAdded] = useState(0);
  const bar = useRef<HTMLDivElement>(null);
  const [shownKey, setShownKey] = useState(openKey);
  // True when the list shows because of "Open"; Done ends it, so that the list does not take the focus again.
  const [opened, setOpened] = useState(openKey !== undefined);
  // "Open" of a toast: the list of the character, with the item in the panel.
  if (openKey !== shownKey) {
    setShownKey(openKey);
    setAdding(false);
    setOpened(true);
  }
  // After Done, the focus goes to "+ Add item"; after "Open", it is on the heading of the item.
  const wasAdding = useRef(adding);
  useEffect(() => {
    if (wasAdding.current && !adding && !opened) bar.current?.querySelector<HTMLElement>("button")?.focus({ preventScroll: true });
    wasAdding.current = adding;
  }, [adding, opened]);
  return (
    <>
      {canAdd && (
        <div
          ref={bar}
          className="flex flex-none flex-wrap items-center gap-x-4 gap-y-1 border-b border-rule bg-panel px-[18px] py-2 font-sans text-[13px] max-[600px]:px-4 max-[600px]:py-1"
        >
          {adding ? (
            <>
              <Button
                size="small"
                variant="solid"
                className="px-2.5 max-[719px]:min-h-10"
                onClick={() => {
                  setAdding(false);
                  setOpened(false);
                }}
              >
                Done
              </Button>
              {added > 0 && <span className="tabular-nums">{addedText(added)}</span>}
            </>
          ) : (
            <Button
              size="small"
              icon="plus"
              className="max-[719px]:min-h-10"
              onClick={() => {
                setAdded(0);
                setAdding(true);
              }}
            >
              Add item
            </Button>
          )}
        </div>
      )}
      {adding ? (
        <InventoryAddPanes items={inventory.items} index={index} controls={controls} panes={panes} twoViews={twoViews} onAdded={() => setAdded((n) => n + 1)} />
      ) : (
        <ListPanes
          key={openKey}
          inventory={inventory}
          index={index}
          at={at ?? (inPage ? inventory.items[0]?.identity : undefined)}
          opened={opened}
          panes={panes}
          controls={controls}
          inPage={inPage}
          twoViews={twoViews}
        />
      )}
    </>
  );
}

/** The part at the top of the list that its headings, which stick, can cover: the scroll-pt-12 of listPane. */
const HEADING_SPACE = 48;

/** Scrolls the list so that the row shows. It scrolls only the list, not the page, as scrollIntoView does. */
function scrollToRow(list: HTMLElement | null, row: HTMLElement | null) {
  if (list === null || row === null) return;
  const [box, line] = [list.getBoundingClientRect(), row.getBoundingClientRect()];
  if (line.bottom > box.bottom) list.scrollTop += line.bottom - box.bottom;
  else if (line.top < box.top + HEADING_SPACE) list.scrollTop -= box.top + HEADING_SPACE - line.top;
}

/** The two panes of the list of the character. `opened`: "Open" of a toast shows the item, and its heading gets the focus. */
function ListPanes({
  inventory,
  index,
  at,
  opened,
  panes,
  controls,
  inPage,
  twoViews,
}: Pick<InventoryBodyProps, "inventory" | "at" | "controls" | "panes" | "inPage"> & { index?: CompendiumIndex; opened: boolean; twoViews: boolean }) {
  const { items } = inventory;
  const [editing, setEditing] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(at ?? null);
  const [focused, setFocused] = useState<string | null>(null);
  const [view, setView] = useState<"list" | "item">(twoViews && at !== undefined && (opened || !inPage) ? "item" : "list");
  const itemView = twoViews && view === "item";
  const groups = inventoryGroups(items, query);
  const shown = groups.flatMap((group) => group.items);
  // The panel keeps its item, also when a search takes its row out of the list.
  const selected = items.find((item) => item.identity === selectedId);
  const isShown = (id: string | null) => id !== null && shown.some((item) => item.identity === id);
  const tabStop = isShown(focused) ? focused : isShown(selectedId) ? selectedId : (shown[0]?.identity ?? null);
  const list = useRef<HTMLDivElement>(null);
  const rowOf = (id: string | null) => (id === null ? null : (list.current?.querySelector<HTMLElement>(`[${ITEM_ROW}="${CSS.escape(id)}"]`) ?? null));

  const onPick = (item: InventoryItem) => {
    setSelectedId(item.identity);
    if (twoViews) setView("item");
  };
  // The row of the item scrolls into view at the open, in the list only: the page does not scroll. After "Open", the page
  // can scroll to the heading, because the user asked for the item.
  // biome-ignore lint/correctness/useExhaustiveDependencies: only at the open.
  useLayoutEffect(() => {
    if (!itemView) scrollToRow(list.current, rowOf(selectedId));
    if (opened) panes.current?.querySelector<HTMLElement>(`[${PANEL_HEADING}]`)?.focus({ preventScroll: !inPage });
  }, []);
  // A change of the view: the item view gives its heading the focus; back in the list, the row of the item gets it.
  const wasItemView = useRef(itemView);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the effect runs when the view changes.
  useLayoutEffect(() => {
    if (wasItemView.current === itemView) return;
    wasItemView.current = itemView;
    if (itemView) panes.current?.querySelector<HTMLElement>(`[${PANEL_HEADING}]`)?.focus({ preventScroll: true });
    else rowOf(selectedId)?.focus({ preventScroll: true });
  }, [itemView]);
  // A remove takes the item and its panel away (inventory.md "Remove an item"). The panel keeps the identity, so an Undo
  // shows the item again. On a phone the list shows. The focus, which was on Remove or in its question, goes to the
  // search field once the list shows.
  // An item can also go with a starting equipment pick of the builder: the focus is then on the pick, and stays there.
  const removing = useRef(false);
  const onRemove = controls?.onRemove;
  const panelControls = onRemove && {
    ...controls,
    onRemove: (item: InventoryItem) => {
      removing.current = true;
      onRemove(item);
    },
  };
  const hadItem = useRef(selected !== undefined);
  const refocus = useRef(false);
  useLayoutEffect(() => {
    if (hadItem.current && selected === undefined) {
      refocus.current = removing.current;
      removing.current = false;
      if (twoViews) setView("list");
    }
    hadItem.current = selected !== undefined;
    const search = panes.current?.querySelector<HTMLElement>(`[${SEARCH}] input`);
    const active = document.activeElement;
    if (!refocus.current || !search || search.closest("[hidden]")) return;
    refocus.current = false;
    if (active === null || active === document.body || !active.isConnected) search.focus({ preventScroll: true });
  });

  return (
    <div ref={panes} className={panesGrid(twoViews)}>
      <div ref={list} data-pane="list" hidden={itemView} className={listPane(twoViews)}>
        <InventoryList
          empty={items.length === 0}
          groups={groups}
          query={query}
          onQueryChange={setQuery}
          selected={selected?.identity ?? null}
          tabStop={tabStop}
          onPick={onPick}
          onFocusRow={(item) => setFocused(item.identity)}
        />
      </div>
      <div data-pane="item" hidden={twoViews && !itemView} className={itemPane(twoViews)}>
        {itemView && (
          <Button variant="link" icon="left" className="mb-3 font-sans text-[13px] max-[719px]:min-h-10" onClick={() => setView("list")}>
            Back to the list
          </Button>
        )}
        {selected && editing === selected.identity && controls?.onChangeCustom ? (
          <CustomItemForm
            title={changeTitle(selected.name)}
            start={customFieldsOf(selected)}
            submit="Save"
            onSubmit={(fields) => {
              controls.onChangeCustom?.(selected, fields);
              setEditing(null);
            }}
            onCancel={() => setEditing(null)}
          />
        ) : selected ? (
          <InventoryItemPanel
            item={selected}
            index={index}
            controls={panelControls ?? controls}
            onEdit={controls?.onChangeCustom && (() => setEditing(selected.identity))}
          />
        ) : (
          items.length > 0 && <p className="text-ink-muted">{NO_ITEM}</p>
        )}
      </div>
    </div>
  );
}
