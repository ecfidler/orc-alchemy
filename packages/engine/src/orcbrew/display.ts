// Stored values as the import log shows them: plain JSON data and EDN text.
// Spec: docs/design/2014-engine.md ("`.orcbrew` pipeline, conflict
// settlement, and static validation"). Port of orcpub.facade.plain/->plain
// and of the pr-str calls of import_validation.cljs.

import { isEdnKeyword, printEdn, symbolString } from "../edn/index.ts";
import { compositeEntries, isStoredMap, isStoredSet, listItems, type StoredValue, setItems, untag } from "./stored.ts";
import { storedToEdn } from "./stored-edn.ts";

/** A place in stored data: a stored map key, or the index of a vector item. */
export type StoredPath = readonly (string | number)[];

function plainScalar(value: string): unknown {
  const edn = storedToEdn(value);
  if (edn === null || typeof edn !== "object") return edn;
  if (isEdnKeyword(edn)) return untag(value);
  if (edn.kind === "symbol") return symbolString(edn);
  if (edn.kind === "char") return edn.value;
  return printEdn(edn);
}

/** A stored value as plain data: a keyword is "ns/name", a set is a sorted array, and a map has string keys. */
export function plainValue(value: StoredValue): unknown {
  if (typeof value === "string") return plainScalar(value);
  if (value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map(plainValue);
  if (isStoredMap(value)) {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key === "~_" ? "nil" : String(plainScalar(key)), plainValue(item)]));
  }
  if (isStoredSet(value)) return setItems(value).map(plainValue).sort();
  return listItems(value)?.map(plainValue) ?? prStr(value);
}

/** The text of a map key: "ns/name" for a keyword, and the text itself for a string. */
export const plainKey = (key: string): string => String(plainScalar(key) ?? "");

/** A place as plain data. */
export const plainPath = (path: StoredPath): unknown[] => path.map((step) => (typeof step === "number" ? step : plainScalar(step)));

/** A stored value as Clojure's pr-str writes it: EDN with ", " between map entries. */
export function prStr(value: StoredValue): string {
  if (value === null || typeof value !== "object") return printEdn(storedToEdn(value));
  const sequence = (items: StoredValue[]) => items.map(prStr).join(" ");
  if (Array.isArray(value)) return `[${sequence(value)}]`;
  if (isStoredMap(value)) {
    return `{${Object.entries(value)
      .map(([key, item]) => `${prStr(key)} ${prStr(item)}`)
      .join(", ")}}`;
  }
  if (isStoredSet(value)) return `#{${sequence(setItems(value))}}`;
  const list = listItems(value);
  if (list !== undefined) return `(${sequence(list)})`;
  const flat = compositeEntries(value);
  if (flat === undefined) return printEdn(storedToEdn(value));
  const entries = flat.flatMap((key, i) => (i % 2 === 0 ? [`${prStr(key)} ${prStr(flat[i + 1] ?? null)}`] : []));
  return `{${entries.join(", ")}}`;
}
