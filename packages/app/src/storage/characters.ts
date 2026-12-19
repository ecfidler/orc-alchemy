// Local-first character storage (doc 03 §Storage): one IndexedDB record per
// character holding its dmv-character envelope, a summaries index for the
// list page, and drafts of unsaved changes. The same database holds the
// homebrew packs and custom magic items (packs.ts). When IndexedDB is unavailable or
// fails, as in some private windows, storage moves to memory for the rest of
// the session and useStorage says so. A request that fails after that is
// thrown to the caller. useStorage reports a failed write; a failed read is
// for its caller to report, since nothing unsaved is at risk.
import { create } from "zustand";
import { hasCustomItems } from "../engine/custom.ts";
import type { Rules, StrictEntity } from "../engine/engine.ts";
import type { FILE_VERSION } from "../engine/import.ts";
import type { Sheet } from "../engine/sheet.ts";

/** The dmv-character envelope (doc 03), as stored. */
export interface CharacterRecord {
  format: "dmv-character";
  /** The app saves FILE_VERSION (ORC-137). A record saved before then keeps version 1 until its next save; the two have the same fields. */
  version: 1 | typeof FILE_VERSION;
  rules: Rules;
  id: string;
  name: string | null;
  updatedAt: string;
  /** The old app's id, kept for reference. */
  legacyId: string | null;
  entity: StrictEntity;
  /**
   * The character's own customized options (ORC-133), a single-plugin map in
   * the form of a stored pack's plugin. Only this character builds against
   * them. A record without it has none.
   */
  custom?: object;
}

/** What the list page shows for a character. Content keys are qualified by edition, as "2014/fighter". */
export interface CharacterSummary {
  id: string;
  rules: Rules;
  name: string | null;
  race: string | null;
  classes: { key: string; name: string; level: number }[];
  portrait: string | null;
  updatedAt: string;
  /**
   * The fingerprint of the homebrew the summary was built with (homebrew.ts).
   * With custom content, it also holds customHash (summaryFingerprint).
   * A summary written before ORC-115 has none.
   */
  fingerprint?: string;
  /** The customHash of the record's custom content; absent with none. */
  customHash?: string;
}

/** Unsaved changes to a character, kept until autosave writes its record. */
export interface Draft {
  id: string;
  entity: StrictEntity;
  /** The custom content that belongs with the entity; absent with none. */
  custom?: object;
  updatedAt: string;
}

/** outdated: another tab upgraded the database, so this tab can no longer use it until it reloads. */
export const useStorage = create<{ inMemory: boolean; failed: boolean; outdated: boolean }>(() => ({
  inMemory: false,
  failed: false,
  outdated: false,
}));

/** Counts writes to the summaries index, so the list page can re-read it when it changes. */
export const useSummariesVersion = create<number>(() => 0);
const summariesChanged = () => useSummariesVersion.setState((version) => version + 1, true);

/** A short hash of the custom content, for a character summary's fingerprint; undefined with no items. */
export function customHash(custom: object | undefined): string | undefined {
  if (!hasCustomItems(custom)) return undefined;
  // FNV-1a, 32 bits.
  const text = JSON.stringify(custom);
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36);
}

/**
 * The fingerprint of a character summary: the homebrew fingerprint, and,
 * when the character has custom content, its customHash.
 */
export function summaryFingerprint(homebrewFingerprint: string, hash: string | undefined): string {
  return hash === undefined ? homebrewFingerprint : `${homebrewFingerprint}+custom:${hash}`;
}

/** The summary of a record; fingerprint is the homebrew fingerprint, and the record's custom content is added to it. */
function toSummary(record: CharacterRecord, sheet: Sheet, fingerprint: string): CharacterSummary {
  const hash = customHash(record.custom);
  return {
    id: record.id,
    rules: record.rules,
    name: sheet.name,
    race: sheet.race,
    classes: sheet.classes.map((c) => ({ key: `${record.rules}/${c.key}`, name: c.name, level: c.level })),
    portrait: sheet.portrait,
    updatedAt: record.updatedAt,
    fingerprint: summaryFingerprint(fingerprint, hash),
    ...(hash === undefined ? {} : { customHash: hash }),
  };
}

/**
 * Writes a character's record and its summary together. fingerprint names
 * the homebrew the sheet was built with; the summary's fingerprint also
 * names the record's custom content.
 */
export function saveCharacter(record: CharacterRecord, sheet: Sheet, fingerprint: string): Promise<void> {
  return write([
    { store: "characters", put: record },
    { store: "summaries", put: toSummary(record, sheet, fingerprint) },
  ]).then(summariesChanged);
}

/**
 * Writes rebuilt summaries in one transaction, and leaves the records as they
 * are. A summary is written only if its record is still stored as it was
 * built, so a character deleted or saved since keeps what that wrote. A
 * failed write is thrown, but not reported in useStorage: no character is
 * lost. Each fingerprint is the homebrew fingerprint, as in saveCharacter.
 */
export function saveSummaries(summaries: { record: CharacterRecord; sheet: Sheet; fingerprint: string }[]): Promise<void> {
  return run((db) => db.putSummaries(summaries.map(({ record, sheet, fingerprint }) => toSummary(record, sheet, fingerprint)))).then(summariesChanged);
}

export function getCharacter(id: string): Promise<CharacterRecord | undefined> {
  return run((db) => db.get("characters", id) as Promise<CharacterRecord | undefined>);
}

/** Deletes a character's record, summary and draft. */
export function deleteCharacter(id: string): Promise<void> {
  return write([
    { store: "characters", delete: id },
    { store: "summaries", delete: id },
    { store: "drafts", delete: id },
  ]).then(summariesChanged);
}

export function listCharacters(): Promise<CharacterRecord[]> {
  return run((db) => db.getAll("characters") as Promise<CharacterRecord[]>);
}

export function listSummaries(): Promise<CharacterSummary[]> {
  return run((db) => db.getAll("summaries") as Promise<CharacterSummary[]>);
}

export function saveDraft(draft: Draft): Promise<void> {
  return write([{ store: "drafts", put: draft }]);
}

export function getDraft(id: string): Promise<Draft | undefined> {
  return run((db) => db.get("drafts", id) as Promise<Draft | undefined>);
}

export function deleteDraft(id: string): Promise<void> {
  return write([{ store: "drafts", delete: id }]);
}

type StoreName = "characters" | "summaries" | "drafts" | "packs" | "magicItems" | "formDrafts";
const storeNames: StoreName[] = ["characters", "summaries", "drafts", "packs", "magicItems", "formDrafts"];
type Write = { store: StoreName; put: { id: string } } | { store: StoreName; delete: string };

interface Backend {
  get(store: StoreName, id: string): Promise<unknown>;
  getAll(store: StoreName): Promise<unknown[]>;
  /** Applies the writes in one transaction. */
  write(writes: Write[]): Promise<void>;
  /** In one transaction, puts each summary whose record is stored with the summary's updatedAt. */
  putSummaries(summaries: CharacterSummary[]): Promise<void>;
}

const builtFrom = (summary: CharacterSummary, record: unknown) => (record as CharacterRecord | undefined)?.updatedAt === summary.updatedAt;

let backend: Promise<Backend> | undefined;

/** Runs op on IndexedDB, or on memory if IndexedDB does not open. Exported for packs.ts and form-drafts.ts; packs.ts uses write also. */
export async function run<T>(op: (db: Backend) => Promise<T>): Promise<T> {
  backend ??= openIndexedDb().catch(toMemory);
  return op(await backend);
}

/** Applies the writes in one transaction, and reports in useStorage if they fail. */
export async function write(writes: Write[]): Promise<void> {
  try {
    await run((db) => db.write(writes));
  } catch (e) {
    useStorage.setState({ failed: true });
    throw e;
  }
}

function toMemory(reason: unknown): Backend {
  console.warn("Character storage is in memory:", reason);
  useStorage.setState({ inMemory: true });
  const stores = new Map(storeNames.map((name) => [name, new Map<string, unknown>()]));
  return {
    get: async (store, id) => stores.get(store)!.get(id),
    getAll: async (store) => [...stores.get(store)!.values()],
    write: async (writes) => {
      for (const w of writes) {
        if ("put" in w) stores.get(w.store)!.set(w.put.id, w.put);
        else stores.get(w.store)!.delete(w.delete);
      }
    },
    putSummaries: async (summaries) => {
      for (const s of summaries) if (builtFrom(s, stores.get("characters")!.get(s.id))) stores.get("summaries")!.set(s.id, s);
    },
  };
}

function openIndexedDb(): Promise<Backend> {
  return new Promise((resolve, reject) => {
    // Version 2 adds packs, version 3 magicItems, and version 4 formDrafts (ORC-514). An upgrade creates only the stores
    // not there yet, so it keeps the others' records.
    const request = indexedDB.open("alchemy-5e", 4);
    request.onupgradeneeded = () => {
      for (const name of storeNames) {
        if (!request.result.objectStoreNames.contains(name)) request.result.createObjectStore(name, { keyPath: "id" });
      }
    };
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error("IndexedDB is blocked"));
    request.onsuccess = () => {
      const db = request.result;
      // Closes this connection when another tab opens a later version, so its upgrade is not blocked.
      db.onversionchange = () => {
        db.close();
        useStorage.setState({ outdated: true });
      };
      const read = (store: StoreName, query: (s: IDBObjectStore) => IDBRequest) =>
        new Promise<unknown>((resolve, reject) => {
          const r = query(db.transaction(store).objectStore(store));
          r.onsuccess = () => resolve(r.result);
          r.onerror = () => reject(r.error);
        });
      resolve({
        get: (store, id) => read(store, (s) => s.get(id)),
        getAll: (store) => read(store, (s) => s.getAll()) as Promise<unknown[]>,
        write: (writes) =>
          new Promise((resolve, reject) => {
            const tx = db.transaction([...new Set(writes.map((w) => w.store))], "readwrite");
            for (const w of writes) {
              if ("put" in w) tx.objectStore(w.store).put(w.put);
              else tx.objectStore(w.store).delete(w.delete);
            }
            tx.oncomplete = () => resolve();
            // A failed request aborts the transaction; tx.error is set by then.
            tx.onabort = () => reject(tx.error);
          }),
        putSummaries: (summaries) =>
          new Promise((resolve, reject) => {
            const tx = db.transaction(["characters", "summaries"], "readwrite");
            for (const summary of summaries) {
              const r = tx.objectStore("characters").get(summary.id);
              r.onsuccess = () => {
                if (builtFrom(summary, r.result)) tx.objectStore("summaries").put(summary);
              };
            }
            tx.oncomplete = () => resolve();
            tx.onabort = () => reject(tx.error);
          }),
      });
    };
  });
}
