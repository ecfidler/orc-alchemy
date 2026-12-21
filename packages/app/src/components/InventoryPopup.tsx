// The Inventory popup (ORC-556, docs/design/inventory.md "The Inventory" and "Keyboard and screen reader"), to read:
// the wide dialog of the Spells panel, with a header with the boxes Weight, Attuned and Gold, the list of the items at
// the left and the item panel at the right, and no footer. The X, Escape and a click outside close it, and the focus
// then goes back to the door that opened it. On a phone the list and the item are two views.
//
// The panel changes the item through `controls` (ORC-557, ORC-558). When a save fails, the note of the Spells panel shows
// above the panes.
//
// The bar under the header holds "+ Add item", which changes the panes to the list to add from (ORC-559,
// InventoryAddList.tsx); there the bar has a solid "Done" and the count of this visit. Edit of a custom item opens its
// form in place of the panel. The boxes Weight and Gold open the weight popup and the coin popup (ORC-564).
import { Button, Dialog, Label } from "@orc-alchemy/ui";
import { type ReactNode, type RefObject, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { ATTUNEMENT_LIMIT, attunedText, OVER_THE_LIMIT } from "../items/equipped.ts";
import { type Inventory, type InventoryItem, inventoryGroups } from "../items/inventory.ts";
import { customFieldsOf } from "../items/item-adds.ts";
import { weightLineText } from "../items/weight.ts";
import { usePhone } from "../state/phone.ts";
import { CoinPopup } from "./CoinPopup.tsx";
import { CustomItemForm, changeTitle } from "./CustomItemForm.tsx";
import { ADD_SEARCH, InventoryAddPanes, ITEM_PANE, LIST_PANE, PANES } from "./InventoryAddList.tsx";
import type { ItemControls } from "./InventoryItemControls.tsx";
import { InventoryItemPanel, PANEL_HEADING } from "./InventoryItemPanel.tsx";
import { InventoryList, ITEM_ROW, SEARCH } from "./InventoryList.tsx";
import { SaveFailedNote, useSaveFailed } from "./SaveFailedNote.tsx";
import { BOX_RING } from "./sheet-parts.tsx";
import { WEIGHT, WeightPopup, weightName } from "./WeightPopup.tsx";

/** The text of the panel with no item. */
export const NO_ITEM = "Select an item to read it.";

export interface InventoryPopupProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  inventory: Inventory;
  /** The identity of the item that the panel shows at the open; undefined opens with the list and no item. */
  at?: string;
  /** A new value shows the item of `at` in the panel of the open popup, with the list of the character (ORC-559). */
  openKey?: number;
  /** True opens the popup in the list to add from, as "+ Add item" of the Equipment box does (ORC-561). */
  adding?: boolean;
  /** The handlers of the controls of the panel (InventoryItemPanel); without one, the panel does not show its control. */
  controls?: ItemControls;
}

/** The popup. The body mounts at each open, so its state (the search, the item, the phone view) is new at each open. */
export function InventoryPopup({ open, onOpenChange, inventory, at, openKey, adding, controls }: InventoryPopupProps) {
  const panes = useRef<HTMLDivElement>(null);
  // The focus at the open: the panel heading when the popup opens with an item, else the search field; in the list to
  // add from, its search field.
  const initialFocus = () =>
    panes.current?.querySelector<HTMLElement>(`[${PANEL_HEADING}]`) ??
    panes.current?.querySelector<HTMLElement>(`[${SEARCH}] input`) ??
    panes.current?.querySelector<HTMLElement>(`[${ADD_SEARCH}] input`) ??
    null;
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      size="wide"
      fill
      footer={false}
      title="Inventory"
      header={<PopupHeader inventory={inventory} onCoin={controls?.onCoin} />}
      initialFocus={initialFocus}
    >
      <SaveNote />
      <PopupBody inventory={inventory} at={at} openKey={openKey} startAdding={adding} panes={panes} controls={controls} />
    </Dialog>
  );
}

const HEADER_BOX =
  "grid min-w-[92px] justify-items-center rounded-md border-[1.5px] border-rule-strong bg-paper-raised px-3 pt-1 pb-[3px] text-center max-[600px]:min-w-0 max-[600px]:px-2";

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

/** The header: "Inventory" and the three boxes. Weight and Gold are buttons; with no `onCoin`, Gold only shows its value. */
function PopupHeader({ inventory, onCoin }: { inventory: Inventory; onCoin?: ItemControls["onCoin"] }) {
  const { weight, attunement, coins } = inventory;
  const gold = inventory.gold.toLocaleString("en-US");
  return (
    <div className="flex flex-wrap items-center gap-x-3.5 gap-y-2 max-[600px]:gap-x-2">
      <h2 className="min-w-fit flex-1 text-[26px] leading-[1.1] font-semibold max-[600px]:text-[22px]">Inventory</h2>
      <div className="flex gap-2 max-[600px]:gap-1.5">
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
    </div>
  );
}

/**
 * The note of a failed save, above the panes, as in the Spells panel (inventory.md "A failed save"): "Try again" saves
 * again, and a save that works removes the note. The change stays on the screen. When the note goes with the focus on
 * its button, the focus goes to the panel heading, or else to the search field.
 */
function SaveNote() {
  const saveFailed = useSaveFailed();
  const note = useRef<HTMLDivElement>(null);
  const wasSaveFailed = useRef(saveFailed);
  const dialog = useRef<Element | null>(null);
  useLayoutEffect(() => {
    if (saveFailed) dialog.current = note.current?.closest('[role="dialog"]') ?? null;
    const removed = wasSaveFailed.current && !saveFailed;
    wasSaveFailed.current = saveFailed;
    const active = document.activeElement;
    if (!removed || (active !== null && active !== document.body)) return;
    const target = dialog.current?.querySelector<HTMLElement>(`[${PANEL_HEADING}]`) ?? dialog.current?.querySelector<HTMLElement>(`[${SEARCH}] input`);
    target?.focus({ preventScroll: true });
  }, [saveFailed]);
  if (!saveFailed) return null;
  return (
    <div ref={note} className="flex-none px-[18px] pt-2.5 max-[600px]:px-4">
      <SaveFailedNote />
    </div>
  );
}

/** The text of the count of the adds of this visit: "2 added". */
export const addedText = (count: number) => `${count} added`;

/**
 * The bar and the two panes. On a phone, an open with an item shows the item view, with "Back to the list". In the
 * list to add from, the panes are InventoryAddPanes.
 */
function PopupBody({
  inventory,
  at,
  openKey,
  startAdding = false,
  panes,
  controls = {},
}: Pick<InventoryPopupProps, "inventory" | "at" | "openKey" | "controls"> & { startAdding?: boolean; panes: RefObject<HTMLDivElement> }) {
  const canAdd = controls.onAddItem !== undefined || controls.onAddCustom !== undefined;
  const [adding, setAdding] = useState(startAdding && canAdd);
  const [added, setAdded] = useState(0);
  const bar = useRef<HTMLDivElement>(null);
  const [shownKey, setShownKey] = useState(openKey);
  // "Open" of a toast: the list of the character, with the item in the panel.
  if (openKey !== shownKey) {
    setShownKey(openKey);
    setAdding(false);
  }
  // After Done, the focus goes to "+ Add item".
  const wasAdding = useRef(adding);
  useEffect(() => {
    if (wasAdding.current && !adding) bar.current?.querySelector<HTMLElement>("button")?.focus({ preventScroll: true });
    wasAdding.current = adding;
  }, [adding]);
  return (
    <>
      {canAdd && (
        <div
          ref={bar}
          className="flex flex-none flex-wrap items-center gap-x-4 gap-y-1 border-b border-rule bg-panel px-[18px] py-2 font-sans text-[13px] max-[600px]:px-4 max-[600px]:py-1"
        >
          {adding ? (
            <>
              <Button size="small" variant="solid" className="px-2.5 max-[600px]:min-h-10" onClick={() => setAdding(false)}>
                Done
              </Button>
              {added > 0 && <span className="tabular-nums">{addedText(added)}</span>}
            </>
          ) : (
            <Button
              size="small"
              icon="plus"
              className="max-[600px]:min-h-10"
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
        <InventoryAddPanes items={inventory.items} controls={controls} panes={panes} onAdded={() => setAdded((n) => n + 1)} />
      ) : (
        <ListPanes key={openKey} inventory={inventory} at={at} opened={openKey !== undefined} panes={panes} controls={controls} />
      )}
    </>
  );
}

/** The two panes of the list of the character. `opened`: "Open" of a toast shows the item, and its heading gets the focus. */
function ListPanes({
  inventory,
  at,
  opened,
  panes,
  controls,
}: Pick<InventoryPopupProps, "inventory" | "at" | "controls"> & { opened: boolean; panes: RefObject<HTMLDivElement> }) {
  const phone = usePhone();
  const { items } = inventory;
  const [editing, setEditing] = useState<string | null>(null);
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
    if (opened) panes.current?.querySelector<HTMLElement>(`[${PANEL_HEADING}]`)?.focus({ preventScroll: true });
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
  const hadItem = useRef(selected !== undefined);
  const refocus = useRef(false);
  useLayoutEffect(() => {
    if (hadItem.current && selected === undefined) {
      refocus.current = true;
      if (phone) setView("list");
    }
    hadItem.current = selected !== undefined;
    const search = panes.current?.querySelector<HTMLElement>(`[${SEARCH}] input`);
    const active = document.activeElement;
    if (!refocus.current || !search || search.closest("[hidden]")) return;
    refocus.current = false;
    if (active === null || active === document.body || !active.isConnected) search.focus({ preventScroll: true });
  });

  return (
    <div ref={panes} className={PANES}>
      <div ref={list} data-pane="list" hidden={itemView} className={LIST_PANE}>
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
      <div data-pane="item" hidden={phone && !itemView} className={ITEM_PANE}>
        {itemView && (
          <Button variant="link" icon="left" className="mb-3 font-sans text-[13px] max-[600px]:min-h-10" onClick={() => setView("list")}>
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
          <InventoryItemPanel item={selected} controls={controls} onEdit={controls?.onChangeCustom && (() => setEditing(selected.identity))} />
        ) : (
          items.length > 0 && <p className="text-ink-muted">{NO_ITEM}</p>
        )}
      </div>
    </div>
  );
}
