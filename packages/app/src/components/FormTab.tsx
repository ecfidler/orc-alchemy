// The tab of a form in the box Features & traits (ORC-662, docs/design/wild-shape.md "The tab of the form"): the creature,
// Change form, Turn back, "Keep the form without concentration", the items that the form wears, the stat block without the
// numbers that the sheet shows, and the link to the Compendium.
import { Button } from "@orc-alchemy/ui";
import { useId, useRef, useState } from "react";
import { DrawText } from "../compendium/EntryText.tsx";
import type { SheetForm } from "../engine/sheet-form.ts";
import type { SheetPlay } from "../engine/sheet-play.ts";
import { kindLine } from "../engine/stat-block.ts";
import { CreatureLink } from "./CreatureLink.tsx";
import { damageWords } from "./DamageWords.tsx";
import { limitCircles } from "./FormLimit.tsx";
import { useFocusReturn } from "./list-parts.tsx";
import { StatBlock } from "./StatBlock.tsx";
import { ALL_MERGE, type FormItem, UnmergedLine, UnmergedList } from "./UnmergedItems.tsx";

/** The attribute that marks Turn back. */
const TURN_BACK = "data-turn-back";

export interface FormTabProps {
  form: SheetForm;
  /** The equipped items. */
  items: readonly FormItem[];
  play?: Pick<SheetPlay, "onFormUses" | "onFormItems" | "onTurnBack" | "onChangeForm" | "onKeepForm">;
}

export function FormTab({ form, items, play }: FormTabProps) {
  const id = useId();
  const { creature, monster, actions, canChange, canKeep } = form;
  const kind = kindLine(monster);
  // The button "Keep the form…" goes after its click, so Turn back gets the focus.
  const buttons = useRef<HTMLDivElement>(null);
  useFocusReturn(canKeep, () => buttons.current?.querySelector<HTMLElement>(`[${TURN_BACK}]`));
  return (
    <section aria-labelledby={id} className="grid gap-3">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <h3 id={id} className="text-[24px] leading-[1.15] font-semibold text-balance break-words">
            {creature}
          </h3>
          {kind && <p className="text-[15px] italic">{kind}</p>}
        </div>
        <div ref={buttons} className="flex flex-none flex-wrap gap-2 max-[719px]:[&_.ui-button]:min-h-10">
          {canChange && play?.onChangeForm && <Button onClick={play.onChangeForm}>Change form</Button>}
          {play?.onTurnBack && (
            <Button {...{ [TURN_BACK]: "" }} onClick={play.onTurnBack}>
              Turn back
            </Button>
          )}
        </div>
      </div>
      {canKeep && play?.onKeepForm && <KeepForm onKeep={play.onKeepForm} />}
      <Items form={form} items={items} onChange={play?.onFormItems} />
      <DrawText.Provider value={damageWords}>
        <StatBlock monster={monster} place="tab" afterName={limitCircles(actions.limits, play?.onFormUses)} />
      </DrawText.Provider>
      <CreatureLink creatureKey={monster.key} packId={form.packId} />
    </section>
  );
}

/** The button that ends the concentration on an own True Polymorph and keeps the form (ORC-665), with its hint. */
function KeepForm({ onKeep }: { onKeep: () => void }) {
  const hintId = useId();
  return (
    <div className="grid justify-items-start gap-1">
      <Button className="max-[719px]:min-h-10" aria-describedby={hintId} onClick={onKeep}>
        Keep the form without concentration
      </Button>
      <p id={hintId} className="font-sans text-[12.5px] leading-[1.45] text-ink-muted [text-wrap:pretty]">
        For a True Polymorph that you concentrated on for the full hour. The form then lasts until it is dispelled.
      </p>
    </div>
  );
}

/** "Unmerged items", as one closed line. In a replacing form each item is merged, and a line says so. */
function Items({ form, items, onChange }: Pick<FormTabProps, "form" | "items"> & { onChange: SheetPlay["onFormItems"] }) {
  const [open, setOpen] = useState(false);
  if (!form.keeps) return <p className="font-sans text-[13px] text-ink-muted">{ALL_MERGE}</p>;
  if (items.length === 0) return null;
  return (
    <div className="grid justify-items-start gap-1.5 max-[719px]:[&_.ui-chevron-button]:min-h-10">
      <UnmergedLine items={items} unmerged={form.unmerged} open={open} onOpenChange={setOpen} />
      {open && <UnmergedList items={items} unmerged={form.unmerged} onChange={onChange} />}
    </div>
  );
}
