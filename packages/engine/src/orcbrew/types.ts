// The result of an .orcbrew import. The field names are those of the
// compiled 2014 engine (ParsedOrcbrew in engine-js/types/index.d.ts of the
// fork), so the import log of the app reads both.
// Spec: docs/design/2014-engine.md ("`.orcbrew` pipeline, conflict
// settlement, and static validation").

import type { BackgroundKeyWarning } from "./content.ts";
import type { KnownContent, ReferenceIssue } from "./references.ts";
import type { Homebrew } from "./stored.ts";

/** One automatic fix. The other fields depend on `type`. */
export interface ImportChange {
  type: string;
  description?: string;
  [field: string]: unknown;
}

/** An item, or a pack, that the progressive import left out. */
export interface SkippedItem {
  key: string;
  errors: string | string[];
  /** The pack of a skipped item in a file with more than one pack. */
  plugin?: string;
}

/** A pack that has a conflict key, with the name of its item. */
export interface ConflictSource {
  source: string;
  name: unknown;
}

/** A key that two packs of the file have. */
export interface InternalConflict {
  key: string;
  "content-type": string;
  "content-type-name": string;
  sources: ConflictSource[];
}

/** A key of the file that a loaded pack has. */
export interface ExternalConflict {
  key: string;
  "content-type": string;
  "content-type-name": string;
  "import-source": string;
  "import-name": unknown;
  "existing-source": string;
  "existing-name": unknown;
}

/** The report of the duplicate keys of an import. */
export interface KeyConflictReport {
  "internal-conflicts": InternalConflict[];
  "external-conflicts": ExternalConflict[];
}

/** A key conflict as a text for the user. */
export interface KeyWarning {
  type: "internal-duplicate" | "external-duplicate";
  severity: "warning";
  message: string;
  key?: string;
  "content-type-name"?: string;
}

/** A key conflict with the keys that would settle it. */
export type KeyConflict =
  | (InternalConflict & { id: string; type: "internal"; "suggested-renames": { source: string; "new-key": string }[] })
  | (ExternalConflict & { id: string; type: "external"; "suggested-new-key": string });

/** The log of one import. */
export interface ImportLog {
  /** Each automatic fix, in the order of the steps. */
  changes: ImportChange[];
  errors: string[];
  "skipped-items"?: SkippedItem[];
  "key-conflicts"?: KeyConflictReport;
  "key-warnings"?: KeyWarning[];
  "imported-count"?: number;
  "skipped-count"?: number;
  /** The notice for the user. */
  message: string;
  "parse-error"?: true;
  /** The 1-based line of a parse error in the text of the file, or null when it is not known. */
  line?: number | null;
  /** The 1-based column of a parse error, or null when it is not known. */
  column?: number | null;
  hint?: string;
}

export interface ParseOrcbrewOptions {
  /** The pack name for a file with one pack. Defaults to "Imported Content". */
  name?: string;
  /** The loaded homebrew. The file is merged into it, and its keys are checked against it. */
  existing?: Homebrew;
  /** Import all or nothing, and do not skip invalid items. */
  strict?: boolean;
  /** The content outside of the homebrew, for the reference check. Without it, `issues` is empty. */
  known?: KnownContent;
}

/** The result of parseOrcbrew. */
export interface ParsedOrcbrew {
  success: boolean;
  /**
   * `existing` with the file merged in, or null when success is false. A
   * file with one pack replaces the pack of that name. The packs of a file
   * with more than one merge into packs of the same name, one content type
   * at a time.
   */
  data: Homebrew | null;
  log: ImportLog;
  conflicts: KeyConflict[];
  skipped: SkippedItem[];
  /** The names of the packs in this file that are in `data`. */
  packs: string[];
  /** The backgrounds of `data` that a character does not find by their stored key. */
  backgroundKeyWarnings: BackgroundKeyWarning[];
  /** The references of `data` that name no content. */
  issues: ReferenceIssue[];
}
