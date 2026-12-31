// The open character: the entity and the play state are
// the single source of truth; built, the sheet and the selections are
// derived from them (engine/character-2014.ts).
import { useMemo } from "react";
import { create } from "zustand";
import { evaluationOf, optionsOf, type PlayedEntity, type SavedCharacter } from "../engine/character-2014.ts";
import { characterContent, pruneCustom } from "../engine/custom.ts";
import { type Content, type Entity2014, engine2014, loadEngine2014, type StoredPlay, type StoredPlugin } from "../engine/engine-2014.ts";
import { convertOldCharacter, FILE_VERSION, hasUnplacedFeats } from "../engine/import.ts";
import { sameJson } from "../engine/same-json.ts";
import { sheetOf } from "../engine/sheet.ts";
import { keyToName } from "../engine/sheet-text.ts";
import { type SpellLookup, spellLookup, spellName } from "../engine/spells.ts";
import { remapChoice, type UnresolvedChoice, unresolvedChoices } from "../engine/unresolved.ts";
import {
  type CharacterRecord,
  type CharacterSummary,
  deleteCharacter,
  deleteDraft,
  getCharacter,
  getDraft,
  isOldCharacter,
  keepOldDraft,
  type OldCharacter,
  type StoredRecord,
  saveCharacter,
  saveDraft,
  saveSummaries,
  summaryFingerprint,
  useStorage,
} from "../storage/characters.ts";
import { restorePacks, useHomebrew } from "./homebrew.ts";
import { warnBeforeUnload } from "./unload-warning.ts";

/** A sheet change: what it changes of the character. A part that it does not give stays. */
export type SheetMutation = (character: PlayedEntity) => Partial<PlayedEntity>;

/** A character to open. */
type OpenedCharacter = Omit<SavedCharacter, "play"> & Partial<SavedCharacter>;

interface CharacterState {
  /** The open character's storage id. */
  id: string | null;
  entity: Entity2014 | null;
  /** Its play state, as the record has it (StoredPlay); null with no character. */
  play: StoredPlay | null;
  /** The open character's custom content (CharacterRecord.custom), or undefined with none. */
  custom: StoredPlugin | undefined;
  dirty: boolean;
  /**
   * Whether the save status says that there are unsaved changes. It has a
   * meaning only while dirty. A change does not set it, because each change
   * keeps its draft at once (ORC-488). A failed save sets it, and a failed
   * draft write.
   */
  unsaved: boolean;
  /**
   * Counts the changes that the user asked for, on any page, and the opens of a character. A part of a page that lasts
   * until the next change keeps the count that it started at, for example the note of a new level (ORC-607). A save, a
   * change of the view (viewChange), and a write that leaves the character the same do not count.
   */
  changes: number;
  /** Opens a character, as stored or, with dirty, with the changes of its draft, and with its custom content. With no play state, it has full hit points and nothing spent. */
  load: (id: string, character: OpenedCharacter, dirty?: boolean) => void;
  /** Applies an engine mutation, such as (e) => engine2014().select(e, path, key, options). The play state and the custom content stay. */
  update: (mutate: (entity: Entity2014) => Entity2014) => void;
  /**
   * Replaces the custom content and changes the character in one change, so autosave stores them together. mutate gives
   * what it changes: the entity, the play state, or the two.
   */
  updateWithCustom: (custom: StoredPlugin | undefined, mutate: SheetMutation) => void;
  /** As update, for a change of the builder that can change the play state too, such as a pick whose item has spent uses. */
  updateWithPlay: (mutate: SheetMutation) => void;
  /**
   * Applies a sheet change: a change that the user makes from the sheet
   * (docs/design/spells-panel.md, "How a sheet change saves"). mutate gives
   * what it changes: the play state, the entity, or the two. It keeps its draft at once, as each change does,
   * and the record saves SHEET_SAVE_DELAY_MS after the last sheet change,
   * together with the pending builder changes. The save status stays "Saved"
   * unless the save fails.
   */
  sheetChange: (mutate: SheetMutation) => void;
  /** As sheetChange, and replaces the custom content in the same change: the end of the Level up popup (ORC-600). */
  sheetChangeWithCustom: (custom: StoredPlugin | undefined, mutate: SheetMutation) => void;
  /** As sheetChange, for what the record keeps of the view, such as the closed features: it saves, but `changes` does not count it. */
  viewChange: (mutate: (entity: Entity2014) => Entity2014) => void;
}

/** True while a sheet change is applied, so the autosave below gives it the short delay. */
let inSheetChange = false;

export const useCharacter = create<CharacterState>()((set, get) => {
  const write = (custom: StoredPlugin | undefined, mutate: SheetMutation, counted: boolean) => {
    const { entity, play, dirty, unsaved, changes } = get();
    if (entity === null || play === null) throw new Error("No character is open");
    const next = { entity, play, ...mutate({ entity, play }) };
    // An action can write what was there, such as damage of 0.
    const changed = counted && !(sameJson(next, { entity, play }) && sameJson(custom, get().custom));
    set({ ...next, custom, dirty: true, unsaved: dirty && unsaved, changes: changed ? changes + 1 : changes });
  };
  const sheetWrite: typeof write = (...change) => {
    inSheetChange = true;
    try {
      write(...change);
    } finally {
      inSheetChange = false;
    }
  };
  return {
    id: null,
    entity: null,
    play: null,
    custom: undefined,
    dirty: false,
    unsaved: false,
    changes: 0,
    load: (id, { entity, play = engine2014().NEW_PLAY, custom }, dirty = false) =>
      set({ id, entity, play, custom, dirty, unsaved: false, changes: get().changes + 1 }),
    update: (mutate) => write(get().custom, ({ entity }) => ({ entity: mutate(entity) }), true),
    updateWithCustom: (custom, mutate) => write(custom, mutate, true),
    updateWithPlay: (mutate) => write(get().custom, mutate, true),
    sheetChange: (mutate) => get().sheetChangeWithCustom(get().custom, mutate),
    sheetChangeWithCustom: (custom, mutate) => sheetWrite(custom, mutate, true),
    viewChange: (mutate) => sheetWrite(get().custom, ({ entity }) => ({ entity: mutate(entity) }), false),
  };
});

/** What the open character builds against: the loaded content with its custom content (characterContent). */
export function useCharacterContent(): Content {
  return useContentWith(useCharacter((state) => state.custom));
}

/** The loaded content with the custom content of a character (characterContent). */
export function useContentWith(custom: StoredPlugin | undefined): Content {
  const content = useHomebrew((state) => state.content);
  return characterContent(content, custom);
}

/** The lookup from a spell key to its record, over the SRD and the packs that are on. The engine is loaded. */
export function useSpellLookup(): SpellLookup {
  const homebrew = useHomebrew((state) => state.homebrew);
  return useMemo(() => spellLookup(homebrew), [homebrew]);
}

/** The name of the spell of the concentration mark that shows: the name of its record, or the name that the app makes from the key. */
export const useMarkName = (key: string): string => spellName(useSpellLookup(), key, keyToName(key));

/**
 * The open character, built with the loaded homebrew and its custom content,
 * as { entity, play, built, selections, contributions, sheet, dirty,
 * unsaved, content }; the parts of the character are null with no character
 * open. unsaved is true
 * while the save status must say so: not for a sheet change that is on its
 * way to the record. content is what it builds against (useCharacterContent).
 * It is for a page of the open character. A control of the builder uses
 * useBuilderEvaluation (builder-character.tsx), because it can work on a draft.
 */
export function useOpenCharacter() {
  const entity = useCharacter((state) => state.entity);
  const play = useCharacter((state) => state.play);
  const dirty = useCharacter((state) => state.dirty);
  const unsaved = useCharacter((state) => state.dirty && state.unsaved);
  const content = useCharacterContent();
  return { entity, play, ...useCharacterBuild(entity, content, play), dirty, unsaved, content };
}

/**
 * What the engine makes of a character with its content (characterContent), as { built, selections, contributions,
 * sheet }; each is null without an entity. Without a play state, the sheet has full hit points and nothing spent.
 */
export function useCharacterBuild(entity: Entity2014 | null, content: Content, play: StoredPlay | null = null) {
  const evaluation = useMemo(() => (entity === null ? null : evaluationOf(entity, content)), [entity, content]);
  const sheet = useMemo(() => (entity === null ? null : sheetOf({ entity, ...(play && { play }) }, content)), [entity, play, content]);
  return { built: evaluation?.built ?? null, selections: evaluation?.selections ?? null, contributions: evaluation?.contributions ?? null, sheet };
}

/** True for a character that the engine must change when the app reads it (currentForm): one of version 1 or 2, or one with feats that its conversion could not place. */
const needsEngine = (stored: SavedCharacter | OldCharacter) => isOldCharacter(stored) || hasUnplacedFeats(stored.entity);

/**
 * The character of a record or of a draft in the form of the app: one of
 * version 1 or 2 is converted with the loaded packs, and its record stays
 * as it is until the next save. A feat that the conversion could not place,
 * because the pack of a class was off, goes to its place when each class has
 * its record (placeMarkedFeats). Throws when it does not convert. Needs the
 * engine loaded, but not for a character with nothing to change (needsEngine).
 */
function currentForm(stored: SavedCharacter | OldCharacter): SavedCharacter {
  if (isOldCharacter(stored)) return convertOldCharacter(stored, useHomebrew.getState().content);
  const { play, custom } = stored;
  const entity = needsEngine(stored)
    ? engine2014().placeMarkedFeats(stored.entity, optionsOf(characterContent(useHomebrew.getState().content, custom)))
    : stored.entity;
  return { entity, play, ...(custom && { custom }) };
}

/** A stored character for its file: a record of version 1 or 2 in the form of the app, or as it is when it does not convert. Needs the engine loaded. */
export function recordToExport(record: StoredRecord): StoredRecord {
  if (!isOldCharacter(record)) return record;
  try {
    const { entity: _entity, custom: _custom, ...envelope } = record;
    return { ...envelope, version: FILE_VERSION, ...currentForm(record) };
  } catch (e) {
    console.error(`The character ${record.id} could not be converted:`, e);
    return record;
  }
}

/**
 * Stores a new character, with its custom content, and returns its id. Only
 * the custom items that the entity selects are stored (save). legacyId is
 * its id in the old app. Needs the engine loaded.
 */
export async function addCharacter({ entity, play = engine2014().NEW_PLAY, custom }: OpenedCharacter, legacyId: string | null = null): Promise<string> {
  const id = crypto.randomUUID();
  await save({ format: "dmv-character", rules: "2014", id, legacyId }, { entity, play, custom });
  return id;
}

/**
 * Saves a character in its record, as version FILE_VERSION, with its name, and the time; and
 * its summary, built with the loaded homebrew and the custom content. The
 * first save of a record of version 1 or 2 also keeps the old record. Only
 * the custom items that the entity selects are stored (pruneCustom), and the
 * custom content stored is returned: undefined when none is left.
 */
async function save(record: Pick<CharacterRecord, "format" | "rules" | "id" | "legacyId"> | StoredRecord, { entity, play, custom }: SavedCharacter) {
  const { content, fingerprint } = useHomebrew.getState();
  const kept = pruneCustom(entity, custom);
  const sheet = sheetOf({ entity, play }, characterContent(content, kept));
  const { format, rules, id, legacyId } = record;
  const old = "entity" in record && isOldCharacter(record) ? record : undefined;
  await saveCharacter(
    { format, version: FILE_VERSION, rules, id, name: sheet.name, updatedAt: now(), legacyId, entity, play, ...(kept && { custom: kept }) },
    sheet,
    fingerprint,
    old,
  );
  return kept;
}

/** The choices of a character that neither the loaded packs nor its custom content have. */
const unresolvedOf = ({ entity, custom }: SavedCharacter): UnresolvedChoice[] =>
  unresolvedChoices(evaluationOf(entity, characterContent(useHomebrew.getState().content, custom)));

/**
 * A stored character's choices that the loaded packs do not have. Null when
 * there is no such character. Needs the engine loaded.
 */
export async function checkStoredCharacter(id: string): Promise<UnresolvedChoice[] | null> {
  const record = await getCharacter(id);
  return record === undefined ? null : unresolvedOf(currentForm(record));
}

/**
 * Gives a stored character's choice at path a new key (remapChoice), saves
 * it, and returns its choices that are still missing. Throws if the open
 * character's pending save fails, if there is no such character, or as
 * remapChoice throws. Needs the engine loaded.
 */
export async function remapStoredCharacter(id: string, path: string[], newKey: string): Promise<UnresolvedChoice[]> {
  // A pending save of the open character would write its entity over this change,
  // so a failed save stops the remap: the open character keeps its unsaved changes.
  await flushAutosave();
  const record = await getCharacter(id);
  if (record === undefined) throw new Error("The character is no longer stored");
  const stored = currentForm(record);
  const character = { ...stored, entity: remapChoice(stored.entity, path, newKey) };
  const saved = { ...character, custom: await save(record, character) };
  const open = useCharacter.getState();
  if (open.id === id) open.load(id, saved);
  return unresolvedOf(saved);
}

/**
 * Rebuilds, with the loaded homebrew, the summaries built with other
 * homebrew (ORC-115) or before a summary had a style (ORC-652), and writes them together. A summary of a character
 * with custom content is compared, and rebuilt, with that content too. A
 * pack change does not rebuild them, since each build takes tens of
 * milliseconds; the list page calls this instead. Restores the packs first, and loads the engine only if
 * a summary needs it. Builds one character at a time, so the page does not
 * stop. Stops, and writes nothing, as soon as isCurrent returns false, or if
 * the packs change. A character that does not build keeps its summary.
 */
export async function refreshSummaries(summaries: CharacterSummary[], isCurrent: () => boolean): Promise<void> {
  await restorePacks();
  const { content, fingerprint } = useHomebrew.getState();
  const stale = summaries.filter((s) => s.style === undefined || s.fingerprint !== summaryFingerprint(fingerprint, s.customHash));
  if (stale.length === 0) return;
  await loadEngine2014();
  // A pending autosave would write its own summary; saving it now keeps a rebuild from replacing that one.
  await flushAutosave().catch(console.error);
  const live = () => isCurrent() && useHomebrew.getState().fingerprint === fingerprint;
  const rebuilt = [];
  for (const { id } of stale) {
    await new Promise((resolve) => setTimeout(resolve));
    if (!live()) return;
    const record = await getCharacter(id);
    if (record === undefined) continue; // deleted since
    try {
      const character = currentForm(record);
      rebuilt.push({ record, sheet: sheetOf(character, characterContent(content, character.custom)), fingerprint });
    } catch (e) {
      console.error(`The summary of character ${id} could not be rebuilt:`, e);
    }
  }
  if (rebuilt.length > 0 && live()) await saveSummaries(rebuilt);
}

/**
 * Reads a stored character to open with load: its draft, which is dirty, if
 * it has one, or else its record, each with its custom content. One of
 * version 1 or 2 is converted, after the engine and the packs load. A draft
 * of version 1 or 2 is also kept (keepOldDraft), because the next draft takes its place. Null
 * when there is no such character. Throws when it does not convert, or when the draft cannot be kept.
 */
export async function readCharacter(id: string): Promise<{ character: SavedCharacter; dirty: boolean } | null> {
  const [record, draft] = await Promise.all([getCharacter(id), getDraft(id)]);
  if (record === undefined) return null;
  const stored = draft ?? record;
  if (needsEngine(stored)) await Promise.all([loadEngine2014(), restorePacks()]);
  const character = currentForm(stored);
  if (draft && isOldCharacter(draft)) await keepOldDraft(record, draft);
  return { character, dirty: draft !== undefined };
}

/** Deletes a stored character, and closes it if it is open. */
export async function removeCharacter(id: string): Promise<void> {
  // A pending save that ran after the delete would store the character again.
  await flushAutosave().catch(console.error);
  await deleteCharacter(id);
  if (useCharacter.getState().id === id) useCharacter.setState({ id: null, entity: null, play: null, custom: undefined, dirty: false, unsaved: false });
}

// Autosave, as the old app's autosave_fx.cljs: each change is kept as a draft
// at once, and the record is saved once changes stop for AUTOSAVE_DELAY_MS.
// The save status says "Saved" once the draft is kept (ORC-488).
// A sheet change (sheetChange) is saved SHEET_SAVE_DELAY_MS after the last
// sheet change, so that quick clicks go in one save. Each save writes all
// pending changes of the character. Leaving the page before then asks for
// confirmation.

export const AUTOSAVE_DELAY_MS = 7500;
export const SHEET_SAVE_DELAY_MS = 500;

/**
 * Changes not saved yet. Those put back after a failed save have no timer:
 * Save, or the next flush, retries them. sheetDue is the time at which a
 * pending sheet change saves: a builder change after it does not move that
 * time.
 */
let pending: { id: string; changes: SavedCharacter; timer?: ReturnType<typeof setTimeout>; sheetDue?: number } | null = null;
/** Saves under way, so a flush can wait for one the timer started. */
const saving = new Set<Promise<void>>();

useCharacter.subscribe((state, previous) => {
  // Opening another character saves the last one's pending changes now.
  if (pending !== null && pending.id !== state.id) flushAutosave().catch(console.error);
  if (!state.dirty || state.id === null || state.entity === null || state.play === null) return;
  if (state.entity === previous.entity && state.play === previous.play && state.custom === previous.custom) return;

  const { id, entity, play, custom } = state;
  saveDraft({ id, entity, play, ...(custom === undefined ? {} : { custom }), updatedAt: now() }).catch((e) => {
    console.error(e);
    // The status says "Saved" because of the draft, so a draft that is not kept is an unsaved change to show,
    // unless the record has saved this character, or a newer one, since.
    const open = useCharacter.getState();
    if (open.id === id && open.dirty && open.entity === entity && open.play === play) useCharacter.setState({ unsaved: true });
  });
  if (pending === null) window.addEventListener("beforeunload", warnBeforeUnload);
  else clearTimeout(pending.timer);
  const sheetDue = inSheetChange ? Date.now() + SHEET_SAVE_DELAY_MS : pending?.id === id ? pending.sheetDue : undefined;
  const delay = sheetDue === undefined ? AUTOSAVE_DELAY_MS : Math.max(0, sheetDue - Date.now());
  pending = { id, changes: { entity, play, custom }, timer: setTimeout(() => void flushAutosave().catch(console.error), delay), sheetDue };
});

/** The changes of the last save started for each character, so an older save that fails does not replace a newer one. */
const latest = new Map<string, SavedCharacter>();
/** Whether the failed-write notice comes from a save here, so a save that succeeds may clear it. */
let saveFailed = false;

/**
 * Saves the pending changes now, if there are any, and waits for every save
 * under way. If a save fails, its changes stay in their draft, and this
 * throws. They become pending again, with no timer, unless newer changes are
 * pending or a newer save of the character has started. The save status of
 * the open character then says that it has unsaved changes. Leaving the page
 * still asks first. A save that succeeds clears the notice of a failed save.
 */
export async function flushAutosave(): Promise<void> {
  if (pending !== null) {
    const { id, changes, timer } = pending;
    clearTimeout(timer);
    pending = null;
    latest.set(id, changes);
    const running = saveChanges(id, changes);
    saving.add(running);
    running.then(
      () => {
        saving.delete(running);
        if (saveFailed) {
          saveFailed = false;
          useStorage.setState({ failed: false });
        }
        if (pending === null && saving.size === 0) window.removeEventListener("beforeunload", warnBeforeUnload);
      },
      () => {
        saving.delete(running);
        if (latest.get(id) !== changes) {
          // A newer save of the character, under way or done, reports for itself.
          if (pending === null && saving.size === 0) window.removeEventListener("beforeunload", warnBeforeUnload);
          return;
        }
        // Storage reports failed writes; a failed read before the save is a failed save too.
        saveFailed = true;
        useStorage.setState({ failed: true });
        // A sheet change that did not save is an unsaved change to show, with the Save button.
        if (useCharacter.getState().id === id) useCharacter.setState({ unsaved: true });
        if (pending === null) pending = { id, changes };
      },
    );
  }
  await Promise.all(saving);
}

async function saveChanges(id: string, character: SavedCharacter) {
  const { entity, play, custom } = character;
  const record = await getCharacter(id);
  const kept = record === undefined ? custom : await save(record, character); // undefined: deleted since
  // Changes made while saving stay dirty, with their draft.
  const isSaved = (state: CharacterState) => state.id === id && state.entity === entity && state.play === play && state.custom === custom;
  const state = useCharacter.getState();
  if (state.id !== id || isSaved(state)) await deleteDraft(id);
  // The open character takes the custom content as stored, without its unused items; it is not a change to save.
  if (isSaved(useCharacter.getState()))
    useCharacter.setState(kept === custom ? { dirty: false, unsaved: false } : { dirty: false, unsaved: false, custom: kept });
}

const now = () => new Date().toISOString();
