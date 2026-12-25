// The drafts of the homebrew forms (ORC-514, docs/design/homebrew-forms.md
// "The draft of a form"): one record per form with changes that are not
// saved, in the formDrafts store of the characters database. A stored record
// is read back as unknown, and readFormDraft checks its shape. A write or a
// delete that fails is thrown, but not reported in useStorage: the "save
// failed" alert of the shell is about the characters, and a draft is not one.

import { untag } from "@orc-alchemy/engine/2014/stored";
import { isMap } from "../engine/content.ts";
import type { StoredMap } from "../engine/engine-2014.ts";
import { run } from "./characters.ts";

// True after the first operation on the drafts. clearFormDrafts does nothing before it, so a test that does not use
// the drafts does not open the database.
let used = false;

function drafts<T>(op: Parameters<typeof run<T>>[0]): Promise<T> {
  used = true;
  return run(op);
}

export interface FormDraft {
  /** The id of the draft: newDraftId, packItemDraftId or magicItemDraftId. */
  id: string;
  /** The record of the form. */
  record: StoredMap;
  /** The saved record that the form started with. */
  base: StoredMap;
  /** The ISO time of the last write. */
  updatedAt: string;
}

/**
 * The id of the draft of the form of a new item, by the route name of the form type: `new/<type>`. The other ids start
 * with "pack/" or "magicItems/", so a stored item with the key "new" does not share it.
 */
export const newDraftId = (type: string) => `new/${type}`;

const packPrefix = (pack: string) => `pack/${encodeURIComponent(pack)}/`;

/**
 * The id of the draft of the form of a stored pack item: `pack/<pack>/<content type>/<key>`, URI-encoded, so a "/" in a
 * pack name does not make two ids the same. The content type and the key can be Transit-tagged or not: the id is the
 * same, so the form (with the untagged names) and the delete of the item (with the tagged ones) find the same draft.
 */
export const packItemDraftId = (pack: string, contentType: string, key: string) =>
  `${packPrefix(pack)}${encodeURIComponent(untag(contentType))}/${encodeURIComponent(untag(key))}`;

/** The id of the draft of the form of a stored custom magic item, a type stored outside packs: `magicItems/<key>`, by its store. */
export const magicItemDraftId = (key: string) => `magicItems/${encodeURIComponent(key)}`;

/** True when the stored record is a draft that the form can use. */
function isDraft(record: unknown): record is FormDraft {
  return (
    isMap(record) &&
    typeof record.id === "string" &&
    isMap(record.record) &&
    isMap(record.base) &&
    typeof record.updatedAt === "string" &&
    !Number.isNaN(Date.parse(record.updatedAt))
  );
}

/** The draft with the id, or undefined when there is none or the stored record is not a draft. */
export async function readFormDraft(id: string): Promise<FormDraft | undefined> {
  const record = await drafts((db) => db.get("formDrafts", id));
  return isDraft(record) ? record : undefined;
}

export function saveFormDraft(draft: FormDraft): Promise<void> {
  return drafts((db) => db.write([{ store: "formDrafts", put: draft }]));
}

export function deleteFormDraft(id: string): Promise<void> {
  return drafts((db) => db.write([{ store: "formDrafts", delete: id }]));
}

/** Deletes each draft whose id passes the filter. */
async function deleteDraftsWhere(match: (id: string) => boolean): Promise<void> {
  const ids = (await drafts((db) => db.getAll("formDrafts")))
    .flatMap((record) => (isMap(record) && typeof record.id === "string" ? [record.id] : []))
    .filter(match);
  if (ids.length > 0) await drafts((db) => db.write(ids.map((id) => ({ store: "formDrafts" as const, delete: id }))));
}

/** Deletes the draft of each item of the pack. */
export function deletePackDrafts(pack: string): Promise<void> {
  const prefix = packPrefix(pack);
  return deleteDraftsWhere((id) => id.startsWith(prefix));
}

/**
 * Deletes each draft. For the tests only: test-setup.ts calls it after each test, so the draft of a form in one test
 * does not open in the next test of the file.
 */
export const clearFormDrafts = async (): Promise<void> => {
  if (used) await deleteDraftsWhere(() => true);
};

/**
 * Waits for a delete of drafts, and logs it when it fails. The caller goes on all the same: a draft that stays is only
 * a draft, and the form, the item or the pack is gone.
 */
export const loggedDelete = (deletes: Promise<void>): Promise<void> => deletes.catch((e) => console.error("The form draft could not be deleted:", e));
