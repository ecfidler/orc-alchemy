// The tab of a form in the box Features & traits (ORC-662, docs/design/wild-shape.md "The tab of the form"): the creature,
// Turn back, the items that the form wears, and the stat block without the numbers that the sheet shows.
import { Button } from "@orc-alchemy/ui";
import { useId, useState } from "react";
import { DrawText } from "../compendium/EntryText.tsx";
import type { SheetForm } from "../engine/sheet-form.ts";
import type { SheetPlay } from "../engine/sheet-play.ts";
import { kindLine } from "../engine/stat-block.ts";
import { damageWords } from "./DamageWords.tsx";
import { limitCircles } from "./FormLimit.tsx";
import { StatBlock } from "./StatBlock.tsx";
import { type FormItem, UnmergedLine, UnmergedList } from "./UnmergedItems.tsx";

export interface FormTabProps {
  form: SheetForm;
  /** The equipped items. */
  items: readonly FormItem[];
  play?: Pick<SheetPlay, "onFormUses" | "onFormItems">;
  onTurnBack?: () => void;
}

export function FormTab({ form, items, play, onTurnBack }: FormTabProps) {
  const id = useId();
  const { creature, monster, actions } = form;
  const kind = kindLine(monster);
  return (
    <section aria-labelledby={id} className="grid gap-3">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <h3 id={id} className="text-[24px] leading-[1.15] font-semibold text-balance break-words">
            {creature}
          </h3>
          {kind && <p className="text-[15px] italic">{kind}</p>}
        </div>
        {onTurnBack && (
          <Button className="flex-none max-[719px]:min-h-10" onClick={onTurnBack}>
            Turn back
          </Button>
        )}
      </div>
      <Items form={form} items={items} onChange={play?.onFormItems} />
      <DrawText.Provider value={damageWords}>
        <StatBlock monster={monster} place="tab" afterName={limitCircles(actions.limits, play?.onFormUses)} />
      </DrawText.Provider>
    </section>
  );
}

/** "Unmerged items", as one closed line. In a replacing form each item is merged, and a line says so. */
function Items({ form, items, onChange }: Pick<FormTabProps, "form" | "items"> & { onChange: SheetPlay["onFormItems"] }) {
  const [open, setOpen] = useState(false);
  if (!form.keeps) return <p className="font-sans text-[13px] text-ink-muted">Your items merge into this form and have no effect until you turn back.</p>;
  if (items.length === 0) return null;
  return (
    <div className="grid justify-items-start gap-1.5 max-[719px]:[&_.ui-chevron-button]:min-h-10">
      <UnmergedLine items={items} unmerged={form.unmerged} open={open} onOpenChange={setOpen} />
      {open && <UnmergedList items={items} unmerged={form.unmerged} onChange={onChange} />}
    </div>
  );
}
