// The resource card of the class form and the subclass form (homebrew-forms.md, "The resource card" and "The preview
// of a resource"; ORC-477), as in the Main artboard of the prototype "Resource section of the class forms". The card
// always has the name, the two unit names, the level, the text, the amount and the first rest. "Add a die, rest rule or fact" adds a
// die, a rest rule or a fact by level, each a block with an X, as "Add a modifier" adds a modifier. The preview is
// at the end. The card writes the stored map of the resource (resource-form.ts); the options and their costs are
// not on the card. The card says how many options the resource has, before the preview (ORC-478).

import { tag } from "@orc-alchemy/engine/2014/stored";
import { AddButton, FieldLabel, Fieldset, ListModal, SegmentedToggle, TextArea, TextInput, XButton } from "@orc-alchemy/ui";
import { useId, useRef, useState } from "react";
import { maps } from "../../engine/content.ts";
import type { StoredMap, StoredValue } from "../../engine/engine-2014.ts";
import type { LevelStep, Rest } from "../../resources/amount.ts";
import { readResource } from "../../resources/pack-resources.ts";
import { writeSteps } from "../../resources/pack-writer.ts";
import { AmountFields, LabelAbove, LabelledSelect, LEVELS, LevelRows } from "./amount-fields.tsx";
import { optionCountText } from "./cost-form.ts";
import { Card, numbers, type Options, range, SelectField } from "./fields.tsx";
import {
  firstRest,
  RESOURCE_RESTS,
  resourceActions,
  resourceLevel,
  resourceView,
  restRules,
  unitNames,
  withFirstRest,
  withResourceLevel,
  withUnit,
  withUnitOne,
} from "./resource-form.ts";
import { type Examples, ResourcePreview } from "./resource-preview.tsx";
import { useRowUndo } from "./row-undo.tsx";
import type { AmountKind } from "./uses-amount.ts";

type Rec = StoredMap;
/** A part of the card that its X removes: the die (rec is its stored value), a rest rule after the first rest, or a fact by level. */
type Part = { kind: "die"; rec: StoredValue } | { kind: "rule" | "fact"; rec: Rec };

/** The kinds of the amount of a resource: the Uses control without None. */
const KINDS: [AmountKind, string][] = [
  ["fixed", "Fixed"],
  ["scaled", "Scaled"],
  ["level", "By level"],
];
/** The die sizes of a die part. */
const DICE = [4, 6, 8, 10, 12];
/** "All", or a number of spent units that a rest rule gives back. */
const GIVES: Options = [[tag("all"), "All"], ...numbers(range(1, 11))];

const PARTS = [
  { value: "die", label: "Die", example: "A die size, with a larger die from given levels." },
  { value: "rule", label: "Rest rule", example: "One more rest that gives back all or a number, from a level." },
  { value: "fact", label: "Fact by level", example: "A label and a short value for each level step, such as a maximum." },
];

/** Stored level steps as LevelSteps, with the stored value of each step as it is. */
const stepsOf = (value: unknown): LevelStep<unknown>[] => maps(value).map((step) => ({ from: Number(step[tag("from")] ?? 1), value: step[tag("value")] }));

/**
 * One resource of the form. n is its number in the list, for the names of its controls ("Resource 2 name").
 * levelName is the name of the class, whose level a level amount counts. classKey and subclass give the class of the
 * preview. onName gets a new name, so the list can make the key of a new resource. options is the number of options of
 * the resource, and examples gives them to the preview (ORC-478). The Review uses page (ORC-480) gives the card its own
 * name for its controls, label, and no onDelete: the card then has no X.
 */
export function ResourceCard({
  resource,
  n,
  levelName,
  classKey,
  subclass,
  onChange,
  onName,
  onDelete,
  options,
  examples,
  label,
}: {
  resource: Rec;
  n: number;
  levelName: string;
  classKey: string;
  subclass?: string;
  onChange: (resource: Rec) => void;
  onName: (name: string) => void;
  onDelete?: () => void;
  options: number;
  examples?: Examples;
  label?: string;
}) {
  const name = label ?? `Resource ${n}`;
  const nameId = useId();
  const [parts, setParts] = useState(false);
  const addPart = useRef<HTMLButtonElement>(null);
  const level = resourceLevel(resource);
  const { one, many } = unitNames(resource);
  const set = (key: string, value: StoredValue) => onChange({ ...resource, [tag(key)]: value });
  const die = resource[tag("die")] === undefined ? undefined : stepsOf(resource[tag("die")]);
  const rules = restRules(resource);
  const facts = maps(resource[tag("facts")]);
  const setRule = (i: number, key: string, value: StoredValue | undefined) => {
    const { [tag(key)]: _, ...rest } = rules[i];
    const rule = value === undefined ? rest : { ...rules[i], [tag(key)]: value };
    set(
      "rest",
      rules.map((r, j) => (j === i ? rule : r)),
    );
  };
  // The die, the rest rules after the first rest, then the facts: the parts of the card that the X of a part removes at
  // once, with one Undo note before "Add a die, rest rule or fact" (ORC-512). A part keeps its kind, so Undo puts it back in its own place.
  // A die that Undo puts back replaces a die that the user added after the X.
  const storedDie = resource[tag("die")];
  const removable: Part[] = [
    ...(storedDie === undefined ? [] : [{ kind: "die", rec: storedDie } as const]),
    ...rules.slice(1).map((rec): Part => ({ kind: "rule", rec })),
    ...facts.map((rec): Part => ({ kind: "fact", rec })),
  ];
  const dieParts = storedDie === undefined ? 0 : 1;
  const undo = useRowUndo(removable, (next) => {
    const nextDie = next.find((part) => part.kind === "die")?.rec;
    const nextRules = next.flatMap((part) => (part.kind === "rule" ? [part.rec] : []));
    const nextFacts = next.flatMap((part) => (part.kind === "fact" ? [part.rec] : []));
    const { [tag("die")]: _, ...noDie } = resource;
    onChange({
      ...(nextDie === undefined ? noDie : { ...resource, [tag("die")]: nextDie }),
      ...(nextRules.length !== rules.slice(1).length && { [tag("rest")]: [...rules.slice(0, 1), ...nextRules] }),
      ...(nextFacts.length !== facts.length && { [tag("facts")]: nextFacts }),
    });
  });
  const setFact = (i: number, fact: Rec) =>
    set(
      "facts",
      facts.map((f, j) => (j === i ? fact : f)),
    );
  const pick = (part: string) => {
    // Undo puts a part back at its index in `removable`, and a new part can move that index.
    undo.clear();
    if (part === "die") set("die", writeSteps([{ from: level, value: 6 }]));
    else if (part === "rule")
      set("rest", [...rules, { [tag("rest")]: tag(firstRest(resource) === "long" ? "short" : "long"), [tag("amount")]: tag("all"), [tag("from")]: level }]);
    else set("facts", [...facts, { [tag("label")]: "", [tag("steps")]: writeSteps([{ from: level, value: "" }]) }]);
  };
  const record = readResource(resource, classKey, subclass);
  return (
    <Card
      top={
        <>
          <FieldLabel label="Name" className="min-w-[11rem] max-w-[26rem] flex-1">
            <TextInput aria-label={`${name} name`} value={String(resource[tag("name")] ?? "")} onValueChange={onName} />
          </FieldLabel>
          <FieldLabel label="Unit name">
            <TextInput aria-label={`${name} unit name`} value={one} onValueChange={(text) => onChange(withUnitOne(resource, text))} width="short" />
          </FieldLabel>
          <FieldLabel label="Unit name, plural">
            <TextInput aria-label={`${name} unit name, plural`} value={many} onValueChange={(text) => onChange(withUnit(resource, one, text))} width="short" />
          </FieldLabel>
          <SelectField
            label="Level"
            name={`${name} level`}
            value={level}
            options={numbers(LEVELS)}
            onSelect={(v) => onChange(withResourceLevel(resource, v as number))}
          />
          {onDelete && <XButton aria-label={`Delete resource ${n}`} onClick={onDelete} />}
        </>
      }
    >
      <FieldLabel label="Description">
        <TextArea
          aria-label={`${name} description`}
          value={String(resource[tag("description")] ?? "")}
          onValueChange={(text) => set("description", text)}
          rows={2}
        />
      </FieldLabel>
      <div className="grid gap-2 border-t border-dashed border-rule-strong pt-[10px]">
        <span id={nameId} hidden>
          {name}
        </span>
        <AmountFields
          name={name}
          nameId={nameId}
          label="Amount"
          kinds={KINDS}
          view={resourceView(resource)}
          on={resourceActions(resource, (amount) => set("amount", amount))}
          levelName={levelName}
          profTimes
          lockFirst
        />
        <LabelAbove label="Recharges" nameId={nameId}>
          {(labelledBy) => (
            <SegmentedToggle<Rest>
              aria-labelledby={labelledBy}
              options={RESOURCE_RESTS}
              value={firstRest(resource)}
              onValueChange={(rest) => onChange(withFirstRest(resource, rest))}
            />
          )}
        </LabelAbove>
      </div>
      {die && (
        <Fieldset
          legend="Die"
          look="block"
          action={<XButton size="small" aria-label={`Delete the die of resource ${n}`} onClick={() => undo.remove(0, "Removed the die.")} />}
        >
          <LevelRows
            name={`${name} die`}
            valueLabel="Die"
            steps={die}
            lockFirst
            onChange={(steps) => set("die", writeSteps(steps))}
            value={(step, put, label) => (
              <LabelledSelect<number> label="Die" name={label} value={step.value} options={DICE.map((d) => [d, `d${d}`])} onSelect={put} />
            )}
          />
        </Fieldset>
      )}
      {rules.slice(1).map((rule, j) => {
        const i = j + 1;
        return (
          <Fieldset
            key={`rule-${i}`}
            legend="Rest rule"
            look="block"
            action={
              <XButton
                size="small"
                aria-label={`Delete rest rule ${i} of resource ${n}`}
                onClick={() => undo.remove(dieParts + j, `Removed rest rule ${i}.`)}
              />
            }
          >
            <div className="flex flex-wrap items-end gap-[10px]">
              <SelectField
                label="Rest"
                name={`${name} rest rule ${i} rest`}
                value={rule[tag("rest")]}
                options={RESOURCE_RESTS.map(([r, text]) => [tag(r), text])}
                onSelect={(v) => setRule(i, "rest", v)}
              />
              <SelectField
                label="Gives back"
                name={`${name} rest rule ${i} gives back`}
                value={rule[tag("amount")]}
                options={GIVES}
                onSelect={(v) => setRule(i, "amount", v)}
              />
              <SelectField
                label="From level"
                name={`${name} rest rule ${i} from level`}
                value={rule[tag("from")]}
                options={numbers(LEVELS)}
                onSelect={(v) => setRule(i, "from", v)}
                placeholder="Pick a level"
              />
            </div>
          </Fieldset>
        );
      })}
      {facts.map((fact, i) => (
        <Fieldset
          key={`fact-${i}`}
          legend="Fact by level"
          look="block"
          action={
            <XButton
              size="small"
              aria-label={`Delete fact ${i + 1} of resource ${n}`}
              onClick={() => undo.remove(dieParts + rules.slice(1).length + i, `Removed fact ${i + 1}.`)}
            />
          }
        >
          <FieldLabel label="Label">
            <TextInput
              aria-label={`${name} fact ${i + 1} label`}
              value={String(fact[tag("label")] ?? "")}
              onValueChange={(text) => setFact(i, { ...fact, [tag("label")]: text })}
            />
          </FieldLabel>
          <LevelRows
            name={`${name} fact ${i + 1}`}
            valueLabel="Value"
            steps={stepsOf(fact[tag("steps")])}
            lockFirst
            onChange={(steps) => setFact(i, { ...fact, [tag("steps")]: writeSteps(steps) })}
            value={(step, put, label) => (
              <FieldLabel label="Value">
                <TextInput aria-label={label} value={String(step.value ?? "")} onValueChange={put} width="short" />
              </FieldLabel>
            )}
          />
        </Fieldset>
      ))}
      {undo.note}
      <AddButton ref={addPart} label="Add a die, rest rule or fact" aria-haspopup="dialog" onClick={() => setParts(true)} />
      <ListModal
        title="Add a die, rest rule or fact"
        open={parts}
        onOpenChange={setParts}
        items={PARTS.map((part) => (part.value === "die" && die ? { ...part, unavailable: "The resource has a die." } : part))}
        onPick={pick}
        finalFocus={addPart}
      />
      <p className="text-[14.5px] text-ink-muted">{optionCountText(options)}. To add an option, set a cost on a feature or on the picks of a selection.</p>
      {record && <ResourcePreview name={name} record={record} examples={examples} />}
    </Card>
  );
}
