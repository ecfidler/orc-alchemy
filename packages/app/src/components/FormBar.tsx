// The bar under the panel of a form (ORC-657, docs/design/wild-shape.md "The bar", "Unmerged items", "The cost" and "Why
// Transform is disabled"). Its parts are at its bottom edge, so it grows upward and Transform does not move.
import { Button, Checkbox, ChevronButton } from "@orc-alchemy/ui";
import { useId, useState } from "react";

const UNMERGED = "Unmerged items";

/** An equipped item: its identity and its name. */
export interface FormItem {
  identity: string;
  name: string;
}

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
  const checked = items.filter(({ identity }) => unmerged.includes(identity));
  // The closed line names the checked items. The open list shows them.
  const line = !open && checked.length > 0 ? `${UNMERGED}: ${checked.map((item) => item.name).join(", ")}` : UNMERGED;
  return (
    <div data-form-bar className="flex-none border-t border-rule-strong bg-panel py-2.5 pr-[22px] pl-[26px] max-[600px]:px-4">
      {open && items.length > 0 && (
        <div role="group" aria-label={UNMERGED} className="flex max-h-[40dvh] flex-col gap-2 overflow-y-auto pb-2.5 font-sans text-[13.5px]">
          <div className="flex flex-wrap gap-x-5 gap-y-1.5">
            {items.map(({ identity, name: item }) => (
              <Checkbox
                key={identity}
                label={item}
                checked={unmerged.includes(identity)}
                onCheckedChange={(on) => onUnmergedChange(on ? [...unmerged, identity] : unmerged.filter((other) => other !== identity))}
                className="gap-2.5 max-[719px]:min-h-10"
              />
            ))}
          </div>
          <p className="text-[12.5px] leading-[1.45] text-ink-muted [text-wrap:pretty]">
            Items you choose here work as normal. The rest merge into your new form and have no effect until you turn back. Ask your DM for approval to make
            sure your new form can utilize these items properly.
          </p>
        </div>
      )}
      <div className="flex items-end justify-between gap-x-5">
        <div className="flex min-w-0 flex-1 flex-col items-start gap-0.5 max-[719px]:[&_.ui-chevron-button]:min-h-10">
          {items.length > 0 && (
            <ChevronButton name={line} open={open} onOpenChange={setOpen} opensUp>
              <span className="font-sans text-[13.5px] font-semibold">{line}</span>
            </ChevronButton>
          )}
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
