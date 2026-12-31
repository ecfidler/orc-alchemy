// The bar under the panel of a form (ORC-657, docs/design/wild-shape.md "The bar", "Unmerged items", "The cost" and "Why
// Transform is disabled"). Its parts are at its bottom edge, so it grows upward and Transform does not move.
import { Button } from "@orc-alchemy/ui";
import { useId, useState } from "react";
import { type FormItem, UnmergedLine, UnmergedList } from "./UnmergedItems.tsx";

export interface FormBarProps {
  /** The name of the form, for the name of Transform. */
  name: string;
  /** The equipped items. With none, the bar has no line for them. */
  items: readonly FormItem[];
  /** The identities of the checked items. */
  unmerged: readonly string[];
  onUnmergedChange: (unmerged: readonly string[]) => void;
  /** The limits that the form is past. */
  unmet: readonly string[];
  /** The line of the cost. */
  cost: string;
  /** Why Transform is disabled, in place of the cost; null when it is on. */
  refusal: string | null;
  onTransform: () => void;
}

export function FormBar({ name, items, unmerged, onUnmergedChange, unmet, cost, refusal, onTransform }: FormBarProps) {
  const [open, setOpen] = useState(false);
  const hintId = useId();
  return (
    <div data-form-bar className="flex-none border-t border-rule-strong bg-panel py-2.5 pr-[22px] pl-[26px] max-[600px]:px-4">
      {open && items.length > 0 && (
        <UnmergedList items={items} unmerged={unmerged} onChange={onUnmergedChange} className="max-h-[40dvh] overflow-y-auto pb-2.5" />
      )}
      <div className="flex items-end justify-between gap-x-5">
        <div className="flex min-w-0 flex-1 flex-col items-start gap-0.5 max-[719px]:[&_.ui-chevron-button]:min-h-10">
          {items.length > 0 && <UnmergedLine items={items} unmerged={unmerged} open={open} onOpenChange={setOpen} opensUp />}
          <div id={hintId} className="font-sans text-[12.5px] leading-[19px] text-ink-muted">
            {unmet.map((text) => (
              <p key={text} className="font-semibold text-ink">
                {text}
              </p>
            ))}
            <p>{refusal ?? cost}</p>
          </div>
        </div>
        <Button
          variant="solid"
          icon="paw"
          aria-label={`Transform into ${name}`}
          aria-describedby={hintId}
          disabled={refusal !== null}
          className="flex-none max-[719px]:min-h-10"
          onClick={onTransform}
        >
          Transform
        </Button>
      </div>
    </div>
  );
}
