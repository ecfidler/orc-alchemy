// Shared helpers for the SRD 5.2.1 import scripts (ORC-224, ORC-236).

import { readFileSync } from "node:fs";
import { join } from "node:path";

/** An upstream record: the scripts read only the fields that they need. */
// biome-ignore lint/suspicious/noExplicitAny: the upstream JSON has no types, and each read names its field.
export type UpstreamRecord = Record<string, any>;

/** The text of an upstream description: one string, with no indent at the start of a line and no line break in a sentence. */
export function text(value: unknown): string {
  const joined = Array.isArray(value) ? value.join("\n") : String(value ?? "");
  return joined
    .split("\n")
    .map((line) => line.trim())
    .join("\n")
    .replace(/\n(?=[a-z])/g, " ") // A line break in a sentence, from the upstream copy of the PDF.
    .trim();
}

/** The fields that start each record: the key and the name, and the upstream index in `source`. */
export const head = (u: UpstreamRecord, name = u.name as string) => ({ key: u.index as string, name, source: { index: u.index as string } });

/** Drops the fields that are undefined, so that the JSON has no `null` for an absent value. */
export function compact<T extends Record<string, unknown>>(record: T): T {
  return Object.fromEntries(Object.entries(record).filter(([, value]) => value !== undefined)) as T;
}

/** Reads and caches upstream 5e-srd-api JSON files from a data directory. */
export class Upstream {
  constructor(readonly dir: string) {}
  private cache = new Map<string, UpstreamRecord[]>();
  read(name: string): UpstreamRecord[] {
    const cached = this.cache.get(name);
    if (cached) return cached;
    const data = JSON.parse(readFileSync(join(this.dir, `5e-SRD-${name}.json`), "utf8")) as UpstreamRecord[];
    this.cache.set(name, data);
    return data;
  }
  byIndex(name: string): Map<string, UpstreamRecord> {
    return new Map(this.read(name).map((r) => [r.index, r]));
  }
}
