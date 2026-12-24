// The rows of the items in the box "Features & traits" (ORC-562, docs/design/features-and-traits.md "The app tabs" and
// "The All tab"): an item with uses in the form of a resource, with the parts of the item panel (InventoryItemUses.tsx),
// and a consumable item as one line with its quantity and its Use button. The name of an item opens the Inventory with
// that item, thus the chevron alone closes the row.
import { ClosingName, GroupPart, ResourceGroup, UseBubble } from "@orc-alchemy/ui";
import { type Closer, openProps } from "../features/closing.ts";
import { ITEMS_TITLE, type ItemRow } from "../features/tabs.ts";
import { SectionHeading } from "./EntrySection.tsx";
import type { ItemControls } from "./InventoryItemControls.tsx";
import { itemBubbleProps, itemOptionParts, UseButton } from "./InventoryItemUses.tsx";
import { NameWithQuantity } from "./NameWithQuantity.tsx";

/**
 * What a row changes: the counts, the costs and the quantity, as in the item panel. Without a handler, as on a
 * read-only sheet, the row shows and takes no click. `onOpenItem` opens the Inventory with the item of the identity.
 */
export type ItemRowControls = Pick<ItemControls, "onUses" | "onCost" | "onUseItem"> & { onOpenItem?: (identity: string) => void };

/** What the rows share. `sticky`: the heading of an item with options sticks at the top of the list that scrolls. */
type RowProps = { controls: ItemRowControls; closer?: Closer; sticky?: boolean };

/**
 * The row of an item. With a count: the bubble of the count, then the options below it; a closed row hides its tag, its
 * unit and its options, as a resource. With options and no count: a heading with its options. Consumable: one line,
 * which does not close.
 */
export function ItemRowView({ row, controls, closer, sticky }: { row: ItemRow } & RowProps) {
  const { item, options } = row;
  const { onUses, onUseItem, onOpenItem } = controls;
  const onOpenPopup = onOpenItem && (() => onOpenItem(item.identity));
  if (item.consumable) {
    return (
      <div data-item-row={item.identity} className="flex items-center justify-between gap-3 max-[719px]:min-h-10">
        <span className="min-w-0 font-semibold wrap-anywhere">
          <ClosingName name={item.name} onOpenPopup={onOpenPopup}>
            <NameWithQuantity item={item} />
          </ClosingName>
        </span>
        {onUseItem && <UseButton item={item} onUseItem={onUseItem} small />}
      </div>
    );
  }
  const closing = { ...openProps(closer, row.id), onOpenPopup };
  const parts = itemOptionParts(item, options, controls);
  if (!item.count) {
    return (
      <GroupPart heading={item.name} sticky={sticky} {...closing}>
        {parts}
      </GroupPart>
    );
  }
  const bubble = { ...itemBubbleProps(item.name, item.count, onUses), closedHidesTag: true, ...closing };
  return parts.length > 0 ? <ResourceGroup {...bubble} sticky={sticky} options={parts} /> : <UseBubble {...bubble} />;
}

/** The section Items of the All tab: its heading, then the items with a count or a Use button, with no options. */
export function ItemSection({ rows, ...props }: { rows: ItemRow[] } & RowProps) {
  return (
    <div className="grid gap-2.5">
      <SectionHeading sticky={props.sticky}>{ITEMS_TITLE}</SectionHeading>
      <div className="grid gap-2.5 text-[14.5px]">
        {rows.map((row) => (
          <ItemRowView key={row.id} row={{ ...row, options: [] }} {...props} />
        ))}
      </div>
    </div>
  );
}
