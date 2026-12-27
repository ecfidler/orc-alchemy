// The subpath @orc-alchemy/engine/2014/orcbrew: the .orcbrew pipeline of the
// 2014 engine, the import and export of characters and of custom magic items,
// the checks of one record and of the custom content of a character, and the
// helpers for the stored form. The main entry point has the pipeline alone.
// Spec: docs/design/2014-engine.md ("`.orcbrew` pipeline, conflict
// settlement, and static validation" and "Legacy DMV character and
// magic-item import/export").

export { type CheckedCustom, type CustomContentProblem, checkCustom } from "./character-custom.ts";
export { type CharacterData, type CharacterFile2014, exportCharacter } from "./character-file.ts";
export { type CharacterLimits, characterLimits, readStoredPlay } from "./character-limits.ts";
export {
  type BackgroundKeyWarning,
  backgroundKeyWarnings,
  CONTENT_TYPES,
  type ContentType,
  disabledInFile,
  itemAt,
  itemsAt,
  KEYED_BY_NAME,
  MAGIC_ITEMS,
  optionKeyOf,
  unqualify,
  withItem,
  withoutItem,
} from "./content.ts";
export { COPY_OF, COPY_OF_PACK } from "./convert/context.ts";
export { type ConvertedHomebrew, type ConvertOptions, convertHomebrew, type OrcbrewPack2014 } from "./convert/index.ts";
export type { ConvertIssue } from "./convert/item.ts";
export { type ConvertedMagicItems, convertMagicItems } from "./convert/magic-items.ts";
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
export {
  type CharacterImportIssue,
  characterOptions,
  type ImportCharacterOptions,
  type ImportedCharacter,
  importCharacter,
} from "./import-character.ts";
export { CharacterImportError, type CharacterImportErrorCode } from "./import-error.ts";
export { knownSrd51 } from "./known-srd51.ts";
export { parseOrcbrew } from "./parse.ts";
export { pruneStoredCustom } from "./prune.ts";
export type { FieldPath, FieldProblem } from "./record-specs.ts";
export { type RecordValidation, type RecordValidator, validate } from "./record-validators.ts";
export { checkHomebrew, type KnownContent, type ReferenceIssue, type ReferenceKind, type ReferenceType } from "./references.ts";
export { type ConvertedItem, type ConvertedItems, convertRemovedItems } from "./removed-items.ts";
export { type KeyRename, renameKey } from "./rename.ts";
export { readServerEdn } from "./server-edn.ts";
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
export { featureIdOf } from "./spent-ids.ts";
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
export { type StoredRecordTypes, storedRecordOf } from "./stored-record.ts";
export { placeMarkedFeats, type UNPLACED_FEATS } from "./strict-feats.ts";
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
export type { UnresolvedKey, UnresolvedKind } from "./unresolved.ts";
