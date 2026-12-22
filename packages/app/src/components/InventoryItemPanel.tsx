// The item panel of the Inventory popup (ORC-556, docs/design/inventory.md "The item panel"), to read: the name and the
// type line with the checkbox "Equipped" or "Attuned" (ORC-557), the quantity box with the uses, the facts and the text
// of the item view, the Notes, and the action row with the link to the Compendium. The quantity field, the field
// "Notes" and Remove (ORC-558) are in InventoryItemControls.tsx. A custom item has Edit (ORC-559), which opens its form
// in place of the panel. The count, the cost buttons, Use and the links of the interactivity (ORC-560) are in
// InventoryItemUses.tsx, and the uses form in ItemUsesForm.tsx.
import { Button, Checkbox, Label } from "@orc-alchemy/ui";
import { type ReactNode, useId, useRef, useState } from "react";
import { Link } from "react-router";
import { Part } from "../compendium/entry-parts.tsx";
import { ItemView, type ItemViewProps, useItemLine } from "../items/ItemView.tsx";
import type { InventoryItem } from "../items/inventory.ts";
import { BoxTag } from "./BoxTag.tsx";
import { type ItemControls, NotesField, QuantityField, RemoveButton } from "./InventoryItemControls.tsx";
import { backLinkText, FORM_LINK, formLink, InteractivityLinks, ItemCountControls, UseButton } from "./InventoryItemUses.tsx";
import { ItemUsesForm } from "./ItemUsesForm.tsx";
import { useItemHeadingLevel } from "./item-headings.ts";
import { useFocusReturn } from "./list-parts.tsx";

/** The attribute that marks the heading of the panel, which gets the focus when the popup opens with an item. */
export const PANEL_HEADING = "data-item-heading";
/** The attribute that marks Edit of a custom item, which gets the focus back when its form closes. */
export const PANEL_EDIT = "data-item-edit";
/** The classes of the heading of a panel: the item panel, the panel of a row to add, and the form of a custom item. */
export const PANEL_HEADING_CLASS = "text-[26px] leading-[1.15] font-semibold outline-none max-[600px]:text-[22px]";

/** The note of a left out item (inventory.md "A left out item"). */
export const LEFT_OUT_NOTE = "The homebrew item of this entry is off or deleted. The character keeps the quantity and the notes.";

/**
 * What the item view gets. The panel shows the Notes of the user, so the view does not: the facts of a custom item go
 * without their notes, and a gem gets no `notes`. The quantity goes only to a custom item, for "1.5 lb. in all"; the
 * quantity box shows it, so a Treasure item does not get it again. The weight is for a homebrew item, which has that of
 * its base item.
 */
const viewOf = (item: InventoryItem): Pick<ItemViewProps, "item" | "quantity" | "weight"> =>
  "custom" in item.view
    ? { item: { ...item.view, facts: { ...item.view.facts, notes: undefined } }, quantity: item.quantity }
    : { item: item.view, weight: item.weight };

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

/**
 * The quantity box (inventory.md "The quantity" and "The uses in the panel"): the quantity, the Use button of a
 * consumable item, the count with its options and its recharge in the tag, and the links of the interactivity. With
 * `onQuantity`, the quantity is a field. With `onItemUses`, a link opens the uses form in place of the quantity and the
 * count; the item text moves down.
 */
function QuantityBox({ item, controls }: { item: InventoryItem; controls: ItemControls }) {
  const [form, setForm] = useState<string | null>(null);
  const { onItemUses, onUseItem } = controls;
  const usable = !item.leftOut;
  // The form belongs to its item: another item in the panel shows its quantity box.
  const formLabel = form === item.identity && onItemUses && usable ? formLink(item) : null;
  // Save and Cancel go with the form, and the link back to the source goes with its click: the focus then goes to the
  // link that opens the form.
  const box = useRef<HTMLDivElement>(null);
  // Only for the same item: another item in the panel takes them away too, and moves no focus.
  const link = (of: string) => (of === item.identity ? box.current?.querySelector<HTMLElement>(`[${FORM_LINK}]`) : null);
  useFocusReturn(formLabel && item.identity, link);
  useFocusReturn(backLinkText(item) && item.identity, link);
  return (
    <div ref={box} className="mb-4 grid gap-3 rounded-md border-[1.5px] border-rule-strong bg-paper-raised px-3.5 py-2.5">
      {formLabel ? (
        <ItemUsesForm
          item={item}
          label={formLabel}
          onSave={(change) => {
            onItemUses?.(item, change);
            setForm(null);
          }}
          onCancel={() => setForm(null)}
        />
      ) : (
        <>
          <div className="flex flex-wrap items-end gap-x-5 gap-y-2">
            <dl>
              <BoxPart label="Quantity">
                {controls.onQuantity ? (
                  <QuantityField item={item} onQuantity={controls.onQuantity} onRefusal={controls.onRefusal} />
                ) : (
                  <span className="tabular-nums">{item.quantity}</span>
                )}
              </BoxPart>
            </dl>
            {usable && item.consumable && onUseItem && <UseButton item={item} onUseItem={onUseItem} />}
          </div>
          {usable && <ItemCountControls item={item} controls={controls} />}
          {usable && onItemUses && <InteractivityLinks item={item} onForm={() => setForm(item.identity)} onBack={controls.onItemUsesBack} />}
        </>
      )}
    </div>
  );
}

/** The type line of a homebrew item (inventory.md "The item panel"). */
export const HOMEBREW_LINE = "Homebrew";

const homebrewLine = (line: string | undefined) => (line ? `${HOMEBREW_LINE}, ${line.charAt(0).toLowerCase()}${line.slice(1)}` : HOMEBREW_LINE);

/**
 * The panel of one item. `controls` are the handlers of its controls: `onEquip` is the change of the checkbox
 * "Equipped" or "Attuned" (inventory.md "Equip and Attune"), and `onQuantity`, `onNotes` and `onRemove` are the
 * quantity field, the field "Notes" and Remove. Without a handler, as on a sheet with no play controls, the panel does
 * not show its control. A left out item has the quantity, the notes and Remove too (inventory.md "A left out item").
 */
export function InventoryItemPanel({ item, controls = {}, onEdit }: { item: InventoryItem; controls?: ItemControls; onEdit?: () => void }) {
  const { onEquip, onNotes, onRemove } = controls;
  const view = viewOf(item);
  const headingId = useId();
  const Heading = `h${useItemHeadingLevel()}` as const;
  // The type line: "Custom item, gear" for a custom item, else the line of the item view. A homebrew item puts
  // "Homebrew" first, as "Homebrew, wand, rare", in the form of "Custom item, gear".
  const viewLine = useItemLine(view.item);
  const typeLine = item.homebrew ? homebrewLine(viewLine) : viewLine;
  const control = onEquip ? item.control : null;
  return (
    <article aria-labelledby={headingId}>
      <div className="mb-1 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
        <Heading id={headingId} tabIndex={-1} {...{ [PANEL_HEADING]: "" }} className={PANEL_HEADING_CLASS}>
          {item.name}
        </Heading>
        {item.leftOut && <BoxTag>Left out</BoxTag>}
        {/* A custom item has Edit at the top right (inventory.md "The item panel"). */}
        {onEdit && "custom" in item.view && (
          <Button {...{ [PANEL_EDIT]: "" }} variant="ghost" size="small" className="ml-auto self-center max-[719px]:min-h-10" onClick={onEdit}>
            Edit
          </Button>
        )}
        {/* The checkbox is at the top right. Its name has the name of the item: "Equipped: Longsword". */}
        {control && (
          <Checkbox
            label={control}
            name={`${control}: ${item.name}`}
            checked={item.equipped}
            onCheckedChange={(on) => onEquip?.(item, on)}
            className="ml-auto flex self-center font-sans text-[14px] max-[719px]:min-h-10"
          />
        )}
      </div>
      {typeLine && <p className="mb-3 italic">{typeLine}</p>}
      {item.leftOut && <p className="mb-3">{LEFT_OUT_NOTE}</p>}
      <QuantityBox item={item} controls={controls} />
      {!item.leftOut && <ItemView key={item.identity} {...view} loadIndex withoutLine weightDash />}
      {onNotes ? (
        <NotesField item={item} onNotes={onNotes} />
      ) : (
        item.notes?.trim() && (
          <Part heading="Notes">
            <div className="flex flex-col gap-[0.55em] whitespace-pre-line">{item.notes}</div>
          </Part>
        )
      )}
      {/* The action row: the link to the Compendium at the left, and Remove at the right. */}
      {(item.link || onRemove) && (
        <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-rule pt-3 font-sans text-[13.5px]">
          {item.link && (
            <Link to={item.link.to} className="underline underline-offset-2 max-[719px]:inline-block max-[719px]:py-2.5">
              {item.link.text}
            </Link>
          )}
          {onRemove && <RemoveButton item={item} onRemove={onRemove} />}
        </div>
      )}
    </article>
  );
}
