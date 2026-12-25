// What the tests of the .orcbrew pipeline share: the fixtures, and a form of
// a result that does not depend on the order of a Clojure map.

import { existsSync, readdirSync, readFileSync } from "node:fs";

const DIR = new URL("../../../../fixtures/orcbrew/", import.meta.url);

/** The text of a fixture. */
export const read = (name: string): string => readFileSync(new URL(name, DIR), "utf8");

export const FIXTURES: readonly string[] = readdirSync(DIR).filter((name) => name.endsWith(".orcbrew"));

/** A private export of the owner, which is not in the repository. A test can show its counts, and not its content. */
export const PRIVATE = "private/all-content3.orcbrew";
export const HAS_PRIVATE = existsSync(new URL(PRIVATE, DIR));

/** A copy with the keys of each object, and the items of each Transit set, in order. */
export function sorted(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sorted);
  if (typeof value !== "object" || value === null) return value;
  const entries = Object.entries(value).map(([key, item]) => [key, key === "~#set" ? bySortedText(item as unknown[]) : sorted(item)] as const);
  return Object.fromEntries(entries.sort(([a], [b]) => (a < b ? -1 : 1)));
}

/** Each item as text, in order. */
export const bySortedText = (items: readonly unknown[]) => items.map((item) => JSON.stringify(sorted(item))).sort();
