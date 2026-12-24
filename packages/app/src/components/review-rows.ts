// The state of the rows of the Review uses page of a pack (ReviewUses.tsx) and of the page Review abilities: Magic items
// (ReviewAbilities.tsx, ORC-569): what the user changed in each row, the boxes of the toolbar,
// and a Save with its error (docs/design/homebrew-forms.md, "Review uses page").
import { useCallback, useMemo, useState } from "react";

/** The text of an error of a read or a write. */
export const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

/**
 * The drafts of the rows that the page shows. `start` gives the draft of a row at the start: pass a function of the
 * module, which stays the same. The changes to a row stay while Show skipped hides and shows it. The page compares
 * `drafts` with `starts` for its question before the user leaves it.
 */
export function useReviewRows<Row extends { id: string }, Draft extends { checked: boolean }>(
  rows: Row[],
  skipped: string[],
  start: (row: Row, skipped: boolean) => Draft,
) {
  const starts = useMemo(() => new Map(rows.map((row) => [row.id, start(row, skipped.includes(row.id))])), [rows, skipped, start]);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** The draft of a shown row by its id; undefined for a row that does not show. */
  const byId = (id: string) => (starts.has(id) ? (drafts[id] ?? starts.get(id)) : undefined);
  const draftOf = (row: Row) => byId(row.id)!;
  const allChecked = rows.length > 0 && rows.every((row) => draftOf(row).checked);
  // The box of all the rows is mixed when some rows are checked, as the box in the On heading of the page of a pack.
  const someChecked = !allChecked && rows.some((row) => draftOf(row).checked);

  const change = useCallback((id: string, next: (draft: Draft) => Draft) => setDrafts((all) => ({ ...all, [id]: next(all[id] ?? starts.get(id)!) })), [starts]);
  const checkAll = (checked: boolean) =>
    setDrafts((all) => ({ ...all, ...Object.fromEntries(rows.map((row) => [row.id, { ...(all[row.id] ?? starts.get(row.id)!), checked }])) }));

  /** Runs a write. An error shows in the bar, and the rows stay as they are. A write that works starts the rows again. */
  async function save(write: () => Promise<void>) {
    setError(null);
    setSaving(true);
    try {
      await write();
    } catch (e) {
      setError(message(e));
      setSaving(false);
    }
  }

  return { starts, drafts, byId, draftOf, allChecked, someChecked, change, checkAll, saving, error, clearError: () => setError(null), save };
}
