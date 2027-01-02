// The choice of a class with the text of each option where the player picks it (ORC-604, docs/design/level-up.md "Class
// choices" and "The text of an option"): the options in a ListPanel, the text of the current one beside them, and its
// Choose button. The texts come from compendium/option-text.ts. The page Class choices of the Level up popup has it, and
// the choice rows of the Class step (ORC-594).
import { Button, ListPanel, type ListPanelItem, type ListPanelPlace } from "@orc-alchemy/ui";
import { type ReactNode, type RefObject, useEffect, useId, useMemo, useRef } from "react";
import { EntryText } from "../compendium/EntryText.tsx";
import { PlainText } from "../compendium/entry-parts.tsx";
import { classOptionText, type FeatureText, type OptionText, srdClassText, subclassText, type TextSources } from "../compendium/option-text.ts";
import type { BuilderOption, BuilderSelection } from "../engine/builder.ts";
import { isSubclass } from "../engine/class-choices.ts";
import { SUBCLASS_TYPE } from "../engine/class-detail.ts";
import { hasSearch, picksMany } from "../engine/selection-control.ts";
import { useBuilderCharacter } from "../state/builder-character.tsx";
import { useHomebrew } from "../state/homebrew.ts";
import { SubclassDetail } from "./ClassDetail.tsx";
import { ChooseAction, optionItem } from "./MainPick.tsx";
import { OptionDetailView, useOptionPack } from "./OptionDetail.tsx";
import { FULL_SELECTION, isFull, SelectionControl, usePick, useUnavailable } from "./SelectionControl.tsx";

/**
 * The control of a choice of the class with the key: the list with the texts, or the control of the builder for a choice
 * whose options have no text.
 */
export function ClassChoiceControl({ selection, classKey }: PickProps) {
  return isSubclass(selection) ? <SubclassPick selection={selection} classKey={classKey} /> : <OptionPick selection={selection} classKey={classKey} />;
}

interface PickProps {
  selection: BuilderSelection;
  classKey: string;
}

/** Where the texts of the options of the class come from. */
function useTextSources(classKey: string): TextSources {
  const homebrew = useHomebrew((state) => state.content.homebrew);
  const custom = useBuilderCharacter((state) => state.custom);
  return useMemo(() => ({ homebrew, custom, srd: srdClassText(classKey) }), [homebrew, custom, classKey]);
}

/** The subclasses with the text of each one. */
function SubclassPick({ selection, classKey }: PickProps) {
  const packOf = useOptionPack(SUBCLASS_TYPE);
  return (
    <OptionTextPick
      selection={selection}
      noun="subclasses"
      packOf={packOf}
      detail={(option, place) => <SubclassTextDetail classKey={classKey} optionKey={option.key} name={option.name} place={place} />}
    />
  );
}

/** The detail of a subclass: its text, the table of its features, and each feature with its level and its full text. */
export function SubclassTextDetail({ classKey, optionKey, name, place }: { classKey: string; optionKey: string; name: string; place: ListPanelPlace }) {
  const text = subclassText(useTextSources(classKey), optionKey);
  return (
    <SubclassDetail classKey={classKey} optionKey={optionKey} name={name} place={place} text={text}>
      {text?.features.map((feature, i) => (
        <Feature key={i} feature={feature} />
      ))}
    </SubclassDetail>
  );
}

/** A feature of a subclass. Its name is a heading under the h4 of the name of the subclass. */
function Feature({ feature: { name, level, text } }: { feature: FeatureText }) {
  return (
    <section className="space-y-1 border-t border-rule pt-2.5">
      <h5 className="flex items-baseline gap-3 text-[18px] leading-tight font-semibold">
        <span className="min-w-0">{name}</span>
        {level !== undefined && <span className="ml-auto flex-none font-sans text-[12.5px] font-normal text-ink-muted">Level {level}</span>}
      </h5>
      {text && <TextView text={text} />}
    </section>
  );
}

/**
 * A choice of the class that is not the subclass, such as a Fighting Style. With no text for any option, it has the
 * control of the builder. `headingLevel` is the level of the name of the option over its text.
 */
export function OptionPick({ selection, classKey, headingLevel }: PickProps & { headingLevel?: 4 | 6 }) {
  const sources = useTextSources(classKey);
  const texts = useMemo(() => new Map(selection.options.map((option) => [option.key, classOptionText(sources, selection, option)])), [selection, sources]);
  if ([...texts.values()].every((text) => text === undefined)) return <SelectionControl selection={selection} />;
  return (
    <OptionTextPick
      selection={selection}
      noun="options"
      detail={(option, place) => {
        const text = texts.get(option.key);
        return (
          <OptionDetailView name={option.name} detail={null} place={place} headingLevel={headingLevel}>
            {text && <TextView text={text} />}
          </OptionDetailView>
        );
      }}
    />
  );
}

/** A text. Its small headings are under the heading of its feature, which is an h5 when `headingLevel` is not set. */
export const TextView = ({ text, headingLevel = 6 }: { text: OptionText; headingLevel?: 5 | 6 }) => (
  <div className="text-[16px]">{text.from === "srd" ? <EntryText blocks={text.blocks} headingLevel={headingLevel} /> : <PlainText text={text.text} />}</div>
);

interface OptionTextPickProps {
  selection: BuilderSelection;
  /** The word for the options, for the search field: "Search 24 subclasses". */
  noun: string;
  packOf?: (key: string) => string | undefined;
  detail: (option: BuilderOption, place: ListPanelPlace) => ReactNode;
  /** The reasons that come before those of the builder, by option key: a new level locks the pick that it replaces. */
  locked?: ReadonlyMap<string, string>;
}

/**
 * The options of the selection in a ListPanel, with their details. A selection of one pick changes its pick on Choose,
 * and asks first when that removes other picks (usePick). In a selection of more than one, a picked option has a Remove
 * button in the place of Choose, and the others are locked when it is full. A selection of one pick that has too many, as
 * an imported character can have, has the Remove buttons too.
 */
export function OptionTextPick({ selection, locked, ...list }: OptionTextPickProps) {
  const unavailable = useUnavailable(selection);
  const focus = useActionFocus(selection.selected);
  const { select, deselect, replace, dialog, pending } = usePick(selection, { finalFocus: focus.next });
  const { options } = selection;
  const many = picksMany(selection);
  const full = many && isFull(selection, pending);
  const reasonOf = ({ key, selected }: BuilderOption) =>
    selected ? undefined : (locked?.get(key) ?? unavailable.get(key) ?? (full && !pending.has(key) ? FULL_SELECTION : undefined));
  return (
    <>
      <OptionTextList
        {...list}
        label={selection.name}
        options={options}
        reasonOf={reasonOf}
        pending={pending}
        focus={focus}
        onChoose={many ? select : replace}
        onRemove={many || (selection.multiselect && selection.remaining < 0) ? deselect : undefined}
      />
      {dialog}
    </>
  );
}

/** Where the focus goes after a pick in an OptionTextList. */
interface ActionFocus {
  /** The place of the button of the current option, in the panel and in the modal of a narrow part. */
  actions: { current: Record<ListPanelPlace, HTMLSpanElement | null> };
  /** What takes the place of the button that made the change: the finalFocus of a question. */
  next: RefObject<HTMLElement | null>;
  /** Notes that the user asked for a change. When the picks change, the focus then goes to `next`. */
  ask: () => void;
}

/** The button that makes a pick or removes one goes away with it. The focus then goes to what takes its place. */
export function useActionFocus(picks: readonly string[]): ActionFocus {
  const actions = useRef<Record<ListPanelPlace, HTMLSpanElement | null>>({ panel: null, modal: null });
  const asked = useRef(false);
  const focus = useMemo(
    (): ActionFocus => ({
      actions,
      next: {
        get current(): HTMLElement | null {
          const { panel, modal } = actions.current;
          const action = modal ?? panel;
          return action?.querySelector<HTMLElement>("button:not(:disabled)") ?? action;
        },
      },
      ask: () => {
        asked.current = true;
      },
    }),
    [],
  );
  const key = picks.join();
  // biome-ignore lint/correctness/useExhaustiveDependencies: a change of the picks is the trigger.
  useEffect(() => {
    if (!asked.current) return;
    asked.current = false;
    focus.next.current?.focus();
  }, [key]);
  return focus;
}

interface OptionTextListProps extends Pick<OptionTextPickProps, "noun" | "packOf" | "detail"> {
  /** The name of the list. */
  label: string;
  /** The options that show; a picked one has `selected`. */
  options: BuilderOption[];
  /** Why the option cannot be picked, or undefined. */
  reasonOf: (option: BuilderOption) => string | undefined;
  /** The keys of the options whose change is on its way. */
  pending: ReadonlySet<string>;
  focus: ActionFocus;
  onChoose: (key: string) => void;
  /** With it, a picked option has a Remove button. Without it, it has the text "Chosen". */
  onRemove?: (key: string) => void;
}

/** The options in a ListPanel with their details, and the button of the current one. */
export function OptionTextList({ label, options, noun, packOf, detail, reasonOf, pending, focus, onChoose, onRemove }: OptionTextListProps) {
  const id = useId();
  const byKey = new Map(options.map((option) => [option.key, option]));
  const picked = options.filter((option) => option.selected).map((option) => option.key);
  const asking = (change: (key: string) => void) => (key: string) => {
    focus.ask();
    change(key);
  };
  const action = (item: ListPanelItem<string>, place: ListPanelPlace) => {
    const isPicked = picked.includes(item.value);
    return (
      <span
        ref={(element) => {
          focus.actions.current[place] = element;
        }}
        tabIndex={-1}
        className="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-3 outline-none"
      >
        {onRemove && isPicked ? (
          <Button icon="x" aria-busy={pending.has(item.value) || undefined} onClick={() => asking(onRemove)(item.value)}>
            Remove {item.label}
          </Button>
        ) : (
          <ChooseAction
            item={item}
            reasonId={`${id}-${place}`}
            pickedText={isPicked ? "Chosen" : null}
            onChoose={asking(onChoose)}
            busy={pending.has(item.value)}
          />
        )}
      </span>
    );
  };
  return (
    <ListPanel
      label={label}
      items={options.map((option) => optionItem(option, packOf?.(option.key), reasonOf(option)))}
      // A player who comes back to the page sees the pick, and the heading of the page keeps the focus.
      defaultCurrent={picked[0] ?? null}
      focusCurrent={false}
      showFirst
      picked={picked}
      search={hasSearch(options.length) ? { placeholder: `Search ${options.length} ${noun}` } : undefined}
      detail={(item, place) => {
        const option = byKey.get(item.value);
        return option && detail(option, place);
      }}
      action={action}
      emptyText=""
    />
  );
}
