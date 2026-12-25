// The record types with an option key from the name. It is in a file of its
// own, so that the main chunk of the app does not get the rest of the
// content (orcbrew/stored-helpers.ts).

/** Record types whose chosen option key may match `nameToKey(record.name)`. */
export const KEYED_BY_NAME_TYPES_2014: ReadonlySet<string> = new Set(["backgrounds", "subraces", "subclasses", "invocations", "boons"]);
