// The race form of the homebrew builder, with the fields of the old app's
// race builder (views.cljs race-builder). Each value is stored as the old
// app's events stored it (events.cljs ::races/...), so an .orcbrew export
// round-trips: :size a keyword, :speed and :darkvision integers, :help the
// description, :abilities a map of namespaced ability keyword to bonus,
// :languages a set of language names, the picks in :props as
// {:weapon-prof {:dart true}} (a removed pick stores false, as the old
// second click), :lizardfolk-ac and :tortle-ac true or false, the flying and
// swimming speeds in :props as integers, :props :max-hp-bonus a positive
// integer or absent (the hit points for each level; 1 or 2 from the
// toggle, and more in a copy of a race with a subrace), the tool
// proficiencies and the
// proficiency choices in :profs, :spells a vector of {:level unlock-level
// :value {:level :ability :key}}, and :traits a vector of :name, :type and
// :description maps. The form shows its common modifiers always, and the
// user adds the other modifiers from a list (modifiers.tsx). The subrace
// form (SubraceForm.tsx) uses the parts exported here; the modifier kinds
// that the forms share are in modifier-kinds.tsx.
import { Select, SelectBox, XButton } from "@orc-alchemy/ui";
import { type ReactNode, useState } from "react";
import type { BuilderChoices } from "../../engine/builder-choices.ts";
import { asSet, packType, tag } from "../../engine/content.ts";
import { Traits } from "./feature-fields.tsx";
import {
  ABILITIES,
  ABILITY_OPTIONS,
  AddButton,
  abilityKey,
  type BuilderType,
  type Edit,
  editor,
  FieldRow,
  FormColumn,
  type FormProps,
  type ItemRecord,
  NotComplete,
  numbers,
  orFirst,
  type Path,
  RecordTextArea,
  ROW_IN_LIST,
  RowList,
  range,
  rowLabels,
  Section,
  SelectField,
  SKILLS,
  SPELL_LEVELS,
  TextField,
  title,
  WithChoices,
  withStored,
} from "./fields.tsx";
import {
  armorModifier,
  choiceModifier,
  DAMAGE_CHOICES,
  hitPointsModifier,
  mapPicker,
  propModifier,
  RESISTANCE_CHOICES,
  toolModifier,
  weaponChoices,
} from "./modifier-kinds.tsx";
import { type Modifier, Modifiers } from "./modifiers.tsx";
import { ChoicePicker, SetPicker } from "./picker-fields.tsx";
import { useRowUndo } from "./row-undo.tsx";

export const SIZES = ["small", "medium", "large"];
const bonus = (n: number) => `${n > 0 ? "+" : ""}${n}`;
export const BONUSES = range(-2, 3).map((n): [number, string] => [n, bonus(n)]);

const UNLOCK_LEVELS = range(1, 21).map((n): [number, string] => [n, `Level ${n}`]);

/**
 * The spells, as the old option-spells: one row for each. "Add a spell"
 * shows a blank row, which is stored only when one of its fields is set, as
 * the old blank last row. "At character level" gates the spell by character level;
 * the spell's own level only filters the spell list. Under 640px, the
 * ability select and the spell select each go on a line of their own
 * (ORC-512).
 */
export function Spells({ edit, lists, legend = "Spells" }: { edit: Edit; lists: BuilderChoices; legend?: string }) {
  const spells = (edit.get("spells") ?? []) as ItemRecord[];
  const [blank, setBlank] = useState(false);
  const undo = useRowUndo(spells, (next) => edit.set(["spells"], next));
  return (
    <Section legend={legend}>
      {/* From 720px the list is one grid and each row takes its columns, so the rows line up, and the labels show above
          the first row only (ORC-489). */}
      <RowList columns="min-[720px]:grid-cols-[max-content_max-content_max-content_minmax(0,1fr)_auto]" className="grid gap-2">
        {(blank ? [...spells, {}] : spells).map((spell, i) => {
          const n = i + 1;
          const stored = i < spells.length;
          // A field set on the blank row stores the row, which is then a spell like the others.
          const set = (path: (string | number)[], v: unknown) => {
            edit.set(["spells", i, ...path], v);
            if (!stored) setBlank(false);
          };
          const value = (spell[tag("value")] ?? {}) as ItemRecord;
          const level = (value[tag("level")] as number | undefined) ?? 0;
          const options = lists.spells.filter((s) => s.level === level).map((s): [string, string] => [tag(s.key), s.name]);
          return (
            <div
              key={i}
              className={`grid grid-cols-[max-content_max-content_minmax(0,1fr)_auto] items-end gap-x-[10px] gap-y-2 border-b border-rule pb-2 sm:max-[719px]:grid-cols-[max-content_max-content_max-content_minmax(0,1fr)_auto] sm:border-b-0 sm:pb-0 ${ROW_IN_LIST} ${rowLabels(i > 0)}`}
            >
              <SelectField
                label="At character level"
                name={`Spell ${n} unlocks at`}
                value={spell[tag("level")]}
                options={UNLOCK_LEVELS}
                onSelect={(v) => set(["level"], v)}
                placeholder="Pick a level"
              />
              <SelectField
                label="Spell level"
                name={`Spell ${n} spell level`}
                value={value[tag("level")]}
                options={SPELL_LEVELS}
                onSelect={(v) => set(["value", "level"], v)}
              />
              <SelectField
                label="Ability"
                name={`Spell ${n} spellcasting ability`}
                value={value[tag("ability")]}
                options={ABILITY_OPTIONS}
                onSelect={(v) => set(["value", "ability"], v)}
                placeholder="Choose an ability"
                className="col-span-full row-start-2 sm:col-span-1 sm:row-start-auto [&>.ui-select]:max-w-full"
              />
              <SelectField
                label="Spell"
                name={`Spell ${n}`}
                value={value[tag("key")]}
                options={withStored(options, value[tag("key")])}
                onSelect={(v) => set(["value", "key"], v)}
                placeholder="Choose a spell"
                className="col-span-full row-start-3 sm:col-span-1 sm:row-start-auto [&>.ui-select]:w-full"
              />
              <XButton
                aria-label={`Delete spell ${n}`}
                onClick={() => (stored ? undo.remove(i, `Removed spell ${n}.`) : setBlank(false))}
                className="col-start-4 row-start-1 sm:col-start-auto sm:row-start-auto"
              />
              {stored && (value[tag("ability")] === undefined || value[tag("key")] === undefined) && <NotComplete className="col-span-full" />}
            </div>
          );
        })}
      </RowList>
      {undo.note}
      <AddButton onClick={() => setBlank(true)}>Add a spell</AddButton>
    </Section>
  );
}

/** The six ability score increases of a race or subrace, each a box with its bonus. note is a line under a box. */
export function AbilityIncreases({
  edit,
  note,
  legend = "Ability Score Increases",
}: {
  edit: Edit;
  note?: (ability: string, bonus: number) => string;
  legend?: string;
}) {
  return (
    <Section legend={legend}>
      {/* Each box is about 100px wide at least, so that each name, such as "Constitution", shows in full (ORC-512): by
          the width of the section, two boxes in a row (a phone under about 360px), three, or six. */}
      <div className="@container">
        <div className="grid grid-cols-2 gap-2 @min-[20rem]:grid-cols-3 @min-[41rem]:grid-cols-6">
          {ABILITIES.map(([key, name]) => {
            const bonus = (edit.get("abilities", abilityKey(key)) as number | undefined) ?? 0;
            return (
              <div key={key} className="grid content-start gap-1">
                <SelectBox label={name} value={orFirst(bonus, BONUSES)} options={BONUSES} onValueChange={(v) => edit.set(["abilities", abilityKey(key)], v)} />
                {note && <span className="text-center text-[13px] leading-tight text-ink-muted">{note(key, bonus)}</span>}
              </div>
            );
          })}
        </div>
      </div>
    </Section>
  );
}

const LANGUAGES = tag("languages");
const SPEEDS = numbers(range(0, 55, 5));

/** A speed in :props as a modifier with one select: 0 until it is set. */
const speedModifier = (edit: Edit, prop: string, name: string, example: string): Modifier => ({
  id: prop,
  name,
  example,
  paths: [["props", prop]],
  render: ({ name, action }) => (
    <Section legend={name} action={action}>
      <Select aria-label={name} value={orFirst(edit.get("props", prop) ?? 0, SPEEDS)} options={SPEEDS} onValueChange={(v) => edit.set(["props", prop], v)} />
    </Section>
  ),
});

/** The Armor Class select's options: the old two checkboxes, :lizardfolk-ac and :tortle-ac, as one choice. */
const AC_OPTIONS: [string, string][] = [
  ["normal", "Normal"],
  ["lizardfolk-ac", "13 + DEX"],
  ["tortle-ac", "Always 17"],
];
const AC_KEYS = ["lizardfolk-ac", "tortle-ac"];

/**
 * The Armor Class as one select. A pick stores what the old clicks stored
 * for it: true for the picked key, and false for the other key only when it
 * was true. A key that is not true stays as it is, so a race that never had
 * it does not get it. A race from a pack with both keys true shows
 * "Always 17", and nothing changes until the user picks.
 */
function ArmorClass({ edit, legend, action }: { edit: Edit; legend: string; action: ReactNode }) {
  const on = (key: string) => edit.get("props", key) === true;
  // :tortle-ac sets the AC to 17 whatever the armor, so it wins when both are true.
  const value = on("tortle-ac") ? "tortle-ac" : on("lizardfolk-ac") ? "lizardfolk-ac" : "normal";
  const pick = (choice: string) => {
    const changes: [Path, unknown][] = [];
    for (const key of AC_KEYS) {
      if (key === choice && !on(key)) changes.push([["props", key], true]);
      if (key !== choice && on(key)) changes.push([["props", key], false]);
    }
    edit.setAll(changes);
  };
  return (
    <Section legend={legend} action={action}>
      <Select aria-label={legend} value={value} options={AC_OPTIONS} onValueChange={(v) => v !== null && pick(v)} />
    </Section>
  );
}

/** The race's modifiers in form order (docs/design/homebrew-forms.md, "Race"). */
function raceModifiers(edit: Edit, lists: BuilderChoices): Modifier[] {
  return [
    speedModifier(edit, "flying-speed", "Flying Speed", "A flying speed from 5 to 50 ft."),
    speedModifier(edit, "swimming-speed", "Swimming Speed", "A swimming speed from 5 to 50 ft."),
    {
      id: "armor-class",
      name: "Armor Class",
      example: "Natural armor: 13 + Dexterity, or always 17",
      paths: AC_KEYS.map((key) => ["props", key]),
      render: ({ name, action }) => <ArmorClass edit={edit} legend={name} action={action} />,
    },
    { id: "abilities", name: "Ability Score Increases", common: true, render: ({ name }) => <AbilityIncreases edit={edit} legend={name} /> },
    {
      id: "languages",
      name: "Languages",
      common: true,
      // :languages is a set of language names, not of keywords.
      render: ({ name }) => (
        <Section legend={name}>
          <SetPicker
            edit={edit}
            path={["languages"]}
            items={lists.languages}
            stored={(language) => language.name}
            picker={{ add: "Add a language", search: true }}
          />
        </Section>
      ),
    },
    propModifier(edit, "weapon-prof", "Weapon Proficiencies", "Longsword, shortbow, all simple weapons …", weaponChoices(lists), {
      add: "Add a weapon",
      search: true,
    }),
    armorModifier(edit),
    toolModifier(edit),
    {
      id: "damage-resistance",
      name: "Damage Resistances",
      common: true,
      render: mapPicker(edit, ["props", "damage-resistance"], RESISTANCE_CHOICES, { add: "Add a damage resistance" }),
    },
    propModifier(edit, "damage-immunity", "Damage Immunities", "Poison, necrotic …", DAMAGE_CHOICES, { add: "Add a damage immunity" }),
    hitPointsModifier(edit),
    propModifier(edit, "skill-prof", "Skill Proficiencies", "Perception, Stealth …", SKILLS, { add: "Add a skill" }),
    choiceModifier(edit, "skill-options", "Skill Proficiency Choice", "Choose n skills from a list", SKILLS, { add: "Add a skill option" }),
    {
      id: "language-options",
      name: "Language Proficiency Choice",
      common: true,
      render: ({ name }) => (
        <ChoicePicker edit={edit} legend={name} field="language-options" items={lists.languages} picker={{ add: "Add a language option", search: true }} />
      ),
    },
    choiceModifier(edit, "weapon-proficiency-options", "Weapon Proficiency Choice", "Choose n weapons from a list", lists.weapons, {
      add: "Add a weapon option",
      search: true,
    }),
    { id: "spells", name: "Spells", common: true, render: ({ name }) => <Spells edit={edit} lists={lists} legend={name} /> },
  ];
}

function RaceForm({ record, onChange, problems }: FormProps) {
  const edit = editor(record, onChange);
  return (
    <WithChoices>
      {(lists) => (
        <FormColumn>
          <TextField edit={edit} problems={problems} field="name" label="Name" />
          <RecordTextArea edit={edit} field="help" label="Description" />
          <FieldRow>
            <SelectField
              label="Size"
              value={edit.get("size") ?? tag("medium")}
              options={SIZES.map((s) => [tag(s), title(s)])}
              onSelect={(v) => edit.set(["size"], v)}
            />
            <SelectField label="Speed" value={edit.get("speed")} options={SPEEDS} onSelect={(v) => edit.set(["speed"], v)} />
            <SelectField label="Darkvision" value={edit.get("darkvision")} options={numbers([0, 60, 120])} onSelect={(v) => edit.set(["darkvision"], v)} />
          </FieldRow>
          <Modifiers record={record} onChange={onChange} modifiers={raceModifiers(edit, lists)} />
          <Traits edit={edit} />
        </FormColumn>
      )}
    </WithChoices>
  );
}

export const raceBuilder: BuilderType = {
  ...packType("orcpub.dnd.e5/races"),
  // The old builder's new race (db.cljs default-race).
  empty: { [tag("size")]: tag("medium"), [tag("speed")]: 30, [LANGUAGES]: asSet([]), [tag("traits")]: [] },
  fields: ["name"],
  Form: RaceForm,
};
