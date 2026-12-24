// The "Add spells" popup of a spell selection (ORC-357, docs/design/character-builder.md "The Spells and Equipment
// steps"): the search, the list by level, a box at the left of each row that adds the spell or removes it, and the spell
// view, with the parts of the Spells panel of the sheet (SpellPanes). The replacement of a spell at a new level (ORC-608)
// has the same popup with its own boxes.
import { Button, Checkbox, Dialog, LockIcon, leftMarkText } from "@orc-alchemy/ui";
import { type ReactNode, type RefObject, useId, useMemo, useRef } from "react";
import type { BuilderSelection } from "../engine/builder.ts";
import { notAvailableText } from "../engine/selection-control.ts";
import type { SpellRef } from "../engine/sheet.ts";
import type { OptionSpell, SpellGroup } from "../engine/spell-list.ts";
import type { SpellLookup } from "../engine/spell-records.ts";
import { usePick, useUnavailable } from "./SelectionControl.tsx";
import { INITIAL_FOCUS, type RowMark } from "./SpellList.tsx";
import { SpellPanes } from "./SpellPanes.tsx";
import { SpellView } from "./SpellView.tsx";
import { CountTitle } from "./selection-heading.tsx";

/** The reason of a box that the count disables. */
export const FULL_REASON = "Remove a spell first.";
/** The reason of the box of the one pick of a selection of one pick, for example Mystic Arcanum. */
const ONE_PICK_REASON = "Pick another spell in its place.";

interface SpellDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** The number of spells left to pick, as the left mark at the right of the title. Not set: no mark. */
  left?: number;
  finalFocus: () => HTMLElement | null;
  /** The body, which is mounted while the popup is open: a SpellDialogBody with these props. */
  children: (body: Pick<SpellDialogBodyProps, "panes" | "onDone" | "title" | "left">) => ReactNode;
}

/**
 * A wide Dialog with a list of spells and a spell view, whose boxes pick spells. The header has the title and the
 * count: "Choose 2", then a green "Done" when nothing is left to pick. Done, the X and Escape close the popup, and the
 * focus goes to `finalFocus`.
 */
export function SpellDialog({ open, onOpenChange, title, left, finalFocus, children }: SpellDialogProps) {
  const panes = useRef<HTMLDivElement>(null);
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      size="wide"
      fill
      footer={false}
      title={title}
      header={<CountTitle title={title} left={left} />}
      initialFocus={() => panes.current?.querySelector<HTMLElement>(`[${INITIAL_FOCUS}]`) ?? null}
      finalFocus={finalFocus}
    >
      {children({ panes, onDone: () => onOpenChange(false), title, left })}
    </Dialog>
  );
}

interface SpellDialogBodyProps {
  title: string;
  left?: number;
  groups: SpellGroup<OptionSpell>[];
  lookup: SpellLookup;
  /** The spell to open at; undefined opens at the top of the list. */
  at: SpellRef | undefined;
  marks: (spell: OptionSpell) => RowMark;
  panes: RefObject<HTMLDivElement>;
  onDone: () => void;
}

/** The body of a SpellDialog: the panes, and the footer with Done. */
export function SpellDialogBody({ title, left, groups, lookup, at, marks, panes, onDone }: SpellDialogBodyProps) {
  const done = useRef<HTMLButtonElement>(null);
  return (
    <>
      <SpellPanes
        groups={groups}
        lookup={lookup}
        at={at}
        panes={panes}
        fallback={() => done.current}
        // A change of the count goes in the live region, with the selection: "Wizard Cantrips Known: Choose 2".
        messages={left === undefined ? [] : [`${title}: ${leftMarkText(left)}`]}
        marks={marks}
        view={(spell, { record, mark }) => (
          <SpellView name={spell.name} spell={record}>
            {mark && <PickLine mark={mark} />}
          </SpellView>
        )}
      />
      <div className="flex flex-none justify-end border-t border-rule-strong px-[18px] py-2.5 max-[600px]:px-4">
        <Button ref={done} variant="solid" icon="check" onClick={onDone}>
          Done
        </Button>
      </div>
    </>
  );
}

interface SpellPickerProps extends Pick<SpellDialogProps, "open" | "onOpenChange" | "finalFocus"> {
  selection: BuilderSelection;
  name: string;
  /** The reasons that come before those of the builder, by option key: a new level locks the spell that it replaces. */
  locked?: ReadonlyMap<string, string>;
  groups: SpellGroup<OptionSpell>[];
  lookup: SpellLookup;
  at: SpellRef | undefined;
}

/**
 * The "Add spells" popup of a spell selection: its title is the heading of the selection, with its count. A box adds
 * the spell, or removes it, at once; the builder saves it. At the maximum the boxes of the other spells are disabled,
 * with the reason. A selection with no maximum does not disable a box. A spell that the character cannot take has the
 * lock, a dimmed name and its reason.
 */
export function SpellPicker({ open, onOpenChange, finalFocus, name, selection, ...body }: SpellPickerProps) {
  return (
    <SpellDialog open={open} onOpenChange={onOpenChange} title={name} left={selection.remaining} finalFocus={finalFocus}>
      {(parts) => <PickerBody selection={selection} {...body} {...parts} />}
    </SpellDialog>
  );
}

function PickerBody({ selection, locked, ...body }: Omit<SpellDialogBodyProps, "marks"> & Pick<SpellPickerProps, "selection" | "locked">) {
  // A box is busy until its pick shows (usePick, ORC-376).
  const pick = usePick(selection);
  const unavailable = useUnavailable(selection);
  const reasons = useMemo(() => new Map([...unavailable, ...(locked ?? [])]), [unavailable, locked]);
  return (
    <>
      <SpellDialogBody {...body} marks={spellMark(selection, reasons, pick)} />
      {pick.dialog}
    </>
  );
}

/** The mark of a spell in a list of one pick: its box replaces the pick, and the box of the pick cannot change. */
export const onePickMark = (spell: OptionSpell, replace: (key: string) => void, pending: ReadonlySet<string>): RowMark => ({
  kind: "box",
  box: {
    checked: spell.selected,
    name: `Chosen: ${spell.name}`,
    busy: pending.has(spell.key),
    disabled: spell.selected,
    description: spell.selected ? ONE_PICK_REASON : undefined,
    onChange: (on) => on && replace(spell.key),
  },
  state: spell.selected ? "chosen" : "not chosen",
});

/** The mark of a spell that the character cannot take: the lock and the reason. */
export const lockedMark = (reason: string): RowMark => ({ kind: "locked", reason, state: "not available" });

/**
 * The mark of each row of the popup: a box that adds the spell or removes it, or the lock and the reason for a spell
 * that the character cannot take. At the maximum, a box of a spell that is not picked is disabled, with the reason
 * FULL_REASON. A pick on its way counts toward the maximum, and its own box stays enabled and is busy. In a selection
 * of one pick, a box replaces the pick, and the box of the pick cannot change.
 */
function spellMark(
  selection: BuilderSelection,
  unavailable: ReadonlyMap<string, string>,
  { select, deselect, replace, pending }: Pick<ReturnType<typeof usePick>, "select" | "deselect" | "replace" | "pending">,
): (spell: OptionSpell) => RowMark {
  // A pick on its way counts, so a fast second click cannot go over the maximum.
  const adding = selection.options.filter((option) => !option.selected && pending.has(option.key)).length;
  const full = selection.max !== null && selection.remaining - adding <= 0;
  return (spell) => {
    const reason = unavailable.get(spell.key);
    if (reason !== undefined) return lockedMark(reason);
    const state = spell.selected ? "chosen" : "not chosen";
    const name = `Chosen: ${spell.name}`;
    if (!selection.multiselect) return onePickMark(spell, replace, pending);
    // A box whose pick is on its way stays as it is: only the other boxes lock at the maximum.
    const locked = full && !spell.selected && !pending.has(spell.key);
    return {
      kind: "box",
      box: {
        checked: spell.selected,
        name,
        busy: pending.has(spell.key),
        disabled: locked,
        description: locked ? FULL_REASON : undefined,
        onChange: (on) => (on ? select(spell.key) : deselect(spell.key)),
      },
      state,
    };
  };
}

/**
 * The line of the spell view under the name: the box with "Chosen" or "Not chosen", and the reason when the box is
 * disabled; for a spell that the character cannot take, the lock and "Not available. {reason}".
 */
function PickLine({ mark }: { mark: RowMark }) {
  const reasonId = useId();
  if (mark.kind === "none") return null;
  if (mark.kind === "locked")
    return (
      <p className="flex items-center gap-2.5 font-sans text-[13.5px] text-ink-muted">
        <LockIcon />
        {notAvailableText(mark.reason)}
      </p>
    );
  const { box } = mark;
  return (
    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-sans text-[13.5px]">
      <Checkbox
        label={box.checked ? "Chosen" : "Not chosen"}
        name="Chosen"
        checked={box.checked}
        disabled={box.disabled}
        busy={box.busy}
        aria-describedby={box.description ? reasonId : undefined}
        onCheckedChange={box.onChange}
        className="gap-2.5"
      />
      {box.description && (
        <span id={reasonId} className="text-ink-muted">
          {box.description}
        </span>
      )}
    </div>
  );
}
