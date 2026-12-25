// Customize (ORC-134): a character's own copy of a selected option, such as
// a feat, made with the type's homebrew form (builders/) in a dialog. The
// copy goes in the character's custom content, and the character selects it
// in place of the option (saveCopy in engine/custom.ts). The parts
// here take a Customizable, so a type adds one entry to CUSTOMIZABLE: the
// feat (ORC-134), the background (ORC-135) and the race (ORC-136).

import { Button, Dialog, useConfirm } from "@orc-alchemy/ui";
import { type ReactNode, type RefObject, useCallback, useEffect, useRef, useState } from "react";
import { type BuilderSelection, pickName } from "../engine/builder.ts";
import { useBuilderChoices } from "../engine/builder-choices.ts";
import type { CharacterBuild } from "../engine/character-2014.ts";
import {
  type CopiedType,
  CUSTOM_PACK,
  characterContent,
  copyKeyOf,
  formRecord,
  isCustomCopy,
  newCopy,
  optionOrigin,
  type SavedCopy,
  saveCopy,
  withCopiedIds,
} from "../engine/custom.ts";
import { addedHeldElsewhere } from "../engine/held-elsewhere.ts";
import { withoutLostItems } from "../items/starting-picks.ts";
import { useBuilderCharacter, useBuilderCharacterStore, useBuilderEvaluation } from "../state/builder-character.tsx";
import { useHomebrew } from "../state/homebrew.ts";
import { useBuilderStatus } from "./builder-context.tsx";
import { backgroundBuilder } from "./builders/BackgroundForm.tsx";
import { FormProblems, useCheckedRecord, useShownProblems } from "./builders/checked-form.tsx";
import { featBuilder } from "./builders/FeatForm.tsx";
import { type BuilderType, type ItemRecord, type Problem, SKILLS } from "./builders/fields.tsx";
import { TOOL_ITEMS, weaponChoices } from "./builders/modifier-kinds.tsx";
import { raceBuilder } from "./builders/RaceForm.tsx";
import { STAY_IS_STRONG, useUnloadWarning } from "./leave-guard.tsx";

/** A type of option that the builder can customize: the selection that picks it, its form, and what differs by type. */
export interface Customizable {
  /** The key of the selection, such as "feats". */
  selection: string;
  builder: BuilderType;
  /** A short note that the dialog shows above the form. */
  note?: ReactNode;
  /** True when the dialog names each language and proficiency that the form adds and the character has from another pick (HeldTwice). */
  signsHeld?: boolean;
}

/** The selections whose options have a Customize button: the feats (in their blocks, ORC-435), the background and the race. */
const CUSTOMIZABLE: Customizable[] = [
  {
    selection: "feats",
    builder: featBuilder,
  },
  {
    selection: "background",
    builder: backgroundBuilder,
  },
  {
    selection: "race",
    builder: raceBuilder,
    signsHeld: true,
    // Our own words for the optional rule; Tasha's Cauldron of Everything is not SRD content.
    note: (
      <>
        The optional rule "Customizing Your Origin" in <cite>Tasha's Cauldron of Everything</cite> (page 8) lets a character move the race's ability score
        increases to other abilities, and change its languages and proficiencies for others. Make those changes here. Skill, weapon and tool proficiencies are
        in the "+ Add a modifier" list.
      </>
    ),
  },
];

/** What the builder customizes of the selection's options, if it can customize them: the background, the race, or the feats of any source. */
export function customizableFor({ key, actualPath, tags }: BuilderSelection): Customizable | undefined {
  const isOwn = actualPath.length === 1 || (key === "feats" && tags.includes("feats"));
  return isOwn ? CUSTOMIZABLE.find((c) => c.selection === key) : undefined;
}

export interface CustomizeDialogProps {
  open: boolean;
  /** The form. Its type must be stored in packs (it has a contentType). */
  builder: BuilderType;
  /** The record that the form opens with, without a key and an option source. */
  initial: ItemRecord;
  title: string;
  /** More problems with the item, as validated, that stop its save, such as a name that another option has. */
  check?: (item: ItemRecord) => Problem[];
  /** A short note above the form (Customizable note). */
  note?: ReactNode;
  /**
   * The names of the character's picks that a save of the item, as
   * validated, removes, such as "Subrace (Custom)". The dialog shows
   * them on a line above the form, for the record as it is now.
   */
  removedPicks?: (item: ItemRecord) => string[];
  /** What gives the character its values. With it, the dialog names each one that the form adds and that the character has from another pick (HeldTwice). */
  contributions?: CharacterBuild["contributions"];
  /** Stores the item as the validator returned it. A throw shows its message, and the dialog stays open. */
  onSave: (item: ItemRecord) => void;
  /** Closes the dialog without a save. With changes, the dialog asks first. */
  onClose: () => void;
  /** The element that gets the focus when the dialog closes; see the ui Dialog. */
  finalFocus?: () => HTMLElement | null;
}

/**
 * The type's form in a dialog, with Save and Cancel. The form is checked by
 * the type's validator at each change, as on the My Content pages. A Save
 * with problems shows them and saves nothing (useShownProblems). Cancel, Escape and a click outside
 * ask first when the form has changes (sameRecord), as the leave guard of
 * the My Content forms (ORC-211) does. The form has no option source: the
 * item goes in the character's custom content. Mount it again (a new key)
 * for each open, so the form starts from initial.
 */
export function CustomizeDialog({
  open,
  builder,
  initial,
  title,
  check,
  note,
  removedPicks,
  contributions,
  onSave,
  onClose,
  finalFocus,
}: CustomizeDialogProps) {
  const { one, fields, Form } = builder;
  const [record, setRecord] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [confirm, confirmDialog] = useConfirm();
  const { problems, item, ok, changed } = useCheckedRecord(builder, record, initial, { optionPack: CUSTOM_PACK, check });
  const [removes, removesNow] = useRemovedPicks(ok ? item : null, removedPicks);
  const frame = useRef<HTMLDivElement>(null);
  const gate = useShownProblems(problems, record, initial, frame);
  // The dialog has no draft, so a reload or a close of the tab warns first. The My Content forms keep a draft (ORC-514).
  useUnloadWarning(open && changed);

  async function close() {
    if (changed && !(await confirm(`This ${one} has changes that are not saved. Close anyway?`, "Close", "Stay", STAY_IS_STRONG))) return;
    onClose();
  }

  function save() {
    // Save is always on. A save with problems shows them and saves nothing (ORC-489).
    if (!ok) return gate.tryNow();
    setError(null);
    // The line can be behind the form by its delay. A save must not remove a pick that the line did not name.
    if (removesNow(item)) return;
    try {
      onSave(item);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) void close();
      }}
      title={title}
      finalFocus={finalFocus}
      actions={
        <>
          {/* The line is at the left of the footer, and Cancel and Save keep their place at the right. */}
          {gate.line && <div className="order-first mr-auto min-w-0">{gate.line}</div>}
          <Button variant="solid" icon="check" onClick={save}>
            Save
          </Button>
        </>
      }
    >
      <div ref={frame} onBlur={gate.onBlur} className="space-y-3">
        {note && (
          <p role="note" className="text-ink-muted">
            {note}
          </p>
        )}
        {removes.length > 0 && (
          <p role="note" className="text-warning">
            Save removes these picks of the character: {removes.join(", ")}.
          </p>
        )}
        {contributions && <HeldTwice record={record} initial={initial} contributions={contributions} />}
        <FormProblems problems={gate.shown} fields={fields} />
        <Form record={record} onChange={setRecord} problems={gate.shown} />
        {error && <p role="alert">{error}</p>}
      </div>
      {confirmDialog}
    </Dialog>
  );
}

/**
 * The sign of the Customize dialog of a race (ORC-246): a line that names each language and proficiency that the form
 * adds to the record and that the character holds from another pick. The character then has the value twice, and the
 * builder can ask the user to remove a selection. The line names only what the form adds, so a value that the race had
 * before gets no line. The Custom Origin dialog leaves such a value out of its lists; this form is also the homebrew
 * form, which has no character, so it keeps its lists.
 */
function HeldTwice({ record, initial, contributions }: { record: ItemRecord; initial: ItemRecord; contributions: CharacterBuild["contributions"] }) {
  // The form shows the status line while the content lists load, so this line waits with no text.
  const choices = useBuilderChoices(useHomebrew((state) => state.homebrew));
  if (choices === null) return null;
  const lists = { languages: choices.languages, skillProficiencies: SKILLS, toolProficiencies: TOOL_ITEMS, weaponProficiencies: weaponChoices(choices) };
  const names = addedHeldElsewhere(record, initial, contributions, lists);
  if (names.length === 0) return null;
  return (
    <p role="note" className="text-warning">
      The character has {names.length === 1 ? "this" : "these"} from another pick also: {names.join(", ")}. {names.length === 1 ? "It counts" : "They count"}{" "}
      only once.
    </p>
  );
}

/** How long the line of removed picks waits after a change of the form, so that typing stays smooth: a test save builds the character. */
const REMOVED_PICKS_DELAY = 300;

/**
 * The names of the picks that a save of the item removes (removedPicks).
 * The first item counts at once, so the line shows when the dialog opens.
 * A later item counts when the form has not changed for
 * REMOVED_PICKS_DELAY. While the record has problems (item null), the last
 * names stay.
 */
function useRemovedPicks(
  item: ItemRecord | null,
  removedPicks: ((item: ItemRecord) => string[]) | undefined,
): [removes: string[], removesNow: (item: ItemRecord) => boolean] {
  const counted = useRef(item);
  const [removes, setRemoves] = useState<string[]>(() => (item !== null && removedPicks ? removedPicks(item) : []));
  useEffect(() => {
    if (item === null || removedPicks === undefined || item === counted.current) return;
    const timer = setTimeout(() => {
      counted.current = item;
      setRemoves(removedPicks(item));
    }, REMOVED_PICKS_DELAY);
    return () => clearTimeout(timer);
  }, [item, removedPicks]);
  /** Brings the line up to date for the item at once. True when the line then names a pick that it did not name. */
  function removesNow(current: ItemRecord): boolean {
    if (removedPicks === undefined || current === counted.current) return false;
    counted.current = current;
    const next = removedPicks(current);
    setRemoves(next);
    return next.some((name) => !removes.includes(name));
  }
  return [removes, removesNow];
}

/**
 * The names of the picks that a save removes, such as "Subrace
 * (Custom)", as the line above the form shows them. save does the test save
 * with the character as it is now. [] when it throws, as for a name
 * with no key, which the form shows as a problem.
 */
function removedPickNames(selection: BuilderSelection, save: () => SavedCopy): string[] {
  try {
    return save().removed.map((p) => pickName(selection, p));
  } catch {
    return [];
  }
}

/** The other button of an option that another dialog edits, such as "Edit custom origin" for a race with a swap (CustomOriginDialog.tsx). */
export interface GuidedEdit {
  /** The button's text. */
  label: string;
  /** True when this dialog edits the selected option with the key. */
  owns: (key: string) => boolean;
  /** The name of the picked option in its block, from the name in the list. */
  title: (name: string) => string;
  open: (key: string) => void;
  /** The number of saves of the dialog. The list of the options closes when it changes. */
  saves: number;
}

/** The open dialog: what it edits, and a number that mounts a new dialog at each open. */
interface Session {
  id: number;
  open: boolean;
  /** The key of the selected option. */
  key: string;
  title: string;
  initial: ItemRecord;
  /** The key of the copy in custom, when the dialog edits a copy. */
  replacedKey?: string;
}

/** What useCustomize gives: the text of the button of an option, the open of its dialog, and the element to render. */
export interface Customize {
  /** The button text for the selected option with the key: Customize, Edit custom, or the guided label for an option that another dialog edits. */
  label: (key: string) => string;
  /** Opens the dialog for the selected option with the key and the name, or the guided dialog of an option that it owns. */
  open: (key: string, name: string) => void;
  /** The dialog. Render it in the component. */
  element: ReactNode;
}

/**
 * The Customize dialog of a selection's options (ORC-134). Customize opens the form on a copy of the option, named
 * customName of it; Edit custom opens it on the copy. A save writes the copy and selects it, and drops the picks that the
 * copy does not offer (saveCopy). Before Save, the dialog names the picks that a
 * save of the form's record removes, such as a subrace. An option that guided owns has the guided button instead. When the dialog closes, the focus goes to the button in `scope` whose data-customize is the key of the
 * option, the copy's key after a save: give each button `data-customize={key}`.
 */
export function useCustomize(selection: BuilderSelection, customizable: Customizable, scope: RefObject<HTMLElement | null>, guided?: GuidedEdit): Customize {
  const { builder } = customizable;
  const contentType = builder.contentType as CopiedType;
  const homebrew = useHomebrew((state) => state.content.homebrew);
  const character = useBuilderCharacterStore();
  const custom = useBuilderCharacter((state) => state.custom);
  const { contributions } = useBuilderEvaluation();
  const say = useBuilderStatus();
  const [session, setSession] = useState<Session | null>(null);
  // The key of the button to give the focus to when the dialog closes. A save changes the button's key.
  const focusKey = useRef<string | null>(null);

  function label(key: string) {
    if (guided?.owns(key)) return guided.label;
    return isCustomCopy(homebrew, custom, contentType, key) ? "Edit custom" : "Customize";
  }

  function open(key: string, name: string) {
    if (guided?.owns(key)) {
      guided.open(key);
      return;
    }
    const origin = optionOrigin(homebrew, custom, contentType, key);
    focusKey.current = key;
    const { content } = useHomebrew.getState();
    const initial = origin.from === "custom" ? formRecord(origin.item) : (newCopy(content, contentType, key, name) ?? builder.empty);
    setSession((last) => ({
      id: (last?.id ?? 0) + 1,
      open: true,
      key,
      title: origin.from === "custom" ? `Edit custom ${builder.one}` : `Customize ${name}`,
      initial,
      replacedKey: origin.from === "custom" ? key : undefined,
    }));
  }

  /** The save of the item in the open session, with the character as it is now (saveCopy). Throws as saveCopy throws. */
  const saved = useCallback(
    (item: ItemRecord) => {
      if (session === null) throw new Error("No dialog is open");
      const state = character.getState();
      if (state.entity === null) throw new Error("No character is open");
      const path = [...selection.actualPath, session.key];
      return saveCopy(state.entity, state.custom, useHomebrew.getState().content, {
        contentType,
        path,
        item,
        replacedKey: session.replacedKey,
      });
    },
    [session, selection.actualPath, contentType, character],
  );

  // The Name problem (check) shows a key that another option has.
  const removedPicks = useCallback((item: ItemRecord): string[] => removedPickNames(selection, () => saved(item)), [saved, selection]);

  // A name whose key another option of the selection has would replace it or collide with it: the original, a pack item or another copy.
  // A copy in custom that the character no longer selects does not count: autosave prunes it (pruneCustom), and a save replaces it now.
  const replacedKey = session?.replacedKey;
  const { options } = selection;
  const check = useCallback(
    (item: ItemRecord): Problem[] => {
      const key = copyKeyOf(contentType, item);
      const stale = (o: (typeof options)[number]) => !o.selected && isCustomCopy(homebrew, custom, contentType, o.key);
      if (key === "" || key === replacedKey || !options.some((o) => o.key === key && !stale(o))) return [];
      return [{ path: ["name"], text: `Another ${builder.one} in the list has this name, or one with the same key (${key}). Choose another name.` }];
    },
    [replacedKey, options, builder.one, homebrew, custom, contentType],
  );

  function save(item: ItemRecord) {
    if (session === null) return;
    const next = saved(item);
    const { key } = next;
    // A starting equipment pick that the copy does not offer goes with the changes of its items from the Inventory (ORC-565).
    const { entity, play, custom: oldCustom } = character.getState();
    if (entity === null || play === null) return;
    const before = { entity, play: withCopiedIds(play, next.idOf), content: characterContent(useHomebrew.getState().content, oldCustom) };
    const after = withoutLostItems({ before, after: next.entity, afterContent: next.content });
    // The Undo of the toast would write the old facts of those items back.
    if (after.entity !== next.entity) say("");
    character.getState().updateWithCustom(next.custom, () => after);
    focusKey.current = key;
    setSession({ ...session, open: false });
  }

  const finalFocus = () => scope.current?.querySelector<HTMLElement>(`[data-customize="${CSS.escape(focusKey.current ?? "")}"]`) ?? null;

  const element = session && (
    <CustomizeDialog
      key={session.id}
      open={session.open}
      builder={builder}
      initial={session.initial}
      title={session.title}
      check={check}
      note={customizable.note}
      removedPicks={removedPicks}
      contributions={customizable.signsHeld ? (contributions ?? {}) : undefined}
      onSave={save}
      onClose={() => setSession({ ...session, open: false })}
      finalFocus={finalFocus}
    />
  );
  return { label, open, element };
}

/**
 * The button of a selected option that opens its Customize dialog (useCustomize), with the pencil icon and the text
 * Customize, Edit custom, or the guided label. Its data-customize is the key of the option, where the focus goes back.
 */
export function CustomizeButton({
  customize,
  option,
  variant,
  size,
}: {
  customize: Customize;
  option: { key: string; name: string };
  variant: "link" | "ghost";
  size?: "small";
}) {
  const label = customize.label(option.key);
  return (
    <Button
      variant={variant}
      size={size}
      icon="pencil"
      data-customize={option.key}
      aria-label={`${label} ${option.name}`}
      onClick={() => customize.open(option.key, option.name)}
    >
      {label}
    </Button>
  );
}
