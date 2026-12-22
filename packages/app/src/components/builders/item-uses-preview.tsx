// The preview of the uses of a magic item (ORC-568, docs/design/homebrew-forms.md "The Uses section of the magic item
// form", the preview): the line of the Equipment box and the entry of the Items tab, one below the other, with the look
// of the preview of a resource (resource-preview.tsx). It draws the parts of the sheet, SheetEquipment.tsx and
// ItemRows.tsx, for an item with the uses of the fields. The buttons change a local count, and nothing is saved.
import { Button, Label } from "@orc-alchemy/ui";
import { type ReactNode, useState } from "react";
import { UNNAMED_ITEM } from "../../engine/sheet-text.ts";
import { useClosed } from "../../features/closing.ts";
import { itemRow } from "../../features/tabs.ts";
import type { InventoryItem } from "../../items/inventory.ts";
import { countOf, itemCountId, optionViews } from "../../items/item-uses.ts";
import { readUsesDraft, type UsesDraft } from "../../items/uses-form.ts";
import type { CostSpend } from "../../resources/sheet-resources.ts";
import { ItemRowView } from "../ItemRows.tsx";
import { Line } from "../SheetEquipment.tsx";

/** The texts of the preview. */
const NAME_ONLY = "An item with no uses shows its name only.";
const HAS_PROBLEM = "The preview shows the uses when the fields have no problem.";
const START_AGAIN = "Start again";

/** The identity of the item of the preview: no item of a character has it. */
const KEY = "form-preview";
const IDENTITY = `other-magic-items/${KEY}`;

/** What the user spent in the preview: the counts by their ids, and the quantity that is left of a consumable item. */
interface Spent {
  counts: ReadonlyMap<string, number>;
  quantity: number;
}
const NOTHING_SPENT: Spent = { counts: new Map(), quantity: 1 };

/** The item of the preview; null for an item with nothing to show but its name. */
function previewItem(name: string, { uses, consumable }: ReturnType<typeof readUsesDraft>, spent: Spent): InventoryItem | null {
  const { counts, quantity } = spent;
  const item: InventoryItem = {
    identity: IDENTITY,
    name: name.trim() || UNNAMED_ITEM,
    type: "magic-item",
    quantity,
    equipped: false,
    attuned: false,
    control: null,
    leftOut: false,
    homebrew: true,
    view: { list: "other-magic-items", key: KEY },
    lineKey: KEY,
  };
  if (consumable) return { ...item, consumable: true };
  const count = countOf(uses, quantity, counts, itemCountId(IDENTITY));
  const options = optionViews(uses, IDENTITY, quantity, counts);
  if (!count && options.length === 0) return null;
  return { ...item, ...(count && { count }), ...(options.length > 0 && { options }) };
}

/** One part of the preview: its label and its box. */
function Part({ label, className, children }: { label: string; className: string; children: ReactNode }) {
  return (
    <div className="grid gap-1">
      <Label>{label}</Label>
      <div role="group" aria-label={label} className={`border-[1.5px] border-ink bg-paper px-3 text-[14.5px] ${className}`}>
        {children}
      </div>
    </div>
  );
}

/**
 * The preview of the fields. The counts start again when the fields change: give it a `key` from the draft. `name` is
 * the name of the item.
 */
export function ItemUsesPreview({ name, draft }: { name: string; draft: UsesDraft }) {
  const [spent, setSpent] = useState(NOTHING_SPENT);
  const { closer } = useClosed();
  const read = readUsesDraft(draft);
  const hasProblem = Object.keys(read.problems).length > 0;
  const item = hasProblem ? null : previewItem(name, read, spent);
  const setCount = (id: string, n: number) => setSpent((was) => ({ ...was, counts: new Map(was.counts).set(id, n) }));
  const controls = {
    onUses: setCount,
    onCost: (spend: CostSpend) => {
      if ("id" in spend && spend.spent !== null) setCount(spend.id, spend.spent);
    },
    onUseItem: () => setSpent((was) => ({ ...was, quantity: Math.max(0, was.quantity - 1) })),
  };
  return (
    <div role="group" aria-label="Preview" className="mt-3 grid gap-2 border-t border-dashed border-rule-strong pt-3">
      <div className="flex flex-wrap items-center gap-x-4">
        <Label>Preview</Label>
        {item && (
          <Button variant="link" className="font-sans text-[13px] max-[719px]:min-h-10" onClick={() => setSpent(NOTHING_SPENT)}>
            {START_AGAIN}
          </Button>
        )}
      </div>
      {item ? (
        <>
          <Part label="In the Equipment box" className="max-w-[320px] py-1">
            <ul className="[&>li]:border-b-0">
              <Line line={{ key: item.identity, name: item.name, quantity: item.quantity, equipped: false, item }} lastEquipped={false} controls={controls} />
            </ul>
          </Part>
          <Part label="In the Items tab" className="max-w-[600px] py-2">
            <ItemRowView row={itemRow(item)} controls={controls} closer={closer} />
          </Part>
        </>
      ) : (
        <p className="font-sans text-[13px] text-ink-muted">{hasProblem ? HAS_PROBLEM : NAME_ONLY}</p>
      )}
    </div>
  );
}
