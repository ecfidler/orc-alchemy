// The Inventory popup (ORC-556, docs/design/inventory.md "The Inventory" and "Keyboard and screen reader"), to read:
// the wide dialog of the Spells panel, with a header with the boxes Weight, Attuned and Gold, the list of the items at
// the left and the item panel at the right, and no footer. The X, Escape and a click outside close it, and the focus
// then goes back to the door that opened it. On a phone the list and the item are two views.
//
// The bar under the header holds "+ Add item" (ORC-559), so it is not there yet. The boxes Weight and Gold open their
// popups in ORC-564; here they only show their values.
import { Button, Dialog, Label } from "@orc-alchemy/ui";
import { type ReactNode, type RefObject, useId, useLayoutEffect, useRef, useState } from "react";
import { ATTUNEMENT_LIMIT, attunedText, OVER_THE_LIMIT } from "../items/equipped.ts";
import { type Inventory, type InventoryItem, inventoryGroups } from "../items/inventory.ts";
import { weightLineText } from "../items/weight.ts";
import { usePhone } from "../state/phone.ts";
import { InventoryItemPanel, PANEL_HEADING } from "./InventoryItemPanel.tsx";
import { InventoryList, ITEM_ROW, SEARCH } from "./InventoryList.tsx";

/** The text of the panel with no item. */
export const NO_ITEM = "Select an item to read it.";

export interface InventoryPopupProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  inventory: Inventory;
  /** The identity of the item that the panel shows at the open; undefined opens with the list and no item. */
  at?: string;
  /** The change of the checkbox "Equipped" or "Attuned" of the panel; without it, the panel has no checkbox. */
  onEquip?: (item: InventoryItem, on: boolean) => void;
}

/** The popup. The body mounts at each open, so its state (the search, the item, the phone view) is new at each open. */
export function InventoryPopup({ open, onOpenChange, inventory, at, onEquip }: InventoryPopupProps) {
  const panes = useRef<HTMLDivElement>(null);
  // The focus at the open: the panel heading when the popup opens with an item, else the search field.
  const initialFocus = () =>
    panes.current?.querySelector<HTMLElement>(`[${PANEL_HEADING}]`) ?? panes.current?.querySelector<HTMLElement>(`[${SEARCH}] input`) ?? null;
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      size="wide"
      fill
      footer={false}
      title="Inventory"
      header={<PopupHeader inventory={inventory} />}
      initialFocus={initialFocus}
    >
      <PopupBody inventory={inventory} at={at} panes={panes} onEquip={onEquip} />
    </Dialog>
  );
}

/** A box of the header: the place of its mark, the value, and the label under it. The mark is text, in the danger colour. */
function HeaderBox({ label, mark, danger = false, children }: { label: string; mark: string | null; danger?: boolean; children: ReactNode }) {
  const id = useId();
  return (
    <div
      role="group"
      aria-labelledby={id}
      className="grid min-w-[92px] justify-items-center rounded-md border-[1.5px] border-rule-strong bg-paper-raised px-3 pt-1 pb-[3px] text-center max-[600px]:min-w-0 max-[600px]:px-2"
    >
      {/* The place of the mark is there with no mark, so a mark moves nothing. */}
      <span className="min-h-[17px] font-sans text-[10.5px] leading-[1.6] font-semibold tracking-[0.06em] text-danger uppercase">{mark}</span>
      <span className={`text-[19px] leading-[1.15] tabular-nums max-[600px]:text-[17px] ${danger ? "text-danger" : ""}`}>{children}</span>
      <Label id={id}>{label}</Label>
    </div>
  );
}

/** The header: "Inventory" and the three boxes. */
function PopupHeader({ inventory }: { inventory: Inventory }) {
  const { weight, attunement, gold } = inventory;
  return (
    <div className="flex flex-wrap items-center gap-x-3.5 gap-y-2 max-[600px]:gap-x-2">
      <h2 className="min-w-fit flex-1 text-[26px] leading-[1.1] font-semibold max-[600px]:text-[22px]">Inventory</h2>
      <div className="flex gap-2 max-[600px]:gap-1.5">
        <HeaderBox label="Weight" mark={weight.mark}>
          {weightLineText(weight.total, weight.capacity)}
        </HeaderBox>
        <HeaderBox label="Attuned" mark={attunement.over ? OVER_THE_LIMIT : null} danger={attunement.count > ATTUNEMENT_LIMIT}>
          {attunedText(attunement.count)}
        </HeaderBox>
        <HeaderBox label="Gold" mark={null}>
          {gold.toLocaleString("en-US")}
        </HeaderBox>
      </div>
    </div>
  );
}

/** The two panes. On a phone, an open with an item shows the item view, with "Back to the list". */
function PopupBody({ inventory, at, panes, onEquip }: Pick<InventoryPopupProps, "inventory" | "at" | "onEquip"> & { panes: RefObject<HTMLDivElement> }) {
  const phone = usePhone();
  const { items } = inventory;
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(at ?? null);
  const [focused, setFocused] = useState<string | null>(null);
  const [view, setView] = useState<"list" | "item">(phone && at !== undefined ? "item" : "list");
  const itemView = phone && view === "item";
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
    if (phone) setView("item");
  };
  // The row of the item scrolls into view at the open. jsdom has no scrollIntoView.
  // biome-ignore lint/correctness/useExhaustiveDependencies: only at the open.
  useLayoutEffect(() => {
    if (!itemView) rowOf(selectedId)?.scrollIntoView?.({ block: "nearest" });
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

  return (
    <div
      ref={panes}
      className="grid min-h-0 flex-1 grid-cols-[minmax(240px,340px)_minmax(0,1fr)] grid-rows-[minmax(0,1fr)] max-[600px]:grid-cols-[minmax(0,1fr)]"
    >
      <div
        ref={list}
        data-pane="list"
        hidden={itemView}
        className="col-start-1 row-start-1 min-h-0 scroll-pt-12 overflow-y-auto border-r border-rule-strong pr-4 pb-10 pl-[18px] max-[600px]:border-r-0 max-[600px]:px-4"
      >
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
      <div
        data-pane="item"
        hidden={phone && !itemView}
        className="col-start-2 row-start-1 min-h-0 overflow-y-auto pt-[18px] pr-[22px] pb-10 pl-[26px] max-[600px]:col-start-1 max-[600px]:px-4"
      >
        {itemView && (
          <Button variant="link" icon="left" className="mb-3 font-sans text-[13px] max-[600px]:min-h-10" onClick={() => setView("list")}>
            Back to the list
          </Button>
        )}
        {selected ? <InventoryItemPanel item={selected} onEquip={onEquip} /> : items.length > 0 && <p className="text-ink-muted">{NO_ITEM}</p>}
      </div>
    </div>
  );
}
