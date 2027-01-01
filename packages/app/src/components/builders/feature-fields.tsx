// The feature list of the homebrew forms, and the type and uses controls of one feature, with the Cost control in
// the class form and the subclass form (ORC-478).

import { tag, untag } from "@orc-alchemy/engine/2014/stored";
import { FieldLabel, Fieldset, TextArea, TextInput, useConfirm } from "@orc-alchemy/ui";
import { useId, useRef } from "react";
import { createPortal } from "react-dom";
import { AMOUNT_FIELD, COST_KEY } from "../../resources/pack-keys.ts";
import { movedText, useAnnounce } from "../status-line.ts";
import { type CostContext, CostControl, FeaturePreview } from "./CostControl.tsx";
import { withFeatureCost } from "./cost-form.ts";
import {
  AddButton,
  Card,
  type Edit,
  fieldErrors,
  type ItemRecord,
  numbers,
  type Options,
  type Path,
  type Problem,
  range,
  SelectField,
  TRAIT_TYPES,
  useAfterRender,
} from "./fields.tsx";
import { copyItem, moveItem, useListKeys } from "./list-order.ts";
import { costLines, formItemContext } from "./resource-suggestion-form.ts";
import { type SheetLine, SheetLineText } from "./SheetLine.tsx";
import { SuggestionLines } from "./SuggestionLines.tsx";
import { type OptionSuggestion, suggestItemResources } from "./suggested-resources.ts";
import { UsesControl } from "./UsesControl.tsx";

/**
 * Whether a feature has content, so that its X asks first
 * (docs/design/homebrew-forms.md, "Features"): a name, text, uses, a cost, or a
 * type other than Other. A type of "" is Other, as the monster form has it.
 */
export function featureHasContent(trait: ItemRecord): boolean {
  const text = (key: string) => String(trait[tag(key)] ?? "").trim() !== "";
  const type = untag(trait[tag("type")]);
  return text("name") || text("description") || trait[tag("frequency")] !== undefined || trait[COST_KEY] !== undefined || (type !== "" && type !== "other");
}

/** The question of the confirm dialog that deletes a feature. */
export const deleteFeatureQuestion = (trait: ItemRecord) => {
  const name = String(trait[tag("name")] ?? "").trim();
  return `Delete ${name === "" ? "this feature" : `\u201c${name}\u201d`}?`;
};

/** The type options, the section title and the add button text of a feature list. */
export interface FeatureList {
  /** The type select's options. A type of "" stores no type. */
  types: Options;
  legend: string;
  add: string;
  /** The line under the description of a feature that says what the sheet gets from it, or undefined for a feature with no line and no space for one. */
  sheetLine?: (feature: ItemRecord) => SheetLine | undefined;
}

/** The feature list of the race, subrace, background, class, subclass and feat forms (docs/design/homebrew-forms.md, "Features"). */
export const FEATURE_LIST: FeatureList = { types: TRAIT_TYPES, legend: "Features", add: "Add a feature" };

/**
 * The Type select of the feature at path: of a feature in a list, or of an
 * item that is its own feature on the sheet, such as a feat (path []). name
 * names the feature, such as "Feature 2". A type of "" stores no type.
 */
export function FeatureType({ edit, path, name, types = TRAIT_TYPES }: { edit: Edit; path: Path; name: string; types?: Options }) {
  // The monster's list (MonsterForm.tsx) has Other as "", which stores no type.
  return (
    <SelectField
      label="Type"
      name={`${name} type`}
      value={edit.get(...path, "type") ?? ""}
      options={types}
      onSelect={(v) => edit.set([...path, "type"], v === "" ? undefined : v)}
    />
  );
}

/**
 * The uses control and the preview of the feature at path, which write its
 * :frequency and its app amount, :orc-alchemy.content/amount (ORC-477). No
 * uses removes the keys. Under the toggles are the lines of
 * suggested uses and a suggested type that its :description gives
 * (SuggestionLines). name and levelName are as for UsesControl. types is
 * the list of the feature's type select, as FeatureType has it. With cost,
 * in the class form and the subclass form, the Cost control comes after
 * Uses and the preview after it (CostControl.tsx; ORC-478). costSuggestion is
 * the cost that its text gives, for the line below the Cost control (ORC-480).
 */
export function FeatureUses({
  edit,
  path,
  name,
  levelName,
  types = TRAIT_TYPES,
  cost,
  costSuggestion,
}: {
  edit: Edit;
  path: Path;
  name: string;
  levelName: string | null;
  types?: Options;
  cost?: CostContext;
  costSuggestion?: OptionSuggestion;
}) {
  const feature = edit.map(...path);
  // The app amount (ORC-477) goes with the frequency, in one change: suggested uses by level have a table.
  const setUses = (frequency: ItemRecord | undefined, amount?: ItemRecord) =>
    edit.setAll([
      [[...path, "frequency"], frequency],
      [[...path, AMOUNT_FIELD], amount],
    ]);
  return (
    <>
      <UsesControl name={name} feature={feature} onChange={setUses} levelName={levelName} preview={!cost}>
        <SuggestionLines
          name={name}
          feature={feature}
          types={types}
          resources={cost !== undefined}
          onUses={({ frequency, amount }) => setUses(frequency, amount)}
          onType={(type) => edit.set([...path, "type"], type)}
        />
      </UsesControl>
      {cost && (
        <>
          <CostControl
            name={name}
            trait={feature}
            resources={cost.resources}
            onChange={(value) => edit.set(path, withFeatureCost(feature, value))}
            suggestion={costSuggestion}
          />
          <FeaturePreview name={name} trait={feature} levelName={levelName} cost={cost} />
        </>
      )}
    </>
  );
}

/**
 * The features, each with a name, a type, a description and its uses with a
 * preview (UsesControl). levelName is the class of a class or subclass form:
 * each feature then has the level it is unlocked at, and a level amount
 * counts that class's level. In other forms it is null, and a level amount
 * counts the character level. list gives the type options, the title and
 * the add button, such as the monster's. The X of a feature with content
 * asks first; an empty feature goes at once. cost gives each feature the
 * Cost control, in the class form and the subclass form (ORC-478), with the
 * line of the cost that the text of a feature gives (ORC-480). Each card
 * has Move up, Move down and Duplicate before its X (ORC-511): the order of
 * the cards is the order of the record.
 */
export function Traits({
  edit,
  problems = [],
  levelName = null,
  list = FEATURE_LIST,
  cost,
}: {
  edit: Edit;
  problems?: Problem[];
  levelName?: string | null;
  list?: FeatureList;
  cost?: CostContext;
}) {
  const [confirm, confirmDialog] = useConfirm();
  const traits = edit.rows("traits");
  // The costs that the texts give, of a resource that the Cost control lists already (ORC-480).
  const costSuggestions = cost ? costLines(suggestItemResources(edit.map(), formItemContext(cost.source.classKey, cost.resources)), cost.resources) : undefined;
  // Where the focus goes after the next render (ORC-489): to the name of a new feature, or, after a delete, to the X of
  // the feature in its place, of the one before it, or to the add button. Without it, the focus stays on the add
  // button under the new card, or falls to the body.
  const cards = useRef<HTMLDivElement>(null);
  const afterRender = useAfterRender();
  // After a move, the focus stays on the same arrow of the card, or goes to its other arrow when the move disabled it,
  // as in MoveList (ORC-511).
  const focusCard = (kind: "name" | "x" | "up" | "down", at: number) =>
    afterRender(() => {
      const all = cards.current?.querySelectorAll<HTMLElement>(":scope > [data-feature]") ?? [];
      const card = all[Math.min(at, all.length - 1)];
      const action = (way: string) => card?.querySelector<HTMLButtonElement>(`[data-card-action="${way}"]`);
      const arrow = kind === "up" || kind === "down" ? action(kind) : null;
      const to =
        kind === "up" || kind === "down"
          ? arrow && !arrow.disabled
            ? arrow
            : action(kind === "up" ? "down" : "up")
          : (card?.querySelector<HTMLElement>(kind === "name" ? "input" : ".ui-x-button") ?? cards.current?.querySelector<HTMLElement>(":scope > .ui-button"));
      to?.focus();
    });
  // A key for each card that goes with its feature when it moves, so the state of the card goes with it too
  // (ORC-511). The keys are not in the record. A record from outside with a different length gets new keys.
  const keys = useListKeys(traits.length);
  const id = useId();
  // The status line, which a screen reader reads: the place of a feature after a move, as the Organize mode says it.
  const status = useAnnounce();
  const remove = async (i: number) => {
    const trait = traits[i];
    if (featureHasContent(trait) && !(await confirm(deleteFeatureQuestion(trait), "Delete feature", undefined, { actionIcon: "trash" }))) return;
    focusCard("x", i);
    keys.change((ids) => ids.filter((_, j) => j !== i));
    edit.set(
      ["traits"],
      traits.filter((_, j) => j !== i),
    );
  };
  const add = () => {
    focusCard("name", traits.length);
    keys.change((ids, next) => [...ids, next()]);
    edit.set(["traits"], [...traits, {}]);
  };
  const move = (from: number, way: "up" | "down") => {
    const to = way === "up" ? from - 1 : from + 1;
    if (to < 0 || to >= traits.length) return;
    focusCard(way, to);
    keys.change((ids) => moveItem(ids, from, to));
    const name = String(traits[from][tag("name")] ?? "").trim();
    status.say(movedText(name === "" ? "The feature" : name, { from, to, by: "arrow" }, traits.length));
    edit.set(["traits"], moveItem(traits, from, to));
  };
  const duplicate = (i: number) => {
    focusCard("name", i + 1);
    keys.change((ids, next) => [...ids.slice(0, i + 1), next(), ...ids.slice(i + 1)]);
    status.clear();
    edit.set(["traits"], copyItem(traits, i));
  };
  return (
    <Fieldset legend={list.legend} look="section" errors={fieldErrors(problems, "traits", list.legend)}>
      {confirmDialog}
      {/* In the body: a live region in the form would keep the parts of the form around it out of the aria-hidden of
          an open dialog (Base UI keeps each live region readable). */}
      {createPortal(
        <p aria-live="polite" data-feature-status="" className="sr-only">
          {status.said}
        </p>,
        document.body,
      )}
      <div ref={cards}>
        {traits.map((trait, i) => {
          const n = i + 1;
          const sheetLine = list.sheetLine?.(trait);
          const lineId = `${id}-line-${keys.ids[i]}`;
          return (
            <Card
              key={keys.ids[i]}
              actions={{
                name: `feature ${n}`,
                first: i === 0,
                last: i === traits.length - 1,
                onMove: (way) => move(i, way),
                onDuplicate: () => duplicate(i),
                onDelete: () => void remove(i),
              }}
              top={
                <>
                  <FieldLabel label="Name" className="min-w-[12rem] max-w-[26rem] flex-1">
                    <TextInput
                      aria-label={`Feature ${n} name`}
                      value={String(trait[tag("name")] ?? "")}
                      onValueChange={(text) => edit.set(["traits", i, "name"], text)}
                    />
                  </FieldLabel>
                  <FeatureType edit={edit} path={["traits", i]} name={`Feature ${n}`} types={list.types} />
                  {levelName !== null && (
                    <SelectField
                      label="Level"
                      name={`Feature ${n} level`}
                      value={trait[tag("level")]}
                      options={numbers(range(1, 21))}
                      onSelect={(v) => edit.set(["traits", i, "level"], v)}
                      placeholder="Pick a level"
                    />
                  )}
                </>
              }
            >
              <FieldLabel label="Description">
                <TextArea
                  aria-label={`Feature ${n} description`}
                  aria-describedby={sheetLine?.text === undefined ? undefined : lineId}
                  value={String(trait[tag("description")] ?? "")}
                  onValueChange={(text) => edit.set(["traits", i, "description"], text)}
                  rows={3}
                />
              </FieldLabel>
              {sheetLine && <SheetLineText id={lineId} line={sheetLine} />}
              <FeatureUses
                edit={edit}
                path={["traits", i]}
                name={`Feature ${n}`}
                levelName={levelName}
                types={list.types}
                cost={cost}
                costSuggestion={costSuggestions?.get(i)}
              />
            </Card>
          );
        })}
        <AddButton onClick={add}>{list.add}</AddButton>
      </div>
    </Fieldset>
  );
}
