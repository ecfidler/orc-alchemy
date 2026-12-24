// The page Class choices of the Level up popup (docs/design/level-up.md, "Class choices"): each choice of the class that
// the level gives, with the text of its options. A choice that a pick opens, such as the land of a Circle of the Land,
// is a section after the choice that opened it.
import { ClassChoiceControl } from "../components/OptionTextPick.tsx";
import { SelectionControl } from "../components/SelectionControl.tsx";
import { SelectionSection } from "../components/SelectionSection.tsx";
import { pageSelections } from "../engine/level-up.ts";
import { pathKey } from "../engine/picks-over-max.ts";
import type { LevelUpFrame } from "./frame.ts";

export function ClassChoicesPage({ frame }: { frame: LevelUpFrame }) {
  return (
    <div className="space-y-5">
      {pageSelections(frame.choices, "class-choices").map((selection) => {
        const [top, classKey] = selection.actualPath;
        return (
          <SelectionSection key={pathKey(selection.actualPath)} selection={selection}>
            {top === "class" ? <ClassChoiceControl selection={selection} classKey={classKey} /> : <SelectionControl selection={selection} />}
          </SelectionSection>
        );
      })}
    </div>
  );
}
