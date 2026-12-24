// The skipped rows of the Review uses page (ORC-207,
// docs/design/homebrew-forms.md, "Review uses page"). A row with suggested
// uses that the user leaves unchecked at a Save is skipped: the page hides
// it until the user turns on "Show skipped". Skipped rows are state of this
// browser only, as the theme is. They are in localStorage under one key, by
// pack name, and never go into a stored pack or an .orcbrew export. A row is
// named by its id (review-uses.ts), which holds its item and its feature. The
// id of a row of a resource, an option or a selection (ORC-480) ends with its
// kind, so the ids of the rows of plain uses stay as they were.
// When localStorage cannot be read or written, as in some private windows,
// the skipped rows stay in memory until the page reloads.
// The skipped rows of the page Review abilities: Magic items (ORC-569) have a
// key of their own, because a magic item is in no pack and a pack can have any
// name. They are the keys of the magic items, in one list.
import { create } from "zustand";

/** The localStorage key of the skipped rows. */
export const SKIPPED_USES_KEY = "skipped-uses";

/** The ids of the skipped rows, by pack name. */
export type SkippedUses = Record<string, string[]>;

/** The localStorage key of the skipped magic items. */
export const SKIPPED_ITEMS_KEY = "skipped-magic-items";

const isIds = (value: unknown): value is string[] => Array.isArray(value) && value.every((id) => typeof id === "string");

/** A value that is not well formed reads as none. */
function toSkippedUses(value: unknown): SkippedUses {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return {};
  return Object.fromEntries(Object.entries(value).filter((entry): entry is [string, string[]] => isIds(entry[1])));
}

/** A store in localStorage under `key`. `parse` makes the state from a stored value, or from null for none. An empty state has no key. */
function localStore<T extends object>(key: string, parse: (value: unknown) => T) {
  const read = (): T => {
    try {
      return parse(JSON.parse(localStorage.getItem(key) ?? "null"));
    } catch {
      return parse(null);
    }
  };
  const use = create<T>(() => read());
  const reload = () => use.setState(read(), true);
  const set = (next: T) => {
    try {
      if (Object.keys(next).length === 0) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(next));
    } catch {
      // Kept in memory only.
    }
    use.setState(next, true);
  };
  // A change in another tab shows here too.
  if (typeof window !== "undefined") {
    window.addEventListener("storage", (event) => {
      if (event.key === key || event.key === null) reload();
    });
  }
  return { use, set, reload };
}

const uses = localStore(SKIPPED_USES_KEY, toSkippedUses);
const items = localStore<string[]>(SKIPPED_ITEMS_KEY, (value) => (isIds(value) ? value : []));

export const useSkippedUses = uses.use;
/** The keys of the skipped magic items. */
export const useSkippedItems = items.use;

const NONE: string[] = [];

/** The ids of the pack's skipped rows. */
export const skippedOf = (skipped: SkippedUses, pack: string): string[] => skipped[pack] ?? NONE;

/** Makes the rows `skip` skipped, and the rows `keep` not skipped, in the pack. */
export function setSkipped(pack: string, skip: string[], keep: string[]) {
  const before = skippedOf(useSkippedUses.getState(), pack);
  replaceSkipped(pack, [...new Set([...before.filter((id) => !keep.includes(id)), ...skip])]);
}

/** Makes the rows `ids`, and no other rows, skipped in the pack: after a write that moves features, and for Undo. */
export function replaceSkipped(pack: string, ids: readonly string[]) {
  const { [pack]: _old, ...others } = useSkippedUses.getState();
  const next = ids.length === 0 ? others : { ...others, [pack]: [...ids] };
  uses.set(next);
}

/** Forgets the skipped rows of a pack, when the pack is deleted. */
export function forgetSkipped(pack: string) {
  const { [pack]: forgotten, ...others } = useSkippedUses.getState();
  if (forgotten !== undefined) uses.set(others);
}

/** Makes the magic items with these keys, and no others, skipped. */
export const replaceSkippedItems = (keys: readonly string[]) => items.set([...keys]);

/** Forgets the skipped row of a magic item, when the item is deleted or a rename gives it a new key. */
export function forgetSkippedItem(key: string) {
  const skipped = useSkippedItems.getState();
  if (skipped.includes(key)) replaceSkippedItems(skipped.filter((other) => other !== key));
}

/** Reads the skipped rows again from localStorage, for tests of a reload. */
export function reloadSkipped() {
  uses.reload();
  items.reload();
}
