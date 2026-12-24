// The page Proficiencies of the Level up popup (docs/design/level-up.md, "Proficiencies"): the skill, Expertise, tool
// and language choices of the new level, in the groups of the Proficiencies step of the builder.
import { ProficienciesStep } from "../components/ProficienciesStep.tsx";
import { PROFICIENCIES_STEP } from "../engine/builder.ts";
import { choiceSection } from "./ChoiceSection.tsx";
import type { LevelUpFrame } from "./frame.ts";
import { PageStep } from "./PageStep.tsx";

export function ProficienciesPage({ frame }: { frame: LevelUpFrame }) {
  return (
    <PageStep frame={frame} page="proficiencies" name={PROFICIENCIES_STEP}>
      {(step) => <ProficienciesStep step={step} alreadyHas={false} section={choiceSection} />}
    </PageStep>
  );
}
