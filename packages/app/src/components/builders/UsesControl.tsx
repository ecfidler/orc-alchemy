// The uses control of a homebrew feature and its preview (ORC-204,
// docs/design/homebrew-forms.md, "Uses control" and "Preview"): variant A of
// the uses prototype. The control reads the stored :frequency and writes it
// only on a change by the user (uses.ts). From ORC-477 it has By level and
// "Proficiency bonus × n", the two amounts that the app computes, which it
// writes under :orc-alchemy.content/amount (uses-amount.ts). The fields are
// AmountFields (amount-fields.tsx), which the resource card shares. The
// preview gets the feature as the sheet shows it from previewFeature
// (engine/uses-preview.ts), and draws it with the sheet's EntrySection.
import { ChevronButton, Label, SegmentedToggle, Select } from "@orc-alchemy/ui";
import { type ReactNode, useId, useState } from "react";
import { ABILITY_NAMES } from "../../engine/sheet-text.ts";
import { exampleNumbers, previewFeature } from "../../engine/uses-preview.ts";
import { useClosed } from "../../features/closing.ts";
import { UNLIMITED } from "../../resources/amount.ts";
import { AMOUNT_KEY } from "../../resources/pack-keys.ts";
import { EntrySection } from "../EntrySection.tsx";
import { type AmountActions, AmountFields, type AmountView, LabelAbove, LEVELS } from "./amount-fields.tsx";
import { amountOf, baseAbility, baseOf, rechargeOptions, scaledNumber, USES_KINDS, unitName, usesKind, withUnit } from "./uses.ts";
import {
  type AmountKind,
  appAmountOf,
  type FeatureUsesValue,
  featureUsesKind,
  profTimes,
  tableSteps,
  withAmountBase,
  withAmountKind,
  withAmountNumber,
  withFixedUses,
  withTable,
} from "./uses-amount.ts";
import { EXAMPLE_LEVEL, EXAMPLE_SCORE, usesSentence } from "./uses-example.ts";

/** The ability scores that the example character can have. */
const SCORES = Array.from({ length: 30 }, (_, i) => i + 1);

/** The segments of the Uses toggle, with By level (ORC-477). */
const KINDS: [AmountKind, string][] = [...USES_KINDS, ["level", "By level"]];

/** The stored uses of a feature as the amount fields show them. */
function usesView(feature: Record<string, unknown>): AmountView {
  const frequency = feature["~:frequency"];
  const base = baseOf(frequency);
  return {
    kind: featureUsesKind(feature),
    fixed: amountOf(frequency),
    base,
    times: base === "prof" ? profTimes(feature) : scaledNumber(frequency, "times"),
    plus: scaledNumber(frequency, "plus"),
    min: scaledNumber(frequency, "min"),
    steps: tableSteps(feature),
  };
}

/**
 * The Uses toggle (None / Fixed / Scaled) with its fields, the Recharges
 * toggle, the preview, and for scaled uses one sentence. name is the
 * feature's name for the controls, such as "Feature 2". levelName is the
 * class of a class or subclass form, whose level a level amount counts; in
 * other forms it is null, and a level is the character level. onChange gets
 * the frequency to store, or undefined for no uses, and the app amount to
 * store under :orc-alchemy.content/amount, or undefined for none. children go
 * under the toggles and above the preview, such as the lines of suggested
 * uses. preview false leaves out the preview, as on the Review uses page,
 * which shows many features. appAmounts false leaves out By level and the n
 * of the proficiency bonus, for an owner that stores only the frequency.
 */
export function UsesControl({
  name,
  onChange,
  feature,
  levelName,
  children,
  preview = true,
  appAmounts = true,
}: {
  name: string;
  onChange: (frequency: Record<string, unknown> | undefined, amount: Record<string, unknown> | undefined) => void;
  /** The stored feature: its :frequency and its app amount, and the rest for the preview. */
  feature: Record<string, unknown>;
  levelName: string | null;
  children?: ReactNode;
  preview?: boolean;
  appAmounts?: boolean;
}) {
  const nameId = useId();
  const frequency = feature["~:frequency"];
  const kind = featureUsesKind(feature);
  const put = ({ frequency, amount }: FeatureUsesValue) => onChange(frequency, amount);
  // A table starts at the level of the feature in a class or subclass form.
  const firstLevel = typeof feature["~:level"] === "number" ? (feature["~:level"] as number) : 1;
  const on: AmountActions = {
    kind: (next) => put(withAmountKind(feature, next, firstLevel)),
    fixed: (n) => put(withFixedUses(feature, n)),
    base: (next) => put(withAmountBase(feature, next)),
    number: (key, value) => put(withAmountNumber(feature, key, value)),
    steps: (steps) => put(withTable(feature, steps)),
  };
  return (
    <div className="grid gap-2 border-t border-dashed border-rule-strong pt-[10px]">
      <span id={nameId} hidden>
        {name}
      </span>
      <AmountFields
        name={name}
        nameId={nameId}
        label="Interactivity"
        kinds={appAmounts ? KINDS : USES_KINDS}
        view={usesView(feature)}
        on={on}
        levelName={levelName}
        profTimes={appAmounts}
      />
      {kind !== "none" && (
        <LabelAbove label="Recharges" nameId={nameId}>
          {(labelledBy) => (
            <SegmentedToggle
              aria-labelledby={labelledBy}
              options={rechargeOptions(frequency)}
              value={unitName(frequency) ?? null}
              onValueChange={(unit) => onChange(withUnit(frequency, unit), feature[AMOUNT_KEY] as Record<string, unknown> | undefined)}
            />
          )}
        </LabelAbove>
      )}
      {children}
      {preview && <UsesPreview name={name} feature={feature} levelName={levelName} />}
    </div>
  );
}

/**
 * The feature as the sheet draws it, in the sheet section of its type, for
 * an example character. Its use bubble takes clicks, and nothing is saved.
 * For scaled uses and uses by level the user can change the example's level
 * and, for an ability, its score; for scaled uses one sentence under the
 * preview says how the amount is worked out. A feature with no uses and no
 * cost shows nothing that its fields do not show: its preview is one closed
 * line, "Preview", that the user can open (ORC-489). Give `cost` for a
 * feature that has a cost, so its preview stays open.
 */
export function UsesPreview({
  name,
  feature,
  levelName,
  cost = false,
}: {
  name: string;
  feature: Record<string, unknown>;
  levelName: string | null;
  cost?: boolean;
}) {
  const [level, setLevel] = useState(EXAMPLE_LEVEL);
  const [score, setScore] = useState(EXAMPLE_SCORE);
  const frequency = feature["~:frequency"];
  const scaled = usesKind(frequency) === "scaled";
  const byLevel = featureUsesKind(feature) === "level";
  const known = baseAbility(frequency);
  const ability = known && ABILITY_NAMES[known];
  const shown = previewFeature(feature, exampleNumbers(level, score));
  // The spent uses of the preview: they change on a click, as on the sheet, and are never saved.
  const [spent, setSpent] = useState(0);
  const uses = shown.feature.uses;
  const item = uses && uses.amount !== UNLIMITED ? { ...shown.feature, uses: { ...uses, spent: Math.min(spent, uses.amount) } } : shown.feature;
  // The chevron of the sheet (ORC-473) closes the preview for the view only, as in the builder preview of the sheet.
  const { closer } = useClosed();
  const plain = !cost && featureUsesKind(feature) === "none";
  const [opened, setOpened] = useState(false);
  if (plain && !opened)
    return (
      <div>
        <ChevronButton name={`${name} preview`} open={false} onOpenChange={setOpened}>
          <Label>Preview</Label>
        </ChevronButton>
      </div>
    );
  return (
    <div className="grid gap-[6px]">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        {plain ? (
          <ChevronButton name={`${name} preview`} open onOpenChange={setOpened}>
            <Label>Preview</Label>
          </ChevronButton>
        ) : (
          <Label>Preview</Label>
        )}
        {(scaled || byLevel) && (
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1 font-sans text-xs text-ink-muted">
            Example: level
            <Select
              aria-label={`${name} example level`}
              value={level}
              options={LEVELS.map((n) => [n, String(n)])}
              onValueChange={setLevel}
              className="text-xs"
            />
            {ability && (
              <>
                <span aria-hidden>·</span> {ability}
                <Select
                  aria-label={`${name} example ${ability} score`}
                  value={score}
                  options={SCORES.map((n) => [n, String(n)])}
                  onValueChange={setScore}
                  className="text-xs"
                />
              </>
            )}
          </span>
        )}
      </div>
      <div role="group" aria-label={`${name} preview`} className="grid border-[1.5px] border-ink bg-paper px-3 pt-2 pb-3">
        <EntrySection section={shown.section} items={[item]} onUses={(_, next) => setSpent(next)} closer={closer} plainHeading />
      </div>
      {scaled && (
        <p aria-live="polite" className="text-[14.5px] text-ink-muted">
          {usesSentence(frequency, levelName, level, score, appAmountOf(feature))}
        </p>
      )}
    </div>
  );
}
