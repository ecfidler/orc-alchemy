// The Spells step (ORC-60): each spell selection, and the prepared spells of each class that prepares, with the
// prepare rules of the Spells panel (ORC-288). Each pick is an engine mutation, as in Options in Builder.tsx.
//
// A spell selection (ORC-357, docs/design/character-builder.md "The Spells and Equipment steps") shows its heading
// with the left mark, the names of its picks by level in a space that keeps its size, and an "Add spells" button. The
// button opens a popup with the parts of the Spells panel of the sheet (SpellPanes): the search, the list by level, a
// box at the left of each row that adds the spell or removes it, and the spell view. A name opens the popup at its
// spell.
import { Button, Checkbox, Dialog, Label, LeftMark, LockIcon, leftMarkText } from "@orc-alchemy/ui";
import { Fragment, type RefObject, useId, useRef, useState } from "react";
import type { BuilderSelection } from "../engine/builder.ts";
import { notAvailableText } from "../engine/selection-control.ts";
import type { SpellRef } from "../engine/sheet.ts";
import { classesWithoutSpells, noSpellsText } from "../engine/spell-feature.ts";
import { isSpellSelection, levelHeading, type OptionSpell, optionSpellGroups, type SpellGroup } from "../engine/spell-list.ts";
import { prepareCounts, prepareSpells } from "../engine/spell-prepare.ts";
import type { SpellLookup } from "../engine/spell-records.ts";
import { setPrepared } from "../engine/spells.ts";
import { useOpenCharacter } from "../state/character.ts";
import { useSpellLookup } from "../state/spell-records.ts";
import { useSectionName } from "./builder-context.tsx";
import { useSplitClassName } from "./ClassCards.tsx";
import { PrepareCountText } from "./PrepareCount.tsx";
import { SelectionControl, usePick, useUnavailable } from "./SelectionControl.tsx";
import { INITIAL_FOCUS, type RowMark } from "./SpellList.tsx";
import { SpellPanes } from "./SpellPanes.tsx";
import { SpellsPanel } from "./SpellsPanel.tsx";
import { SpellView } from "./SpellView.tsx";
import { Comma, HEADING_CLASSES, Heading } from "./selection-heading.tsx";
import { useMutation } from "./use-mutation.ts";

/**
 * The number of names that the space of the picked names keeps: the maximum of the selection, or with no maximum the
 * picks to make, or the picks when they are more.
 */
export const reservedPicks = (selection: Pick<BuilderSelection, "max" | "min" | "selected">) =>
  selection.max ?? Math.max(selection.min ?? 0, selection.selected.length);

/** A line group of the sizer of the picked names: its level label (null with one level), its names, and more labels. */
export interface SizerGroup {
  label: string | null;
  names: string[];
  /** The labels of the other level groups, in the first group only, for the width that they take on the step. */
  extraLabels: string[];
}

/**
 * The text of the hidden sizer of the picked names (ORC-357): text that is at least as tall as any `reserved` picks of
 * the options, in the same styles, so that a pick does not move the step. With one level, it is the `reserved` longest
 * names. With levels, the picks can be in k = min(reserved, levels) groups, and each group starts a line with its label.
 * The sizer is then k groups: the first group has all the `reserved` longest names and the width of the other k - 1
 * labels, and each other group has its label and the longest name. A split of the names into groups adds at most one
 * line for each group after the first, so the sizer keeps the lines of each split. This is an estimate by the count of
 * characters, not a measure: a set of names with wide letters can be a little wider than the longest names.
 */
export function sizerGroups(groups: SpellGroup<OptionSpell>[], reserved: number): SizerGroup[] {
  const longest = (texts: string[]) => [...texts].sort((a, b) => b.length - a.length);
  const names = longest(groups.flatMap((group) => group.spells.map((spell) => spell.name))).slice(0, reserved);
  if (groups.length <= 1) return [{ label: null, names, extraLabels: [] }];
  const labels = longest(groups.map((group) => levelHeading(group.level))).slice(0, Math.min(Math.max(reserved, 1), groups.length));
  return labels.map((label, i) => (i === 0 ? { label, names, extraLabels: labels.slice(1) } : { label, names: names.slice(0, 1), extraLabels: [] }));
}

/** The reason of a box that the count disables. */
export const FULL_REASON = "Remove a spell first.";
/** The reason of the box of the one pick of a selection of one pick, for example Mystic Arcanum. */
const ONE_PICK_REASON = "Pick another spell in its place.";

/**
 * A selection of the Spells step. A selection whose options are spells (isSpellSelection) has the "Add spells" popup.
 * Another selection, for example Eldritch Invocations, has the control of its kind (SelectionControl). The spell
 * records tell the two apart, so the selection shows when they load. If the load fails, each selection has the control
 * of its kind.
 */
export function SpellStepSelection({ selection, addText }: { selection: BuilderSelection; addText?: string }) {
  const lookup = useSpellLookup();
  if (lookup === null) return null;
  return isSpellSelection(selection, lookup) ? (
    <SpellSelection selection={selection} lookup={lookup} addText={addText} />
  ) : (
    <OtherSelection selection={selection} />
  );
}

/**
 * A selection of the Spells step whose options are not spells, for example Eldritch Invocations: its heading and the
 * control of its kind, as on another step.
 */
function OtherSelection({ selection }: { selection: BuilderSelection }) {
  const id = useId();
  return (
    <>
      <section aria-labelledby={id} className="space-y-2">
        <Heading id={id} selection={selection} />
        <SelectionControl selection={selection} />
      </section>
      <OpenedSelections selection={selection} />
    </>
  );
}

/**
 * The selections that the picks of a selection of the Spells step open, as flat sections after it, by the rule of the
 * step: for example the rituals of the Book of Ancient Secrets, which is an invocation, have the "Add spells" popup.
 */
function OpenedSelections({ selection }: { selection: BuilderSelection }) {
  return selection.options
    .filter((option) => option.selected)
    .flatMap((option) => option.selections)
    .map((child) => <SpellStepSelection key={JSON.stringify(child.actualPath)} selection={child} />);
}

/**
 * A spell selection: its heading with the left mark, the names of its picks by level, and the "Add spells" button that
 * opens the popup. The selections that a picked spell opens are flat sections after it, with their own headings.
 */
function SpellSelection({ selection, lookup, addText = "Add spells" }: { selection: BuilderSelection; lookup: SpellLookup; addText?: string }) {
  const id = useId();
  const name = useSectionName(selection);
  const groups = optionSpellGroups(selection, lookup);
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState<SpellRef | undefined>(undefined);
  // The control that opened the popup. When the popup closes, the focus goes back to it, or to "Add spells" when the
  // user removed the spell of the name that opened it.
  const trigger = useRef<HTMLElement | null>(null);
  const add = useRef<HTMLButtonElement>(null);
  const openAt = (from: HTMLElement, spell?: OptionSpell) => {
    trigger.current = from;
    setAt(spell && { key: spell.key, source: spell.source });
    setOpen(true);
  };
  const finalFocus = () => (trigger.current?.isConnected ? trigger.current : add.current);
  return (
    <>
      <section aria-labelledby={id} className="@container/spells space-y-2">
        <Heading id={id} selection={selection} />
        <PickedNames name={name} groups={groups} reserved={reservedPicks(selection)} onOpen={openAt} />
        <Button ref={add} icon="sparkles" aria-haspopup="dialog" aria-label={`${addText}: ${name}`} onClick={(event) => openAt(event.currentTarget)}>
          {addText}
        </Button>
        <SpellPicker open={open} onOpenChange={setOpen} selection={selection} name={name} groups={groups} lookup={lookup} at={at} finalFocus={finalFocus} />
      </section>
      <OpenedSelections selection={selection} />
    </>
  );
}

/** The classes of the text of the picked names and of its sizer. */
const NAMES_CLASSES = "text-sm leading-6 [grid-area:1/1]";

/**
 * The names of the picks, by level and A to Z in a level, as a comma separated list that wraps as text: "Mage Armor,
 * Magic Missile, Shield". When the options have two levels or more, each level is a line group with its level label
 * in front. A name is a button that opens the popup at its spell. The commas are hidden from the accessibility tree.
 * With no pick, the list shows a muted "None". A hidden sizer (sizerGroups) is in the same grid cell, so the space is
 * at least as tall as the `reserved` longest names, and a pick does not move the button and the page below it.
 */
function PickedNames({
  name,
  groups,
  reserved,
  onOpen,
}: {
  name: string;
  groups: SpellGroup<OptionSpell>[];
  reserved: number;
  onOpen: (from: HTMLElement, spell: OptionSpell) => void;
}) {
  const picked = groups.map((group) => ({ ...group, spells: group.spells.filter((spell) => spell.selected) })).filter((group) => group.spells.length > 0);
  const names = (spells: OptionSpell[]) =>
    spells.map((spell, i) => (
      <li key={spell.key} className="inline">
        <Button variant="plain" aria-haspopup="dialog" onClick={(event) => onOpen(event.currentTarget, spell)}>
          {spell.name}
        </Button>
        {i < spells.length - 1 && <span aria-hidden="true">, </span>}
      </li>
    ));
  return (
    <div className="grid">
      <ul aria-label={`Chosen: ${name}`} className={NAMES_CLASSES}>
        {picked.length === 0 && <li className="text-ink-muted">None</li>}
        {groups.length > 1
          ? picked.map((group) => (
              <li key={group.level}>
                <LevelLabel>{levelHeading(group.level)}</LevelLabel>
                <ul className="inline">{names(group.spells)}</ul>
              </li>
            ))
          : names(picked.flatMap((group) => group.spells))}
      </ul>
      <div aria-hidden="true" className={`invisible ${NAMES_CLASSES}`}>
        {sizerGroups(groups, reserved).map((group) => (
          <div key={group.label ?? ""}>
            {group.label && <LevelLabel>{group.label}</LevelLabel>}
            {group.extraLabels.map((label) => (
              <LevelLabel key={label}>{label}</LevelLabel>
            ))}
            {/* As a name button: an inline block, then the comma and the space as inline text. Two options can have one name, so the key is the index. */}
            {group.names.map((text, i) => (
              <Fragment key={i}>
                <span className="inline-block">{text}</span>
                {i < group.names.length - 1 && ", "}
              </Fragment>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

/** The level label in front of the names of a level: the label style, with a space after it. */
function LevelLabel({ children }: { children: string }) {
  return (
    <span className="mr-2">
      <Label>{children}</Label>
    </span>
  );
}

/**
 * The "Add spells" popup of a spell selection: a wide Dialog with the parts of the Spells panel (SpellPanes). The
 * header has the heading of the selection and its count, as the left mark: "Choose 2", then a green "Done" when nothing
 * is left to pick. A box adds the spell, or removes it, at once; the builder saves it. At the maximum the boxes of the
 * other spells are disabled, with the reason. A selection with no maximum does not disable a box. A spell that the
 * character cannot take has the lock, a dimmed name and its reason. The footer has one "Done" button. Done, the X and
 * Escape close the popup, and the focus goes to `finalFocus`.
 */
function SpellPicker({
  open,
  onOpenChange,
  selection,
  name,
  groups,
  lookup,
  at,
  finalFocus,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selection: BuilderSelection;
  name: string;
  groups: SpellGroup<OptionSpell>[];
  lookup: SpellLookup;
  at: SpellRef | undefined;
  finalFocus: () => HTMLElement | null;
}) {
  const panes = useRef<HTMLDivElement>(null);
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      size="wide"
      fill
      footer={false}
      title={name}
      header={
        <h2 className="flex items-center gap-3 text-[22px] leading-[1.15] font-semibold max-[600px]:text-[19px]">
          <span className="min-w-0">
            {name}
            <Comma />
          </span>
          {/* "Done" is green: nothing is left to pick. */}
          <LeftMark left={selection.remaining} success />
        </h2>
      }
      initialFocus={() => panes.current?.querySelector<HTMLElement>(`[${INITIAL_FOCUS}]`) ?? null}
      finalFocus={finalFocus}
    >
      <PickerBody selection={selection} name={name} groups={groups} lookup={lookup} at={at} panes={panes} onDone={() => onOpenChange(false)} />
    </Dialog>
  );
}

/** The body of the popup: the panes, and the footer with Done. */
function PickerBody({
  selection,
  name,
  groups,
  lookup,
  at,
  panes,
  onDone,
}: {
  selection: BuilderSelection;
  name: string;
  groups: SpellGroup<OptionSpell>[];
  lookup: SpellLookup;
  at: SpellRef | undefined;
  panes: RefObject<HTMLDivElement>;
  onDone: () => void;
}) {
  const done = useRef<HTMLButtonElement>(null);
  // A box is busy until its pick shows (usePick, ORC-376).
  const pick = usePick(selection);
  const unavailable = useUnavailable(selection);
  const mark = spellMark(selection, unavailable, pick);
  return (
    <>
      <SpellPanes
        groups={groups}
        lookup={lookup}
        at={at}
        panes={panes}
        fallback={() => done.current}
        // A change of the count goes in the live region, with the selection: "Wizard Cantrips Known: Choose 2".
        messages={[`${name}: ${leftMarkText(selection.remaining)}`]}
        marks={mark}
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
      {pick.dialog}
    </>
  );
}

/**
 * The mark of each row of the popup: a box that adds the spell or removes it, or the lock and the reason for a spell
 * that the character cannot take. At the maximum, a box of a spell that is not picked is disabled, with the reason
 * FULL_REASON. A pick on its way counts toward the maximum, and its own box stays enabled and is busy. In a selection
 * of one pick, a box replaces the pick, and the box of the pick cannot change.
 */
function spellMark(
  selection: BuilderSelection,
  unavailable: Map<string, string>,
  { select, deselect, replace, pending }: Pick<ReturnType<typeof usePick>, "select" | "deselect" | "replace" | "pending">,
): (spell: OptionSpell) => RowMark {
  // A pick on its way counts, so a fast second click cannot go over the maximum.
  const adding = selection.options.filter((option) => !option.selected && pending.has(option.key)).length;
  const full = selection.max !== null && selection.remaining - adding <= 0;
  return (spell) => {
    const reason = unavailable.get(spell.key);
    if (reason !== undefined) return { kind: "locked", reason, state: "not available" };
    const state = spell.selected ? "chosen" : "not chosen";
    const name = `Chosen: ${spell.name}`;
    if (!selection.multiselect)
      return {
        kind: "box",
        box: {
          checked: spell.selected,
          name,
          busy: pending.has(spell.key),
          disabled: spell.selected,
          description: spell.selected ? ONE_PICK_REASON : undefined,
          onChange: (on) => on && replace(spell.key),
        },
        state,
      };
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

/**
 * The prepare section of each class that prepares (ORC-437, docs/design/spells-panel.md "The builder"): its prepare
 * count (ORC-288) and the names of its prepared spells, in place of a box for each spell. The "Prepare spells" button
 * opens the Spells panel of the sheet in prepare mode, where the user prepares spells with the rules of the panel.
 * An always-prepared spell, for example a domain spell, is on a line of its own, because it is not in the count.
 */
export function PreparedSpells() {
  const { sheet } = useOpenCharacter();
  const lookup = useSpellLookup();
  const run = useMutation();
  const [open, setOpen] = useState(false);
  const spellcasting = sheet?.spellcasting;
  if (!spellcasting) return null;
  const counts = prepareCounts(spellcasting, sheet.classes);
  return (
    <>
      {counts.map((count) => {
        const name = count.className;
        // The names wait for the spell records, so that they show the names of the records at once, as the panel does.
        const spells = lookup ? prepareSpells(spellcasting, name, lookup).filter((spell) => spell.prepared) : null;
        return (
          <section key={name} aria-label={`Prepared spells: ${name}`} className="space-y-2">
            {/* The count is the usual mark at the right of the heading (ORC-488); a count with no limit is text. */}
            <h3 className={HEADING_CLASSES}>
              <span className="min-w-0">
                Prepared spells: {name}
                {count.limit !== null && <Comma />}
              </span>
              {count.left !== null && <LeftMark left={count.left} />}
            </h3>
            {count.limit === null && (
              <p>
                <PrepareCountText count={count} withClass={false} />
              </p>
            )}
            {spells && <PreparedNames label="Prepared" spells={spells.filter((spell) => spell.kind === "can-change")} />}
            {spells && <PreparedNames label="Always prepared" spells={spells.filter((spell) => spell.kind === "always")} hideEmpty />}
          </section>
        );
      })}
      {counts.length > 0 && (
        <>
          <Button icon="sparkles" aria-haspopup="dialog" onClick={() => setOpen(true)}>
            Prepare spells
          </Button>
          <SpellsPanel
            open={open}
            onOpenChange={setOpen}
            spellcasting={spellcasting}
            classes={sheet.classes}
            prepareOnly
            onPrepare={(spell, on) => run((e, entity) => setPrepared(e, entity, spell.source, spell.key, on))}
          />
        </>
      )}
    </>
  );
}

/**
 * A line for each class with a Spellcasting or Pact Magic feature and no spell data (ORC-504), with the look of the
 * empty line of a step. `selections` are the selections of the Spells step.
 */
export function NoSpellsLines({ selections }: { selections: readonly BuilderSelection[] }) {
  const { sheet } = useOpenCharacter();
  const splitClass = useSplitClassName();
  if (!sheet) return null;
  return classesWithoutSpells(sheet, selections).map((klass) => (
    <p key={klass.key} className="font-sans text-[13.5px] text-ink-muted">
      {noSpellsText(splitClass(klass.name, klass.key).name, klass.feature)}
    </p>
  ));
}

/** A line of prepared spell names, in level order: "Prepared: Bless, Cure Wounds". With no spell it says "None", or with `hideEmpty` it does not show. */
function PreparedNames({ label, spells, hideEmpty = false }: { label: string; spells: readonly { name: string }[]; hideEmpty?: boolean }) {
  if (spells.length === 0 && hideEmpty) return null;
  return (
    <p className="text-sm leading-6">
      <span className="font-sans font-semibold">{label}: </span>
      {spells.length > 0 ? spells.map((spell) => spell.name).join(", ") : <span className="text-ink-muted">None</span>}
    </p>
  );
}
