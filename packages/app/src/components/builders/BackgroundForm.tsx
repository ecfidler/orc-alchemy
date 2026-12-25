// The background form of the homebrew builder, with the fields of the old
// app's background builder (views.cljs background-builder). Each value is
// stored as the old app's events stored it (events.cljs ::bg/...), so an
// .orcbrew export round-trips: :help the description, the skills and tools
// in :profs as {:skill {:stealth true}} (a removed pick removes the key, as
// the old second click), the "Any n" choices in :profs :tool-options
// {:artisans-tool n} and :profs :language-options {:choose n :options {:any
// true}}, the gold in :treasure :gp, the equipment in :equipment {:key 1},
// the "Any 1" equipment choices in :equipment-choices [{:name :options {:key
// 1}}] (a choice whose name is not in the list shows as a token with an X),
// and :traits a vector of :name, :type and :description maps. The controls
// are those of docs/design/homebrew-forms.md, "Background". The form has no
// "+ Add a modifier" button: its five groups always show.

import { tag, untag } from "@orc-alchemy/engine/2014/stored";
import { AddButton, FieldLabel, Fieldset, type ListItem, ListModal, NumberField, NumberToggle, Picker, Token, Tokens, XButton } from "@orc-alchemy/ui";
import type { ReactNode } from "react";
import type { Choice } from "../../engine/builder-choices.ts";
import { once } from "../../engine/catalogs.ts";
import { packType } from "../../engine/content.ts";
import { TOOL_CHOICES } from "../../engine/origin-detail.ts";
import { Traits } from "./feature-fields.tsx";
import {
  type BuilderType,
  Checks,
  type Edit,
  editor,
  FormColumn,
  type FormProps,
  getIn,
  NumberChoice,
  nameToKey,
  numberOrNull,
  type Path,
  RecordTextArea,
  Section,
  TextField,
} from "./fields.tsx";
import { artisansTools, equipmentGroups, miscTools, musicalInstruments, skills, vehicles } from "./form-lists.ts";
import { holdsValue, useAddList } from "./modifiers.tsx";
import { MapPicker, type PickerOptions, pickedText } from "./picker-fields.tsx";

const SKILL: Path = ["profs", "skill"];
const TOOL: Path = ["profs", "tool"];
const toolOption = (key: string): Path => ["profs", "tool-options", key];

/** Checkboxes of :profs :tool in one row, as the old checkboxes: a click stores true, and a second click removes the key. */
function ToolChecks({ edit, legend, items, action }: { edit: Edit; legend: string; items: Choice[]; action: ReactNode }) {
  return (
    <Checks
      legend={legend}
      look="block"
      action={action}
      items={items}
      checked={(key) => Boolean(edit.get(...TOOL, key))}
      onToggle={(key) => edit.set([...TOOL, key], edit.get(...TOOL, key) ? undefined : true)}
    />
  );
}

/**
 * One sub-selection of the tool proficiencies: an "Any …" token with the
 * number at :profs :tool-options option, or a block of tools in :profs
 * :tool with a picker or, for a short list, a checkbox row.
 */
type ToolSub = { id: string; name: string; example: string } & (
  | { kind: "any"; option: string }
  | { kind: "picker"; items: Choice[]; picker: PickerOptions }
  | { kind: "checks"; items: Choice[] }
);
type ToolBlockSub = Exclude<ToolSub, { kind: "any" }>;

/** The "Any …" token of a tool choice, with the words of the choice from TOOL_CHOICES, the one home of its keys (ORC-405). */
function anySub(id: string, option: keyof typeof TOOL_CHOICES): ToolSub {
  const [one, many] = TOOL_CHOICES[option];
  return { id, name: `Any ${one}`, example: `The player chooses 1 to 3 ${many}`, kind: "any", option };
}

// The sub-selections in their fixed order (docs/design/homebrew-forms.md, "Background"). The "Any …" tokens show first, on one line.
const toolSubs = once((): ToolSub[] => [
  anySub("any-artisan", "artisans-tool"),
  {
    id: "artisan",
    name: "Artisan's tools",
    example: "Smith's tools, brewer's supplies …",
    kind: "picker",
    items: artisansTools(),
    picker: { add: "Add an artisan's tool" },
  },
  anySub("any-instrument", "musical-instrument"),
  anySub("any-gaming", "gaming-set"),
  { id: "vehicles", name: "Vehicles", example: "Land vehicles, water vehicles", kind: "checks", items: vehicles() },
  { id: "other", name: "Other tools", example: "Thieves' tools, herbalism kit, navigator's tools …", kind: "checks", items: miscTools() },
]);

/** Whether the record holds a value of the sub-selection: a number that is not zero, or a tool of the block that holds a value. */
const subHolds = (edit: Edit, sub: ToolSub) =>
  sub.kind === "any" ? holdsValue(edit.get(...toolOption(sub.option))) : sub.items.some((item) => holdsValue(edit.get(...TOOL, item.key)));

/**
 * What a removed sub-selection writes: what the old second click on each of
 * its picks wrote, so that the key goes. A block changes only its own keys
 * of :profs :tool, which three blocks share.
 */
const subClear = (edit: Edit, sub: ToolSub): [Path, unknown][] =>
  sub.kind === "any"
    ? [[toolOption(sub.option), undefined]]
    : sub.items.filter((item) => Boolean(edit.get(...TOOL, item.key))).map((item): [Path, unknown] => [[...TOOL, item.key], undefined]);

/**
 * The tool proficiencies: the sub-selections that hold a value or that the
 * user added in this visit, then "+ Add a tool proficiency" while one is
 * left to add. The "Any …" tokens are on one line first, then the blocks,
 * each in the fixed order. The list closes on a click, as the modifier list
 * does.
 */
function ToolProficiencies({ edit }: { edit: Edit }) {
  const list = useAddList(() =>
    toolSubs()
      .filter((sub) => subHolds(edit, sub))
      .map((sub) => sub.id),
  );
  const shown = toolSubs().filter((sub) => list.added.has(sub.id) || subHolds(edit, sub));
  const hidden = toolSubs().filter((sub) => !shown.includes(sub));
  const add = (id: string) => {
    const sub = toolSubs().find((s) => s.id === id)!;
    list.show(id);
    // An "Any …" token stores 1 at once, as the old "Any 1" box: a toggle in a token has no None.
    if (sub.kind === "any" && !subHolds(edit, sub)) edit.set(toolOption(sub.option), 1);
  };
  const remove = (sub: ToolSub) => {
    edit.setAll(subClear(edit, sub));
    list.hide(sub.id);
    // A token's X gives the focus on in its line (Tokens). A block's X has gone, so the focus goes to the add button.
    if (sub.kind !== "any") list.focusAfterRender(() => list.addButton.current);
  };
  const flash = (id: string) => list.flashClass(id) ?? "";
  return (
    <Section legend="Tool proficiencies">
      <div className="grid gap-[10px]">
        <Tokens>
          {shown.map(
            (sub) =>
              sub.kind === "any" && (
                <span key={sub.id} ref={list.part(sub.id)} data-sub={sub.id} className={`inline-flex ${flash(sub.id)}`}>
                  <Token label={sub.name} onRemove={() => remove(sub)}>
                    <NumberToggle
                      size="small"
                      aria-label={`${sub.name}: number`}
                      values={[1, 2, 3]}
                      value={numberOrNull(edit.get(...toolOption(sub.option)))}
                      onValueChange={(n) => edit.set(toolOption(sub.option), n)}
                    />
                  </Token>
                </span>
              ),
          )}
        </Tokens>
        {shown.map(
          (sub) =>
            sub.kind !== "any" && (
              <div key={sub.id} ref={list.part(sub.id)} data-sub={sub.id} className={flash(sub.id)}>
                <ToolBlock edit={edit} sub={sub} onRemove={() => remove(sub)} />
              </div>
            ),
        )}
        {hidden.length > 0 && (
          <AddButton ref={list.addButton} label="Add a tool proficiency" remaining={hidden.length} aria-haspopup="dialog" onClick={list.openList} />
        )}
      </div>
      <ListModal title="Add a tool proficiency" items={hidden.map((sub) => ({ value: sub.id, label: sub.name, example: sub.example }))} {...list.modal(add)} />
    </Section>
  );
}

/** A block of tools in :profs :tool: a label and an X, then a picker or a checkbox row. */
function ToolBlock({ edit, sub, onRemove }: { edit: Edit; sub: ToolBlockSub; onRemove: () => void }) {
  const x = <XButton size="small" aria-label={`Remove ${sub.name}`} onClick={onRemove} />;
  if (sub.kind === "checks") return <ToolChecks edit={edit} legend={sub.name} items={sub.items} action={x} />;
  return (
    <Fieldset legend={sub.name} look="block" action={x}>
      <MapPicker edit={edit} path={TOOL} items={sub.items} picker={sub.picker} removeKey />
    </Fieldset>
  );
}

const equipmentChoices = once(() => [
  { name: "Artisan's Tools", label: "Any 1 artisan's tool", items: artisansTools() },
  { name: "Musical Instruments", label: "Any 1 musical instrument", items: musicalInstruments() },
]);
/** Where an equipment option is stored: an entry of :equipment-choices by its name, or a key of :equipment. */
type EquipmentStore = "choice" | "item";
/** The picker value of an equipment option, such as "item:amulet". */
const equipmentValue = (store: EquipmentStore, key: string) => `${store}:${key}`;
/** The store and the key of a picker value. A store has no colon, so the first colon ends it. */
function parseEquipment(value: string): { store: EquipmentStore; key: string } {
  const at = value.indexOf(":");
  return { store: value.slice(0, at) as EquipmentStore, key: value.slice(at + 1) };
}

const PLAYERS_CHOICE = "Player's choice";
/** The options of the picker: the player's choices, then the items by group. */
const choiceOptions = once((): ListItem<string>[] =>
  equipmentChoices().map((c) => ({ value: equipmentValue("choice", c.name), label: c.label, group: PLAYERS_CHOICE })),
);
const itemOptions = once((): ListItem<string>[] =>
  equipmentGroups().flatMap(([group, items]) => items.map((item) => ({ value: equipmentValue("item", item.key), label: item.name, group }))),
);

/**
 * The starting equipment as one picker over two stores, each written as
 * its old checkbox wrote it. An item stores 1 in :equipment, and its
 * removal removes the key. A player's choice adds {:name :options {:key 1}}
 * at the end of :equipment-choices, and its removal takes out each entry
 * with its name. An entry of :equipment-choices whose name is not in the
 * list, such as "Holy Symbol" in a copy of the SRD Acolyte, shows as a token
 * "Choice: Holy Symbol" after the two player's choices. Entries with the same name are one token, because
 * the engine keys a choice by its name. Its X takes out each entry with
 * its name, and no row of the list adds it again. A key
 * of :equipment that is no option keeps its value.
 */
function EquipmentPicker({ edit }: { edit: Edit }) {
  const choices = edit.rows("equipment-choices");
  const holds = (value: string) => {
    const { store, key } = parseEquipment(value);
    return store === "choice" ? choices.some((c) => c[tag("name")] === key) : Boolean(edit.get("equipment", key));
  };
  const otherChoices = [...new Set(choices.map((c) => c[tag("name")]))]
    .filter((name): name is string => typeof name === "string" && name !== "" && !equipmentChoices().some((c) => c.name === name))
    .map((name) => ({ value: equipmentValue("choice", name), label: `Choice: ${name}`, group: PLAYERS_CHOICE }));
  // The other choices go after the known ones, so the rows and the tokens of the group stay together.
  const options = [...choiceOptions(), ...otherChoices, ...itemOptions()];
  const picked = options.map((o) => o.value).filter(holds);
  return (
    <Picker
      label="Add equipment"
      options={options}
      value={picked}
      search
      pickedText={pickedText}
      onValueChange={(next) => {
        const added = next.filter((v) => !picked.includes(v)).map(parseEquipment);
        const removed = picked.filter((v) => !next.includes(v)).map(parseEquipment);
        const changes: [Path, unknown][] = [
          ...added.filter((v) => v.store === "item").map(({ key }): [Path, unknown] => [["equipment", key], 1]),
          ...removed.filter((v) => v.store === "item").map(({ key }): [Path, unknown] => [["equipment", key], undefined]),
        ];
        const removedChoices = removed.filter((v) => v.store === "choice").map((v) => v.key);
        const addedChoices = equipmentChoices().filter((c) => added.some((v) => v.store === "choice" && v.key === c.name));
        if (removedChoices.length > 0 || addedChoices.length > 0)
          changes.push([
            ["equipment-choices"],
            [
              ...choices.filter((c) => !removedChoices.includes(c[tag("name")] as string)),
              ...addedChoices.map((c) => ({ [tag("name")]: c.name, [tag("options")]: Object.fromEntries(c.items.map((item) => [tag(item.key), 1])) })),
            ],
          ]);
        edit.setAll(changes);
      }}
    />
  );
}

function BackgroundForm({ record, onChange, problems }: FormProps) {
  const edit = editor(record, onChange);
  const name = String(edit.get("name") ?? "");
  const key = untag(edit.get("key"));
  const gold = edit.get("treasure", "gp");
  return (
    <FormColumn>
      <TextField edit={edit} problems={problems} field="name" label="Name" />
      {key !== "" && name !== "" && key !== nameToKey(name) && (
        <p role="note" className="text-warning">
          The key of this background is {key}. The key of its name is {nameToKey(name)}. A character always gets a background by the key of its name, not by the
          stored key. Thus a character that has the key {key} does not find this background. To make the keys the same, change the name, or make a new
          background with this name.
        </p>
      )}
      <RecordTextArea edit={edit} field="help" label="Description" />
      <Section legend="Skill proficiencies">
        <MapPicker edit={edit} path={SKILL} items={skills()} picker={{ add: "Add a skill" }} removeKey />
      </Section>
      {/* A number stores {:choose n :options {:any true}}, as the old "Any n" box, and None removes :language-options, as the old second click. */}
      <NumberChoice
        edit={edit}
        legend="Languages"
        path={["profs", "language-options"]}
        values={[1, 2, 3]}
        line="Languages of the player's choice"
        read={(stored) => getIn(stored, ["choose"])}
        write={(n) => ({ [tag("choose")]: n, [tag("options")]: { [tag("any")]: true } })}
      />
      <ToolProficiencies edit={edit} />
      <Section legend="Starting equipment">
        <div className="grid gap-[10px]">
          <FieldLabel label="Gold" className="justify-self-start">
            <NumberField value={numberOrNull(gold)} onValueChange={(n) => edit.set(["treasure", "gp"], n ?? undefined)} />
          </FieldLabel>
          <EquipmentPicker edit={edit} />
        </div>
      </Section>
      <Traits edit={edit} />
    </FormColumn>
  );
}

export const backgroundBuilder: BuilderType = {
  ...packType("orcpub.dnd.e5/backgrounds"),
  // The old builder's new background (db.cljs default-background).
  empty: { [tag("traits")]: [] },
  fields: ["name"],
  Form: BackgroundForm,
};
