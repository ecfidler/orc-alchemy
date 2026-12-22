// The weight popup (ORC-564, docs/design/inventory.md "The weight popup"): the parts of the total weight, the carrying
// capacity with its reason, the mark, and the steps of Variant encumbrance. It has no control. The weight line of the
// Equipment box and the Weight box of the Inventory popup open it.
import { SmallPopup } from "@orc-alchemy/ui";
import { type ReactElement, type ReactNode, useState } from "react";
import { weightText } from "../items/item-lines.ts";
import { type InventoryWeight, weightLineText } from "../items/weight.ts";

/** The label of the weight, and the title of the popup. */
export const WEIGHT = "Weight";

/** The name of the button that opens the popup: "Weight, 160 / 150 lb., Over capacity". */
export const weightName = ({ total, capacity, mark }: InventoryWeight) => [WEIGHT, weightLineText(total, capacity), mark].filter(Boolean).join(", ");

/** The mark of the weight in small caps of the danger colour, before the numbers of its line. */
export const WeightMarkText = ({ children }: { children: ReactNode }) => (
  <span className="text-[10.5px] font-semibold tracking-[0.06em] text-danger uppercase">{children}</span>
);

/** The popup, with the box or the line that opens it as its `trigger`, a `Button`. */
export function WeightPopup({ weight, trigger }: { weight: InventoryWeight; trigger: ReactElement }) {
  const [open, setOpen] = useState(false);
  const { items, coins, total, capacity, reason, mark, steps } = weight;
  return (
    <SmallPopup open={open} onOpenChange={setOpen} title={WEIGHT} trigger={trigger}>
      <dl className="grid gap-1 font-sans text-[14px]">
        <Row label="Items">{weightText(items)}</Row>
        <Row label="Coins">{weightText(coins)}</Row>
        <Row label="Total" strong>
          {/* The mark is in the line of the total, so it moves nothing. */}
          {mark && <WeightMarkText>{mark}</WeightMarkText>}
          <span>{weightText(total)}</span>
        </Row>
        <Row label="Carrying capacity" under={reason}>
          {weightText(capacity)}
        </Row>
      </dl>
      {steps && (
        <ul className="grid gap-0.5 border-t border-rule pt-2 font-sans text-[13px]">
          {steps.map((step) => (
            <li key={step.mark}>{`${step.mark}, more than ${weightText(step.limit)}`}</li>
          ))}
        </ul>
      )}
    </SmallPopup>
  );
}

/** A line of the popup: the label, the value at the right end, and a text under the two. */
function Row({ label, strong = false, under, children }: { label: string; strong?: boolean; under?: string; children: ReactNode }) {
  return (
    <div className={`flex flex-wrap items-baseline justify-between gap-x-3 ${strong ? "border-t border-rule pt-1 font-semibold" : ""}`}>
      <dt>{label}</dt>
      <dd className="flex items-baseline gap-1.5 whitespace-nowrap tabular-nums">{children}</dd>
      {under && <dd className="w-full text-[13px] text-ink-muted">{under}</dd>}
    </div>
  );
}
