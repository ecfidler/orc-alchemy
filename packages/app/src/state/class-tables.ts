// The engine parts of the Compendium entries of the pack classes, kept between
// sessions (ORC-408, docs/design/compendium.md, "The wait for the table of a
// pack class"). The engine takes some seconds to make the level table of a
// class with a large pack, so the app stores the made parts of each class in
// localStorage under one key. The stored parts are for one build of the app and
// one content (the fingerprint of homebrew.ts): parts of another build or
// another content read as none, and the next write replaces them. A build with
// no commit (VITE_BUILD_COMMIT), such as the dev server, stores nothing, because
// a change to the code that makes the table would not replace the stored parts.
// When localStorage cannot be read or written, the entry has its wait again.
import type { ClassEntryParts } from "../compendium/class-steps.ts";

/** The localStorage key of the stored parts. */
export const CLASS_TABLES_KEY = "alchemy-class-tables";

interface Stored {
  /** What the entries were made with (madeWith). */
  made: string;
  /** The parts by class key. */
  entries: Record<string, ClassEntryParts>;
}

/** The build of the app and the content, as one text; null for a build with no commit. */
function madeWith(fingerprint: string): string | null {
  const build = import.meta.env.VITE_BUILD_COMMIT;
  return build ? JSON.stringify([build, fingerprint]) : null;
}

const isStored = (value: unknown): value is Stored =>
  typeof value === "object" &&
  value !== null &&
  typeof (value as Stored).made === "string" &&
  typeof (value as Stored).entries === "object" &&
  (value as Stored).entries !== null;

/** True for parts of the right form: the list of the proficiencies, and a table with columns and rows, or null. */
function isParts(value: unknown): value is ClassEntryParts {
  if (typeof value !== "object" || value === null) return false;
  const { proficiencies, table } = value as ClassEntryParts;
  return Array.isArray(proficiencies) && (table === null || (typeof table === "object" && Array.isArray(table.columns) && Array.isArray(table.rows)));
}

/** The stored entries that were made with `made`. A value that is not well formed, or of another build or content, reads as none. */
function read(made: string): Stored["entries"] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(CLASS_TABLES_KEY) ?? "null");
    return isStored(value) && value.made === made ? value.entries : {};
  } catch {
    return {};
  }
}

/** The stored parts of the class with the key for the content with the fingerprint; undefined when there are none. */
export function storedClassEntry(fingerprint: string, key: string): ClassEntryParts | undefined {
  const made = madeWith(fingerprint);
  if (made === null) return undefined;
  const entries = read(made);
  return Object.hasOwn(entries, key) && isParts(entries[key]) ? entries[key] : undefined;
}

/** Stores the parts of the class with the key for the content with the fingerprint, with the other parts of that content. */
export function storeClassEntry(fingerprint: string, key: string, parts: ClassEntryParts): void {
  const made = madeWith(fingerprint);
  if (made === null) return;
  try {
    localStorage.setItem(CLASS_TABLES_KEY, JSON.stringify({ made, entries: { ...read(made), [key]: parts } } satisfies Stored));
  } catch {
    // Not stored: the next visit has the wait.
  }
}
