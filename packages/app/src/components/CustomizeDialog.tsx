// Customize (ORC-134): a character's own copy of a selected option, such as
// a feat, made with the type's homebrew form (builders/) in a dialog. The
// copy goes in the character's custom content, and the character selects it
// in place of the option (customizeOption in engine/custom.ts). The parts
// here take a Customizable, so a type adds one entry to CUSTOMIZABLE: the
// feat (ORC-134), the background (ORC-135) and the race (ORC-136).

import { Button, Dialog, useConfirm } from "@orc-alchemy/ui";
import { type ReactNode, type RefObject, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { type BuilderSelection, pickName } from "../engine/builder.ts";
import { type Choice, useBuilderChoices } from "../engine/builder-choices.ts";
import { tag } from "../engine/content.ts";
import {
  builtInText,
  CUSTOM_PACK,
  characterContent,
  copyKeyOf,
  customName,
  formRecord,
  isCustomCopy,
  optionOrigin,
  type SavedCopy,
  saveCopy,
} from "../engine/custom.ts";
import { srdBackgroundRecord, withCopyStartingEquipment } from "../engine/custom-background.ts";
import { addedHeldElsewhere, heldElsewhereOrNone, slotValueName } from "../engine/custom-origin.ts";
import { srdRaceCopy } from "../engine/custom-race.ts";
import { withPickedSubrace } from "../engine/custom-subrace.ts";
import { type Built2014, type Content, type ContentType, engine, type StrictEntity } from "../engine/engine.ts";
import { withoutLostItems } from "../items/starting-picks.ts";
import { useBuilderCharacter, useBuilderCharacterStore, useBuilderEvaluation } from "../state/builder-character.tsx";
import { useHomebrew } from "../state/homebrew.ts";
import { useBuilderStatus } from "./builder-context.tsx";
import { backgroundBuilder } from "./builders/BackgroundForm.tsx";
import { FormProblems, useCheckedRecord, useShownProblems } from "./builders/checked-form.tsx";
import { featBuilder } from "./builders/FeatForm.tsx";
import type { BuilderType, ItemRecord, Problem } from "./builders/fields.tsx";
import { originLists, weaponChoices } from "./builders/modifier-kinds.tsx";
import { raceBuilder } from "./builders/RaceForm.tsx";
import { STAY_IS_STRONG, useUnloadWarning } from "./leave-guard.tsx";

/** What the copy of a built-in option opens with. */
export interface BuiltInCopy {
  record: ItemRecord;
  /** The paths of the character's picks under the option whose values the record has (Customization held). */
  held?: string[][];
}

/** A type of option that the builder can customize: the top-level selection that picks it, its form, and what differs by type. */
export interface Customizable {
  /** The selection's actualPath, one key, such as "feats". */
  selection: string;
  builder: BuilderType;
  /**
   * The record that the copy of a built-in (SRD) option opens with, before
   * its name: the engine gives no pack item for a built-in option. built is
   * the character as the engine builds it, null before it builds, and
   * entity is the character.
   */
  builtIn: (option: { key: string; name: string }, built: Built2014 | null, entity: StrictEntity | null) => Promise<BuiltInCopy>;
  /**
   * The copy of a pack or built-in option with the values of the
   * character's picks under the option with the key that the copy does
   * not have yet, such as those of a pack subrace. homebrew is the loaded
   * content's.
   */
  withPicks?: (copy: Required<BuiltInCopy>, key: string, entity: StrictEntity | null, homebrew: Content["homebrew"]) => BuiltInCopy;
  /**
   * Changes the entity after a save selects the copy with the key. before
   * is the record that the dialog opened with, and after the saved item.
   * content is what the character builds against with the new custom content.
   */
  afterSave?: (entity: StrictEntity, key: string, before: ItemRecord, after: ItemRecord, content: Content) => StrictEntity;
  /** A short note that the dialog shows above the form. */
  note?: ReactNode;
  /** True when the dialog names each language and proficiency that the form adds and the character holds from another pick (HeldTwice). */
  signsHeld?: boolean;
}

/** The selections whose options have a Customize button: the feats (in their blocks, ORC-435), the background and the race. */
const CUSTOMIZABLE: Customizable[] = [
  {
    selection: "feats",
    builder: featBuilder,
    // The text of the character's feature with the feat's name (builtInText).
    builtIn: async ({ name }, built) => ({ record: { ...featBuilder.empty, [tag("description")]: built === null ? "" : builtInText(built, name) } }),
  },
  {
    selection: "background",
    builder: backgroundBuilder,
    // The engine's content list has each SRD background with the fields of a pack background.
    builtIn: async ({ key }) => ({ record: (await srdBackgroundRecord(key)) ?? backgroundBuilder.empty }),
    // Selecting a background gives its starting equipment, so a copy with other starting equipment gives its own.
    afterSave: withCopyStartingEquipment,
  },
  {
    selection: "race",
    builder: raceBuilder,
    // The engine's content list has each SRD race with most fields of a pack race. The copy also gets the values of the character's picks under the race.
    builtIn: async ({ key }, _built, entity) => (await srdRaceCopy(key, entity)) ?? { record: raceBuilder.empty },
    // The values of an SRD subrace come with the SRD race. The values of a pack subrace come from its record.
    withPicks: withPickedSubrace,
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

/** What the builder customizes of the selection's options, if it can customize them. */
export function customizableFor(selection: BuilderSelection): Customizable | undefined {
  const { actualPath } = selection;
  return actualPath.length === 1 ? CUSTOMIZABLE.find((c) => c.selection === actualPath[0]) : undefined;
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
  /**
   * The picks that the character holds without the option of the dialog (heldElsewhere). With it, the dialog names
   * each one that the form adds to the record (HeldTwice).
   */
  elsewhere?: (languages: Choice[]) => ReadonlySet<string>;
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
export function CustomizeDialog({ open, builder, initial, title, check, note, removedPicks, elsewhere, onSave, onClose, finalFocus }: CustomizeDialogProps) {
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
        {elsewhere && <HeldTwice record={record} initial={initial} elsewhere={elsewhere} />}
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
function HeldTwice({ record, initial, elsewhere }: { record: ItemRecord; initial: ItemRecord; elsewhere: (languages: Choice[]) => ReadonlySet<string> }) {
  // The form shows the status line while the content lists load, so this line waits with no text.
  const choices = useBuilderChoices(useHomebrew((state) => state.homebrew));
  const held = useMemo(() => (choices === null ? new Set<string>() : elsewhere(choices.languages)), [elsewhere, choices]);
  // The weapons with their groups, as the form offers them: a class gives "simple" and "martial".
  const lists = useMemo(() => choices && { ...originLists(choices), weapon: weaponChoices(choices) }, [choices]);
  if (lists === null) return null;
  const names = addedHeldElsewhere(record, initial, held).map((id) => slotValueName(id, lists));
  if (names.length === 0) return null;
  return (
    <p role="note" className="text-warning">
      The character has {names.length === 1 ? "this" : "these"} from another pick also: {names.join(", ")}. The builder can ask you to remove a selection.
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
 * names stay. The Custom Origin dialog (CustomOriginDialog.tsx) shows its
 * line with this hook too.
 */
export function useRemovedPicks(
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
 * with the character as it is now. [] when it throws: remapOption throws
 * when the selection has an option with the copy's key already, and the
 * dialog shows that case another way.
 */
export function removedPickNames(selection: BuilderSelection, save: () => SavedCopy): string[] {
  try {
    return save().removed.map((p) => pickName(selection, p));
  } catch {
    return [];
  }
}

/** A line's other button for a copy that another dialog edits, such as "Edit custom origin" for a Custom Origin copy (CustomOriginDialog.tsx). */
export interface GuidedEdit {
  /** The button's text. */
  label: string;
  /** True when this dialog edits the selected option with the key. */
  owns: (key: string) => boolean;
  open: (key: string) => void;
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
  /** The picks whose values initial has (BuiltInCopy held). */
  held?: string[][];
}

/** What useCustomize gives: the text of the button of an option, the open of its dialog, and the element to render. */
export interface Customize {
  /** The button text for the selected option with the key: Customize, Edit custom, or the guided label for a copy that another dialog edits. */
  label: (key: string) => string;
  /** Opens the dialog for the selected option with the key and the name, or the guided dialog of a copy that it owns. */
  open: (key: string, name: string) => void;
  /** The dialog, and the line of an error at the open. Render it in the component. */
  element: ReactNode;
}

/**
 * The Customize dialog of a selection's options (ORC-134). Customize opens the form on a copy of the option, named
 * customName of it; Edit custom opens it on the copy. A save writes the copy and selects it, drops the picks under it
 * that do not resolve (saveCopy), and then does the type's afterSave. Before Save, the dialog names the picks that a
 * save of the form's record removes, such as a subrace. A copy that guided owns has the guided button in place of Edit
 * custom. When the dialog closes, the focus goes to the button in `scope` whose data-customize is the key of the
 * option, the copy's key after a save: give each button `data-customize={key}`.
 */
export function useCustomize(selection: BuilderSelection, customizable: Customizable, scope: RefObject<HTMLElement | null>, guided?: GuidedEdit): Customize {
  const { builder } = customizable;
  const contentType = builder.contentType as ContentType;
  const homebrew = useHomebrew((state) => state.content.homebrew);
  const character = useBuilderCharacterStore();
  const custom = useBuilderCharacter((state) => state.custom);
  const { built } = useBuilderEvaluation();
  const say = useBuilderStatus();
  const [session, setSession] = useState<Session | null>(null);
  const [error, setError] = useState<string | null>(null);
  // The key of the button to give the focus to when the dialog closes. A save changes the button's key.
  const focusKey = useRef<string | null>(null);

  function label(key: string) {
    const isCopy = isCustomCopy(homebrew, custom, contentType, key);
    if (isCopy && guided?.owns(key)) return guided.label;
    return isCopy ? "Edit custom" : "Customize";
  }

  async function openDialog(key: string, name: string) {
    if (isCustomCopy(homebrew, custom, contentType, key) && guided?.owns(key)) {
      guided.open(key);
      return;
    }
    setError(null);
    const origin = optionOrigin(homebrew, custom, contentType, key);
    focusKey.current = key;
    let initial: ItemRecord;
    let held: string[][] | undefined;
    if (origin.from === "custom") initial = formRecord(origin.item);
    else {
      const { entity } = character.getState();
      let copy: BuiltInCopy;
      if (origin.from === "pack") copy = { record: formRecord(origin.item) };
      else {
        // The engine cannot give a built-in as a pack item: the copy starts from what the type has for it, with the name.
        // That can load a content list, which can fail, for example offline.
        try {
          copy = await customizable.builtIn({ key, name }, built, entity);
        } catch (e) {
          setError(`Could not open ${name} to customize: ${e instanceof Error ? e.message : String(e)}`);
          return;
        }
      }
      copy = customizable.withPicks?.({ record: copy.record, held: copy.held ?? [] }, key, entity, homebrew) ?? copy;
      initial = { ...copy.record, [tag("name")]: customName(name) };
      held = copy.held;
    }
    setSession((last) => ({
      id: (last?.id ?? 0) + 1,
      open: true,
      key,
      title: origin.from === "custom" ? `Edit custom ${builder.one}` : `Customize ${name}`,
      initial,
      replacedKey: origin.from === "custom" ? key : undefined,
      held,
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
        held: session.held,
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

  // The picks that the character holds without the option of the dialog, for the sign of the form (HeldTwice).
  const sessionKey = session?.key;
  const elsewhere = useCallback(
    (languages: Choice[]): ReadonlySet<string> => {
      const { entity, custom: now } = character.getState();
      return heldElsewhereOrNone(entity, now, useHomebrew.getState().content, sessionKey, languages);
    },
    [sessionKey, character],
  );

  function save(item: ItemRecord) {
    if (session === null) return;
    // A pick under the original that does not resolve under the copy goes, so the sheet does not ask to load content for it.
    const next = saved(item);
    const { key } = next;
    const after = customizable.afterSave?.(next.entity, key, session.initial, item, next.content) ?? next.entity;
    // A starting equipment pick that the copy does not offer goes with the changes of its items from the Inventory (ORC-565).
    const { entity: old, custom: oldCustom } = character.getState();
    const before = old && { engine: engine(), entity: old, content: characterContent(useHomebrew.getState().content, oldCustom) };
    const entity = before ? withoutLostItems({ before, after, afterContent: next.content }) : after;
    // The Undo of the toast would write the old facts of those items back.
    if (entity !== after) say("");
    character.getState().updateWithCustom(next.custom, () => entity);
    focusKey.current = key;
    setSession({ ...session, open: false });
  }

  const finalFocus = () => scope.current?.querySelector<HTMLElement>(`[data-customize="${CSS.escape(focusKey.current ?? "")}"]`) ?? null;

  const element = (
    <>
      {error && <p role="alert">{error}</p>}
      {session && (
        <CustomizeDialog
          key={session.id}
          open={session.open}
          builder={builder}
          initial={session.initial}
          title={session.title}
          check={check}
          note={customizable.note}
          removedPicks={removedPicks}
          elsewhere={customizable.signsHeld ? elsewhere : undefined}
          onSave={save}
          onClose={() => setSession({ ...session, open: false })}
          finalFocus={finalFocus}
        />
      )}
    </>
  );
  return { label, open: (key, name) => void openDialog(key, name), element };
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
