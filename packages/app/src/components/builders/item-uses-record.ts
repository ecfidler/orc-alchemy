// The uses fields of the magic item form in the record of the form (ORC-568, docs/design/homebrew-forms.md "The Uses
// section of the magic item form"). The record of a form is its state: the draft store, the changed check and the
// problems read it. The fields can hold a value that is not valid, or that a cleared Uses field hides, and the stored
// uses cannot. Thus the fields as typed are in the record under one key of the form, USES_DRAFT, and the two stored keys
// (items/homebrew-uses.ts) stay as they were until Save. At Save, BuilderType.toStore turns the key into the two stored
// keys, so it never reaches the store, an export or the engine.

import { tag } from "@orc-alchemy/engine/2014/stored";
import { isMap, sameRecord } from "../../engine/content.ts";
import type { StoredMap } from "../../engine/engine-2014.ts";
import { homebrewConsumable, homebrewUses, withHomebrewUses } from "../../items/homebrew-uses.ts";
import { readUsesDraft, storedNames, type UsesDraft, type UsesProblems, usesDraft } from "../../items/uses-form.ts";
import type { ItemRecord, Problem } from "./fields.tsx";

/** The key of the fields as typed, without the "~:". Only the record of an open form and its stored draft have it. */
export const USES_DRAFT = "orc-alchemy.form/uses";

/** The fields of the uses that the record stores. Each option has its stored name, which Save needs after a change of the name. */
function storedDraft(record: ItemRecord): UsesDraft {
  const draft = usesDraft(homebrewUses(record), homebrewConsumable(record) ?? false);
  return { ...draft, options: draft.options.map((row) => ({ ...row, stored: row.name })) };
}

/** The uses fields of a record: as typed, or else from the stored uses. */
export function usesDraftOf(record: ItemRecord): UsesDraft {
  const typed = record[tag(USES_DRAFT)];
  return isMap(typed) ? { ...usesDraft(undefined, false), ...(typed as Partial<UsesDraft>) } : storedDraft(record);
}

/** The record with the fields as typed. Fields that are the same as the stored uses are no change, thus the key goes. */
export function withUsesDraft(record: ItemRecord, draft: UsesDraft): ItemRecord {
  const { [tag(USES_DRAFT)]: _, ...rest } = record;
  // The draft is plain JSON, and storeUsesDraft takes it out of the record.
  return sameRecord(draft, storedDraft(record)) ? rest : { ...record, [tag(USES_DRAFT)]: draft as unknown as StoredMap };
}

/** The record to store: the fields as typed become the two stored keys. A record with no change of the fields keeps its keys as they are. */
export function storeUsesDraft(record: ItemRecord): ItemRecord {
  if (!(tag(USES_DRAFT) in record)) return record;
  const { [tag(USES_DRAFT)]: _, ...rest } = record;
  const draft = usesDraftOf(record);
  const { uses, consumable } = readUsesDraft(draft);
  return withHomebrewUses(rest, uses, consumable, storedNames(draft));
}

/** The problems of the fields as typed, each at [USES_DRAFT, field]. The stored uses have none. */
export function usesDraftProblems(record: ItemRecord): Problem[] {
  if (!(tag(USES_DRAFT) in record)) return [];
  return Object.entries(readUsesDraft(usesDraftOf(record)).problems).map(([field, text]) => ({ path: [USES_DRAFT, field], text }));
}

/** The problems by field, for ItemUsesFields. */
export const usesFieldProblems = (problems: Problem[]): UsesProblems =>
  Object.fromEntries(problems.flatMap((problem) => (problem.path[0] === USES_DRAFT && "text" in problem ? [[String(problem.path[1]), problem.text]] : [])));
