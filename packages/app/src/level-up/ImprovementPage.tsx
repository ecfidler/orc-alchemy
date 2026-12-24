// The page ASI or Feat of the Level up popup (docs/design/level-up.md, "ASI or Feat"): the whole choice on one page. The
// two cards are at the top. Below them are the ability boxes for the points, or the feats, with the ability point that a
// feat gives in the block of the feat.
import { FEATS_STEP } from "../engine/builder.ts";
import { choiceSection } from "./ChoiceSection.tsx";
import type { LevelUpFrame } from "./frame.ts";
import { PageStep } from "./PageStep.tsx";

export function ImprovementPage({ frame }: { frame: LevelUpFrame }) {
  return (
    <PageStep frame={frame} page="improvement" name={FEATS_STEP}>
      {({ selections }) => <div className="space-y-5">{selections.map(choiceSection)}</div>}
    </PageStep>
  );
}
