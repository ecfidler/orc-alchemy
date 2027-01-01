// The fields of an amount, which the uses control of a feature and the resource card share (homebrew-forms.md, "Uses
// control" and "The resource card"; ORC-204, ORC-477): the kind toggle (None / Fixed / Scaled / By level), the
// Amount select, the fields of a scaled amount, and the rows of a table by level. The owner reads its stored value as
// an AmountView and writes each change with AmountActions, so a feature (uses.ts, uses-amount.ts) and a resource
// (resource-form.ts) keep their own stored shapes. LevelRows is also the table of a die and of a fact by level.
import { AddButton, FieldLabel, Label, SegmentedToggle, Select, type SelectOption, XButton } from "@orc-alchemy/ui";
import type { ReactNode } from "react";
import { ABILITIES, ABILITY_NAMES } from "../../engine/sheet-text.ts";
import { type LevelStep, UNLIMITED } from "../../resources/amount.ts";
import { useRowUndo } from "./row-undo.tsx";
import { FIXED_AMOUNTS, MINIMUMS, NUMBER_DEFAULTS, PLUSES, plusText, TIMES } from "./uses.ts";
import type { AmountKind, TableValue } from "./uses-amount.ts";

/** The levels of a row and of an example character. */
export const LEVELS = Array.from({ length: 20 }, (_, i) => i + 1);

/** The options of the numbers, and the stored number when it is none of them, so a stored value shows as it is. */
export function numberOptions(values: number[], stored: unknown, text: (n: number) => string = String): SelectOption<number>[] {
  const all = typeof stored === "number" && !values.includes(stored) ? [...values, stored].sort((a, b) => a - b) : values;
  return all.map((n) => [n, text(n)]);
}

/**
 * A visible label above a control that is not a form field, such as a
 * toggle group. The control is named by `nameId` (the id of the hidden name of the
 * feature, such as "Feature 2") and the label: "Feature 2 Uses". A control with a
 * name of its own is the children as they are, with no `nameId`.
 */
export function LabelAbove({
  label,
  nameId,
  children,
}: { label: string } & ({ nameId: string; children: (labelledBy: string) => ReactNode } | { nameId?: undefined; children: ReactNode })) {
  const id = nameId === undefined ? undefined : `${nameId}-${label.replace(/\W+/g, "-")}`;
  return (
    // The label's weight is that of a FieldLabel, as on the selects beside it.
    <div className="grid content-start justify-items-start gap-[3px] [&>.ui-label]:font-medium">
      <Label id={id}>{label}</Label>
      {typeof children === "function" ? children(`${nameId} ${id}`) : children}
    </div>
  );
}

/** A select with its label above it. name is its accessible name, which holds the label's words. */
export function LabelledSelect<T>({
  label,
  name,
  value,
  options,
  onSelect,
  placeholder = "Pick a number",
}: {
  label: string;
  name: string;
  value: unknown;
  options: readonly SelectOption<T>[];
  onSelect: (value: T) => void;
  /** The text with no value: "Pick a number" for an amount, "Pick a level" for a level (ORC-573). */
  placeholder?: string;
}) {
  return (
    <FieldLabel label={label}>
      <Select<T> aria-label={name} value={value as T} options={options} onValueChange={onSelect} placeholder={placeholder} />
    </FieldLabel>
  );
}

/**
 * The rows of a value by level: each row has "From level" and a value. The rows stay in the order of the levels, and
 * a level is in one row only: the From level of a row picks only a level between the rows around it. "Add a level"
 * adds a row after the last one, with its value. With `lockFirst`, the first row has the level of its owner, such as
 * the level of a resource, as a text. name names the rows, such as "Feature 2", in the names of their controls. The X
 * of a row removes it at once, with the Undo note of a row list (ORC-512). Undo keeps the rows in the order of the
 * levels. A changed From level or an added row takes the note away. With `first`, the list can be empty: the first row
 * has an X too, and "Add a level" in an empty list adds `first` (the Wild Shape limits, ORC-658).
 */
export function LevelRows<T>({
  name,
  valueLabel,
  steps,
  onChange,
  lockFirst = false,
  first,
  value,
}: {
  name: string;
  valueLabel: string;
  steps: readonly LevelStep<T>[];
  onChange: (steps: LevelStep<T>[]) => void;
  lockFirst?: boolean;
  /** The first row of a list that can be empty. */
  first?: LevelStep<T>;
  /** The control of the value of a row, named `label`. */
  value: (step: LevelStep<T>, set: (value: T) => void, label: string) => ReactNode;
}) {
  const last = steps.at(-1);
  const set = (i: number, step: LevelStep<T>) => onChange(steps.map((s, j) => (j === i ? step : s)));
  // Undo puts a row back at the place of its level. A changed From level or an added row can take the level of the
  // removed row, so each of them takes the note away: Undo cannot put a level in two rows (ORC-512).
  const undo = useRowUndo([...steps], (rows) => onChange([...rows].sort((a, b) => a.from - b.from)));
  return (
    <div role="group" aria-label={`${name} by level`} className="grid justify-items-start gap-[6px]">
      {steps.map((step, i) => {
        const n = i + 1;
        const low = i === 0 ? 0 : steps[i - 1].from;
        const high = steps[i + 1]?.from ?? 21;
        return (
          <div key={i} className="flex flex-wrap items-end gap-[10px]">
            {i === 0 && lockFirst ? (
              <FieldLabel label="From level">
                <span className="box-border inline-block min-w-[84px] border border-rule-strong bg-paper px-2 py-[3px] text-ink-muted">{step.from}</span>
              </FieldLabel>
            ) : (
              <LabelledSelect
                label="From level"
                name={`${name} row ${n} from level`}
                placeholder="Pick a level"
                value={step.from}
                options={LEVELS.filter((l) => l > low && l < high).map((l) => [l, String(l)])}
                onSelect={(from) => {
                  if (from !== step.from) undo.clear();
                  set(i, { ...step, from });
                }}
              />
            )}
            {value(step, (v) => set(i, { ...step, value: v }), `${name} row ${n} ${valueLabel.toLowerCase()}`)}
            {(i > 0 || first) && <XButton aria-label={`Delete ${name} row ${n}`} onClick={() => undo.remove(i, `Removed level row ${n}.`)} />}
          </div>
        );
      })}
      {undo.note}
      <AddButton
        label="Add a level"
        blocked={(last ? last.from >= 20 : !first) ? "Level 20 has a row." : undefined}
        onClick={() => {
          const next = last ? { from: last.from + 1, value: last.value } : first;
          if (!next) return;
          undo.clear();
          onChange([...steps, next]);
        }}
      />
    </div>
  );
}

/** The value of an amount, as the fields show it: the kind, the stored numbers, and the rows of a table. */
export interface AmountView {
  kind: AmountKind;
  /** The fixed amount; no amount is 1, as the sheet shows it. */
  fixed: unknown;
  /** The base of a scaled amount: "prof", "level", an ability, or a stored base that is none of them. */
  base: string | undefined;
  times: unknown;
  plus: unknown;
  min: unknown;
  steps: LevelStep<TableValue>[];
}

/** The changes that the fields make. The owner writes each one in its own stored shape. */
export interface AmountActions {
  kind: (kind: AmountKind) => void;
  fixed: (n: number) => void;
  base: (base: string) => void;
  number: (key: "times" | "plus" | "min", value: number | undefined) => void;
  steps: (steps: LevelStep<TableValue>[]) => void;
}

/** The options of a value of a table: the fixed amounts, a stored number that is none of them, and Unlimited. */
const tableOptions = (stored: TableValue): SelectOption<TableValue>[] => [...numberOptions(FIXED_AMOUNTS, stored), [UNLIMITED, "Unlimited"]];

/**
 * The kind toggle and the fields of an amount. `kinds` are the segments, such as None / Fixed / Scaled / By level.
 * levelName is the class of a class or subclass form, whose level a level amount counts; else null, the character
 * level. `profTimes`: the "Times" select shows for the proficiency bonus too. `lockFirst`: the first row of a table has
 * the level of its owner. nameId is the id of the hidden name of the owner, such as "Feature 2", and name is its text.
 */
export function AmountFields({
  name,
  nameId,
  label,
  kinds,
  view,
  on,
  levelName,
  profTimes,
  lockFirst = false,
}: {
  name: string;
  nameId: string;
  label: string;
  kinds: [AmountKind, string][];
  view: AmountView;
  on: AmountActions;
  levelName: string | null;
  profTimes: boolean;
  lockFirst?: boolean;
}) {
  const { kind, base } = view;
  const baseOptions: SelectOption<string>[] = [
    ["prof", "Proficiency bonus"],
    ...ABILITIES.map((ability): [string, string] => [ability, `${ABILITY_NAMES[ability]} modifier`]),
    ["level", `${levelName ?? "Character"} level × n`],
  ];
  if (base !== undefined && !baseOptions.some(([value]) => value === base)) baseOptions.push([base, base]);
  const showTimes = base === "level" || (profTimes && base === "prof");
  return (
    <>
      {/* The fields align at the top, so the toggle keeps its place when a taller select comes beside it (ORC-489). */}
      <div className="flex flex-wrap items-start gap-x-[14px] gap-y-[10px]">
        <LabelAbove label={label} nameId={nameId}>
          {(labelledBy) => <SegmentedToggle aria-labelledby={labelledBy} options={kinds} value={kind} onValueChange={on.kind} />}
        </LabelAbove>
        {kind === "fixed" && (
          <LabelledSelect
            label="Amount"
            name={`${name} amount`}
            value={view.fixed ?? 1}
            options={numberOptions(FIXED_AMOUNTS, view.fixed)}
            onSelect={on.fixed}
          />
        )}
        {kind === "scaled" && (
          <>
            <LabelledSelect label="Equal to" name={`${name} equal to`} value={base ?? null} options={baseOptions} onSelect={on.base} />
            {showTimes && (
              <LabelledSelect
                label="Times"
                name={`${name} times`}
                value={view.times ?? NUMBER_DEFAULTS.times}
                options={numberOptions(TIMES, view.times)}
                onSelect={(n) => on.number("times", n)}
              />
            )}
            <LabelledSelect
              label="Plus"
              name={`${name} plus`}
              value={view.plus ?? NUMBER_DEFAULTS.plus}
              options={numberOptions(PLUSES, view.plus, plusText)}
              onSelect={(n) => on.number("plus", n)}
            />
            <LabelledSelect<number | null>
              label="Minimum"
              name={`${name} minimum`}
              value={view.min ?? null}
              options={[[null, "None"], ...numberOptions(MINIMUMS, view.min)]}
              onSelect={(n) => on.number("min", n ?? undefined)}
            />
          </>
        )}
      </div>
      {kind === "level" && (
        <LevelRows
          name={name}
          valueLabel="Amount"
          steps={view.steps}
          onChange={on.steps}
          lockFirst={lockFirst}
          value={(step, set, rowName) => (
            <LabelledSelect<TableValue> label="Amount" name={rowName} value={step.value} options={tableOptions(step.value)} onSelect={set} />
          )}
        />
      )}
    </>
  );
}
