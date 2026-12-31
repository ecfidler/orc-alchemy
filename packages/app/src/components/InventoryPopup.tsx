// The Inventory popup (ORC-556, docs/design/inventory.md "The Inventory" and "Keyboard and screen reader"), to read:
// the wide dialog of the Spells panel, with a header with the boxes Weight, Attuned and Gold, the list of the items at
// the left and the item panel at the right, and no footer. The X, Escape and a click outside close it, and the focus
// then goes back to the door that opened it. On a phone the list and the item are two views.
//
// The panel changes the item through `controls` (ORC-557, ORC-558). When a save fails, the note of the Spells panel shows
// above the panes.
//
// The boxes, the bar and the panes are in InventoryPart.tsx, which the Equipment step of the builder shows too (ORC-565).
import { type AccentColor, accentStyle, Dialog } from "@orc-alchemy/ui";
import { useRef } from "react";
import type { Inventory } from "../items/inventory.ts";
import { ADD_SEARCH } from "./InventoryAddList.tsx";
import type { ItemControls } from "./InventoryItemControls.tsx";
import { PANEL_HEADING } from "./InventoryItemPanel.tsx";
import { SEARCH } from "./InventoryList.tsx";
import { InventoryBody, InventoryBoxes } from "./InventoryPart.tsx";
import { ItemHeadingLevelProvider } from "./item-headings.ts";
import { PopupSaveNote } from "./SaveFailedNote.tsx";

export interface InventoryPopupProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  inventory: Inventory;
  /** The accent color of the character, for the scribble on its spent circles (ORC-647). */
  accent?: AccentColor;
  /** The identity of the item that the panel shows at the open; undefined opens with the list and no item. */
  at?: string;
  /** A new value shows the item of `at` in the panel of the open popup, with the list of the character (ORC-559). */
  openKey?: number;
  /** True opens the popup in the list to add from, as "+ Add item" of the Equipment box does (ORC-561). */
  adding?: boolean;
  /** Gives the element that gets the focus at the close; undefined for the control that opened the popup. */
  finalFocus?: () => HTMLElement | null;
  /** The handlers of the controls of the panel (InventoryItemPanel); without one, the panel does not show its control. */
  controls?: ItemControls;
}

/** The popup. The body mounts at each open, so its state (the search, the item, the phone view) is new at each open. */
export function InventoryPopup({ open, onOpenChange, inventory, accent, at, openKey, adding, finalFocus, controls }: InventoryPopupProps) {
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
      style={accent && accentStyle(accent)}
      header={<InventoryHeader inventory={inventory} onCoin={controls?.onCoin} />}
      initialFocus={initialFocus}
      finalFocus={finalFocus}
    >
      <PopupSaveNote focusTarget={saveNoteFocus} />
      <ItemHeadingLevelProvider value={3}>
        <InventoryBody inventory={inventory} at={at} openKey={openKey} startAdding={adding} panes={panes} controls={controls} />
      </ItemHeadingLevelProvider>
    </Dialog>
  );
}

/**
 * The header: "Inventory" and the three boxes. On a phone the title has a row of its own with the X, and the boxes have
 * the full width below it (`data-title-row` of the Dialog), thus long marks do not change the height.
 */
function InventoryHeader({ inventory, onCoin }: { inventory: Inventory; onCoin?: ItemControls["onCoin"] }) {
  return (
    <div data-title-row="" className="flex flex-wrap items-center gap-x-3.5 gap-y-2">
      <h2 className="min-w-fit flex-1 text-[26px] leading-[1.1] font-semibold max-[600px]:basis-full max-[600px]:text-[22px] max-[600px]:leading-8">
        Inventory
      </h2>
      <InventoryBoxes inventory={inventory} onCoin={onCoin} />
    </div>
  );
}

/** Where the focus goes with the note of a failed save: the panel heading, or else the search field. */
const saveNoteFocus = (dialog: Element) => dialog.querySelector<HTMLElement>(`[${PANEL_HEADING}]`) ?? dialog.querySelector<HTMLElement>(`[${SEARCH}] input`);
