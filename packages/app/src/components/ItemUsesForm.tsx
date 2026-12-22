// The uses form of an item (ORC-560, docs/design/inventory.md "The uses form", and homebrew-forms.md "The Uses section
// of the magic item form"): the fields, built one time, and the form of the item panel with Save and Cancel. The custom
// item form and the magic item form (ORC-568) have the same fields: ItemUsesFields gets the draft, gives the new draft,
// and shows the problems that its form found at the save (readUsesDraft).
//
// The controls are those of the Resource section of the class form: TextInput fields with FieldLabel, and a
// SegmentedToggle with LabelAbove for "Recharges" and "Regains".
import { Button, Checkbox, Field, FieldLabel, Label, SegmentedToggle, TextInput, XButton } from "@orc-alchemy/ui";
import { type FormEvent, type ReactNode, useEffect, useId, useRef, useState } from "react";
import { homebrewConsumable, homebrewUses } from "../items/homebrew-uses.ts";
import type { InventoryItem } from "../items/inventory.ts";
import type { UsesByHand } from "../items/item-changes.ts";
import {
  consumableToWrite,
  hasCount,
  newOption,
  OPTION_KINDS,
  type OptionDraft,
  type OptionKind,
  RECHARGES,
  REGAINS,
  type RechargeKind,
  type RegainKind,
  readUsesDraft,
  type UsesDraft,
  type UsesProblems,
  usesDraft,
  usesToWrite,
} from "../items/uses-form.ts";
import { LabelAbove } from "./builders/amount-fields.tsx";
import { AddButton } from "./builders/fields.tsx";
import { useRowUndo } from "./builders/row-undo.tsx";

/** The text of the button that adds an option row. */
export const ADD_OPTION = "Add option";

/** The note of a removed option: by its name, or by the name of its row. */
const removedOption = (row: OptionDraft, n: number) => (row.name.trim() ? `Removed the option ${row.name.trim()}.` : `Removed option ${n}.`);

const errorsOf = (problems: UsesProblems, field: string) => (problems[field] ? [problems[field]] : []);

/** A text field with its label above it and its problems below it. */
function TextPart({
  label,
  value,
  onChange,
  problems = [],
  name,
  width = "short",
}: {
  label: string;
  value: string;
  onChange: (text: string) => void;
  problems?: string[];
  name?: string;
  width?: "short" | "normal";
}) {
  return (
    <Field label={name ?? label} errors={problems}>
      <FieldLabel label={label}>
        <TextInput aria-label={name} width={width} value={value} onValueChange={onChange} className="max-[719px]:min-h-10" />
      </FieldLabel>
    </Field>
  );
}

/** One option row: its name, what it has (Cost, Spend… or Own uses), the number, and the X that removes the row. */
function OptionRow({
  row,
  n,
  owner,
  onChange,
  onRemove,
  problems,
}: {
  row: OptionDraft;
  n: number;
  /** The item, for a page with the options of more than one: the name of each control then starts with its label and ends with the item. */
  owner?: string;
  onChange: (row: OptionDraft) => void;
  onRemove: () => void;
  problems: UsesProblems;
}) {
  const nameId = useId();
  const i = n - 1;
  const numberLabel = row.kind === "cost" ? "Cost" : "Own uses";
  /** "Option 2 cost", or with an owner "Cost, option 2, Staff of Fire". */
  const named = (label: string) => (owner === undefined ? `Option ${n} ${label.toLowerCase()}` : `${label}, option ${n}, ${owner}`);
  const ofOwner = owner === undefined ? "" : `, ${owner}`;
  return (
    <div role="group" aria-labelledby={nameId} className="relative flex flex-wrap items-end gap-x-3 gap-y-2 border-t border-dashed border-rule-strong pt-2">
      <span id={nameId} hidden>
        {`Option ${n}${ofOwner}`}
      </span>
      <TextPart
        label="Name"
        name={named("Name")}
        width="normal"
        value={row.name}
        onChange={(name) => onChange({ ...row, name })}
        problems={errorsOf(problems, `option-${i}-name`)}
      />
      <SegmentedToggle<OptionKind> aria-labelledby={nameId} options={OPTION_KINDS} value={row.kind} onValueChange={(kind) => onChange({ ...row, kind })} />
      {row.kind !== "choice" && (
        <TextPart
          label={numberLabel}
          name={named(numberLabel)}
          value={row.amount}
          onChange={(amount) => onChange({ ...row, amount })}
          problems={errorsOf(problems, `option-${i}-amount`)}
        />
      )}
      {/* On a phone the X is beside the name, not on a line of its own. */}
      <XButton
        aria-label={`Remove option ${n}${ofOwner}`}
        onClick={onRemove}
        className="mb-1 max-[519px]:absolute max-[519px]:top-7 max-[519px]:right-0 max-[519px]:mb-0"
      />
    </div>
  );
}

/**
 * The fields of the uses of an item: "Uses", "Unit name", "Recharges", "When the uses come back" (for Other),
 * "Regains", "Roll", "Consumable", and "Options" with "+ Add option". An empty Uses field hides the fields of the count,
 * and keeps their values. The X of an option removes it, with a note and Undo. `name` names the toggles: "Staff of Fire".
 * With `nameAll`, the name of each control is its label and then `name`: "Uses, Staff of Fire", for a page with the
 * fields of more than one item.
 * `underUses` shows directly below the Uses field, such as the suggestion lines of the magic item form.
 */
export function ItemUsesFields({
  name,
  nameAll = false,
  value,
  onChange,
  problems,
  underUses,
}: {
  name: string;
  nameAll?: boolean;
  value: UsesDraft;
  onChange: (draft: UsesDraft) => void;
  problems: UsesProblems;
  underUses?: ReactNode;
}) {
  const nameId = useId();
  /** The name of a control with a visible label; undefined when the label is the name. */
  const named = (label: string) => (nameAll ? `${label}, ${name}` : undefined);
  const toggleName = (label: string, labelledBy: string) => (nameAll ? { "aria-label": `${label}, ${name}` } : { "aria-labelledby": labelledBy });
  const set = <K extends keyof UsesDraft>(key: K, part: UsesDraft[K]) => onChange({ ...value, [key]: part });
  const counted = hasCount(value);
  const recovers = value.recharge !== null && value.recharge !== "none";
  const undo = useRowUndo(value.options, (options) => set("options", options), nameAll ? name : undefined);
  const setOption = (i: number, row: OptionDraft) =>
    set(
      "options",
      value.options.map((other, j) => (j === i ? row : other)),
    );
  return (
    <div className="grid gap-3">
      <span id={nameId} hidden>
        {name}
      </span>
      <div className="flex flex-wrap gap-x-5 gap-y-3">
        <TextPart label="Uses" name={named("Uses")} value={value.amount} onChange={(amount) => set("amount", amount)} problems={errorsOf(problems, "amount")} />
        {value.amount.trim() !== "" && <TextPart label="Unit name" name={named("Unit name")} value={value.unit} onChange={(unit) => set("unit", unit)} />}
      </div>
      {underUses}
      {counted && (
        <LabelAbove label="Recharges" nameId={nameId}>
          {(labelledBy) => (
            <SegmentedToggle<RechargeKind>
              {...toggleName("Recharges", labelledBy)}
              options={RECHARGES}
              value={value.recharge}
              onValueChange={(recharge) => set("recharge", recharge)}
            />
          )}
        </LabelAbove>
      )}
      {counted && value.recharge === "other" && (
        <TextPart
          label="When the uses come back"
          name={named("When the uses come back")}
          width="normal"
          value={value.other}
          onChange={(other) => set("other", other)}
          problems={errorsOf(problems, "other")}
        />
      )}
      {counted && recovers && (
        <div className="flex flex-wrap items-end gap-x-5 gap-y-3">
          <LabelAbove label="Regains" nameId={nameId}>
            {(labelledBy) => (
              <SegmentedToggle<RegainKind>
                {...toggleName("Regains", labelledBy)}
                options={REGAINS}
                value={value.regains}
                onValueChange={(regains) => set("regains", regains)}
              />
            )}
          </LabelAbove>
          {value.regains === "number" && (
            <TextPart
              label="Number"
              name={named("Number")}
              value={value.number}
              onChange={(number) => set("number", number)}
              problems={errorsOf(problems, "number")}
            />
          )}
          {value.regains === "roll" && (
            <TextPart label="Roll" name={named("Roll")} value={value.roll} onChange={(roll) => set("roll", roll)} problems={errorsOf(problems, "roll")} />
          )}
        </div>
      )}
      <Checkbox
        label="Consumable"
        name={named("Consumable")}
        checked={value.consumable}
        onCheckedChange={(on) => set("consumable", on)}
        className="flex max-[719px]:min-h-10"
      />
      <div className="grid gap-2">
        <Label>Options</Label>
        {value.options.map((row, i) => (
          <OptionRow
            // The rows have no id. The fields are controlled, so a row that takes the place of a removed row shows its own values.
            key={i}
            row={row}
            n={i + 1}
            owner={nameAll ? name : undefined}
            onChange={(next) => setOption(i, next)}
            onRemove={() => undo.remove(i, removedOption(row, i + 1))}
            problems={problems}
          />
        ))}
        {undo.note}
        <AddButton name={named(ADD_OPTION)} onClick={() => set("options", [...value.options, newOption()])}>
          {ADD_OPTION}
        </AddButton>
      </div>
    </div>
  );
}

/**
 * The uses form of the item panel, in the quantity box: the fields with the uses of the item, or empty fields for an
 * item with none, then Save and Cancel. Save writes nothing while a field has a problem. `label` names the form: the
 * link that opened it.
 */
export function ItemUsesForm({
  item,
  label,
  onSave,
  onCancel,
}: {
  item: InventoryItem;
  label: string;
  onSave: (change: UsesByHand) => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState(() => usesDraft(item.uses, item.consumable ?? false));
  const [problems, setProblems] = useState<UsesProblems>({});
  const form = useRef<HTMLFormElement>(null);
  // The first field gets the focus at the open.
  useEffect(() => form.current?.querySelector("input")?.focus({ preventScroll: true }), []);
  const save = (event: FormEvent) => {
    event.preventDefault();
    const read = readUsesDraft(draft);
    setProblems(read.problems);
    if (Object.keys(read.problems).length > 0) return;
    // The record of a homebrew item is the source that the save compares with.
    const record = "record" in item.view ? item.view.record : undefined;
    const homebrew = record && { uses: homebrewUses(record), consumable: homebrewConsumable(record) };
    onSave({ uses: usesToWrite(item.identity, read.uses, homebrew), consumable: consumableToWrite(item.identity, read.consumable, homebrew) });
  };
  return (
    <form ref={form} aria-label={label} onSubmit={save} noValidate className="grid gap-3">
      <ItemUsesFields name={item.name} value={draft} onChange={setDraft} problems={problems} />
      <div className="mt-1 flex flex-wrap gap-3">
        <Button type="submit" variant="solid" className="max-[719px]:min-h-10">
          Save
        </Button>
        <Button variant="ghost" className="max-[719px]:min-h-10" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
