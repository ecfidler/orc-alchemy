// The item panel of the Inventory popup (ORC-556, docs/design/inventory.md "The item panel"), to read: the name and the
// type line with the checkbox "Equipped" or "Attuned" (ORC-557), the quantity box with the uses, the facts and the text
// of the item view, the Notes, and the link to the Compendium. The other controls of the panel come in later tickets:
// the quantity field and Remove (ORC-558), Edit (ORC-559) and the uses controls (ORC-560).
import { Checkbox, Label } from "@orc-alchemy/ui";
import { type ReactNode, useId } from "react";
import { Link } from "react-router";
import { Part } from "../compendium/entry-parts.tsx";
import { ItemView, useItemLine, type ViewedItem } from "../items/ItemView.tsx";
import { countReading, countText, type InventoryItem, isCoin } from "../items/inventory.ts";
import { BoxTag } from "./BoxTag.tsx";

/** The attribute that marks the heading of the panel, which gets the focus when the popup opens with an item. */
export const PANEL_HEADING = "data-item-heading";

/** The note of a left out item (inventory.md "A left out item"). */
export const LEFT_OUT_NOTE = "The homebrew item of this entry is off or deleted. The character keeps the quantity and the notes.";

/**
 * What the item view gets. The panel shows the Notes of the user, so the view does not: the facts of a custom item go
 * without their notes, and a gem gets no `notes`. The quantity goes only to a custom item, for "1.5 lb. in all"; the
 * quantity box shows it, so a Treasure item does not get it again.
 */
const viewOf = (item: InventoryItem): { view: ViewedItem; quantity?: number } =>
  "custom" in item.view ? { view: { ...item.view, facts: { ...item.view.facts, notes: undefined } }, quantity: item.quantity } : { view: item.view };

/** A part of the quantity box: a small label above its value. */
function BoxPart({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid content-start gap-0.5">
      <dt>
        <Label>{label}</Label>
      </dt>
      <dd className="text-[17px] leading-[1.35]">{children}</dd>
    </div>
  );
}

/** The quantity box: the quantity, the count of the uses, and when the uses come back. */
function QuantityBox({ item }: { item: InventoryItem }) {
  const count = item.leftOut ? undefined : item.count;
  return (
    <dl className="mb-4 flex flex-wrap gap-x-8 gap-y-2 rounded-md border-[1.5px] border-rule-strong bg-paper-raised px-3.5 py-2.5">
      <BoxPart label="Quantity">
        <span className="tabular-nums">{item.quantity}</span>
      </BoxPart>
      {count && (
        <BoxPart label="Uses">
          <span aria-hidden="true" className="tabular-nums">
            {countText(count)}
          </span>
          <span className="sr-only">{countReading(count)}</span>
        </BoxPart>
      )}
      {count?.comesBack && <BoxPart label="Comes back">{count.comesBack}</BoxPart>}
    </dl>
  );
}

/** The type line of a homebrew item (inventory.md "The item panel"). */
export const HOMEBREW_LINE = "Homebrew";

const homebrewLine = (line: string | undefined) => (line ? `${HOMEBREW_LINE}, ${line.charAt(0).toLowerCase()}${line.slice(1)}` : HOMEBREW_LINE);

/**
 * The panel of one item. `onEquip` is the change of the checkbox "Equipped" or "Attuned" (inventory.md "Equip and
 * Attune"); without it, as on a sheet with no play controls, the panel has no checkbox.
 */
export function InventoryItemPanel({ item, onEquip }: { item: InventoryItem; onEquip?: (item: InventoryItem, on: boolean) => void }) {
  const { view, quantity } = viewOf(item);
  const headingId = useId();
  // The type line: "Custom item, gear" for a custom item, else the line of the item view. A homebrew item puts
  // "Homebrew" first, as "Homebrew, wand, rare", in the form of "Custom item, gear".
  const viewLine = useItemLine(view);
  const typeLine = item.homebrew ? homebrewLine(viewLine) : viewLine;
  const control = onEquip ? item.control : null;
  return (
    <article aria-labelledby={headingId}>
      <div className="mb-1 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
        <h3 id={headingId} tabIndex={-1} {...{ [PANEL_HEADING]: "" }} className="text-[26px] leading-[1.15] font-semibold outline-none max-[600px]:text-[22px]">
          {item.name}
        </h3>
        {item.leftOut && <BoxTag>Left out</BoxTag>}
        {/* The checkbox is at the top right. Its name has the name of the item: "Equipped: Longsword". */}
        {control && (
          <Checkbox
            label={control}
            name={`${control}: ${item.name}`}
            checked={item.equipped}
            onCheckedChange={(on) => onEquip?.(item, on)}
            className="ml-auto flex self-center font-sans text-[14px] max-[600px]:min-h-10"
          />
        )}
      </div>
      {typeLine && <p className="mb-3 italic">{typeLine}</p>}
      {item.leftOut && <p className="mb-3">{LEFT_OUT_NOTE}</p>}
      <QuantityBox item={item} />
      {!item.leftOut && <ItemView key={item.identity} item={view} quantity={quantity} withoutLine weightDash={!isCoin(item)} />}
      {item.notes?.trim() && (
        <Part heading="Notes">
          <div className="flex flex-col gap-[0.55em] whitespace-pre-line">{item.notes}</div>
        </Part>
      )}
      {item.link && (
        <div className="mt-6 border-t border-rule pt-3 font-sans text-[13.5px]">
          <Link to={item.link.to} className="underline underline-offset-2 max-[600px]:inline-block max-[600px]:py-2.5">
            {item.link.text}
          </Link>
        </div>
      )}
    </article>
  );
}
