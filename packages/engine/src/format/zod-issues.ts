// Shared Zod issue conversion and plain-object guard for 2014 and 2024 pack loaders.

import type { z } from "zod";

/** The path of a value in a pack file or a record: `["feats", 2, "effects", 0, "add"]`. */
export type IssuePath = (string | number)[];

/** One issue that a pack loader found. */
export interface LoadIssue {
  /** The path of the bad value in the pack file. */
  path: IssuePath;
  message: string;
  /**
   * What the loader did. `pack`: it refused the whole pack. `record`: it
   * dropped the record. `effects`: it kept the display layer of the record
   * and dropped its effects. `none`: it kept the record as it is, for an
   * unknown field of the pack and for a reference that does not resolve.
   */
  dropped: "pack" | "record" | "effects" | "none";
}

/** True when `value` is a non-null, non-array plain object. */
export function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Converts Zod validation issues into `LoadIssue` entries. For a failed union,
 * picks the branch that matched furthest so the path names the failing field.
 */
export function toIssues(issues: readonly z.core.$ZodIssue[], base: IssuePath, dropped: LoadIssue["dropped"]): LoadIssue[] {
  return issues.flatMap((issue) => {
    const path = [...base, ...issue.path.map((p) => (typeof p === "symbol" ? String(p) : p))];
    if (issue.code === "invalid_union" && issue.errors.length > 0) {
      const depth = (branch: readonly z.core.$ZodIssue[]) =>
        Math.max(...branch.map((i) => i.path.length + (i.code === "unrecognized_keys" || i.code === "invalid_type" ? 0 : 1)));
      const best = [...issue.errors].sort((a, b) => depth(b) - depth(a) || a.length - b.length)[0];
      return toIssues(best, path, dropped);
    }
    return [{ path, message: issue.message, dropped }];
  });
}
