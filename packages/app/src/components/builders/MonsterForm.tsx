// The monster form of the homebrew builder, with the fields of the old app's
// monster builder (views.cljs monster-builder). Each value is stored as the
// old app's events stored it (events.cljs ::monsters/...), so an .orcbrew
// export round-trips: :size and :type keywords, :alignment a string, the
// numbers integers (:challenge a decimal such as 0.125), :hit-points a map of
// :die-count, :die and :modifier, :saving-throws and :skills maps of keyword
// to bonus, the damage, condition and language pickers in :props, as
// {:damage-resistance {:fire true}} (a removed token stores false, as the old
// checkbox's second click), and :traits a vector of :name, :type, :frequency
// and :description maps, :type absent, :action, :reaction or
// :legendary-action. The form shows its common groups always, and the user
// adds the others from a list (modifiers.tsx). A line under the speed and
// under the text of an action says what the sheet gets from it
// (monster-lines.ts).

import { tag, untag } from "@orc-alchemy/engine/2014/stored";
import { Field, FieldLabel, Fieldset, NumberField, Select, TextArea, TextInput } from "@orc-alchemy/ui";
import { Fragment, type ReactNode, useId } from "react";
import { mapOf, packType } from "../../engine/content.ts";
import type { StoredValue } from "../../engine/engine-2014.ts";
import { type FeatureList, Traits } from "./feature-fields.tsx";
import {
  ABILITIES,
  type BuilderType,
  capital,
  editor,
  FieldRow,
  FormColumn,
  type FormProps,
  fieldErrors,
  type ItemRecord,
  numberOrNull,
  orFirst,
  range,
  Section,
  SelectField,
  title,
  WithChoices,
} from "./fields.tsx";
import { challengeRatings, conditions, creatureTypes, damageTypes, monsterAlignments, resistances, sizes, skills } from "./form-lists.ts";
import { mapPicker, propModifier } from "./modifier-kinds.tsx";
import { type Modifier, Modifiers, type ModifierView } from "./modifiers.tsx";
import { attackLine, speedLine } from "./monster-lines.ts";
import { MapPicker, type PickerOptions, type PickItem } from "./picker-fields.tsx";
import { SheetLineText } from "./SheetLine.tsx";

const DICE = [4, 6, 8, 10, 12, 20, 100];
/**
 * The monster's feature list: its types (Other stores no type), its title and its add button. Only an action has the line
 * of the sheet, because the Attacks box reads the actions only (formActions in form-play.ts).
 */
export const MONSTER_FEATURES: FeatureList = {
  types: [
    ["", "Other"],
    [tag("action"), "Action"],
    [tag("reaction"), "Reaction"],
    [tag("legendary-action"), "Legendary Action"],
  ],
  legend: "Actions / features",
  add: "Add action / feature",
  sheetLine: (feature) => (untag(feature[tag("type")]) === "action" ? attackLine(String(feature[tag("description")] ?? "")) : undefined),
};

/** A select's number, or undefined for "-". */
const parsed = (value: string) => (value === "" ? undefined : Number(value));
/** The map with the key set to the value, or without the key when the value is undefined. */
function withValue(map: ItemRecord, key: string, value: StoredValue | undefined): ItemRecord {
  const { [key]: _, ...rest } = map;
  return value === undefined ? rest : { ...map, [key]: value };
}

function MonsterForm({ record, onChange, problems }: FormProps) {
  const set = (field: string, value: StoredValue | undefined) => onChange(withValue(record, tag(field), value));
  const map = (field: string) => mapOf(record[tag(field)]);
  const setIn = (field: string, key: string, value: StoredValue | undefined) => set(field, withValue(map(field), tag(key), value));
  const edit = editor(record, onChange);
  /** The options of a picker of :props: a stored key that is no option, such as a language of a pack that is not enabled, shows as a token. */
  const pickerOptions = (add: string, search = false): PickerOptions => ({ add, search, others: true });

  const field = (name: string, label: string, control: ReactNode) => (
    <Field label={label} errors={fieldErrors(problems, name, label)}>
      {control}
    </Field>
  );
  const text = (name: string, label: string) =>
    field(
      name,
      label,
      <FieldLabel label={label}>
        <TextInput value={String(record[tag(name)] ?? "")} onValueChange={(text) => set(name, text)} />
      </FieldLabel>,
    );
  const speedLineId = useId();
  const speed = () => {
    const stored = String(record[tag("speed")] ?? "");
    const line = speedLine(stored);
    return field(
      "speed",
      "Speed",
      <>
        <FieldLabel label="Speed">
          <TextInput aria-describedby={line.text === undefined ? undefined : speedLineId} value={stored} onValueChange={(text) => set("speed", text)} />
        </FieldLabel>
        <SheetLineText id={speedLineId} line={line} className="mt-1" />
      </>,
    );
  };
  // Each option's value is its text, as in the old dropdowns.
  const select = (label: string, value: unknown, options: (string | number)[][], onSelect: (value: string) => void) => {
    const all = options.map(([v, t]): [string, string] => [String(v), String(t)]);
    return (
      <FieldLabel label={label}>
        <Select value={orFirst(value === undefined ? "" : String(value), all)} options={all} onValueChange={onSelect} />
      </FieldLabel>
    );
  };
  const numbers = (values: number[]) => values.map((n) => [n, n]);
  const orNone = (values: number[]) => [["", "-"], ...numbers(values)];
  const propPicker = (prop: string, items: PickItem[], add: string) => mapPicker(edit, ["props", prop], items, pickerOptions(add));
  const hitPoints = map("hit-points");
  const saves = map("saving-throws");
  const skillBonuses = map("skills");
  /** A group that always shows. Some are base fields: they are in the list so that the groups keep their order. */
  const common = (id: string, name: string, render: (view: ModifierView) => ReactNode): Modifier => ({ id, name, common: true, render });
  /** A text of the monster as a modifier: a section with the text field in it, so that the Remove link has a rule. */
  const textModifier = (fieldKey: string, name: string, example: string, area = false): Modifier => ({
    id: fieldKey,
    name,
    example,
    paths: [[fieldKey]],
    render: ({ name, action }) => (
      <Fieldset legend={name} look="section" action={action} errors={fieldErrors(problems, fieldKey, name)}>
        {area ? (
          <TextArea aria-label={name} value={String(record[tag(fieldKey)] ?? "")} onValueChange={(text) => set(fieldKey, text)} />
        ) : (
          <TextInput aria-label={name} value={String(record[tag(fieldKey)] ?? "")} onValueChange={(text) => set(fieldKey, text)} />
        )}
      </Fieldset>
    ),
  });

  /** The groups after Armor class in form order (docs/design/homebrew-forms.md, "Monster"). */
  const modifiers: Modifier[] = [
    textModifier("armor-notes", "Armor notes", "Natural armor, shield …"),
    common("hit-points", "Hit points", ({ name }) => (
      <Fieldset legend={name} look="section" errors={fieldErrors(problems, "hit-points", name)}>
        <FieldRow>
          {select("Hit die count", hitPoints[tag("die-count")], orNone(range(1, 36)), (v) => setIn("hit-points", "die-count", parsed(v)))}
          {select("Hit die", hitPoints[tag("die")], orNone(DICE), (v) => setIn("hit-points", "die", parsed(v)))}
          <FieldLabel label="Hit point modifier">
            <NumberField
              value={numberOrNull(hitPoints[tag("modifier")]) ?? 0}
              onValueChange={(n) => setIn("hit-points", "modifier", n ?? undefined)}
              className="w-20"
            />
          </FieldLabel>
        </FieldRow>
      </Fieldset>
    )),
    common("speed", "Speed", speed),
    common("abilities", "Abilities", ({ name }) => (
      <Fieldset legend={name} look="section">
        <FieldRow>
          {ABILITIES.map(([key, name]) => (
            <Fragment key={key}>{select(name, record[tag(key)], numbers(range(1, 31)), (v) => set(key, Number(v)))}</Fragment>
          ))}
        </FieldRow>
      </Fieldset>
    )),
    common("saving-throws", "Saving throws", ({ name }) => (
      <Fieldset legend={name} look="section">
        <FieldRow>
          {ABILITIES.map(([key, name]) => (
            <Fragment key={key}>
              {select(`${name} saving throw`, saves[tag(key)], orNone(range(0, 18)), (v) => setIn("saving-throws", key, parsed(v)))}
            </Fragment>
          ))}
        </FieldRow>
      </Fieldset>
    )),
    common("skills", "Skills", ({ name }) => (
      <Fieldset legend={name} look="section">
        <FieldRow>
          {skills().map(({ key, name }) => (
            <Fragment key={key}>{select(name, skillBonuses[tag(key)], orNone(range(1, 21)), (v) => setIn("skills", key, parsed(v)))}</Fragment>
          ))}
        </FieldRow>
      </Fieldset>
    )),
    propModifier(edit, "damage-vulnerability", "Damage vulnerabilities", "Fire, radiant …", damageTypes(), pickerOptions("Add a damage vulnerability")),
    common("damage-resistance", "Damage resistances", propPicker("damage-resistance", resistances(), "Add a damage resistance")),
    common("damage-immunity", "Damage immunities", propPicker("damage-immunity", damageTypes(), "Add a damage immunity")),
    common("condition-immunity", "Condition immunities", propPicker("condition-immunity", conditions(), "Add a condition")),
    common("senses", "Senses", () => text("senses", "Senses")),
    common("language", "Languages", ({ name }) => (
      // The SRD languages and those of the enabled packs, as the old list (::langs/languages).
      <WithChoices>
        {({ languages }) => (
          <Section legend={name}>
            <MapPicker edit={edit} path={["props", "language"]} items={languages} picker={pickerOptions("Add a language", true)} />
          </Section>
        )}
      </WithChoices>
    )),
    common("challenge", "Challenge rating", () =>
      field(
        "challenge",
        "Challenge rating",
        <SelectField
          label="Challenge rating"
          // A stored number that is no option shows the first option, as the old dropdown did.
          value={record[tag("challenge")] == null ? null : orFirst(record[tag("challenge")], challengeRatings())}
          options={challengeRatings()}
          onSelect={(v) => set("challenge", v)}
          placeholder="Pick a challenge rating"
        />,
      ),
    ),
    textModifier("description", "Special traits", "Amphibious, Magic Resistance …", true),
    {
      id: "legendary-actions",
      name: "Legendary actions",
      example: "The text before the legendary actions",
      paths: [["legendary-actions"]],
      render: ({ name, action }) => (
        <Fieldset legend={name} look="section" action={action} errors={fieldErrors(problems, "legendary-actions", name)}>
          <TextArea
            aria-label={name}
            value={String(map("legendary-actions")[tag("description")] ?? "")}
            onValueChange={(text) => setIn("legendary-actions", "description", text)}
          />
        </Fieldset>
      ),
    },
  ];

  return (
    <FormColumn>
      {text("name", "Name")}
      <FieldRow>
        {select(
          "Size",
          record[tag("size")],
          sizes().map(({ key, name }) => [tag(key), name]),
          (v) => set("size", v),
        )}
        {select(
          "Type",
          record[tag("type")],
          creatureTypes().map((t) => [tag(t), title(t)]),
          (v) => set("type", v),
        )}
        {select(
          "Alignment",
          record[tag("alignment")],
          // The stored words are those of a stat block, in lower case. The select shows each with a capital.
          monsterAlignments().map((a) => [a, capital(a)]),
          (v) => set("alignment", v),
        )}
      </FieldRow>
      {field(
        "armor-class",
        "Armor class",
        select("Armor class", record[tag("armor-class")], numbers(range(5, 25)), (v) => set("armor-class", Number(v))),
      )}
      <Modifiers record={record} onChange={onChange} modifiers={modifiers} />
      <Traits edit={edit} problems={problems} list={MONSTER_FEATURES} />
    </FormColumn>
  );
}

export const monsterBuilder: BuilderType = {
  ...packType("orcpub.dnd.e5/monsters"),
  // The old builder's new monster (db.cljs default-monster).
  empty: {
    [tag("size")]: tag("large"),
    [tag("type")]: tag("aberration"),
    [tag("alignment")]: "neutral",
    [tag("armor-class")]: 10,
    ...Object.fromEntries(ABILITIES.map(([key]) => [tag(key), 10])),
  },
  fields: ["name", "armor-class", "armor-notes", "hit-points", "speed", "senses", "challenge", "description", "traits", "legendary-actions"],
  Form: MonsterForm,
};
