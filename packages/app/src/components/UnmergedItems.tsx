// The items that a form wears (docs/design/wild-shape.md "Unmerged items"): the closed line that names them, and the
// checkboxes with their text. The bar of the popup (FormBar.tsx) opens the list above the line, and the tab of the form
// (FormTab.tsx) opens it below.
import { Checkbox, ChevronButton } from "@orc-alchemy/ui";

const UNMERGED = "Unmerged items";

/** The line of a form that cannot wear items. */
export const ALL_MERGE = "Your items merge into this form and have no effect until you turn back.";

/** An equipped item: its identity and its name. */
export interface FormItem {
  identity: string;
  name: string;
}

interface UnmergedProps {
  /** The equipped items. */
  items: readonly FormItem[];
  /** The identities of the checked items. */
  unmerged: readonly string[];
}

/** The line that opens and closes the list. Closed, it names the checked items: the open list shows them. */
export function UnmergedLine({
  items,
  unmerged,
  open,
  onOpenChange,
  opensUp,
}: UnmergedProps & { open: boolean; onOpenChange: (open: boolean) => void; opensUp?: boolean }) {
  const checked = items.filter(({ identity }) => unmerged.includes(identity));
  const line = !open && checked.length > 0 ? `${UNMERGED}: ${checked.map(({ name }) => name).join(", ")}` : UNMERGED;
  return (
    <ChevronButton name={line} open={open} onOpenChange={onOpenChange} opensUp={opensUp}>
      <span className="font-sans text-[13.5px] font-semibold">{line}</span>
    </ChevronButton>
  );
}

/** The checkboxes. Without `onChange` they are disabled. */
export function UnmergedList({
  items,
  unmerged,
  onChange,
  className = "",
}: UnmergedProps & { onChange?: (unmerged: readonly string[]) => void; className?: string }) {
  return (
    <div role="group" aria-label={UNMERGED} className={`flex flex-col gap-2 font-sans text-[13.5px] ${className}`}>
      <div className="flex flex-wrap gap-x-5 gap-y-1.5">
        {items.map(({ identity, name }) => (
          <Checkbox
            key={identity}
            label={name}
            checked={unmerged.includes(identity)}
            disabled={!onChange}
            onCheckedChange={(on) => onChange?.(on ? [...unmerged, identity] : unmerged.filter((other) => other !== identity))}
            className="gap-2.5 max-[719px]:min-h-10"
          />
        ))}
      </div>
      <p className="text-[12.5px] leading-[1.45] text-ink-muted [text-wrap:pretty]">
        Items you choose here work as normal. The rest merge into your new form and have no effect until you turn back. Ask your DM for approval to make sure
        your new form can utilize these items properly.
      </p>
    </div>
  );
}
