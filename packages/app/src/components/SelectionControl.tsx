// The control of a builder selection (ORC-343, docs/design/character-builder.md "The control for each kind of
// selection"): option cards to 6 options, the ui Picker with tokens from 7 options with more than one pick, and a
// Choose button with the ui ListModal from 7 options with one pick. An option that the character cannot take is not
// available, with its reason ("A pick that the character cannot take"). A refusal of the engine shows in the status
// toast, through useMutation. A pick of a race, a subrace or a background that removes picks asks first (ORC-344, "A
// change that removes picks"), and so does the removal of an invocation that has picks of its own (ORC-594). A starting
// equipment pick asks first when it loses changes of its item from the Inventory, and has the mark "Removed" when the
// Inventory has none of its item (ORC-565, "The starting equipment").
import { Button, type ListItem, ListModal, Picker, Toggle, ToggleGroup, Token } from "@orc-alchemy/ui";
import { type ReactNode, type RefObject, useEffect, useId, useMemo, useRef, useState } from "react";
import type { BuilderOption, BuilderSelection } from "../engine/builder.ts";
import { asksBeforeClassPick, asksBeforeOptionGoes } from "../engine/class-choices.ts";
import { engine2014 } from "../engine/engine-2014.ts";
import { holdsPicks } from "../engine/picks-over-max.ts";
import { controlKind, hasSearch, picksMany, unavailableOptions } from "../engine/selection-control.ts";
import { pickKey } from "../items/removed-mark.ts";
import { isStartingSelection } from "../items/starting-picks.ts";
import { useCompactCards, useRemovedPicks, useSectionName, useStepFrame } from "./builder-context.tsx";
import { useChangeQuestion } from "./ChangeQuestion.tsx";
import { usePendingMutation } from "./use-mutation.ts";

/** The reason of each option of the selection that the character cannot take, by option key. */
export function useUnavailable(selection: BuilderSelection): Map<string, string> {
  const { sources } = useStepFrame();
  return useMemo(() => unavailableOptions(selection, sources), [selection, sources]);
}

// The text of the add button of a picker, by the kind of the selection.
const ADD_LABELS: [tag: string, label: string][] = [
  ["skill-profs", "Add a skill"],
  ["language-profs", "Add a language"],
  ["tool-profs", "Add a tool"],
  ["feats", "Add a feat"],
];

/**
 * The control of the selection, by the rule. The kind is the one of the first render: a selection keeps its control
 * when the number of its options changes while the step is open.
 */
export function SelectionControl({ selection }: { selection: BuilderSelection }) {
  const { options } = selection;
  const [kind] = useState(() => controlKind(selection));
  const unavailable = useUnavailable(selection);
  if (kind === "cards") return <OptionCards selection={selection} options={options} unavailable={unavailable} />;
  if (kind === "picker") return <PickerControl selection={selection} options={options} unavailable={unavailable} />;
  return <ChooseControl selection={selection} options={options} unavailable={unavailable} />;
}

type ControlProps = { selection: BuilderSelection; options: BuilderOption[]; unavailable: Map<string, string> };

// The top-level selections whose pick asks first when it removes picks: the race and the background. The subrace
// under a race asks too, and a choice of one pick of a class, such as the subclass (asksBeforeClassPick, ORC-350). The
// class itself asks in the class block. The background and the race have the list with a
// detail panel (MainPick.tsx), which picks with usePick too.
const ASKS_FIRST = ["race", "background"];

/** True when a pick in the selection asks first when it removes picks: a race, a subrace, a background or a choice of a class. */
function asksFirst(selection: BuilderSelection): boolean {
  const { actualPath, multiselect } = selection;
  if (asksBeforeClassPick(selection)) return true;
  if (multiselect) return false;
  if (actualPath.length === 1) return ASKS_FIRST.includes(actualPath[0]);
  return actualPath.length === 3 && actualPath[0] === "race" && actualPath[2] === "subrace";
}

/**
 * Selects the option, or deselects it from a selection that takes more than one pick. A pick of the race, a subrace or
 * the background asks first when it removes picks, and so does a change that takes away an option of a class with picks
 * of its own, such as Book of Ancient Secrets with its rituals (asksBeforeOptionGoes); `dialog` is the element of that
 * question, for the control to render.
 * `finalFocus` gets the focus when the question closes; without it, the focus goes back to where it was. A pick
 * happens after the next paint (usePendingMutation): until it shows, `pending` has the key of its option, so the
 * control shows that button as busy (docs/design/character-builder.md, "A pick that is on its way"). A pick that asks
 * first plans the change after the next paint too (ORC-376): the key is in `pending` until the question shows, or
 * until the pick shows when there is no question. With `defer: false`, a pick happens at once, for a control with no
 * busy look: the Select of Alignment.
 */
export function usePick(
  selection: BuilderSelection,
  { finalFocus, defer = true }: { finalFocus?: RefObject<HTMLElement | null>; defer?: boolean } = {},
): {
  select: (key: string) => void;
  deselect: (key: string) => void;
  replace: (key: string) => void;
  dialog: ReactNode;
  pending: ReadonlySet<string>;
} {
  const { pending, later, whileBusy } = usePendingMutation(defer);
  const [change, dialog] = useChangeQuestion();
  const { actualPath: path, multiselect, selected } = selection;
  const heading = useSectionName(selection);
  const { steps } = useStepFrame();
  /** A way to change the picks: removes the picks of `remove`, and then selects `add`, if there is one. `id` is the busy option. */
  type Way = (id: string, remove: string[], add: string | null) => void;
  const plain: Way = (id, remove, add) =>
    later(id, (entity, options) => {
      const { clearChoice, deselect, select } = engine2014();
      // The Remove button of a feat leaves the selection of one feat open.
      const removeOne = multiselect ? deselect : clearChoice;
      const less = remove.reduce((next, key) => removeOne(next, path, key, options), entity);
      return add === null ? less : select(less, path, add, options);
    });
  // change() plans the change, and then opens the question or makes the change, before its first wait.
  const asking: Way = (id, remove, add) =>
    add === null ? plain(id, remove, add) : whileBusy(id, () => void change({ kind: "pick", path, to: add }, finalFocus));
  const starting: Way = (id, remove, add) => whileBusy(id, () => void change({ kind: "starting-pick", path, remove, add, heading }, finalFocus));
  /** A change that takes away an option with picks of its own. */
  const removing: Way = (id, remove, add) =>
    whileBusy(id, () => void change(add === null ? { kind: "remove-pick", path, option: remove[0] } : { kind: "pick", path, to: add, remove }, finalFocus));
  const make: Way = (id, remove, add) => {
    if (isStartingSelection(selection)) starting(id, remove, add);
    else if (asksBeforeOptionGoes(selection) && remove.some((key) => holdsPicks(steps, [...path, key]))) removing(id, remove, add);
    else (asksFirst(selection) ? asking : plain)(id, remove, add);
  };
  return {
    select: (key) => make(key, [], key),
    deselect: (key) => make(key, [key], null),
    /**
     * The pick of a selection of one pick in the place of the old one. A multiselect with a max of 1 loses each old
     * pick first: an imported character can have more than one.
     */
    replace: (key) => make(key, multiselect ? selected : [], key),
    dialog,
    pending,
  };
}

/** The mark of a starting equipment pick whose items the Inventory does not have (ORC-565). */
const REMOVED = "Removed";

/** The reason of the add button and of the rows of a picker, and of the option cards, whose selection has its maximum (ORC-370, ORC-442). */
export const FULL_SELECTION = "Remove a choice first.";

/**
 * True when the selection has a maximum and its picks reach it. A pick that is on its way counts, so a fast second
 * click in the open list cannot go over the maximum.
 */
export const isFull = (selection: BuilderSelection, pending: ReadonlySet<string>) =>
  selection.max !== null && selection.selected.length + [...pending].filter((key) => !selection.selected.includes(key)).length >= selection.max;

/** True when the option is locked because its selection is full: it is not picked, and its pick is not on its way. */
const lockedByFull = (full: boolean, option: BuilderOption, pending: ReadonlySet<string>) => full && !option.selected && !pending.has(option.key);

/**
 * A selection's option cards: a pick selects the option, or deselects it from a multiselect. A card shows only the
 * name. A card that the character cannot take is disabled, with its name dimmed and the reason small below it. In a
 * selection with an option that has a prerequisite, each card keeps the place of the reason line, so a reason that
 * comes or goes does not move the page. A card of the starting equipment keeps that line too, for the mark "Removed".
 *
 * In a selection of one pick, such as "Ability Score Improvement or Feat", a click on another card changes the pick
 * (ORC-442). In a selection of more than one pick, the cards that are not picked are disabled when it has its maximum
 * (isFull), with the reason "Remove a choice first.", as the rows of the Picker are (ORC-370); a click on a picked card
 * still removes it.
 */
function OptionCards({ selection, options, unavailable }: ControlProps) {
  const id = useId();
  const { select, deselect, replace, dialog, pending } = usePick(selection);
  const many = picksMany(selection);
  const full = many && isFull(selection, pending);
  // Under a group heading, such as Starting equipment, the cards are as wide as their names (ORC-506).
  const compact = useCompactCards();
  const removed = useRemovedPicks();
  // A reason can come and go in this selection, so each card keeps its line: a prerequisite, the maximum, or the mark
  // of a removed item.
  const reasonLine = removed !== null || selection.options.some((option) => option.conditional) || (many && selection.max !== null);

  function pick(option: BuilderOption) {
    if (option.selected && !selection.multiselect) return;
    if (option.selected) deselect(option.key);
    else if (many) select(option.key);
    // A second click before the first pick shows would replace a pick that is already gone.
    else if (pending.size === 0) replace(option.key);
  }

  return (
    <>
      <ToggleGroup
        aria-label={selection.name}
        value={options.filter((option) => option.selected).map((option) => option.key)}
        multiple={selection.multiselect}
        className={compact ? "flex flex-wrap gap-2" : "grid grid-cols-2 gap-2 sm:grid-cols-3"}
      >
        {options.map((option, i) => {
          const reason = unavailable.get(option.key) ?? (lockedByFull(full, option, pending) ? FULL_SELECTION : undefined);
          const note = reason ?? (option.selected && removed?.has(pickKey(selection, option.key)) ? REMOVED : undefined);
          const reasonId = `${id}-${i}`;
          return (
            <Toggle
              key={option.key}
              value={option.key}
              disabled={reason !== undefined}
              aria-busy={pending.has(option.key) || undefined}
              aria-label={reasonLine ? option.name : undefined}
              aria-describedby={note !== undefined ? reasonId : undefined}
              onPressedChange={() => pick(option)}
              className={`flex flex-col items-start justify-start p-2 text-left ${compact ? "min-w-20 max-w-full" : "h-full w-full"}`}
            >
              <span>{option.name}</span>
              {reasonLine && (
                // The muted ink is hard to read on the Ink fill of a picked card, whose text is paper.
                <span
                  id={reasonId}
                  data-reason=""
                  className={`block min-h-4 font-sans text-[12.5px] leading-4 font-normal ${option.selected ? "" : "text-ink-muted"}`}
                >
                  {note}
                </span>
              )}
            </Toggle>
          );
        })}
      </ToggleGroup>
      {dialog}
    </>
  );
}

/**
 * The options as the rows of a ListModal, with the reason of each one that the character cannot take. The option of
 * `pending`, whose pick is on its way, is busy.
 */
const listItems = (options: BuilderOption[], unavailable: Map<string, string>, pending: ReadonlySet<string> = new Set()): ListItem<string>[] =>
  options.map((option) => {
    const reason = unavailable.get(option.key);
    return { value: option.key, label: option.name, ...(reason !== undefined && { unavailable: reason }), ...(pending.has(option.key) && { busy: true }) };
  });

const MARK_CLASSES = "font-sans text-[12.5px] leading-4 text-ink-muted";

/**
 * The ui Picker for a selection of 7 options or more and more than one pick: the add button that opens the list, right
 * under the heading, then the picks as tokens (ORC-371). The token line keeps the place of the lines that the most
 * picks take, about 3 tokens on a line, up to 3 lines, so the first picks do not move the page below. When the
 * selection has its maximum, the add button is disabled with the reason "Remove a choice first.", and in the list
 * each option is locked with the same reason, as in the "Add spells" popup (ORC-370). In the starting equipment, a line
 * below the tokens names the picks whose items the user removed; its place is always there, so it moves nothing.
 */
function PickerControl({ selection, options, unavailable }: ControlProps) {
  const box = useRef<HTMLDivElement>(null);
  const clicked = useRef<Element | null>(null);
  // The X that opened the question is gone when its pick is removed: then the add button gets the focus.
  const finalFocus = useMemo(
    () => ({
      get current() {
        return (clicked.current?.isConnected ? clicked.current : box.current?.querySelector(".ui-add-button")) as HTMLElement | null;
      },
    }),
    [],
  );
  // The dialog can give the focus back to the X before the pick goes: the focus is then nowhere.
  const picks = selection.selected.length;
  const lastPicks = useRef(picks);
  useEffect(() => {
    if (picks < lastPicks.current && clicked.current?.isConnected === false && document.activeElement === document.body) finalFocus.current?.focus();
    lastPicks.current = picks;
  }, [picks, finalFocus]);
  const { select, deselect, dialog, pending } = usePick(selection, { finalFocus });
  const name = useSectionName(selection);
  const label = ADD_LABELS.find(([tag]) => selection.tags.includes(tag))?.[1] ?? `Add: ${name}`;
  const reserve = Math.min(3, Math.max(1, Math.ceil((selection.max ?? 3) / 3)));
  const full = isFull(selection, pending);
  // At the maximum, each option that is not picked and not on its way is locked; a reason that the option has stays.
  const locked = full
    ? new Map(options.filter((option) => lockedByFull(full, option, pending)).map((option) => [option.key, unavailable.get(option.key) ?? FULL_SELECTION]))
    : unavailable;
  const removed = useRemovedPicks();
  const gone = options.filter((option) => option.selected && removed?.has(pickKey(selection, option.key))).map((option) => option.name);
  return (
    <div ref={box}>
      <Picker
        label={label}
        title={name}
        options={listItems(options, locked, pending)}
        value={selection.selected}
        onValueChange={(next) => {
          const added = next.find((key) => !selection.selected.includes(key));
          const dropped = selection.selected.find((key) => !next.includes(key));
          clicked.current = document.activeElement;
          if (added !== undefined) select(added);
          else if (dropped !== undefined) deselect(dropped);
        }}
        search={hasSearch(options.length)}
        reserve={reserve}
        addFirst
        blocked={full ? FULL_SELECTION : undefined}
      />
      {removed && <p className={`min-h-4 ${MARK_CLASSES}`}>{gone.length > 0 && `${REMOVED}: ${gone.join(", ")}`}</p>}
      {dialog}
    </div>
  );
}

/**
 * A selection of 7 options or more and one pick: a Choose button that opens the ui ListModal with the mark "Choose".
 * After the pick, the row shows the pick as a token and a Change button. The row has one height in both states, and
 * the button is the same element, so the focus comes back to it after the pick. The mark "Removed" of a starting
 * equipment pick is after the button, so it does not move the button.
 */
function ChooseControl({ selection, options, unavailable }: ControlProps) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  // The list closes on the pick, so the question gives the focus to the button after it.
  const { replace, dialog, pending } = usePick(selection, { finalFocus: button });
  const name = useSectionName(selection);
  const current = options.find((option) => option.selected);
  // A selection of one pick that has more than one, as an imported character can, shows each.
  const picked = options.filter((option) => option.selected);
  const removed = useRemovedPicks();
  const isRemoved = picked.some((option) => removed?.has(pickKey(selection, option.key)));
  const markId = useId();
  return (
    <div className="flex min-h-10 flex-wrap items-center gap-2">
      {picked.map((option) => (
        <Token key={option.key} label={option.name} />
      ))}
      {/* The list closes on the pick, so this button is busy until the pick shows. */}
      <Button
        ref={button}
        aria-busy={pending.size > 0 || undefined}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={current ? `Change ${name}` : `Choose ${name}`}
        aria-describedby={isRemoved ? markId : undefined}
        onClick={() => setOpen(true)}
      >
        {current ? "Change" : "Choose"}
      </Button>
      {isRemoved && (
        <span id={markId} className={MARK_CLASSES}>
          {REMOVED}
        </span>
      )}
      <ListModal
        open={open}
        onOpenChange={setOpen}
        title={name}
        items={listItems(
          options.filter((option) => !option.selected),
          unavailable,
        )}
        onPick={(key) => replace(key)}
        mark="Choose"
        search={hasSearch(options.length)}
        finalFocus={button}
      />
      {dialog}
    </div>
  );
}
