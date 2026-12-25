// The features of the Summary (ORC-609, docs/design/level-up.md "New features" and "Features that scale").
import { FactLine } from "@orc-alchemy/ui";
import { type ReactNode, useMemo } from "react";
import { srdClassText } from "../compendium/option-text.ts";
import { LongText } from "../components/LongText.tsx";
import { TextView } from "../components/OptionTextPick.tsx";
import type { SheetFeature } from "../engine/sheet.ts";
import type { FactChange, ScaledFeature } from "../engine/sheet-changes.ts";
import { useBuilderCharacter } from "../state/builder-character.tsx";
import { useHomebrew } from "../state/homebrew.ts";
import type { LevelUpFrame } from "./frame.ts";
import { type NewFeature, newFeatures } from "./new-features.ts";
import { SummaryGroup } from "./SummaryGroup.tsx";

/** The new features with their full texts. `sheetFeatures` has the new features of the sheet. */
export function NewFeatures({ frame, sheetFeatures }: { frame: LevelUpFrame; sheetFeatures: SheetFeature[] }) {
  const homebrew = useHomebrew((state) => state.content.homebrew);
  const custom = useBuilderCharacter((state) => state.custom);
  const features = useMemo(
    () => newFeatures(sheetFeatures, frame, { homebrew, custom, srd: srdClassText(frame.classKey) }),
    [sheetFeatures, frame, homebrew, custom],
  );
  return (
    <SummaryGroup title="New features" isEmpty={features.length === 0}>
      <div className="space-y-3">
        {features.map((feature, i) => (
          <NewFeatureView key={`${i} ${feature.name}`} feature={feature} />
        ))}
      </div>
    </SummaryGroup>
  );
}

function FeatureView({ name, children }: { name: string; children: ReactNode }) {
  return (
    <article>
      <h4 className="text-[17px] leading-snug font-semibold">{name}</h4>
      {children}
    </article>
  );
}

const NewFeatureView = ({ feature: { name, text } }: { feature: NewFeature }) => (
  <FeatureView name={name}>
    {text && (
      <div className="text-[16px]">
        <LongText name={name} text={text.from === "srd" ? text.blocks : text.text}>
          <TextView text={text} headingLevel={5} />
        </LongText>
      </div>
    )}
  </FeatureView>
);

/** The features whose facts change: each fact with its old value struck out before the new one. */
export function ScaledFeatures({ features }: { features: ScaledFeature[] }) {
  return (
    <SummaryGroup title="Features that scale" isEmpty={features.length === 0}>
      <div className="space-y-3">
        {features.map(({ feature, facts }) => (
          <FeatureView key={feature.id} name={feature.name}>
            <div className="text-[16px]">
              <FactLine facts={facts.map((fact) => ({ label: fact.label, value: <NewValue change={fact} /> }))} />
            </div>
          </FeatureView>
        ))}
      </div>
    </SummaryGroup>
  );
}

/** The new value after the old one. A screen reader reads "from 2d6 to 3d6". A new fact has only its value. */
function NewValue({ change: { old, new: now } }: { change: FactChange }) {
  if (old === null) return <b className="font-bold">{now}</b>;
  return (
    <>
      <span className="sr-only">from </span>
      <s className="text-ink-muted decoration-1">{old}</s>
      <span className="sr-only"> to</span> <b className="font-bold">{now}</b>
    </>
  );
}
