// The starting equipment of the Equipment step (ORC-59, ORC-506). The Inventory of the step is in BuilderInventory.tsx.
import { SectionRule } from "@orc-alchemy/ui";
import { type ReactNode, useEffect, useId, useMemo, useState } from "react";
import type { BuilderSelection } from "../engine/builder.ts";
import { engine } from "../engine/engine.ts";
import { hasGoneItem, removedPicks } from "../items/removed-mark.ts";
import { useBuilderCharacter, useBuilderContent } from "../state/builder-character.tsx";
import { SectionGroupProvider } from "./builder-context.tsx";
import { afterPaint } from "./use-mutation.ts";

const NO_PICKS: ReadonlySet<string> = new Set();

/**
 * The picks with the mark "Removed". They need some builds of the engine, thus they come after the paint of a change, and
 * only for a character with a removed item. The control of each pick keeps the place of its mark, so nothing moves.
 */
function useRemovedMarks(picks: BuilderSelection[]): ReadonlySet<string> {
  const entity = useBuilderCharacter((state) => state.entity);
  const content = useBuilderContent();
  const some = useMemo(() => entity !== null && hasGoneItem(entity), [entity]);
  const [marks, setMarks] = useState(NO_PICKS);
  useEffect(() => {
    if (entity === null || !some) {
      setMarks(NO_PICKS);
      return;
    }
    let live = true;
    afterPaint(() => live && setMarks(removedPicks({ engine: engine(), entity, content }, picks)));
    return () => {
      live = false;
    };
  }, [entity, content, picks, some]);
  return some ? marks : NO_PICKS;
}

/** An inventory list of the engine, such as Armor: top-level equipment, not a starting equipment choice. */
const isList = (selection: BuilderSelection) => selection.actualPath.length === 1 && selection.tags.includes("equipment");

/** The starting equipment picks of the selections of the Equipment step, without the inventory lists. */
export const startingPicksOf = (selections: BuilderSelection[]) => selections.filter((selection) => !isList(selection));

/**
 * The starting equipment picks of the classes and the background, as one group under the heading "Starting equipment"
 * (ORC-506), as the groups of the Proficiencies step. Each pick is a section with a short heading, "Armor" for
 * "Starting Equipment: Armor", and option cards as wide as their names. A pick and the sections that it opens, such as
 * the weapon of "Simple Weapon", are one cell, so a pick does not move the other picks. The cells are two in a row when
 * the group is 640px wide or more. A pick whose items the user removed in the Inventory has the mark "Removed" (ORC-565).
 * `selections` are those of the step; the inventory lists in them do not show.
 */
export function StartingEquipment({ selections, section }: { selections: BuilderSelection[]; section: (selection: BuilderSelection) => ReactNode }) {
  const id = useId();
  const picks = useMemo(() => startingPicksOf(selections), [selections]);
  const removed = useRemovedMarks(picks);
  return (
    <div role="group" aria-labelledby={id} data-starting-equipment="" className="@container/starting space-y-3 pt-2">
      <div id={id}>
        <SectionRule level={3}>Starting equipment</SectionRule>
      </div>
      <SectionGroupProvider prefix="Starting Equipment: " removed={removed}>
        <div className="grid items-start gap-x-6 gap-y-4 @min-[640px]/starting:grid-cols-2">
          {picks.map((pick) => (
            <div key={JSON.stringify(pick.actualPath)} data-starting-pick="" className="min-w-0 space-y-4">
              {section(pick)}
            </div>
          ))}
        </div>
      </SectionGroupProvider>
    </div>
  );
}
