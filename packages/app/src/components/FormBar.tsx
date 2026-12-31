// The bar under the panel of a form (ORC-657, docs/design/wild-shape.md "The bar", "Unmerged items", "The cost" and "Why
// Transform is disabled"). Its parts are at its bottom edge, so it grows upward and Transform does not move.
import { Button, SplitButton } from "@orc-alchemy/ui";
import { useId, useRef, useState } from "react";
import type { SlotGroup } from "../engine/spells.ts";
import type { FormCost } from "../forms/source.ts";
import { usePhone } from "../state/phone.ts";
import { higherLevelMenu } from "./cast-question.tsx";
import { ALL_MERGE, type FormItem, UnmergedLine, UnmergedList } from "./UnmergedItems.tsx";

export interface FormBarProps {
  /** The name of the form, for the name of Transform. */
  name: string;
  /** The equipped items. With none, the bar has no line for them. Null for a form that cannot wear items: a line says so. */
  items: readonly FormItem[] | null;
  /** The identities of the checked items. */
  unmerged: readonly string[];
  onUnmergedChange: (unmerged: readonly string[]) => void;
  /** The limits that the form is past. */
  unmet: readonly string[];
  cost: Pick<FormCost, "line" | "slots">;
  /** Why Transform is disabled, in place of the cost; null when it is on. */
  refusal: string | null;
  /** `slot` is the pick of the menu "Cast at a higher level". */
  onTransform: (slot?: SlotGroup) => void;
}

export function FormBar({ name, items, unmerged, onUnmergedChange, unmet, cost, refusal, onTransform }: FormBarProps) {
  const [open, setOpen] = useState(false);
  const hintId = useId();
  // On a phone the menu of Transform has the full width of the bar, as the menu of Cast has that of its panel.
  const phone = usePhone();
  const row = useRef<HTMLDivElement>(null);
  const { line, slots } = cost;
  return (
    <div data-form-bar className="flex-none border-t border-rule-strong bg-panel py-2.5 pr-[22px] pl-[26px] max-[600px]:px-4">
      {open && items && items.length > 0 && (
        <UnmergedList items={items} unmerged={unmerged} onChange={onUnmergedChange} className="max-h-[40dvh] overflow-y-auto pb-2.5" />
      )}
      <div ref={row} className="flex items-end justify-between gap-x-5">
        <div className="flex min-w-0 flex-1 flex-col items-start gap-0.5 max-[719px]:[&_.ui-chevron-button]:min-h-10">
          {items === null && <p className="font-sans text-[12.5px] leading-[19px] text-ink-muted">{ALL_MERGE}</p>}
          {items && items.length > 0 && <UnmergedLine items={items} unmerged={unmerged} open={open} onOpenChange={setOpen} opensUp />}
          <div id={hintId} className="font-sans text-[12.5px] leading-[19px] text-ink-muted">
            {unmet.map((text) => (
              <p key={text} className="font-semibold text-ink">
                {text}
              </p>
            ))}
            <p>{refusal ?? line}</p>
          </div>
        </div>
        {slots?.menu ? (
          <SplitButton
            aria-label={`Transform into ${name}`}
            icon="paw"
            aria-describedby={hintId}
            // Without a slot of the spell level, only the menu can cast.
            disabled={refusal !== null || !slots.main || slots.main.left === 0}
            className="flex-none max-[719px]:[&_.ui-button]:min-h-10"
            onClick={() => onTransform()}
            {...higherLevelMenu(slots)}
            menuDisabled={refusal !== null}
            onPick={onTransform}
            widthOf={phone ? row : null}
          >
            Transform
          </SplitButton>
        ) : (
          <Button
            variant="solid"
            icon="paw"
            aria-label={`Transform into ${name}`}
            aria-describedby={hintId}
            disabled={refusal !== null}
            className="flex-none max-[719px]:min-h-10"
            onClick={() => onTransform()}
          >
            Transform
          </Button>
        )}
      </div>
    </div>
  );
}
