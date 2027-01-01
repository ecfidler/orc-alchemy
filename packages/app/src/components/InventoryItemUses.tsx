// The interactivity of an item in the quantity box of the item panel (ORC-560, docs/design/inventory.md "The uses in
// the panel" and "The count"): the count with the use bubble of "Features & traits", the cost buttons of the options,
// the own counts of options, and the links that open the uses form or go back to the source. The Use button of a
// consumable item is next to the quantity (UseButton). The controls are those of the resources (ResourceEntries.tsx);
// a click on a circle, a minus or a plus writes the spent count by its id with onUses, and a cost button with onCost.
// The item rows of "Features & traits" (ItemRows.tsx, ORC-562) draw the count and the options with the same parts.
import { Button, CostButton, MAX_CIRCLES, ResourceGroup, ResourceOption, UseBubble } from "@orc-alchemy/ui";
import { capitalized } from "../engine/sheet-text.ts";
import { itemFormOf } from "../forms/item-forms.ts";
import type { InventoryItem } from "../items/inventory.ts";
import {
  ADD_INTERACTIVITY,
  backLink,
  CHANGE_INTERACTIVITY,
  costSpend,
  type ItemCount,
  type ItemOptionView,
  REMOVE_INTERACTIVITY,
  spentOf,
  USE,
  unitOf,
} from "../items/item-uses.ts";
import type { ItemControls } from "./InventoryItemControls.tsx";
import { ItemFormButton } from "./item-form.tsx";

/**
 * The UseBubble props of a count: circles for MAX_CIRCLES or fewer, else a pool with Spend, Regain and Set and the unit
 * under the number (features-and-traits.md "The count"). The title of a count with no `name` is its unit, "Charges",
 * for circles and for a pool. A screen reader reads the circles with the unit: "2 of 3 charges left".
 */
export function itemBubbleProps(name: string | undefined, count: ItemCount, onUses: ItemControls["onUses"]) {
  const unit = unitOf(count.unit);
  const pool = count.count > MAX_CIRCLES;
  const title = name ?? capitalized(unit.many);
  const change = { spent: spentOf(count), onSpentChange: onUses && ((spent: number) => onUses(count.id, spent)) };
  return { title, tag: count.comesBack ?? undefined, unit: unit.many, ...(pool ? { pool: count.count } : { uses: count.count }), ...change };
}

type CostControls = Pick<ItemControls, "onCost" | "itemForm">;

/** The cost button of an option: "3 charges", or "Spend…" for a chosen cost. Disabled, in its place, with too few uses. */
function optionCost(item: InventoryItem, option: ItemOptionView, count: ItemCount, { onCost, itemForm }: CostControls) {
  if (option.cost === undefined || !onCost) return undefined;
  const form = itemForm && itemFormOf(item, option);
  if (form) return <ItemFormButton name={option.name} option={form} count={count} play={itemForm} />;
  return (
    <CostButton
      name={option.name}
      cost={option.cost === "choice" ? "choose" : option.cost}
      left={count.left}
      unit={unitOf(count.unit)}
      onSpend={(amount) => onCost(costSpend(item.name, option.name, count, amount))}
    />
  );
}

/** An option with its own uses: a bubble with its circles, which no cost spends. */
const OwnCount = ({ option, count, onUses }: { option: ItemOptionView; count: ItemCount; onUses: ItemControls["onUses"] }) => (
  <UseBubble {...itemBubbleProps(option.name, count, onUses)} />
);

/** The options of an item, in the order of `options`: an own count in its own bubble, else the name with its cost button. */
export const itemOptionParts = (item: InventoryItem, options: readonly ItemOptionView[], { onUses, ...costs }: Pick<ItemControls, "onUses"> & CostControls) =>
  options.map((option) =>
    option.count ? (
      <OwnCount key={option.name} option={option} count={option.count} onUses={onUses} />
    ) : (
      <ResourceOption key={option.name} name={option.name} cost={item.count && optionCost(item, option, item.count, costs)} />
    ),
  );

/**
 * The count of an item and its options. A count with options is a resource group; an option with its own uses has its
 * own bubble. Without `onUses` and `onCost`, as on a sheet with no play controls, the counts show and take no clicks.
 */
export function ItemCountControls({ item, controls }: { item: InventoryItem; controls: ItemControls }) {
  const { count, options = [] } = item;
  if (!count && options.length === 0) return null;
  const optionParts = itemOptionParts(item, options, controls);
  if (!count) return <div className="grid gap-2.5 text-[14.5px]">{optionParts}</div>;
  const bubble = itemBubbleProps(undefined, count, controls.onUses);
  return <div className="text-[14.5px]">{options.length > 0 ? <ResourceGroup {...bubble} options={optionParts} /> : <UseBubble {...bubble} />}</div>;
}

/** True when an item has interactivity: a count, an option or Consumable. */
export const hasInteractivity = (item: InventoryItem) => item.count !== undefined || (item.options?.length ?? 0) > 0 || item.consumable === true;

/** The attribute that marks the link that opens the uses form, which gets the focus when the form closes. */
export const FORM_LINK = "data-uses-form-link";
/** The text of the link that opens the uses form: "Change interactivity", or "Add interactivity" on an item with none. */
export const formLink = (item: InventoryItem) => (hasInteractivity(item) ? CHANGE_INTERACTIVITY : ADD_INTERACTIVITY);

/** The text of the link back to the source, for uses set by hand; for a custom item, the text of the remove. Null for no link. */
export function backLinkText(item: InventoryItem): string | null {
  if ("custom" in item.view) return hasInteractivity(item) ? REMOVE_INTERACTIVITY : null;
  return item.usesByHand ? backLink(item.homebrew) : null;
}

/**
 * The links under the count: the link that opens the uses form, and when the uses are set by hand the link back to the
 * source, "Back to the SRD interactivity". A custom item has "Remove the interactivity" in its place.
 */
export function InteractivityLinks({ item, onForm, onBack }: { item: InventoryItem; onForm: () => void; onBack?: (item: InventoryItem) => void }) {
  const back = backLinkText(item);
  return (
    <div className="ui-tap-links flex flex-wrap gap-x-5 gap-y-1 font-sans text-[13.5px]">
      <Button {...{ [FORM_LINK]: "" }} variant="link" onClick={onForm}>
        {formLink(item)}
      </Button>
      {back && onBack && (
        <Button variant="link" onClick={() => onBack(item)}>
          {back}
        </Button>
      )}
    </div>
  );
}

/**
 * The Use button of a consumable item: one click takes 1 from the quantity. At a quantity of 0 it is disabled and keeps
 * its place. `small` is for a line of the Equipment box (ORC-561).
 */
export function UseButton({ item, onUseItem, small = false }: { item: InventoryItem; onUseItem: NonNullable<ItemControls["onUseItem"]>; small?: boolean }) {
  return (
    <Button
      aria-label={`${USE} ${item.name}`}
      disabled={item.quantity <= 0}
      focusableWhenDisabled
      size={small ? "small" : undefined}
      // In a line, the tap area is 40px high and the button keeps its size, so the line stays 40px high on a phone.
      className={small ? "ui-tap-area [--ui-tap-inset:-11px_0_-11px_-8px]" : "self-end max-[719px]:min-h-10"}
      onClick={() => onUseItem(item)}
    >
      {USE}
    </Button>
  );
}
