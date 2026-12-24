// A page of the Level up popup that shows its choices as a step of the builder does.
import { type ReactNode, useMemo } from "react";
import { StepFrameProvider } from "../components/builder-context.tsx";
import type { BuilderStep, StepName } from "../engine/builder.ts";
import { type LevelUpPageId, pageTree } from "../engine/level-up.ts";
import type { LevelUpFrame } from "./frame.ts";

interface PageStepProps {
  frame: LevelUpFrame;
  page: LevelUpPageId;
  /** The builder step whose section names the page has. */
  name: StepName;
  children: (step: BuilderStep) => ReactNode;
}

/**
 * The page as the step with the choices of the level alone (pageTree). Each heading then names its source as on that
 * step: "Feats: Fighter", "Expertise: Rogue 6".
 */
export function PageStep({ frame, page, name, children }: PageStepProps) {
  const { choices, after } = frame;
  const step = useMemo((): BuilderStep => ({ name, selections: pageTree(choices, after.steps, page), empty: false }), [choices, after.steps, page, name]);
  return (
    <StepFrameProvider steps={after.steps} step={step}>
      {children(step)}
    </StepFrameProvider>
  );
}
