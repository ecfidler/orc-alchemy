// The choice of a class with the text of each option where the player picks it (ORC-604, docs/design/level-up.md "Class
// choices" and "The text of an option"): the options in a ListPanel, the text of the current one beside them, and its
// Choose button. The texts come from compendium/option-text.ts. The page Class choices of the Level up popup has it, and
// the builder can show it too (ORC-594).
import { Button, ListPanel, type ListPanelItem, type ListPanelPlace } from "@orc-alchemy/ui";
import { type ReactNode, useEffect, useId, useMemo, useRef } from "react";
import { EntryText } from "../compendium/EntryText.tsx";
import { PlainText, useLoaded } from "../compendium/entry-parts.tsx";
import { classOptionText, type FeatureText, loadClassText, type OptionText, subclassText, type TextSources } from "../compendium/option-text.ts";
import type { BuilderOption, BuilderSelection } from "../engine/builder.ts";
import { isSubclass } from "../engine/class-choices.ts";
import { SUBCLASS_TYPE } from "../engine/class-detail.ts";
import { hasSearch, picksMany, shownOptions } from "../engine/selection-control.ts";
import { useBuilderCharacter } from "../state/builder-character.tsx";
import { useHomebrew } from "../state/homebrew.ts";
import { SubclassControl } from "./ClassChoices.tsx";
import { SubclassDetail } from "./ClassDetail.tsx";
import { ChooseAction, optionItem } from "./MainPick.tsx";
import { OptionDetailView, useOptionPack } from "./OptionDetail.tsx";
import { FULL_SELECTION, isFull, SelectionControl, usePick, useUnavailable } from "./SelectionControl.tsx";

/**
 * The control of a choice of the class with the key: the list with the texts, or the control of the builder for a choice
 * whose options have no text, and when the text file cannot load. Nothing while the file loads.
 */
export function ClassChoiceControl({ selection, classKey }: { selection: BuilderSelection; classKey: string }) {
  const homebrew = useHomebrew((state) => state.content.homebrew);
  const custom = useBuilderCharacter((state) => state.custom);
  const { value: srd, failed } = useLoaded(`classes/${classKey}`, () => loadClassText(classKey));
  const sources = useMemo(() => (srd === undefined ? undefined : { homebrew, custom, srd }), [homebrew, custom, srd]);
  const subclass = isSubclass(selection);
  if (failed) return subclass ? <SubclassControl selection={selection} classKey={classKey} /> : <SelectionControl selection={selection} />;
  if (sources === undefined) return null;
  return subclass ? <SubclassPick selection={selection} classKey={classKey} sources={sources} /> : <OtherPick selection={selection} sources={sources} />;
}

interface PickProps {
  selection: BuilderSelection;
  sources: TextSources;
}

/** The subclass: its text, the table of its features, and each feature with its level and its full text. */
function SubclassPick({ selection, classKey, sources }: PickProps & { classKey: string }) {
  const packOf = useOptionPack(SUBCLASS_TYPE);
  return (
    <OptionTextPick
      selection={selection}
      noun="subclasses"
      packOf={packOf}
      detail={(option, place) => {
        const text = subclassText(sources, option.key);
        return (
          <SubclassDetail classKey={classKey} optionKey={option.key} name={option.name} place={place} text={text}>
            {text?.features.map((feature, i) => (
              <Feature key={i} feature={feature} />
            ))}
          </SubclassDetail>
        );
      }}
    />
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

/** Another choice, such as a Fighting Style. With no text for any option, it has the control of the builder. */
function OtherPick({ selection, sources }: PickProps) {
  const texts = useMemo(
    () => new Map(shownOptions(selection).map((option) => [option.key, classOptionText(sources, selection, option)])),
    [selection, sources],
  );
  if ([...texts.values()].every((text) => text === undefined)) return <SelectionControl selection={selection} />;
  return (
    <OptionTextPick
      selection={selection}
      noun="options"
      detail={(option, place) => {
        const text = texts.get(option.key);
        return (
          <OptionDetailView name={option.name} detail={null} place={place}>
            {text && <TextView text={text} />}
          </OptionDetailView>
        );
      }}
    />
  );
}

/** A text. The text of an option has no small headings, and the text of a feature is under its h5. */
const TextView = ({ text }: { text: OptionText }) => (
  <div className="text-[16px]">{text.from === "srd" ? <EntryText blocks={text.blocks} headingLevel={6} /> : <PlainText text={text.text} />}</div>
);

interface OptionTextPickProps {
  selection: BuilderSelection;
  /** The word for the options, for the search field: "Search 24 subclasses". */
  noun: string;
  packOf?: (key: string) => string | undefined;
  detail: (option: BuilderOption, place: ListPanelPlace) => ReactNode;
}

/**
 * The options of the selection in a ListPanel, with their details. A selection of one pick changes its pick on Choose,
 * and asks first when that removes other picks (usePick). In a selection of more than one, a picked option has a Remove
 * button in the place of Choose, and the others are locked when it is full.
 */
function OptionTextPick({ selection, noun, packOf, detail }: OptionTextPickProps) {
  const id = useId();
  const unavailable = useUnavailable(selection);
  const options = shownOptions(selection);
  const byKey = new Map(options.map((option) => [option.key, option]));

  // The button that made a pick or removed one goes away with it. The focus then goes to what takes its place.
  const actions = useRef<Record<ListPanelPlace, HTMLSpanElement | null>>({ panel: null, modal: null });
  const nextFocus = useMemo(
    () => ({
      get current(): HTMLElement | null {
        const { panel, modal } = actions.current;
        const action = modal ?? panel;
        return action?.querySelector<HTMLElement>("button:not(:disabled)") ?? action;
      },
    }),
    [],
  );
  const { select, deselect, replace, dialog, pending } = usePick(selection, { finalFocus: nextFocus });
  const asked = useRef(false);
  const picks = selection.selected.join();
  // biome-ignore lint/correctness/useExhaustiveDependencies: a change of the picks is the trigger.
  useEffect(() => {
    if (!asked.current) return;
    asked.current = false;
    nextFocus.current?.focus();
  }, [picks]);
  const asking = (change: (key: string) => void) => (key: string) => {
    asked.current = true;
    change(key);
  };

  const many = picksMany(selection);
  const full = many && isFull(selection, pending);
  const items = options.map((option) => {
    const locked = full && !option.selected && !pending.has(option.key);
    const reason = option.selected ? undefined : (unavailable.get(option.key) ?? (locked ? FULL_SELECTION : undefined));
    return optionItem(option, packOf?.(option.key), reason);
  });
  const action = (item: ListPanelItem<string>, place: ListPanelPlace) => {
    const picked = byKey.get(item.value)?.selected ?? false;
    return (
      <span
        ref={(element) => {
          actions.current[place] = element;
        }}
        tabIndex={-1}
        className="flex w-full flex-wrap items-center justify-end gap-3 outline-none"
      >
        {many && picked ? (
          <Button icon="x" aria-busy={pending.has(item.value) || undefined} onClick={() => asking(deselect)(item.value)}>
            Remove {item.label}
          </Button>
        ) : (
          <ChooseAction
            item={item}
            reasonId={`${id}-${place}`}
            pickedText={picked ? "Chosen" : null}
            onChoose={asking(many ? select : replace)}
            busy={pending.has(item.value)}
          />
        )}
      </span>
    );
  };

  return (
    <>
      <ListPanel
        label={selection.name}
        items={items}
        // A player who comes back to the page sees the pick, and the heading of the page keeps the focus.
        defaultCurrent={selection.selected[0] ?? null}
        focusCurrent={false}
        showFirst
        picked={selection.selected}
        search={hasSearch(options.length) ? { placeholder: `Search ${options.length} ${noun}` } : undefined}
        detail={(item, place) => {
          const option = byKey.get(item.value);
          return option && detail(option, place);
        }}
        action={action}
        emptyText=""
      />
      {dialog}
    </>
  );
}
