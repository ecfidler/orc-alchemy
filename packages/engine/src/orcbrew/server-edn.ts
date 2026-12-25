// The responses of the old server: EDN text with characters or custom magic
// items. Spec: docs/design/2014-engine.md ("Legacy DMV character and
// magic-item import/export"). Port of readServerEdn in facade.cljs of the
// fork.

import { type EdnValue, parseEdn } from "../edn/index.ts";
import { isStoredMap, type StoredMap } from "./stored.ts";
import { ednToStored } from "./stored-edn.ts";

/** The old client read only the first form of a response. */
const FIRST_FORM = { trailing: "ignore" } as const;

const itemsOf = (value: EdnValue): readonly EdnValue[] | undefined => {
  if (typeof value !== "object" || value === null) return undefined;
  if (value.kind === "list" || value.kind === "vector") return value.items;
  return value.kind === "map" ? [value] : undefined;
};

/**
 * The maps in the EDN text of an old server response, in the stored form. A
 * list or a vector, as for all characters or all magic items, gives one for
 * each entry, and a map gives an array of one. Throws an EdnParseError with
 * the line and the column for a text that is not EDN, and an Error for a
 * value that is not a list, a vector or a map, or that has an entry that is
 * not a map.
 */
export function readServerEdn(text: string): StoredMap[] {
  const items = itemsOf(parseEdn(text, FIRST_FORM));
  if (items === undefined) throw new Error("The server response is not an EDN list, vector or map.");
  return items.map((item, i) => {
    const stored = ednToStored(item);
    if (!isStoredMap(stored)) throw new Error(`Entry ${i + 1} of the server response is not a map.`);
    return stored;
  });
}
