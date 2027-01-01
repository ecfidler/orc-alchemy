// The popup that picks a form (ORC-657, docs/design/wild-shape.md "The popup"): the frame of the Spells panel, with the
// list of forms at the left (FormList.tsx), and the panel of the selected form (FormPanel.tsx) with its bar (FormBar.tsx)
// at the right. At 600px and less they are two views. The source of the forms (forms/source.ts) gives the texts and the
// limits, so the popup has no rule of Wild Shape or of a spell (ORC-665).
import { type AccentColor, accentStyle, Button, Dialog, Label, Select, type SelectOption } from "@orc-alchemy/ui";
import { type MutableRefObject, type ReactNode, type RefObject, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Creature } from "../engine/monsters.ts";
import type { SlotGroup } from "../engine/spells.ts";
import { type FormGroup, type FormQuery, formGroups, hasNoSeen, isSearching, NO_QUERY, rowsIn, startOfList, typeOptions } from "../forms/form-groups.ts";
import type { SeenForm } from "../forms/seen-forms.ts";
import { type FormSource, type Transform, transformRefusal } from "../forms/source.ts";
import { usePhone } from "../state/phone.ts";
import type { useMonsters } from "../state/use-monsters.ts";
import { FormBar } from "./FormBar.tsx";
import { FORM_ROW, FormList, NO_FORMS } from "./FormList.tsx";
import { FormPanel, type FormPanelProps, NoForm } from "./FormPanel.tsx";
import { LoadFailure } from "./LoadFailure.tsx";
import { LIST_PANE, PANES, tabStopOf, useFocusReturn } from "./list-parts.tsx";
import { HeaderBoxes, PopupHeader } from "./PopupHeader.tsx";
import { PopupSaveNote } from "./SaveFailedNote.tsx";
import { useAnnounce, useSearchMessage } from "./status-line.ts";
import type { FormItem } from "./UnmergedItems.tsx";

/** The menu "Which spell" of a form from a spell of somebody else. */
export interface WhichSpell {
  value: string;
  options: readonly SelectOption<string>[];
  onChange: (value: string) => void;
}

export interface FormPopupProps {
  open: boolean;
  /** Gets false from the X, Escape and a click outside. */
  onOpenChange: (open: boolean) => void;
  source: FormSource;
  /** The accent color of the character. */
  accent?: AccentColor;
  monsters: ReturnType<typeof useMonsters>;
  seen: readonly SeenForm[];
  /** Checks a creature as seen, or unchecks it, as one sheet change. */
  onSeen: (form: SeenForm, seen: boolean) => void;
  /** The key of the creature whose form the character has now. */
  current?: string;
  /** The key of the creature that the popup opens at, in place of the current form. */
  openAt?: string;
  /** True when the character has 0 hit points. */
  atZero: boolean;
  /** The equipped items. */
  items: readonly FormItem[];
  /** Starts the form. The owner closes the popup. `slot` is the pick of the menu "Cast at a higher level". */
  onTransform: (transform: Transform, slot?: SlotGroup) => void;
  /** The menu "Which spell". A new pick makes the list new. */
  which?: WhichSpell;
  /** A dialog over the popup, for example the question of a cast. */
  children?: ReactNode;
  /** Gives the element that gets the focus at the close, or null for the control that opened the popup. */
  finalFocus: () => HTMLElement | null;
}

/** The attribute that marks "Back to the list" of the form view on a phone. */
const BACK = "data-form-back";

/** The element of the panes that has the focus when nothing else has it: "Back to the list", or the Tab stop row, or the first heading with a chevron. */
const focusTarget = (panes: Element | null) =>
  panes?.querySelector<HTMLElement>(`[${BACK}]`) ??
  panes?.querySelector<HTMLElement>(`[${FORM_ROW}][tabindex="0"]`) ??
  panes?.querySelector<HTMLElement>("h3 button") ??
  null;

/**
 * The popup. The X, Escape and a click outside close it, and the focus then goes back to the control that opened it.
 * After Transform it goes to the tab of the form. At the open, the focus is on the selected row. The body mounts at each
 * open, so its state is new.
 */
export function FormPopup({ open, onOpenChange, accent, finalFocus, children, ...body }: FormPopupProps) {
  const panes = useRef<HTMLDivElement>(null);
  const { title, line, boxes } = body.source;
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      size="wide"
      fill
      footer={false}
      title={title}
      style={accent && accentStyle(accent)}
      header={
        <PopupHeader title={title} line={line}>
          <HeaderBoxes boxes={boxes.map(([label, value]) => ({ label, name: label, value }))} />
        </PopupHeader>
      }
      initialFocus={() => focusTarget(panes.current)}
      finalFocus={finalFocus}
    >
      <PopupSaveNote focusTarget={focusTarget} />
      <Body panes={panes} {...body} />
      {children}
    </Dialog>
  );
}

type BodyProps = Omit<FormPopupProps, "open" | "onOpenChange" | "accent" | "finalFocus" | "children"> & { panes: RefObject<HTMLDivElement> };

/** The panes when the creatures are there; until then, the state of the load in the place of the list. */
function Body({ monsters: { creatures, problem, retry }, which, ...props }: BodyProps) {
  const late = useRef(creatures === undefined);
  const spellBar = which && <SpellBar {...which} />;
  if (creatures && problem === null)
    return (
      <>
        {spellBar}
        {/* The forms of another spell have a new list, with the state of an open. */}
        <Browser key={which?.value} creatures={creatures} late={late} {...props} />
      </>
    );
  return (
    <>
      {spellBar}
      {props.source.usesSeen && <CheckBar />}
      <div className={`${PANES} grid-rows-[minmax(0,1fr)]`}>
        <div className={`${LIST_PANE} pt-3`}>
          {problem === null ? <p role="status">Loading creatures…</p> : <LoadFailure problem={problem} onRetry={retry} />}
        </div>
      </div>
    </>
  );
}

/** The look of a bar over the panes. */
const BAR =
  "flex flex-none flex-wrap items-center gap-x-4 gap-y-1 border-b border-rule bg-panel px-[18px] py-2 font-sans text-[13px] max-[600px]:px-4 max-[600px]:py-1";

/** The bar with the menu "Which spell". */
const SpellBar = ({ value, options, onChange }: WhichSpell) => (
  <div className={BAR}>
    <label className="grid gap-1">
      <Label>Which spell</Label>
      <Select value={value} options={options} onValueChange={onChange} className="min-w-[170px] max-[719px]:min-h-10" />
    </label>
  </div>
);

/** The bar over the panes, with the button that starts and ends the check mode. Without `onChange`, as before the creatures load, it only keeps its height. */
const CheckBar = ({ checking = false, onChange }: { checking?: boolean; onChange?: () => void }) => (
  <div className={BAR}>
    <Button
      size="small"
      icon={checking ? "check" : "pencil"}
      disabled={!onChange}
      className={`max-[719px]:min-h-10 ${onChange ? "" : "invisible"}`}
      onClick={onChange}
    >
      {checking ? "Done" : "Choose forms"}
    </Button>
    {checking && <span>Check the creatures that your character has seen.</span>}
  </div>
);

/**
 * The view on a phone, where the list and the form are two views. "Back to the list" gets the focus in the form view. Back
 * in the list, the list is at the same scroll position, and the row of the form has the focus.
 */
function usePhoneView(panes: RefObject<HTMLDivElement>, list: RefObject<HTMLDivElement>) {
  const phone = usePhone();
  const [view, setView] = useState<"list" | "form">("list");
  const listTop = useRef(0);
  const inForm = phone && view === "form";
  const wasInForm = useRef(inForm);
  // This runs before the paint, so the focus does not go to the dialog when the focused button goes.
  useLayoutEffect(() => {
    if (inForm === wasInForm.current) return;
    wasInForm.current = inForm;
    if (!inForm && list.current) list.current.scrollTop = listTop.current;
    focusTarget(panes.current)?.focus({ preventScroll: true });
  }, [inForm, panes, list]);
  const showForm = () => {
    listTop.current = list.current?.scrollTop ?? 0;
    setView("form");
  };
  return { phone, inForm, showForm, showList: () => setView("list") };
}

interface BrowserProps extends Omit<BodyProps, "monsters" | "which"> {
  creatures: readonly Creature[];
  /** True when the creatures came after the open: the dialog had no row to give the focus to. The first list sets it to false. */
  late: MutableRefObject<boolean>;
}

/** The list and the panel. A form that the user checks or unchecks stays selected, also when it leaves the list. */
function Browser({ source, creatures, late, seen, onSeen, current, openAt, atZero, items, onTransform, panes }: BrowserProps) {
  const [start] = useState(() => startOfList({ source, creatures, seen }, openAt, current));
  const [checking, setChecking] = useState(start.checking);
  const [selected, setSelected] = useState<SeenForm | null>(start.selected ?? null);
  const [opened, setOpened] = useState<readonly string[]>(start.opened);
  const [query, setQuery] = useState<FormQuery>(NO_QUERY);
  const [focused, setFocused] = useState<string | null>(null);
  const [unmerged, setUnmerged] = useState<readonly string[]>([]);
  const { said, say } = useAnnounce();
  const list = useRef<HTMLDivElement>(null);
  const { phone, inForm, showForm, showList } = usePhoneView(panes, list);

  const content = { source, creatures, seen };
  const groups = formGroups({ ...content, checking }, query);
  const searching = isSearching(query);
  const types = useMemo(() => (source.manyTypes ? typeOptions(source, creatures) : undefined), [source, creatures]);
  const rowsShown = (of: readonly FormGroup[]) => of.filter(({ id, closes }) => !closes || searching || opened.includes(id)).flatMap(rowsIn);
  const shown = rowsShown(groups).map(({ key }) => key);
  const tabStop = tabStopOf(shown, focused, selected?.key ?? null);
  const matches = shown.length === 0 ? NO_FORMS : shown.length === 1 ? "1 form matches." : `${shown.length} forms match.`;
  useSearchMessage(JSON.stringify(query), searching ? matches : null, say);

  // The creatures can come after the open: the selected row then takes the focus, unless a control of the body has it, or
  // an option of the menu "Which spell", which is open outside the dialog.
  // biome-ignore lint/correctness/useExhaustiveDependencies: this runs one time, when the list shows.
  useLayoutEffect(() => {
    const [has, body] = [document.activeElement, panes.current?.parentElement];
    if (late.current && !body?.contains(has) && !has?.closest("[role=listbox]")) focusTarget(panes.current)?.focus();
    late.current = false;
  }, []);
  // Space unchecks a creature that is not in the content, and its row goes with the focus on it. The form stays in the
  // panel, so its checkbox gets the focus. On a phone the panel does not show, and a row gets it.
  const missing = groups.flatMap(rowsIn).filter(({ creature }) => !creature);
  useFocusReturn(
    missing.some(({ key }) => key === focused),
    () => (phone ? focusTarget(panes.current) : panes.current?.querySelector<HTMLElement>("[data-pane=form] [role=checkbox]")),
  );
  // The selected row scrolls into view at the open, after a search and after a change of the check mode. jsdom has no scrollIntoView.
  // biome-ignore lint/correctness/useExhaustiveDependencies: only these changes scroll: an arrow key or a click scrolls by itself.
  useLayoutEffect(() => {
    list.current?.querySelector(`[${FORM_ROW}][aria-current]`)?.scrollIntoView?.({ block: "nearest" });
  }, [query, checking]);

  const select = ({ key, name }: SeenForm) => {
    if (key !== selected?.key) say(name);
    setSelected({ key, name });
  };
  const onPick = (form: SeenForm) => {
    // Safari gives a clicked button no focus.
    setFocused(form.key);
    select(form);
    if (phone) showForm();
  };
  const onFocusRow = (form: SeenForm) => {
    setFocused(form.key);
    if (!phone) select(form);
  };
  const toggleChecking = () => {
    const next = !checking;
    setChecking(next);
    // "Done" can take the selected form out of the list, for example the first one of a new druid. The first row then takes
    // its place. A form that only the search hides is still in the list.
    const nextGroups = (of: FormQuery) => formGroups({ ...content, checking: next }, of);
    const inList = (key?: string) =>
      nextGroups(NO_QUERY)
        .flatMap(rowsIn)
        .some((form) => form.key === key);
    const stays = selected !== null && (next || inList(selected.key));
    const [first] = rowsShown(nextGroups(query));
    if (!stays && first) select(first);
  };
  const isSeen = (key: string) => seen.some((form) => form.key === key);
  const boxOf = (form: SeenForm) => ({ checked: isSeen(form.key), name: `Seen: ${form.name}`, onChange: (on: boolean) => onSeen(form, on) });

  const creature = creatures.find(({ record }) => record.key === selected?.key);
  const ofCircle = selected && source.circle?.statusOf(selected.key, creature?.record);
  const back = inForm && (
    <Button variant="link" icon="left" {...{ [BACK]: "" }} className="mb-3 self-start font-sans text-[13px] max-[719px]:min-h-10" onClick={showList}>
      Back to the list
    </Button>
  );
  return (
    <>
      {source.usesSeen && <CheckBar checking={checking} onChange={toggleChecking} />}
      <div ref={panes} className={`${PANES} grid-rows-[minmax(0,1fr)]`}>
        <div ref={list} data-pane="list" hidden={inForm} className={LIST_PANE}>
          <FormList
            groups={groups}
            noSeen={source.usesSeen && !checking && !searching && hasNoSeen(groups, seen)}
            query={query}
            onQueryChange={setQuery}
            types={types}
            opened={opened}
            onOpenedChange={setOpened}
            selected={selected?.key ?? null}
            tabStop={tabStop}
            onPick={onPick}
            onFocusRow={onFocusRow}
            boxOf={checking ? boxOf : undefined}
          />
        </div>
        <div data-pane="form" hidden={phone && !inForm} className="flex min-h-0 min-w-0 flex-col">
          {selected ? (
            <Form
              form={selected}
              creature={creature}
              source={source}
              atZero={atZero}
              circleLine={ofCircle === "now" ? source.circle?.line : undefined}
              seenBox={source.usesSeen && !ofCircle ? { checked: isSeen(selected.key), onChange: (on) => onSeen(selected, on) } : undefined}
              items={items}
              unmerged={unmerged}
              onUnmergedChange={setUnmerged}
              onTransform={onTransform}
              back={back}
            />
          ) : (
            <NoForm back={back} />
          )}
        </div>
      </div>
      {/* The name of a new selected form, and the count of a search, for a screen reader. */}
      <p aria-live="polite" className="sr-only">
        {said}
      </p>
    </>
  );
}

interface FormProps extends Pick<BrowserProps, "source" | "atZero" | "items" | "onTransform"> {
  form: SeenForm;
  creature: Creature | undefined;
  circleLine?: string;
  /** The checkbox "Seen", for a source with a seen list. A form of a circle has none. */
  seenBox?: FormPanelProps["seenBox"];
  unmerged: readonly string[];
  onUnmergedChange: (unmerged: readonly string[]) => void;
  back: ReactNode;
}

/** The panel of the selected form, and its bar. */
function Form({ form, creature, source, atZero, circleLine, seenBox, items, unmerged, onUnmergedChange, onTransform, back }: FormProps) {
  // The panel shows the stat block that the form has.
  const shown = useMemo(() => creature && { ...creature, record: source.formOf(creature.record) }, [creature, source]);
  const cost = source.cost(form.key, creature?.record);
  return (
    <>
      {/* A new form has a new panel, so it starts at its top. */}
      <FormPanel key={form.key} name={form.name} creature={shown} circleLine={circleLine} seenBox={seenBox} back={back} />
      <FormBar
        name={form.name}
        items={source.keepsItems ? items : null}
        unmerged={unmerged}
        onUnmergedChange={onUnmergedChange}
        unmet={creature ? source.unmet(creature.record) : []}
        cost={cost}
        refusal={transformRefusal({ atZero, cost, inContent: creature !== undefined, seen: seenBox?.checked ?? true })}
        onTransform={(slot) => creature && onTransform({ creature: creature.record, unmerged }, slot)}
      />
    </>
  );
}
