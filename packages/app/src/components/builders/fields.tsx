// The plug-in seam of the homebrew builder (HomebrewBuilder.tsx): what a
// type's form gets, and what it gives the frame. It is in its own file so a
// form and the frame do not import each other. It also holds the toolkit
// the forms share: a record editor and the controls. The SRD lists are in form-lists.ts,
// the pickers in picker-fields.tsx, and the feature list in feature-fields.tsx.

import { isStoredKeyword, nameToKey, tag, textOf, unqualify, untag } from "@orc-alchemy/engine/2014/stored";
import { Button, Checkbox, Field, FieldLabel, Fieldset, NumberToggle, PixelIcon, Select, type SelectOption, TextArea, TextInput } from "@orc-alchemy/ui";
import { type ComponentType, type ReactNode, useEffect, useId, useRef } from "react";
import { type BuilderChoices, type Choice, useBuilderChoices } from "../../engine/builder-choices.ts";
import { isText, listOf, mapOf, mapRows } from "../../engine/content.ts";
import type { ContentType, FieldProblem, StoredMap, StoredValue, ValidatorName } from "../../engine/engine-2014.ts";
import { ABILITY_NAMES, ordinal, ABILITIES as SHEET_ABILITIES } from "../../engine/sheet-text.ts";
import { useHomebrew } from "../../state/homebrew.ts";
import { CardActionButtons, type CardActions } from "./card-actions.tsx";

/**
 * One item as the form edits it: verbose Transit-JSON, as a stored pack has
 * its items, so the key "~:name" is the field :name and the value "~:wizard"
 * is the keyword :wizard. The validators take this form and return it.
 */
export type ItemRecord = StoredMap;

/** A validator's problem with the wrong value (withValues), or one that the frame adds, with its own text. */
export type Problem = (FieldProblem & { value?: unknown }) | { path: (string | number)[]; text: string };

export interface FormProps {
  record: ItemRecord;
  /** Replaces the record. */
  onChange: (record: ItemRecord) => void;
  /** The problems with the record. Show them with Field and fieldErrors. */
  problems: Problem[];
}

/** One content type that has a form: stored in a pack, or in a store of its own. */
export type BuilderType = BuilderBase & (InPack | OutsidePacks);

interface InPack {
  /** The pack content type the item is stored under. */
  contentType: ContentType;
  save?: never;
  load?: never;
  check?: never;
}

/** A type stored outside packs, such as the custom magic items. The frame shows no option source. */
interface OutsidePacks {
  contentType?: never;
  /**
   * Stores the item as the validator returned it. storedKey is the key of
   * the item that was edited, or undefined for a new item.
   */
  save: (item: StoredMap, storedKey?: string) => Promise<void>;
  /** The stored item with the key, or undefined. */
  load: (key: string) => ItemRecord | undefined;
  /** More problems with the item, as validated, that stop its save. storedKey is as for save. */
  check?: (item: StoredMap, storedKey?: string) => Problem[];
}

interface BuilderBase {
  /** The validator for the type. */
  validator: ValidatorName;
  /** The name of one item, such as "spell", for the UI. */
  one: string;
  /** The record of a new item. */
  empty: ItemRecord;
  /**
   * The top-level fields, without the "~:", that Form shows problems for.
   * The frame lists the problems of the other fields at the top.
   */
  fields: string[];
  Form: ComponentType<FormProps>;
  /** The record as the frame checks and saves it, when it differs from the record of the form: a cleanup at Save. */
  toStore?: (record: ItemRecord) => ItemRecord;
  /**
   * The problems of the record as typed, before toStore, that stop its save: a value of a field that the stored record
   * cannot hold (ORC-568). A stable function.
   */
  recordProblems?: (record: ItemRecord) => Problem[];
}

/** A stored number, or null for a number field when the value is not one. */
export const numberOrNull = (value: unknown) => (typeof value === "number" ? value : null);

/** A key as a title, such as "very-rare" to "Very Rare". */
export const title = (key: string) => key.split("-").map(capital).join(" ");
/** A stored word with a capital at its start, such as "lawful evil" to "Lawful evil". The other words keep their case. */
export const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
export { nameToKey };

/**
 * The options, with one more for a stored key that is not an option, such as a spell of a pack that is not loaded: its
 * key as a name, with a note (ORC-489). Without it the select shows its placeholder, and the row looks empty.
 */
export const withStored = (options: Options, value: unknown): Options =>
  typeof value !== "string" || options.some(([key]) => key === value) ? options : [...options, [value, `${title(untag(value))} (${NOT_IN_CONTENT})`]];
/** The note of a stored key that the loaded content does not have (ORC-489). */
export const NOT_IN_CONTENT = "not in your content";
/** The fields that hold a name or a key. A text of one is not valid when it does not start with a letter. */
const LETTER_FIRST: ReadonlySet<string> = new Set(["name", "key", "race", "class", "type"]);
const startsWithLetter = (value: string) => /^[a-zA-Z]/.test(isStoredKeyword(value) ? unqualify(untag(value)) : textOf(value));

/** The problems of the validator, each with the value of the record at its place, for problemText. */
export const withValues = (problems: readonly FieldProblem[], record: ItemRecord): Problem[] =>
  problems.map((problem) => ({ ...problem, value: getIn(record, problem.path) }));

/** The text of one problem with the field labelled label. */
export function problemText(label: string, problem: Problem): string {
  if ("text" in problem) return problem.text;
  const { reason, path, value } = problem;
  if (reason === "missing") return `${label} is required.`;
  if (reason === "duplicate") return `${label} has two options with the same name.`;
  if (LETTER_FIRST.has(unqualify(String(path.at(-1)))) && isText(value) && !startsWithLetter(value)) return `${label} must start with a letter.`;
  return `${label} is not valid.`;
}

/** The problems of one top-level field, as text, for its Field. */
export function fieldErrors(problems: Problem[], field: string, label: string): string[] {
  return problems.filter((p) => p.path[0] === field).map((problem) => problemText(label, problem));
}

/** The abilities: each its key and its name. */
export const ABILITIES = SHEET_ABILITIES.map((key) => [key, ABILITY_NAMES[key]]);
/** An ability's key as the old app stores it, such as :orcpub.dnd.e5.character/con. */
export const abilityKey = (ability: string) => `orcpub.dnd.e5.character/${ability}`;
/** A select's options: the stored value and its text. */
export type Options = [value: StoredValue, text: string][];

/** The spell levels, with their stored numbers: Cantrip, 1st, 2nd … 9th. */
export const SPELL_LEVELS: Options = Array.from({ length: 10 }, (_, n) => [n, n === 0 ? "Cantrip" : ordinal(n)]);

/** The abilities as their stored keywords, for a select. */
export const ABILITY_OPTIONS: Options = ABILITIES.map(([key, name]) => [tag(abilityKey(key)), name]);
export const TRAIT_TYPES: Options = [
  [tag("other"), "Passive"],
  [tag("action"), "Action"],
  [tag("b-action"), "Bonus Action"],
  [tag("reaction"), "Reaction"],
];
export const YES_NO: Options = [
  [false, "No"],
  [true, "Yes"],
];

/** The numbers from from up to, but not including, to. */
export const range = (from: number, to: number, step = 1) => Array.from({ length: Math.ceil((to - from) / step) }, (_, i) => from + i * step);
export const numbers = (values: number[]): Options => values.map((n) => [n, String(n)]);

/**
 * A path into a record: keyword names without the "~:", vector indexes, and
 * keys already Transit-encoded, such as intKey(3).
 */
export type Path = (string | number)[];

const transitKey = (k: string) => (k.startsWith("~") ? k : tag(k));

/** The value at the path, or undefined. */
export const getIn = (value: unknown, path: Path): unknown =>
  path.reduce<unknown>((v, k) => (v as Record<string | number, unknown> | undefined)?.[typeof k === "number" ? k : transitKey(k)], value);

/** The value with the path set, or without its last key when the value is undefined; a map or a vector is created where the value is not one. */
export function setIn(value: unknown, [k, ...rest]: Path, v: unknown): unknown {
  if (typeof k === "number") {
    const next: unknown[] = [...listOf(value)];
    next[k] = rest.length > 0 ? setIn(next[k], rest, v) : v;
    return next;
  }
  const key = transitKey(k);
  const next = { ...mapOf(value) };
  const child = rest.length > 0 ? setIn(next[key], rest, v) : v;
  if (child === undefined) delete next[key];
  else next[key] = child as StoredValue;
  return next;
}

/**
 * The value without the key at the path of map keys. A parent map that
 * the removal empties goes too, also when it was empty in the item at the
 * start. A missing key changes nothing.
 */
export function removeIn(value: unknown, [k, ...rest]: Path): unknown {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return value;
  const key = typeof k === "number" ? String(k) : transitKey(k);
  const map = value as ItemRecord;
  if (!(key in map)) return value;
  const next = { ...map };
  if (rest.length === 0) delete next[key];
  else {
    const child = removeIn(map[key], rest);
    if (child === map[key]) return value;
    if (child !== null && typeof child === "object" && !Array.isArray(child) && Object.keys(child).length === 0) delete next[key];
    else next[key] = child as StoredValue;
  }
  return next;
}

/** Reads and changes a record by paths. */
export interface Edit {
  get: (...path: Path) => unknown;
  /** The map at the path; an empty one for another value. */
  map: (...path: Path) => ItemRecord;
  /** The rows of the vector at the path (mapRows). */
  rows: (...path: Path) => ItemRecord[];
  set: (path: Path, value: unknown) => void;
  /** As the old toggle events: a missing or false value becomes true, and true becomes false. */
  toggle: (path: Path) => void;
  /** Sets each path to its value, in one change of the record. */
  setAll: (changes: [Path, unknown][]) => void;
}

export function editor(record: ItemRecord, onChange: (record: ItemRecord) => void): Edit {
  const get = (...path: Path) => getIn(record, path);
  const set = (path: Path, value: unknown) => onChange(setIn(record, path, value) as ItemRecord);
  const setAll = (changes: [Path, unknown][]) => {
    if (changes.length > 0) onChange(changes.reduce<ItemRecord>((r, [path, value]) => setIn(r, path, value) as ItemRecord, record));
  };
  return {
    get,
    map: (...path) => mapOf(get(...path)),
    rows: (...path) => mapRows(get(...path)),
    set,
    toggle: (path) => set(path, get(...path) !== true),
    setAll,
  };
}

/** The value when it is an option, and else the first option's value, as the old dropdowns showed. */
export function orFirst<T>(value: unknown, options: readonly SelectOption<T>[]): T | null {
  const option = options.find(([v]) => Object.is(v, value)) ?? options[0];
  return option ? option[0] : null;
}

/**
 * A labelled select, with the package Select inside, and its label above
 * it. A number or a keyword finds its option by its stored value.
 * placeholder is an extra first option for no value, which onSelect gets as
 * undefined. Without one, a value that is not an option shows the first
 * option, as the old dropdowns did. name is the select's name when the
 * visible label is short, such as "Type" for "Feature 1 type"; it must hold
 * the label's words.
 */
export function SelectField({
  label,
  name,
  value,
  options,
  onSelect,
  placeholder,
  className,
  disabled,
}: {
  label: string;
  name?: string;
  value: unknown;
  options: Options;
  onSelect: (value: StoredValue | undefined) => void;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
}) {
  const all: SelectOption<StoredValue>[] = placeholder === undefined ? options : [[null, placeholder], ...options];
  return (
    <FieldLabel label={label} className={className}>
      <Select
        aria-label={name}
        disabled={disabled}
        value={placeholder === undefined ? orFirst(value, options) : (value as StoredValue)}
        options={all}
        onValueChange={(v) => onSelect(v ?? undefined)}
      />
    </FieldLabel>
  );
}

const ROW_LOOKS = {
  fields: "gap-x-[18px] gap-y-[10px]",
  list: "gap-x-[10px] gap-y-2 border-b border-rule py-2",
  tight: "gap-x-[10px] gap-y-2",
};

/**
 * A row of fields that wrap, aligned at their bottom edge. The row owns the
 * gaps, so a field has no margin. "fields" is a row of a form or a section,
 * "tight" a row of fields that belong together, such as the top row of a
 * Card, and "list" one row of a list, tight with a rule under it. With
 * `inList`, the row is in a RowList.
 */
export function FieldRow({
  look = "fields",
  inList = false,
  className = "",
  children,
}: {
  look?: keyof typeof ROW_LOOKS;
  inList?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return <div className={`flex flex-wrap items-end ${ROW_LOOKS[look]} ${inList ? ROW_IN_LIST : ""} ${className}`}>{children}</div>;
}

/** A row of a RowList: from 720px it takes the columns of the list. */
export const ROW_IN_LIST = "min-[720px]:col-span-full min-[720px]:grid min-[720px]:grid-cols-subgrid";

/**
 * The rows of a row list (ORC-489). From 720px the list is one grid with `columns` (a grid-cols class with the
 * min-[720px] variant), and each row takes its columns from the list, so the fields of the rows line up and a select
 * fills its column. Narrower, each row wraps as before.
 */
export function RowList({ columns, className = "", children }: { columns: string; className?: string; children: ReactNode }) {
  return <div className={`min-[720px]:grid min-[720px]:gap-x-[10px] ${columns} min-[720px]:[&_.ui-select]:w-full ${className}`}>{children}</div>;
}

/** The muted line under a row that holds an empty select: the row saves, and it gives the character nothing (ORC-489). */
export function NotComplete({ className }: { className?: string }) {
  return <p className={`text-[14.5px] text-ink-muted ${className ?? ""}`}>Not complete. This row gives nothing.</p>;
}

/**
 * The classes of row n of a list whose rows have the same fields as the row above when `same` is true: at 720px and
 * wider, the labels of such a row do not show, because the labels of the first row of the run are above them
 * (ORC-489). Each select keeps its accessible name. A narrow page keeps each label, because a row wraps there.
 */
export const rowLabels = (same: boolean) => (same ? "min-[720px]:[&_.ui-label]:hidden" : "");

/**
 * Runs a function one time after the next render, such as to put the focus in a part that the render adds
 * (ORC-489). The result takes the function.
 */
export function useAfterRender(): (run: () => void) => void {
  const next = useRef<(() => void) | null>(null);
  useEffect(() => {
    const run = next.current;
    next.current = null;
    run?.();
  });
  return (run) => {
    next.current = run;
  };
}

/** The one column of a form: about 720px wide, with space between its fields and sections. */
export function FormColumn({ children }: { children: ReactNode }) {
  return <div className="grid max-w-[720px] gap-[22px]">{children}</div>;
}

/** A line of help text under a section title. */
export function Help({ children }: { children: ReactNode }) {
  return <p className="mb-[6px] max-w-[36rem] text-[14.5px] text-ink-muted">{children}</p>;
}

/** A full-width "Add x" button under a list. The "+" is not a part of its name. */
export function AddButton({ onClick, name, children }: { onClick: () => void; name?: string; children: string }) {
  return (
    <Button wide aria-label={name} onClick={onClick} className="mt-[10px]">
      <PixelIcon name="plus" />
      {children}
    </Button>
  );
}

/**
 * A group of checkboxes, one for each item, as a section of the form, in
 * one row that wraps: the look of a short fixed list
 * (docs/design/homebrew-forms.md, "Checkboxes that stay"). look "block"
 * is a part of a section that the user added, with a rule on its left.
 * children go after the boxes, such as one more checkbox on its own line.
 */
export function Checks({
  legend,
  items,
  checked,
  onToggle,
  action,
  look = "section",
  children,
}: {
  legend: string;
  items: Choice[];
  checked: (key: string) => boolean;
  onToggle: (key: string) => void;
  /** A control on the section rule, such as the Remove link of a modifier (modifiers.tsx). */
  action?: ReactNode;
  look?: "section" | "block";
  children?: ReactNode;
}) {
  return (
    <Fieldset legend={legend} look={look} action={action}>
      <div className="flex flex-wrap gap-x-[18px] gap-y-1">
        {items.map(({ key, name }) => (
          <Checkbox key={key} label={name} checked={checked(key)} onCheckedChange={() => onToggle(key)} className="items-start [&>.ui-check]:mt-[4px]" />
        ))}
      </div>
      {children}
    </Fieldset>
  );
}

/** A section of a form: its title on a section rule, and the Remove link of a modifier as action. */
export function Section({ legend, action, children }: { legend: string; action?: ReactNode; children: ReactNode }) {
  return (
    <Fieldset legend={legend} look="section" action={action}>
      {children}
    </Fieldset>
  );
}

/**
 * One number at path as a None / 1 / 2 … toggle, as the old toggle-value
 * checkboxes: a number stores it, and None removes the key, as the old
 * second click did. line is the text after the toggle, which names it. A
 * stored number that is no segment presses none, and stays until the user
 * presses one. read and write are for a number inside the stored value:
 * read gets the number from the value at path, and write makes the value
 * to store for a number.
 */
export function NumberChoice({
  edit,
  legend,
  path,
  values,
  line,
  action,
  read = (stored) => stored,
  write = (n) => n,
}: {
  edit: Edit;
  legend: string;
  path: Path;
  values: number[];
  line: string;
  action?: ReactNode;
  read?: (stored: unknown) => unknown;
  write?: (n: number) => unknown;
}) {
  const id = useId();
  return (
    <Section legend={legend} action={action}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <NumberToggle
          aria-labelledby={id}
          values={[null, ...values]}
          value={numberOrNull(read(edit.get(...path)))}
          onValueChange={(n) => edit.set(path, n === null ? undefined : write(n))}
        />
        <span id={id}>{line}</span>
      </div>
    </Section>
  );
}

/** A text field of the record, with its problems, and its label above it. */
export function TextField({ edit, problems, field, label }: { edit: Edit; problems: Problem[]; field: string; label: string }) {
  return (
    <Field label={label} errors={fieldErrors(problems, field, label)}>
      <FieldLabel label={label}>
        <TextInput value={String(edit.get(field) ?? "")} onValueChange={(text) => edit.set([field], text)} />
      </FieldLabel>
    </Field>
  );
}

/** A text area of the record's field, such as :description or :help, of the full width. */
export function RecordTextArea({ edit, field, label }: { edit: Edit; field: string; label: string }) {
  return (
    <FieldLabel label={label}>
      <TextArea value={String(edit.get(field) ?? "")} onValueChange={(text) => edit.set([field], text)} />
    </FieldLabel>
  );
}

/**
 * One card of a list, such as a feature: its top row of fields with the X
 * button at the end, then its other fields, such as a description. With
 * actions, the card of a list that the user orders ends its top row with
 * Move up, Move down, Duplicate and its X (ORC-511), and top has no X.
 */
export function Card({ top, actions, children }: { top: ReactNode; actions?: CardActions; children?: ReactNode }) {
  return (
    <div data-feature="" className="relative grid gap-2 border border-rule-strong bg-paper-raised px-3 py-[10px] [&+&]:mt-[10px]">
      {/* Narrower than 520px the X is at the top right corner. The first field has the first row to itself and leaves the place of the X free (ORC-489).
          From 520px the X is at the end of the row, also when the name is no wider than a text field (ORC-512). */}
      <div className="min-[520px]:[&>div>.ui-x-button]:ml-auto max-[519px]:[&_.ui-x-button]:absolute max-[519px]:[&_.ui-x-button]:top-[2px] max-[519px]:[&_.ui-x-button]:right-[2px] max-[519px]:[&>div>:first-child]:mr-[34px] max-[519px]:[&>div>:first-child]:basis-full">
        <FieldRow look="tight">
          {top}
          {actions && <CardActionButtons actions={actions} />}
        </FieldRow>
      </div>
      {children}
    </div>
  );
}

/** The lists of the SRD and the enabled packs. */
export function WithChoices({ children }: { children: (choices: BuilderChoices) => ReactNode }) {
  return children(useBuilderChoices(useHomebrew((state) => state.homebrew)));
}

/** A name and a :description, as the old language, invocation and boon builders have them. */
export function NameDescriptionForm({ record, onChange, problems }: FormProps) {
  const edit = editor(record, onChange);
  return (
    <FormColumn>
      <TextField edit={edit} problems={problems} field="name" label="Name" />
      <RecordTextArea edit={edit} field="description" label="Description" />
    </FormColumn>
  );
}
