// The page Spells of the Level up popup (docs/design/level-up.md, "Spells"): the new cantrips, spells and invocations of
// the level. Each list has its heading with the left mark, the names of the new picks, and the button that opens the
// popup of the builder, or the list of invocations with their texts. Below its list is the optional replacement
// (ReplacePart).
import { Fragment, useMemo } from "react";
import { StepFrameProvider } from "../components/builder-context.tsx";
import { InvocationPick, isInvocations } from "../components/InvocationPick.tsx";
import { SpellStepSelection } from "../components/Spells.tsx";
import type { BuilderStep } from "../engine/builder.ts";
import { SPELLS_STEP } from "../engine/builder.ts";
import type { LevelUpChoice } from "../engine/level-up.ts";
import type { ReplacementList } from "../engine/level-up-replacement.ts";
import { pathKey } from "../engine/picks-over-max.ts";
import { ReplacePart, type ReplacePartProps } from "./ReplacePart.tsx";

export function SpellsPage({ frame, onReplace }: Pick<ReplacePartProps, "frame" | "onReplace">) {
  const choices = useMemo(() => frame.choices.filter(({ page }) => page === "spells"), [frame.choices]);
  // The choices are flat, so the rituals of a new Book of Ancient Secrets are a section after the invocations.
  const step = useMemo((): BuilderStep => ({ name: SPELLS_STEP, selections: choices.map(({ selection }) => selection), empty: false }), [choices]);
  const replacePart = (list: ReplacementList) => <ReplacePart key={`replace ${pathKey(list.path)}`} frame={frame} list={list} onReplace={onReplace} />;
  return (
    <StepFrameProvider steps={frame.after.steps} step={step}>
      <div className="space-y-5">
        {choices.map((choice) => {
          const path = pathKey(choice.selection.actualPath);
          return (
            <Fragment key={path}>
              <NewPicks choice={choice} />
              {frame.replacementLists.filter((list) => pathKey(list.path) === path).map(replacePart)}
            </Fragment>
          );
        })}
        {/* The level gives no new pick in these lists. */}
        {frame.replacementLists.filter((list) => !choices.some(({ selection }) => pathKey(selection.actualPath) === pathKey(list.path))).map(replacePart)}
      </div>
    </StepFrameProvider>
  );
}

/** One list of the page with its new part only. */
function NewPicks({ choice: { selection, locked } }: { choice: LevelUpChoice }) {
  const one = selection.max === 1;
  if (isInvocations(selection)) return <InvocationPick selection={selection} addText={one ? "Add new invocation" : "Add new invocations"} locked={locked} />;
  return <SpellStepSelection selection={selection} addText={one ? "Add new spell" : "Add new spells"} locked={locked} />;
}
