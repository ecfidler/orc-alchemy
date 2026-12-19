// The draft of a homebrew form (ORC-514, docs/design/homebrew-forms.md "The
// draft of a form"): while the form has changes that are not saved, the
// browser keeps them in the formDrafts store, so a reload or a phone that
// discards the tab does not lose them. A form with a draft opens with the
// changes in place and a blue note with "Discard changes". Discard changes
// shows its Undo in the status toast of the form.
import { AlertNote, AlertNotes, Button, Toast } from "@orc-alchemy/ui";
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { sameRecord } from "../engine/content.ts";
import { useStorage } from "../storage/characters.ts";
import { deleteFormDraft, type FormDraft, loggedDelete, readFormDraft, saveFormDraft } from "../storage/form-drafts.ts";
import { type ItemRecord, useAfterRender } from "./builders/fields.tsx";

/** The wait after a change before the draft is written. */
const DRAFT_WAIT = 500;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/**
 * The time of a draft in local time, in the same format in each locale: "18 Dec, 3:14 PM", with the year after the month
 * when it is not the year of `now`: "18 Dec 2025, 3:14 PM".
 */
export function draftTime(iso: string, now = new Date()): string {
  const time = new Date(iso);
  const year = time.getFullYear() === now.getFullYear() ? "" : ` ${time.getFullYear()}`;
  const hours = time.getHours() % 12 || 12;
  const minutes = String(time.getMinutes()).padStart(2, "0");
  return `${time.getDate()} ${MONTHS[time.getMonth()]}${year}, ${hours}:${minutes} ${time.getHours() < 12 ? "AM" : "PM"}`;
}

/**
 * Reads the draft with the id. `done` is false until the read ends. A read that fails is no draft: the form then works
 * as with no draft.
 */
export function useDraftRead(id: string): { done: boolean; draft: FormDraft | undefined } {
  const [read, setRead] = useState<{ id: string; draft?: FormDraft } | null>(null);
  useEffect(() => {
    let live = true;
    readFormDraft(id).then(
      (draft) => live && setRead({ id, draft }),
      (e) => {
        console.error("The draft of the form could not be read:", e);
        if (live) setRead({ id });
      },
    );
    return () => {
      live = false;
    };
  }, [id]);
  return read?.id === id ? { done: true, draft: read.draft } : { done: false, draft: undefined };
}

/** The changes that Undo puts back: the record, the saved record that they started from, and the time of the draft. */
interface Discarded {
  record: ItemRecord;
  base: ItemRecord;
  /** The time that Undo writes again and that the note then shows: the time of the last write. */
  updatedAt: string;
}

/** The note of a form with a draft: the time that it shows, and the saved record that the changes started from. */
interface Note {
  time: string;
  base: ItemRecord;
}

/** The focusable elements: the X of the note gives the focus to the first one after the note. */
const FOCUSABLE = "input, select, textarea, button, a[href], [tabindex]:not([tabindex='-1'])";

export interface FormDraftState {
  /** The record of the form, and the function that changes it. */
  record: ItemRecord;
  setRecord: (record: ItemRecord) => void;
  /**
   * The record that the user started from: the shown problems compare with it (homebrew-forms.md "Save and the problems",
   * ORC-514).
   */
  start: ItemRecord;
  /** True while a change is not in the draft yet, so a reload must warn. */
  unwritten: boolean;
  /** Deletes the draft, and stops each later write: after a Save, or after Leave. */
  remove: () => Promise<void>;
  /** The note of a form that opened with a draft; null when none shows. Put it under the h1. */
  note: ReactNode;
  /**
   * The status toast of a form that opened with a draft: "Discarded the changes." with Undo; null for another form. It
   * takes no space; put it anywhere in the form.
   */
  toast: ReactNode;
}

/**
 * The record of a form with its draft. `opened` is the draft as read at open (useDraftRead), and `initial` is the saved
 * record. `one` names the type in the note. `isNew` is true for a new item, which never shows that the saved item
 * changed.
 */
export function useFormDraft(id: string, opened: FormDraft | undefined, initial: ItemRecord, { one, isNew }: { one: string; isNew: boolean }): FormDraftState {
  // A draft that is the same as the saved item is no draft.
  const [usable] = useState(() => (opened && !sameRecord(opened.record, initial) ? opened : undefined));
  const [record, setRecordNow] = useState<ItemRecord>(() => usable?.record ?? initial);
  const [start, setStart] = useState(record);
  const [note, setNote] = useState<Note | null>(() => (usable ? { time: usable.updatedAt, base: usable.base } : null));
  // The changes of the last Discard, while its Undo can put them back, and the key of its toast text.
  const [discarded, setDiscarded] = useState<Discarded | null>(null);
  const [toastKey, setToastKey] = useState(0);
  const [unwritten, setUnwritten] = useState(false);
  const changed = useMemo(() => !sameRecord(record, initial), [record, initial]);

  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  // The record of the last write, or of the draft at open: a record that is there needs no write.
  const written = useRef<ItemRecord | null>(usable?.record ?? null);
  const writtenAt = useRef(usable?.updatedAt ?? "");
  // The saved record that the changes started from: the draft's base while its changes are in the form.
  const base = useRef<ItemRecord>(usable?.base ?? initial);
  const latest = useRef(record);
  // True when a draft can be in the store, so a form with no change deletes it.
  const stored = useRef(usable !== undefined);
  const removed = useRef(false);
  const box = useRef<HTMLDivElement>(null);
  const discardButton = useRef<HTMLButtonElement>(null);
  const afterRender = useAfterRender();

  const clearTimer = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = undefined;
  }, []);

  const put = useCallback(
    (next: ItemRecord, updatedAt: string) => {
      if (removed.current) return;
      stored.current = true;
      written.current = next;
      writtenAt.current = updatedAt;
      saveFormDraft({ id, record: next, base: base.current, updatedAt }).then(
        // A draft in memory does not live through a reload, so the warning stays.
        () => written.current === next && latest.current === next && !useStorage.getState().inMemory && setUnwritten(false),
        (e) => {
          console.error("The draft of the form could not be written:", e);
          if (written.current === next) written.current = null;
        },
      );
    },
    [id],
  );

  // Writes a change that waits at once.
  const flush = useCallback(() => {
    if (timer.current === undefined) return;
    clearTimer();
    put(latest.current, new Date().toISOString());
  }, [clearTimer, put]);

  // A draft that is the same as the saved item is deleted at open.
  useEffect(() => {
    if (opened !== undefined && usable === undefined) void loggedDelete(deleteFormDraft(id));
  }, [id, opened, usable]);

  useEffect(() => {
    latest.current = record;
    if (!changed) {
      // The user reversed each change, or discarded them: there is nothing to keep. The note goes too, because it would
      // say what is not true (homebrew-forms.md "The draft note").
      clearTimer();
      setUnwritten(false);
      setNote(null);
      if (stored.current && !removed.current) {
        stored.current = false;
        written.current = null;
        void loggedDelete(deleteFormDraft(id));
      }
      return;
    }
    if (record === written.current) return;
    setUnwritten(true);
    clearTimer();
    timer.current = setTimeout(flush, DRAFT_WAIT);
  }, [record, changed, id, clearTimer, flush]);

  // A page that goes to the background can be discarded, so the change that waits is written at once.
  useEffect(() => {
    const onVisibility = () => document.visibilityState === "hidden" && flush();
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", flush);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", flush);
    };
  }, [flush]);
  useEffect(() => clearTimer, [clearTimer]);

  const remove = useCallback(async () => {
    removed.current = true;
    clearTimer();
    await loggedDelete(deleteFormDraft(id));
  }, [id, clearTimer]);

  // A change after Discard takes the toast and its Undo away: an Undo then would replace the new change.
  const setRecord = useCallback((next: ItemRecord) => {
    setRecordNow(next);
    setDiscarded(null);
  }, []);

  const discard = () => {
    // The time of the draft that Undo writes back: the time of the last write, or now for a change that waits.
    const updatedAt = timer.current === undefined ? writtenAt.current : new Date().toISOString();
    clearTimer();
    setDiscarded({ record, base: base.current, updatedAt });
    setToastKey((key) => key + 1);
    setNote(null);
    base.current = initial;
    setRecordNow(initial);
    setStart(initial);
    // The Discard button goes with the note, so the focus goes to Undo. The Toast of @orc-alchemy/ui gives no ref to
    // its action button.
    afterRender(() => document.querySelector<HTMLElement>(".ui-toast-action")?.focus());
  };

  const undo = (back: Discarded) => {
    base.current = back.base;
    latest.current = back.record;
    setUnwritten(true);
    // One time for the draft and the note, so a reload shows the time that the note shows.
    put(back.record, back.updatedAt);
    setRecordNow(back.record);
    setStart(back.record);
    setNote({ time: back.updatedAt, base: back.base });
    setDiscarded(null);
    afterRender(() => discardButton.current?.focus());
  };

  // The note goes away, so the focus goes to the first control after it.
  const close = () => {
    const at = box.current;
    const next =
      at &&
      [...(at.parentElement?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])].find(
        (el) => at.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING && !at.contains(el),
      );
    next?.focus();
    setNote(null);
  };

  const shown = note && (
    <div ref={box}>
      <AlertNotes>
        <AlertNote tone="info" onDismiss={close}>
          This form has your changes from <span className="whitespace-nowrap">{draftTime(note.time)}</span>. They are not saved.
          {!isNew && !sameRecord(note.base, initial) && ` The saved ${one} changed after that. A Save replaces it.`}{" "}
          <Button ref={discardButton} variant="link" onClick={discard}>
            Discard changes
          </Button>
        </AlertNote>
      </AlertNotes>
    </div>
  );

  // Only a form that opened with a draft has Discard changes, so only it has this status region. It stays for the life
  // of the form, also after the note goes, so the region is in the page before its text and Undo can show in it.
  const toast = usable && (
    <Toast status={discarded ? "Discarded the changes." : ""} statusKey={toastKey} action={discarded && { label: "Undo", onClick: () => undo(discarded) }} />
  );

  return { record, setRecord, start, unwritten, remove, note: shown, toast };
}
