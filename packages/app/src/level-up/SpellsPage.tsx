// The page Spells of the Level up popup (docs/design/level-up.md, "Spells"): the new cantrips, spells and invocations of
// the level. Each list has its heading with the left mark, the names of the new picks, and the button that opens the
// popup of the builder, or the list of invocations with their texts.
import { useMemo } from "react";
import { StepFrameProvider } from "../components/builder-context.tsx";
import { InvocationPick, isInvocations } from "../components/InvocationPick.tsx";
import { SpellStepSelection } from "../components/Spells.tsx";
import type { BuilderStep } from "../engine/builder.ts";
import { SPELLS_STEP } from "../engine/builder.ts";
import type { LevelUpChoice } from "../engine/level-up.ts";
import { pathKey } from "../engine/picks-over-max.ts";
import type { LevelUpFrame } from "./frame.ts";

export function SpellsPage({ frame }: { frame: LevelUpFrame }) {
  const choices = useMemo(() => frame.choices.filter(({ page }) => page === "spells"), [frame.choices]);
  // The choices are flat, so the rituals of a new Book of Ancient Secrets are a section after the invocations.
  const step = useMemo((): BuilderStep => ({ name: SPELLS_STEP, selections: choices.map(({ selection }) => selection), empty: false }), [choices]);
  return (
    <StepFrameProvider steps={frame.after.steps} step={step}>
      <div className="space-y-5">
        {choices.map((choice) => (
          <NewPicks key={pathKey(choice.selection.actualPath)} choice={choice} />
        ))}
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
