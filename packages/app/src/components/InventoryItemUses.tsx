// The interactivity of an item in the quantity box of the item panel (ORC-560, docs/design/inventory.md "The uses in
// the panel" and "The count"): the count with the use bubble of "Features & traits", the cost buttons of the options,
// the own counts of options, and the links that open the uses form or go back to the source. The Use button of a
// consumable item is next to the quantity (UseButton). The controls are those of the resources (ResourceEntries.tsx);
// a click on a circle, a minus or a plus writes the spent count by its id with onUses, and a cost button with onCost.
import { Button, CostButton, ResourceGroup, ResourceOption, UseBubble } from "@orc-alchemy/ui";
import { capitalized } from "../engine/sheet-text.ts";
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

/**
 * The UseBubble props of a count: circles for 8 or fewer, else a pool with Spend, Regain and Set and the unit
 * under the number (features-and-traits.md "The count"). The title of a count with no `name` is its unit: "Charges"
 * for circles, and "Charge" for a pool, whose buttons read "Spend 1 Charge" and "Regain 1 Charge".
 */
function bubbleProps(name: string | undefined, count: ItemCount, onUses: ItemControls["onUses"]) {
  const unit = unitOf(count.unit);
  const pool = count.count > 8;
  const title = name ?? capitalized(pool ? unit.one : unit.many);
  const change = { spent: spentOf(count), onSpentChange: onUses && ((spent: number) => onUses(count.id, spent)) };
  return { title, tag: count.comesBack ?? undefined, ...(pool ? { pool: count.count, unit: unit.many } : { uses: count.count }), ...change };
}

/** The cost button of an option: "3 charges", or "Spend…" for a chosen cost. Disabled, in its place, with too few uses. */
function optionCost(item: InventoryItem, option: ItemOptionView, count: ItemCount, onCost: ItemControls["onCost"]) {
  if (option.cost === undefined || !onCost) return undefined;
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
  <UseBubble {...bubbleProps(option.name, count, onUses)} />
);

/**
 * The count of an item and its options. A count with options is a resource group; an option with its own uses has its
 * own bubble. Without `onUses` and `onCost`, as on a sheet with no play controls, the counts show and take no clicks.
 */
export function ItemCountControls({ item, controls }: { item: InventoryItem; controls: ItemControls }) {
  const { count, options = [] } = item;
  const { onUses, onCost } = controls;
  if (!count && options.length === 0) return null;
  const optionParts = options.map((option) =>
    option.count ? (
      <OwnCount key={option.name} option={option} count={option.count} onUses={onUses} />
    ) : (
      <ResourceOption key={option.name} name={option.name} cost={count && optionCost(item, option, count, onCost)} />
    ),
  );
  if (!count) return <div className="grid gap-2.5 text-[14.5px]">{optionParts}</div>;
  const bubble = bubbleProps(undefined, count, onUses);
  return <div className="text-[14.5px]">{options.length > 0 ? <ResourceGroup {...bubble} options={optionParts} /> : <UseBubble {...bubble} />}</div>;
}

/** True when an item has interactivity: a count, an option or Consumable. */
export const hasInteractivity = (item: InventoryItem) => item.count !== undefined || (item.options?.length ?? 0) > 0 || item.consumable === true;

/** The text of the link that opens the uses form: "Change interactivity", or "Add interactivity" on an item with none. */
export const formLink = (item: InventoryItem) => (hasInteractivity(item) ? CHANGE_INTERACTIVITY : ADD_INTERACTIVITY);

/**
 * The links under the count: the link that opens the uses form, and when the uses are set by hand the link back to the
 * source, "Back to the SRD interactivity". A custom item has "Remove the interactivity" in its place.
 */
export function InteractivityLinks({ item, onForm, onBack }: { item: InventoryItem; onForm: () => void; onBack?: (item: InventoryItem) => void }) {
  const custom = "custom" in item.view;
  const back = custom ? hasInteractivity(item) && REMOVE_INTERACTIVITY : item.usesByHand && backLink(item.homebrew);
  return (
    <div className="ui-tap-links flex flex-wrap gap-x-5 gap-y-1 font-sans text-[13.5px]">
      <Button variant="link" onClick={onForm}>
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

/** The Use button of a consumable item: one click takes 1 from the quantity. At a quantity of 0 it is disabled and keeps its place. */
export function UseButton({ item, onUseItem }: { item: InventoryItem; onUseItem: NonNullable<ItemControls["onUseItem"]> }) {
  return (
    <Button
      aria-label={`${USE}: ${item.name}`}
      disabled={item.quantity <= 0}
      focusableWhenDisabled
      className="self-end max-[600px]:min-h-10"
      onClick={() => onUseItem(item)}
    >
      {USE}
    </Button>
  );
}
