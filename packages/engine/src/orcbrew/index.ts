// The subpath @orc-alchemy/engine/2014/orcbrew: the .orcbrew pipeline of the
// 2014 engine, and the helpers for the stored form of its packs. The main
// barrel has the pipeline alone.
// Spec: docs/design/2014-engine.md ("`.orcbrew` pipeline, conflict
// settlement, and static validation").

export {
  type BackgroundKeyWarning,
  backgroundKeyWarnings,
  CONTENT_TYPES,
  type ContentType,
  disabledInFile,
  itemAt,
  itemsAt,
  KEYED_BY_NAME,
  optionKeyOf,
  unqualify,
  withItem,
  withoutItem,
} from "./content.ts";
export { type ConvertedHomebrew, type ConvertOptions, convertHomebrew, type OrcbrewPack2014 } from "./convert/index.ts";
export type { ConvertIssue } from "./convert/item.ts";
export {
  type ExportCheck,
  type ExportOptions,
  exportOrcbrew,
  type ItemProblem,
  type MissingFieldsItem,
  type OrcbrewExportOptions,
  type OrcbrewExportResult,
  type OrcbrewToEdnOptions,
  orcbrewToEdn,
  type PackExportCheck,
  type PackProblems,
  validateForExport,
} from "./export.ts";
export { knownSrd51 } from "./known-srd51.ts";
export { parseOrcbrew } from "./parse.ts";
export { pruneStoredCustom } from "./prune.ts";
export { checkHomebrew, type KnownContent, type ReferenceIssue, type ReferenceKind, type ReferenceType } from "./references.ts";
export { type KeyRename, renameKey } from "./rename.ts";
export {
  type AppliedRename,
  applyResolutions,
  conflictSources,
  conflictsToChoose,
  copyOn,
  internalCopies,
  type Resolution,
  resolutionsFor,
  settledBy,
} from "./settle.ts";
export {
  asSet,
  type Homebrew,
  intKey,
  intKeyValue,
  isStoredKeyword,
  isStoredMap,
  isStoredSet,
  type StoredMap,
  type StoredPlugin,
  type StoredValue,
  setItems,
  tag,
  textOf,
  untag,
} from "./stored.ts";
export type {
  ConflictSource,
  ExternalConflict,
  ImportChange,
  ImportLog,
  InternalConflict,
  KeyConflict,
  KeyConflictReport,
  KeyWarning,
  ParsedOrcbrew,
  ParseOrcbrewOptions,
  SkippedItem,
} from "./types.ts";
