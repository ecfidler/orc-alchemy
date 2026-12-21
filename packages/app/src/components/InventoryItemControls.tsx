// The controls of the item panel that change the item (ORC-558, docs/design/inventory.md "The quantity", "Item notes"
// and "Remove an item"): the quantity field, the field "Notes" and Remove. Each one writes one sheet change through the
// play handlers of the sheet. A text that comes and goes, as the refusal of a quantity, shows in the status toast.
import { AMOUNT_NOTE, Button, Label, NumberField, selectOnFocus, TextArea, useConfirm } from "@orc-alchemy/ui";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { SheetPlay } from "../engine/sheet-play.ts";
import type { InventoryItem } from "../items/inventory.ts";
import { isQuantity, removedParts } from "../items/item-changes.ts";

/** The handlers of the controls of the panel. Without one, the panel does not show its control. */
export type ItemControls = Partial<
  Pick<
    SheetPlay,
    | "onEquip"
    | "onQuantity"
    | "onNotes"
    | "onRemove"
    | "onRefusal"
    | "onAddItem"
    | "onAddCustom"
    | "onChangeCustom"
    | "onUses"
    | "onCost"
    | "onUseItem"
    | "onItemUses"
    | "onItemUsesBack"
  >
>;

/** The text of the question of a remove: "Remove Shrine water?". */
export const removeQuestion = (name: string) => `Remove ${name}?`;

/**
 * A text that the record changes: the draft that the user types, which a new value of the record replaces (a save, an
 * Undo, another item). The draft stays while the record keeps its value.
 */
function useDraft<T>(from: T, of: string): [T, (value: T) => void] {
  const [draft, setDraft] = useState({ from, of, value: from });
  if (draft.from !== from || draft.of !== of) {
    const next = { from, of, value: from };
    setDraft(next);
    return [from, (value) => setDraft({ ...next, value })];
  }
  return [draft.value, (value) => setDraft({ ...draft, value })];
}

/**
 * Calls the save of the last render when the field leaves the page. A popup that closes on Escape takes the field away
 * with the focus in it, and React fires no blur then, thus the draft would be lost. The save writes only a draft that
 * differs from the saved value.
 */
function useSaveOnUnmount(save: () => void) {
  const latest = useRef(save);
  useLayoutEffect(() => {
    latest.current = save;
  });
  useEffect(() => () => latest.current(), []);
}

/**
 * The quantity field: a whole number from 0. It saves on Enter or when it loses the focus. A text that is not a number
 * of 0 or more does not save: the field shows the quantity again, and the toast says "Type a number of 0 or more.".
 */
export function QuantityField({
  item,
  onQuantity,
  onRefusal,
}: {
  item: InventoryItem;
  onQuantity: NonNullable<ItemControls["onQuantity"]>;
  onRefusal?: (text: string) => void;
}) {
  const [value, setValue] = useDraft<number | null>(item.quantity, item.identity);
  // A valid quantity that the user typed saves when the popup closes; an invalid one is dropped, with no toast.
  useSaveOnUnmount(() => {
    if (isQuantity(value) && value !== item.quantity) onQuantity(item, value);
  });
  return (
    // The text is selected at the focus, so a typed number replaces it.
    <span onFocus={selectOnFocus}>
      <NumberField
        aria-label="Quantity"
        min={0}
        value={value}
        onValueChange={setValue}
        onValueCommitted={(n) => {
          if (!isQuantity(n)) {
            setValue(item.quantity);
            onRefusal?.(AMOUNT_NOTE);
          } else if (n !== item.quantity) onQuantity(item, n);
        }}
        className="w-16 text-center max-[600px]:min-h-10"
      />
    </span>
  );
}

/** The field "Notes", after the text of the item. It saves when it loses the focus, as one sheet change. */
export function NotesField({ item, onNotes }: { item: InventoryItem; onNotes: NonNullable<ItemControls["onNotes"]> }) {
  const saved = item.notes ?? "";
  const [text, setText] = useDraft(saved, item.identity);
  useSaveOnUnmount(() => {
    if (text !== saved) onNotes(item, text);
  });
  return (
    <label className="mt-6 grid gap-1">
      <Label>Notes</Label>
      <TextArea
        aria-label="Notes"
        rows={3}
        value={text}
        onValueChange={setText}
        onBlur={() => {
          if (text !== saved) onNotes(item, text);
        }}
      />
    </label>
  );
}

/**
 * Remove, a ghost button (page-rules.md "A removal"). An item with no text of the user goes at once. An item with Notes
 * or uses by hand asks first: the dialog lists what goes with the item, and Cancel is the solid button with the focus.
 */
export function RemoveButton({ item, onRemove }: { item: InventoryItem; onRemove: NonNullable<ItemControls["onRemove"]> }) {
  const [confirm, confirmDialog] = useConfirm();
  const remove = async () => {
    const parts = removedParts(item);
    if (parts.length > 0) {
      const body = (
        <>
          <p className="mb-2">These go with the item:</p>
          <ul className="list-disc pl-5">
            {parts.map((part) => (
              <li key={part}>{part}</li>
            ))}
          </ul>
        </>
      );
      if (!(await confirm(removeQuestion(item.name), "Remove", undefined, { body, strong: "cancel" }))) return;
    }
    onRemove(item);
  };
  return (
    <>
      {confirmDialog}
      <Button variant="ghost" className="ml-auto max-[600px]:min-h-10" onClick={remove}>
        Remove
      </Button>
    </>
  );
}
