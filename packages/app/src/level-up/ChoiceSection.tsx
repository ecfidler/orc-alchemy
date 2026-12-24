// A choice on the pages ASI or Feat and Proficiencies of the Level up popup (docs/design/level-up.md), with the control
// of the builder, and then the choices that its picks open.
import { AbilityIncreases } from "../components/AbilityScores.tsx";
import { FeatPick, isFeatSelection } from "../components/FeatPick.tsx";
import { SelectionControl } from "../components/SelectionControl.tsx";
import { SelectionSection } from "../components/SelectionSection.tsx";
import type { BuilderSelection } from "../engine/builder.ts";
import { pathKey } from "../engine/picks-over-max.ts";

/** The section of a choice as pageTree gives it, with its React key. */
export const choiceSection = (selection: BuilderSelection) => <ChoiceSection key={pathKey(selection.actualPath)} selection={selection} />;

/** The feats have the choices of a feat in its block. */
function ChoiceSection({ selection }: { selection: BuilderSelection }) {
  if (selection.key === "asi") return <AbilityIncreases selection={selection} />;
  if (isFeatSelection(selection)) return <FeatPick selection={selection} section={choiceSection} />;
  return (
    <>
      <SelectionSection selection={selection}>
        <SelectionControl selection={selection} />
      </SelectionSection>
      {selection.options.flatMap((option) => (option.selected ? option.selections : [])).map(choiceSection)}
    </>
  );
}
