// The subclass form of the homebrew builder, with the fields of the old
// app's subclass builder (views.cljs subclass-builder). Each value is stored
// as the old app's events stored it, so an .orcbrew export round-trips:
// :class the parent class keyword, :spellcasting {:level-factor 3} for a
// fighter or rogue subclass that casts wizard spells, and :paladin-spells,
// :cleric-spells or :warlock-spells as {spell-level {index spell}}. The skill
// choices, modifiers, selections and traits are as in the class form. The
// form shows the level modifiers always, and the user adds the skill choices
// and the selections from a list (modifiers.tsx). The spells are a table of
// tokens (docs/design/homebrew-forms.md, "Subclass"). The Resources section
// (ORC-477) is after the level modifiers and before the selections, as in the
// class form, with the resources of the class as cards that the user cannot
// change (ResourcesSection.tsx), each with the text of the SRD feature. The Cost
// control of a feature lists the resources of the subclass and of its class,
// with the SRD resource of an SRD class, such as Ki of the monk (ORC-478). A subclass of the druid has the Wild Shape
// limits after the Resources (WildShapeSection.tsx, ORC-658).

import { intKey, tag, untag } from "@orc-alchemy/engine/2014/stored";
import { AddChip, Field, Fieldset, Label, type ListItem, ListModal, Token, useRefocus } from "@orc-alchemy/ui";
import { type ReactNode, useMemo, useRef, useState } from "react";
import { srdClassText } from "../../compendium/option-text.ts";
import type { BuilderChoices } from "../../engine/builder-choices.ts";
import { mapOf, packType } from "../../engine/content.ts";
import { engine2014 } from "../../engine/engine-2014.ts";
import { ordinal } from "../../engine/sheet-text.ts";
import { DRUID } from "../../forms/circle-limits.ts";
import { useHomebrew } from "../../state/homebrew.ts";
import { LevelModifiers, LevelSelections } from "./ClassForm.tsx";
import { costResources, packSelections, withoutUnusedPickCosts } from "./cost-form.ts";
import { Traits } from "./feature-fields.tsx";
import {
  type BuilderType,
  type Edit,
  editor,
  FormColumn,
  type FormProps,
  fieldErrors,
  Help,
  type ItemRecord,
  NOT_IN_CONTENT,
  nameToKey,
  type Problem,
  range,
  SelectField,
  TextField,
  title,
  WithChoices,
  YES_NO,
} from "./fields.tsx";
import { skills } from "./form-lists.ts";
import { choiceModifier } from "./modifier-kinds.tsx";
import { type Modifier, Modifiers } from "./modifiers.tsx";
import { classResources, ResourcesSection } from "./ResourcesSection.tsx";
import { SelectionCosts } from "./SelectionCosts.tsx";
import { withFormSources } from "./suggested-wild-shape.ts";
import { useWildShapeSuggestions, WILD_SHAPE_LIMITS, WildShapeSection } from "./WildShapeSection.tsx";

/**
 * The parent classes whose subclasses add spells: the field, its title, and
 * the parent whose class levels give the spells of levels 1 to 5. A warlock has no
 * levels in the form, because a warlock chooses the spells.
 */
const CLASS_SPELLS: Record<string, { field: string; title: string; levelsOf?: "paladin" | "cleric" }> = {
  paladin: { field: "paladin-spells", title: "Spells", levelsOf: "paladin" },
  cleric: { field: "cleric-spells", title: "Domain Spells", levelsOf: "cleric" },
  warlock: { field: "warlock-spells", title: "Expanded Spells" },
};
/** The slots of a row: the stored index and the column heading. */
const SLOTS = [
  { index: 0, name: "First spell" },
  { index: 1, name: "Second spell" },
];
type Slot = { level: number; slot: number };

/**
 * The spells of a paladin, cleric or warlock subclass: one row for each
 * spell level, and two slots in a row, each a token or a "+ Add a spell"
 * button. A pick sets {spell-level {index spell}} and an X removes the
 * index, as the selects did that the table replaces (the old app's
 * classes/set-class-spell, and the clear of this form's select). So a row
 * holds zero, one or two spells, and the second slot can hold a spell
 * while the first is empty. A stored spell that no list has shows its
 * key, and stays. On a screen narrower than 520px the two slots of a row
 * stack.
 */
function SpellsTable({ edit, parent, choices }: { edit: Edit; parent: string; choices: BuilderChoices }) {
  const { field, title: tableTitle, levelsOf } = CLASS_SPELLS[parent];
  const at = levelsOf && engine2014().SUBCLASS_SPELL_LEVELS[levelsOf];
  const parentName = choices.classes.find((c) => c.key === parent)?.name ?? parent;
  // The slot that opened the picker. A pick goes to it, then to the other slot of the row while that is empty.
  const [open, setOpen] = useState<Slot | null>(null);
  const last = useRef<Slot | null>(null);
  const table = useRef<HTMLTableElement>(null);
  const value = (level: number, slot: number) => edit.get(field, intKey(level), intKey(slot));
  const known = (spell: unknown) => choices.spells.find((s) => tag(s.key) === spell);
  // After the X of a token, the focus goes to the add button that takes its place (ORC-489).
  const refocus = useRefocus(table, "[data-slot] button", () => null);
  const inRow = (level: number) => SLOTS.map(({ index }) => value(level, index)).filter((v) => v !== undefined);
  const items = (level: number): ListItem<string>[] =>
    choices.spells.filter((s) => s.level === level && !inRow(level).includes(tag(s.key))).map((s) => ({ value: tag(s.key), label: s.name }));
  const pick = (spell: string) => {
    if (!open) return;
    const slot = value(open.level, open.slot) === undefined ? open.slot : SLOTS.find(({ index }) => value(open.level, index) === undefined)?.index;
    if (slot === undefined) return;
    edit.set([field, intKey(open.level), intKey(slot)], spell);
    last.current = { level: open.level, slot };
    if (inRow(open.level).length + 1 >= SLOTS.length) setOpen(null);
  };
  // At the close the focus goes to the slot of the last pick, or else back to the slot that was clicked.
  const focusAfter = () => {
    const to = last.current ?? open;
    return to ? (table.current?.querySelector<HTMLElement>(`[data-slot="${to.level}-${to.slot}"] button`) ?? null) : null;
  };
  const head = "whitespace-nowrap pb-1 pr-3 text-left font-normal";
  // The two slot columns share the width, so the spells line up. On a narrow screen the slots stack: block cells go into one anonymous table cell.
  const narrowTop = "max-[519px]:align-top max-[519px]:pt-[10px]";
  return (
    <Fieldset legend={tableTitle} look="section">
      <Help>
        {at
          ? `A ${parent} of this subclass always has these spells prepared, from the ${parent} level in the first column.`
          : `A ${parent} of this subclass can choose these spells as ${parent} spells.`}
      </Help>
      <table ref={table} className="w-full border-collapse" onClickCapture={(e) => refocus(e.target)}>
        <caption className="sr-only">{tableTitle}</caption>
        <thead>
          <tr className="border-b border-ink">
            {at && (
              <th scope="col" className={`${head} w-[1%]`}>
                <Label>{parentName} level</Label>
              </th>
            )}
            <th scope="col" className={`${head} w-[1%]`}>
              <Label>Spell level</Label>
            </th>
            {SLOTS.map(({ name: heading }) => (
              <th key={heading} scope="col" className={`${head} w-1/2 last:pr-0 max-[519px]:block max-[519px]:w-auto`}>
                <Label>{heading}</Label>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {range(1, 6).map((level, n) => (
            <tr key={level} className="border-b border-rule">
              {at && <td className={`w-[1%] whitespace-nowrap py-[6px] pr-3 align-middle text-ink-muted ${narrowTop}`}>{ordinal(at[n])}</td>}
              <th scope="row" className={`w-[1%] whitespace-nowrap py-[6px] pr-3 text-left align-middle font-normal ${narrowTop}`}>
                {ordinal(level)}
              </th>
              {SLOTS.map(({ index: slot, name: slotName }) => {
                const spell = value(level, slot);
                return (
                  <td key={slot} data-slot={`${level}-${slot}`} className="py-[6px] pr-3 align-middle last:pr-0 max-[519px]:block max-[519px]:py-[3px]">
                    {spell === undefined ? (
                      <AddChip
                        label="Add a spell"
                        aria-label={`Add a spell: ${ordinal(level)} level, ${slotName.toLowerCase()}`}
                        aria-haspopup="dialog"
                        onClick={() => {
                          last.current = null;
                          setOpen({ level, slot });
                        }}
                      />
                    ) : (
                      // A spell that no loaded list has shows its key as a name, with a note (ORC-489).
                      <Token
                        label={known(spell)?.name ?? title(untag(spell))}
                        note={known(spell) ? undefined : NOT_IN_CONTENT}
                        className="[&>.ui-token-note]:pl-[6px]"
                        onRemove={() => edit.set([field, intKey(level), intKey(slot)], undefined)}
                      />
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <ListModal
        open={open !== null}
        onOpenChange={(next) => {
          if (!next) setOpen(null);
        }}
        title={open ? `Add a ${ordinal(open.level)}-level spell` : "Add a spell"}
        items={open ? items(open.level) : []}
        onPick={pick}
        stayOpen
        search
        picked={open ? inRow(open.level).length : 0}
        pickedText={(n) => `${n} of ${SLOTS.length} in this row`}
        finalFocus={focusAfter}
      />
    </Fieldset>
  );
}

/** The number of spells in the stored table of a class: a map of spell levels, each a map of slots. */
const spellCount = (table: unknown) =>
  Object.values(mapOf(table)).reduce<number>((n, row) => n + Object.values(mapOf(row)).filter((spell) => spell !== undefined).length, 0);

/**
 * A line for each spells table that the subclass holds for a class other than its class (ORC-489): a change of the
 * class hides the table, and its spells stay in the subclass.
 */
function KeptSpells({ record, parent, choices }: { record: ItemRecord; parent: string; choices: BuilderChoices }) {
  const kept = Object.entries(CLASS_SPELLS)
    .filter(([key]) => key !== parent)
    .map(([key, { field }]) => ({ key, name: choices.classes.find((c) => c.key === key)?.name ?? title(key), count: spellCount(record[tag(field)]) }))
    .filter(({ count }) => count > 0);
  return kept.map(({ key, name, count }) => (
    <Help key={key}>
      This subclass also holds {count} {count === 1 ? "spell" : "spells"} for a {name}. They show when the class is {name}.
    </Help>
  ));
}

/**
 * The subclass's modifiers in form order (docs/design/homebrew-forms.md, "Subclass"). The Resources section is a common
 * entry between the level modifiers and the selections, so that it keeps its place in the form order.
 */
function subclassModifiers(
  edit: Edit,
  problems: Problem[],
  choices: BuilderChoices,
  parts: { resources: ReactNode; wildShape: ReactNode; costs: ReactNode },
): Modifier[] {
  return [
    choiceModifier(edit, "skill-options", "Skill Proficiency Choice", "Choose n skills from a list", skills(), { add: "Add a skill option" }),
    choiceModifier(edit, "skill-expertise-options", "Skill Expertise Choice", "Choose n skills for expertise", skills(), { add: "Add a skill option" }),
    {
      id: "level-modifiers",
      name: "Level modifiers",
      common: true,
      render: ({ name }) => <LevelModifiers edit={edit} problems={problems} choices={choices} legend={name} />,
    },
    { id: "resources", name: "Resources", common: true, render: () => parts.resources },
    ...(parts.wildShape ? [{ id: "wild-shape", name: WILD_SHAPE_LIMITS, common: true as const, render: () => parts.wildShape }] : []),
    {
      id: "level-selections",
      name: "Selections",
      example: "Options to pick at a level, such as Martial Maneuvers",
      paths: [["level-selections"]],
      render: ({ name, action }) => (
        <LevelSelections edit={edit} problems={problems} choices={choices} legend={name} action={action}>
          {parts.costs}
        </LevelSelections>
      ),
    },
  ];
}

function SubclassForm({ record, onChange, problems }: FormProps) {
  const edit = editor(record, onChange);
  const parent = untag(edit.get("class"));
  const homebrew = useHomebrew((state) => state.homebrew);
  const selections = useMemo(() => packSelections(homebrew), [homebrew]);
  const subclass = untag(edit.get("key")) || nameToKey(String(edit.get("name") ?? "")) || "subclass";
  // The class key of the resources and the costs: the parent class, or "class" before the user chooses one.
  const classKey = parent || "class";
  const suggestions = useWildShapeSuggestions(record);
  // The texts of the SRD class features, for the SRD resources of the class.
  const srdClass = srdClassText(parent);
  const ofClass = parent ? classResources(parent, homebrew, srdClass) : [];
  return (
    <WithChoices>
      {(choices) => {
        const className = choices.classes.find((c) => c.key === parent)?.name ?? "Class";
        // The Resource list of the Cost control: the resources of the subclass, then those of its class (ORC-478).
        const cost = { resources: costResources(record, classKey, subclass, ofClass, className), source: { classKey, subclass } };
        const costs = <SelectionCosts item={record} onChange={onChange} resources={cost.resources} selections={selections} />;
        const resources = (
          <ResourcesSection
            record={record}
            onChange={onChange}
            classKey={classKey}
            subclass={subclass}
            levelName={className}
            ofClass={ofClass}
            selections={selections}
          />
        );
        const wildShape = parent === DRUID && <WildShapeSection record={record} onChange={onChange} suggestions={suggestions} />;
        return (
          <FormColumn>
            <TextField edit={edit} problems={problems} field="name" label="Name" />
            <Field label="Class" errors={fieldErrors(problems, "class", "Class")}>
              <SelectField
                label="Class"
                value={edit.get("class")}
                options={choices.classes.map(({ key, name }) => [tag(key), name])}
                onSelect={(v) => edit.set(["class"], v)}
                placeholder="Choose a class"
              />
            </Field>
            <KeptSpells record={record} parent={parent} choices={choices} />
            {(parent === "fighter" || parent === "rogue") && (
              <SelectField
                label="Casts wizard spells"
                value={edit.get("spellcasting") !== undefined}
                options={YES_NO}
                onSelect={(yes) => edit.set(["spellcasting"], yes ? { [tag("level-factor")]: 3 } : undefined)}
              />
            )}
            {Object.hasOwn(CLASS_SPELLS, parent) && <SpellsTable key={parent} edit={edit} parent={parent} choices={choices} />}
            <Modifiers record={record} onChange={onChange} modifiers={subclassModifiers(edit, problems, choices, { resources, wildShape, costs })} />
            <Traits edit={edit} problems={problems} levelName={className} cost={cost} />
          </FormColumn>
        );
      }}
    </WithChoices>
  );
}

export const subclassBuilder: BuilderType = {
  ...packType("orcpub.dnd.e5/subclasses"),
  // The old builder's new subclass (db.cljs default-subclass).
  empty: { [tag("class")]: tag("barbarian"), [tag("traits")]: [], [tag("level-modifiers")]: [] },
  fields: ["name", "class", "level-modifiers", "level-selections", "traits"],
  Form: SubclassForm,
  toStore: (record) => withFormSources(withoutUnusedPickCosts(record)),
};
