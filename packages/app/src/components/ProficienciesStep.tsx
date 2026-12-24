// The Proficiencies step (ORC-346, docs/design/character-builder.md "The Proficiencies step"): a group for Skills,
// Languages and Tools, each with its heading, the "Already has" Source tags, and one section for each source. The rules
// are in engine/proficiencies.ts.
import { Label } from "@orc-alchemy/ui";
import { type ReactNode, useId, useMemo } from "react";
import { type BuilderSelection, type BuilderStep, templateShape } from "../engine/builder.ts";
import { engine } from "../engine/engine.ts";
import { fixedProficiencies, type ProficiencyGroup, proficiencyGroups, proficiencyNames } from "../engine/proficiencies.ts";
import { useBuilderEvaluation } from "../state/builder-character.tsx";
import { SectionLevelProvider, useStepFrame } from "./builder-context.tsx";
import { SourceTag } from "./SourceTag.tsx";
import { StepGroup } from "./StepGroup.tsx";

/** The groups of the step, with the "Already has" items of the character when `alreadyHas` is true. */
function useGroups(step: BuilderStep, alreadyHas: boolean): ProficiencyGroup[] {
  const { entity, built, content } = useBuilderEvaluation();
  const { tops, picks } = useStepFrame();
  return useMemo(() => {
    const fixed = !alreadyHas || entity === null || built === null ? [] : fixedProficiencies({ engine: engine(), entity, built, content, tops, picks });
    const names = proficiencyNames(templateShape(content));
    return proficiencyGroups(step.selections, { fixed, tops, classes: built?.classes ?? [], names });
  }, [entity, built, content, tops, picks, step, alreadyHas]);
}

interface ProficienciesStepProps {
  step: BuilderStep;
  section: (selection: BuilderSelection) => ReactNode;
  /** False leaves out what the character already has: the page of a new level shows only its choices (ORC-605). */
  alreadyHas?: boolean;
}

/**
 * The groups of the step. `section` renders one selection with its control, and the sections that its picks open,
 * as the other steps do (Selection in Builder.tsx). The section headings are h4, under the h3 of the group.
 */
export function ProficienciesStep({ step, section, alreadyHas = true }: ProficienciesStepProps) {
  const groups = useGroups(step, alreadyHas);
  return (
    <SectionLevelProvider level={4}>
      {groups.map((group) => (
        <Group key={group.name} group={group} section={section} />
      ))}
    </SectionLevelProvider>
  );
}

function Group({ group, section }: { group: ProficiencyGroup; section: (selection: BuilderSelection) => ReactNode }) {
  const labelId = useId();
  return (
    <StepGroup name={group.name} className="space-y-4">
      {/* What the character has from fixed sources: Source tags, with no X and no action (ORC-504). A pick on this step
          does not change them. */}
      {group.alreadyHas.length > 0 && (
        <div role="group" aria-labelledby={labelId} className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <Label id={labelId}>Already has</Label>
          <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
            {group.alreadyHas.map((text) => (
              <li key={text}>
                <SourceTag>{text}</SourceTag>
              </li>
            ))}
          </ul>
        </div>
      )}
      {group.sections.map((selection) => (
        <div key={JSON.stringify(selection.actualPath)} className="space-y-4">
          {section(selection)}
        </div>
      ))}
    </StepGroup>
  );
}
