// The panel of the popup that picks a form (ORC-657, docs/design/wild-shape.md "The panel of a form"): the name of the
// selected creature, its size and type, its pack, the checkbox "Seen", its stat block and the link to its Compendium
// entry. The bar with Transform is under it (FormBar.tsx).
import { Checkbox } from "@orc-alchemy/ui";
import { type ReactNode, useId } from "react";
import type { Creature } from "../engine/monsters.ts";
import { kindLine } from "../engine/stat-block.ts";
import { CreatureLink } from "./CreatureLink.tsx";
import { VIEW_PANE } from "./list-parts.tsx";
import { StatBlock } from "./StatBlock.tsx";

const PANEL = `min-w-0 flex-1 ${VIEW_PANE}`;

/** The panel with no form. */
export const NoForm = ({ back }: { back: ReactNode }) => (
  <div className={PANEL}>
    {back}
    <p className="text-ink-muted">Select a form to read its stat block.</p>
  </div>
);

export interface FormPanelProps {
  name: string;
  /** Undefined for a creature that the content does not have. */
  creature: Creature | undefined;
  /** The line of a form that a druid circle gives. */
  circleLine?: string;
  /** The checkbox "Seen"; without it, as for a source with no seen list, there is none. */
  seenBox?: { checked: boolean; onChange: (seen: boolean) => void };
  /** "Back to the list" on a phone. */
  back: ReactNode;
}

export function FormPanel({ name, creature, circleLine, seenBox, back }: FormPanelProps) {
  const id = useId();
  const kind = creature && kindLine(creature.record);
  return (
    <section aria-labelledby={id} className={PANEL}>
      {back}
      <h3 id={id} className="text-[26px] leading-[1.15] font-semibold text-balance break-words">
        {name}
      </h3>
      {kind && <p className="mt-0.5 italic">{kind}</p>}
      {creature?.pack && <p className="mt-1.5 font-sans text-[12.5px] text-ink-muted">From {creature.pack}</p>}
      {circleLine && <p className="mt-1.5 font-sans text-[12.5px] text-ink-muted">{circleLine}</p>}
      {!creature && <p className="mt-2.5">This creature is not in your content. Turn its pack on in My Content to see its stat block.</p>}
      <div className="mt-2.5 mb-3.5 font-sans text-[13.5px]">
        {seenBox && <Checkbox label="Seen" checked={seenBox.checked} onCheckedChange={seenBox.onChange} className="gap-2.5 max-[719px]:min-h-10" />}
      </div>
      {creature && (
        <div className="flex flex-col gap-5">
          <StatBlock monster={creature.record} />
          <CreatureLink creatureKey={creature.record.key} packId={creature.packId} />
        </div>
      )}
    </section>
  );
}
