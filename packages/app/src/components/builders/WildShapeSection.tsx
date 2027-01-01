// The part "Wild Shape limits" of the subclass form, for a subclass of the druid (ORC-658; docs/design/homebrew-forms.md,
// "Wild Shape limits" and "In the form"): the highest challenge rating by druid level, and the other forms, which are
// creatures of the content from a picker. A yellow line suggests the rows that the text of a feature gives; its "Use this"
// adds them. The form writes the names of the features that give the rows at Save (suggested-wild-shape.ts). The creatures
// load when the part shows.
import { tag } from "@orc-alchemy/engine/2014/stored";
import { AddButton, Fieldset, Label, type ListItem, ListModal, XButton } from "@orc-alchemy/ui";
import { useMemo, useRef, useState } from "react";
import { maps } from "../../engine/content.ts";
import type { StoredMap } from "../../engine/engine-2014.ts";
import { type Creature, creatureNames } from "../../engine/monsters.ts";
import { challengeLabel, isGiven, kindLine } from "../../engine/stat-block.ts";
import { type CircleForm, type CircleLimits, withCircleLimits } from "../../forms/circle-limits.ts";
import { WILD_SHAPE_KEY } from "../../resources/pack-keys.ts";
import { useMonsters } from "../../state/use-monsters.ts";
import { LoadFailure } from "../LoadFailure.tsx";
import { LabelledSelect, LEVELS, LevelRows, numberOptions } from "./amount-fields.tsx";
import { FieldRow, Help, type ItemRecord, NOT_IN_CONTENT, RowList, range, rowLabels } from "./fields.tsx";
import { challengeRatings } from "./form-lists.ts";
import { pickedText } from "./picker-fields.tsx";
import { featureLabel, featureName } from "./resource-suggestion-form.ts";
import { useRowUndo } from "./row-undo.tsx";
import { SuggestionLine } from "./SuggestionLines.tsx";
import { CIRCLE_LEVEL, readWildShape } from "./suggested-wild-shape.ts";
import { circleLimits, hasWildShape, wildShapeQuote, wildShapeText, withWildShape } from "./wild-shape-form.ts";

/** The name of the part. */
export const WILD_SHAPE_LIMITS = "Wild Shape limits";

/** The first row of the limit: CR 1, above the CR 1/4 of each druid of level 2. */
const FIRST_LIMIT = { from: CIRCLE_LEVEL, value: 1 };
/** The columns of Other forms from 720px: the name, From level, Uses, then the X. */
const FORM_COLUMNS = "min-[720px]:grid-cols-[minmax(0,1fr)_max-content_max-content_auto]";
const FORM_USES = range(1, 11);

/** The row of a creature in the picker, with its challenge rating, its kind and its pack under the name. */
const creatureItem = ({ record, pack }: Creature): ListItem<string> => ({
  value: record.key,
  label: record.name,
  example: [isGiven(record, "challenge") && `CR ${challengeLabel(record.challenge)}`, kindLine(record), pack].filter(Boolean).join(" · "),
});

/** Names a feature by what it says. Two features can have one name, and the index of a feature moves when another one goes. */
const featureId = (trait: StoredMap) => JSON.stringify(["name", "level", "description"].map((field) => trait[tag(field)]));

/** Which suggestions the part shows. */
export interface WildShapeSuggestions {
  /** False when the form opened with stored limits: no line shows. */
  suggest: boolean;
  /** The features (featureId) whose suggestion the user took. */
  used: ReadonlySet<string>;
  onUsed: (feature: string) => void;
}

/** The state of the suggestions. The form holds it and not the part, so that it stays while the class of the subclass is another one. */
export function useWildShapeSuggestions(record: ItemRecord): WildShapeSuggestions {
  // The form itself never takes the part away, so a record with none again is a discarded draft: the lines start again.
  const noLimits = record[WILD_SHAPE_KEY] === undefined;
  const [suggest, setSuggest] = useState(noLimits);
  const [used, setUsed] = useState<ReadonlySet<string>>(() => new Set());
  if (noLimits && !suggest) setSuggest(true);
  if (noLimits && used.size > 0) setUsed(new Set());
  return { suggest, used, onUsed: (feature) => setUsed(new Set([...used, feature])) };
}

/** The part, with the state of its suggestions (useWildShapeSuggestions). */
export function WildShapeSection({
  record,
  onChange,
  suggestions: { suggest, used, onUsed },
}: {
  record: ItemRecord;
  onChange: (record: ItemRecord) => void;
  suggestions: WildShapeSuggestions;
}) {
  const { creatures, problem, retry } = useMonsters();
  const part = circleLimits(record);
  const change = (next: Partial<CircleLimits>) => onChange(withCircleLimits(record, { ...part, ...next }));
  // A line shows when the creatures are there, or cannot load, so that "Use this" adds each row that the text gives.
  const found = suggest && (creatures || problem !== null) ? readWildShape(record, creatureNames(creatures)) : [];
  const traits = maps(record[tag("traits")]);
  const lines = found.filter((s) => !used.has(featureId(traits[s.feature])) && !hasWildShape(record, s));
  // "Use this" changes the rows, so the notes of a removed row go: their Undo could put a level or a creature in twice.
  const [round, setRound] = useState(0);
  return (
    <Fieldset legend={WILD_SHAPE_LIMITS} look="section">
      <Help>
        The highest challenge rating that a druid of this subclass can turn into. Leave it empty to keep the druid's own limit: CR 1/4, then 1/2 from level 4
        and 1 from level 8.
      </Help>
      {lines.length > 0 && (
        <div className="mb-[10px]">
          {lines.map((line) => (
            <SuggestionLine
              key={line.feature}
              lead={`The text of ${featureLabel(line.name, line.feature)} says`}
              quote={wildShapeQuote(line)}
              text={`Suggested: ${wildShapeText(line)}.`}
              onUse={() => {
                onUsed(featureId(traits[line.feature]));
                setRound(round + 1);
                onChange(withWildShape(record, [line]));
              }}
              buttonName={`${featureName(line.name, line.feature)} ${WILD_SHAPE_LIMITS}: Use this`}
            />
          ))}
        </div>
      )}
      <LevelRows<number>
        key={`limits-${round}`}
        name="Wild Shape limit"
        valueLabel="Challenge rating"
        steps={part.limits}
        first={FIRST_LIMIT}
        onChange={(limits) => change({ limits })}
        value={(step, put, label) => (
          <LabelledSelect<number> label="Challenge rating" name={label} value={step.value} options={challengeRatings()} onSelect={put} />
        )}
      />
      <OtherForms
        key={`forms-${round}`}
        rows={part.otherForms}
        onChange={(otherForms) => change({ otherForms })}
        creatures={creatures}
        problem={problem}
        onRetry={retry}
      />
    </Fieldset>
  );
}

/** The creatures that the subclass adds. Until the creatures load, and when they cannot, the stored rows stay and the add button waits. */
function OtherForms({
  rows,
  onChange,
  creatures,
  problem,
  onRetry,
}: {
  rows: CircleForm[];
  onChange: (rows: CircleForm[]) => void;
  creatures: Creature[] | undefined;
  problem: string | null;
  onRetry: () => void;
}) {
  const [open, setOpen] = useState(false);
  const add = useRef<HTMLButtonElement>(null);
  const undo = useRowUndo(rows, onChange);
  const set = (i: number, row: CircleForm) => onChange(rows.map((r, j) => (j === i ? row : r)));
  const items = useMemo(() => (creatures ?? []).map(creatureItem).sort((a, b) => a.label.localeCompare(b.label)), [creatures]);
  const has = (key: string) => rows.some((row) => row.key === key);
  const pick = (key: string) => {
    const creature = creatures?.find(({ record }) => record.key === key);
    if (!creature || has(key)) return;
    undo.clear();
    onChange([...rows, { key, name: creature.record.name, from: CIRCLE_LEVEL, uses: 1 }]);
  };
  return (
    <Fieldset legend="Other forms" look="block" className="mt-[14px]">
      <Help>Creatures that this subclass can also turn into, for example an elemental. The druid does not need to have seen them.</Help>
      <RowList columns={FORM_COLUMNS}>
        {rows.map((row, i) => (
          <FieldRow key={row.key} look="list" inList className={rowLabels(i > 0)}>
            <div className="ui-field grid min-w-0 content-start gap-[3px] max-[719px]:basis-full [&>.ui-label]:font-medium">
              <Label>Creature</Label>
              <span className="flex min-h-[34px] flex-wrap items-center">
                {row.name}
                {creatures && !creatures.some(({ record }) => record.key === row.key) && (
                  <span className="pl-[6px] text-[14.5px] text-ink-muted">{NOT_IN_CONTENT}</span>
                )}
              </span>
            </div>
            <LabelledSelect
              label="From level"
              name={`${row.name} from level`}
              placeholder="Pick a level"
              value={row.from}
              options={numberOptions(LEVELS, row.from)}
              onSelect={(from) => set(i, { ...row, from })}
            />
            <LabelledSelect
              label="Uses"
              name={`${row.name} uses`}
              value={row.uses}
              options={numberOptions(FORM_USES, row.uses)}
              onSelect={(uses) => set(i, { ...row, uses })}
            />
            <XButton aria-label={`Delete ${row.name}`} onClick={() => undo.remove(i, `Removed ${row.name}.`)} className="ml-auto min-[720px]:-col-end-1" />
          </FieldRow>
        ))}
      </RowList>
      {problem !== null && <LoadFailure problem={problem} onRetry={onRetry} className="mt-[10px]" />}
      {undo.note}
      <AddButton
        ref={add}
        label="Add a creature"
        aria-haspopup="dialog"
        blocked={creatures ? undefined : problem === null ? "Loading creatures…" : "The creatures could not load."}
        onClick={() => setOpen(true)}
        className="mt-[10px]"
      />
      <ListModal
        title="Add a creature"
        open={open}
        onOpenChange={setOpen}
        items={items.filter(({ value }) => !has(value))}
        onPick={pick}
        stayOpen
        search
        picked={rows.length}
        pickedText={pickedText}
        finalFocus={add}
      />
    </Fieldset>
  );
}
