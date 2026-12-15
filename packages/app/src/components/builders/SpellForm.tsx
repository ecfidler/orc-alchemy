// The spell form of the homebrew builder, with the fields of the old app's
// spell builder (views.cljs spell-builder). Each value is stored as the old
// app's events stored it (events.cljs ::spells/...), so an .orcbrew export
// round-trips: :level an integer, :school a string, :ritual and
// :attack-roll? booleans, :components a map of :verbal, :somatic and
// :material booleans and the :material-component text, and :spell-lists a
// map of class keyword to true or false.
import { Checkbox, Field, FieldLabel, Fieldset, Select, TextArea, TextInput } from "@orc-alchemy/ui";
import { packType, tag } from "../../engine/content.ts";
import { ordinal } from "../../engine/sheet-text.ts";
import { type BuilderType, editor, FieldRow, FormColumn, type FormProps, fieldErrors, type ItemRecord, orFirst, type Problem, title } from "./fields.tsx";
import { MapPicker, type PickItem } from "./picker-fields.tsx";

const SCHOOLS = ["abjuration", "conjuration", "divination", "enchantment", "evocation", "illusion", "necromancy", "transmutation"];
/** The old builder's spellcasting classes. */
const CLASSES: PickItem[] = ["bard", "cleric", "druid", "paladin", "ranger", "sorcerer", "warlock", "wizard"].map((key) => ({ key, name: title(key) }));
const COMPONENTS = ["verbal", "somatic", "material"];

// The levels read Cantrip, 1st, 2nd, as each other level select of the forms (ORC-489).
const LEVELS = Array.from({ length: 10 }, (_, n): [number, string] => [n, n === 0 ? "Cantrip" : ordinal(n)]);
// The stored value is the lower-case word. The select shows it with a capital (ORC-489).
const SCHOOL_OPTIONS = SCHOOLS.map((school): [string, string] => [school, title(school)]);

/**
 * The problems of the class spell lists. The validator has two for this field, a field that is not there and a map
 * with no class, and each one means that the spell has no class. So the text says what to do (ORC-489).
 */
const spellListErrors = (problems: Problem[]) => (problems.some((p) => p.path[0] === "spell-lists") ? ["Add at least one class."] : []);

function SpellForm({ record, onChange, problems }: FormProps) {
  const set = (field: string, value: unknown) => onChange({ ...record, [tag(field)]: value });
  const components = (record[tag("components")] ?? {}) as ItemRecord;
  const text = (field: string, label: string) => (
    <Field label={label} errors={fieldErrors(problems, field, label)}>
      <FieldLabel label={label}>
        <TextInput value={String(record[tag(field)] ?? "")} onValueChange={(value) => set(field, value)} />
      </FieldLabel>
    </Field>
  );
  const checkbox = (field: string, label: string) => <Checkbox label={label} checked={record[tag(field)] === true} onCheckedChange={(on) => set(field, on)} />;

  return (
    <FormColumn>
      {text("name", "Name")}
      <Field label="Description" errors={fieldErrors(problems, "description", "Description")}>
        <FieldLabel label="Description">
          <TextArea value={String(record[tag("description")] ?? "")} onValueChange={(value) => set("description", value)} rows={6} />
        </FieldLabel>
      </Field>
      <FieldRow>
        <Field label="Level" errors={fieldErrors(problems, "level", "Level")}>
          <FieldLabel label="Level">
            <Select value={orFirst(record[tag("level")], LEVELS)} options={LEVELS} onValueChange={(n) => set("level", n)} />
          </FieldLabel>
        </Field>
        <Field label="School" errors={fieldErrors(problems, "school", "School")}>
          <FieldLabel label="School">
            <Select value={orFirst(record[tag("school")], SCHOOL_OPTIONS)} options={SCHOOL_OPTIONS} onValueChange={(school) => set("school", school)} />
          </FieldLabel>
        </Field>
      </FieldRow>
      <FieldRow>
        {checkbox("ritual", "Ritual")}
        {checkbox("attack-roll?", "Requires an attack roll")}
      </FieldRow>
      {text("casting-time", "Casting time")}
      {text("range", "Range")}
      <Fieldset legend="Components" look="section" errors={fieldErrors(problems, "components", "Components")}>
        <FieldRow>
          {COMPONENTS.map((component) => (
            <Checkbox
              key={component}
              label={title(component)}
              checked={components[tag(component)] === true}
              onCheckedChange={(on) => set("components", { ...components, [tag(component)]: on })}
            />
          ))}
        </FieldRow>
        {/* The text of the material shows with Material, or when the spell has a text (ORC-489). */}
        {(components[tag("material")] === true || String(components[tag("material-component")] ?? "") !== "") && (
          <FieldLabel label="Material component" className="mt-[10px]">
            <TextArea
              value={String(components[tag("material-component")] ?? "")}
              onValueChange={(value) => set("components", { ...components, [tag("material-component")]: value })}
              rows={2}
            />
          </FieldLabel>
        )}
      </Fieldset>
      {text("duration", "Duration")}
      <Fieldset legend="Class spell lists" look="section" errors={spellListErrors(problems)}>
        <MapPicker edit={editor(record, onChange)} path={["spell-lists"]} items={CLASSES} picker={{ add: "Add a class", others: true }} />
      </Fieldset>
    </FormColumn>
  );
}

export const spellBuilder: BuilderType = {
  ...packType("orcpub.dnd.e5/spells"),
  // The old builder's new spell (db.cljs default-spell), without its
  // :spell-lists of all eight classes: the user picks the classes.
  empty: { [tag("level")]: 0, [tag("school")]: "abjuration" },
  fields: ["name", "level", "school", "ritual", "attack-roll?", "casting-time", "range", "components", "duration", "description", "spell-lists"],
  Form: SpellForm,
};
