// The import of an .orcbrew file: text to checked homebrew in one parse.
// Spec: docs/design/2014-engine.md ("`.orcbrew` pipeline, conflict
// settlement, and static validation"). Port of validate-import and
// format-import-result of import_validation.cljs, and of parseOrcbrew in
// facade.cljs of the fork.

import { type EdnErrorCode, type EdnParseErrorLog, tryParseEdn } from "../edn/index.ts";
import { cleanData, cleanText, type Fixed, normalizeTexts } from "./clean.ts";
import { conflictList, findKeyConflicts, keyWarnings } from "./conflicts.ts";
import { backgroundKeyWarnings, isMultiPlugin } from "./content.ts";
import { dedupSelectionOptions, fillMissingFields } from "./fill.ts";
import { defaultSkillChoose, qualifyAbilityKeys } from "./item-fixes.ts";
import { checkHomebrew } from "./references.ts";
import { type Homebrew, isStoredMap, isStoredSet, type StoredMap, type StoredPlugin, type StoredValue } from "./stored.ts";
import { DuplicateKeyError, ednToStored } from "./stored-edn.ts";
import type { ImportChange, ImportLog, ParsedOrcbrew, ParseOrcbrewOptions } from "./types.ts";
import { type Validated, validateProgressive, validateStrict } from "./validate.ts";

const DEFAULT_NAME = "Imported Content";

/** Why the text of a file does not parse. */
interface ReadError {
  error: string;
  line: number | null;
  column: number | null;
  hint: string;
}

function hintFor(code: EdnErrorCode): string {
  if (code === "unmatched-delimiter") return "Check for missing or extra brackets/braces/parentheses";
  if (code === "unexpected-eof" || code === "unclosed-delimiter" || code === "unterminated-string") return "File appears to be incomplete or corrupted";
  if (code.startsWith("invalid-")) return "File contains invalid characters or syntax";
  return "Check the file syntax and ensure it's valid EDN format";
}

const readError = ({ message, line, column, code }: EdnParseErrorLog): ReadError => ({ error: message, line, column, hint: hintFor(code) });

/** The old importer read only the first form, so a file with a stray "}" at its end loaded (contract C1). */
const FIRST_FORM = { trailing: "ignore" } as const;

/** The value of the text. `original` is the text before the cleaner: the place of an error is a place in the file. */
function readText(text: string, original: string): { value: StoredValue } | ReadError {
  if (text.trim() === "") return { error: "Empty input", line: null, column: null, hint: "The file is empty or contains only whitespace" };
  const parsed = tryParseEdn(text, FIRST_FORM);
  if (!parsed.ok) {
    const again = tryParseEdn(original, FIRST_FORM);
    return readError(again.ok ? parsed.log : again.log);
  }
  try {
    return { value: ednToStored(parsed.value) };
  } catch (error) {
    if (!(error instanceof DuplicateKeyError)) throw error;
    return { error: error.message, line: null, column: null, hint: "Check the file syntax and ensure it's valid EDN format" };
  }
}

// The notice for the user.

const BACKUP = "\n\nTo be safe, export all content now to create a clean backup.";

function readErrorMessage({ error, line, column, hint }: ReadError): string {
  const place = line === null ? "" : `Line: ${line}, column: ${column}\n`;
  return `⚠️ Could not read file\n\nError: ${error}\n${place}\n${hint}\n\nThe file may be corrupted or incomplete. Try exporting a fresh copy if you have the original source.`;
}

function refusedMessage(errors: string[]): string {
  return `⚠️ Invalid orcbrew file\n\n${errors.join("\n\n")}\n\nTo recover data from this file, you can:\n1. Try progressive import (imports valid items, skips invalid ones)\n2. Check the browser console for detailed validation errors\n3. Export a fresh copy if you have the original source`;
}

function conflictSection(warnings: ImportLog["key-warnings"] = []): string {
  if (warnings.length === 0) return "";
  const section = (type: string, title: string) => {
    const lines = warnings.filter((warning) => warning.type === type).map(({ message }) => `  • ${message}`);
    return lines.length === 0 ? "" : `\n${title}:\n${lines.join("\n")}`;
  };
  const internal = section("internal-duplicate", "Within this file");
  const external = section("external-duplicate", "With existing content");
  return `\n\n⚠️ Key Conflicts Detected:\n${internal}${external}\n\nDuplicate keys can cause unexpected behavior. Consider renaming one of the conflicting items.`;
}

function loadedMessage({ imported, skipped = [] }: Validated, warnings: ImportLog["key-warnings"] = []): string {
  if (skipped.length > 0) {
    const counts = `Imported: ${imported} valid items\nSkipped: ${skipped.length} invalid items`;
    return `⚠️ Import completed with warnings\n\n${counts}\n\nInvalid items were skipped. Check the browser console for details.${conflictSection(warnings)}${BACKUP}`;
  }
  const title = warnings.length > 0 ? "⚠️ Import successful with warnings" : "✅ Import successful";
  return `${title}\n\n${imported === undefined ? "" : `Imported ${imported} items`}${conflictSection(warnings)}${BACKUP}`;
}

// The merge into the loaded homebrew.

/** A pack with the content of another pack of the same name merged in: the items of the new one win. */
function mergePlugins(old: StoredPlugin, added: StoredPlugin): StoredPlugin {
  const merged = Object.entries(added).map(([type, items]) => {
    const before = old[type];
    return [type, isStoredMap(before) && isStoredMap(items) ? { ...before, ...items } : items];
  });
  return { ...old, ...Object.fromEntries(merged) };
}

function mergeHomebrew(existing: Homebrew, packs: Homebrew): Homebrew {
  const merged = Object.entries(packs).map(([name, plugin]) => {
    const old = Object.hasOwn(existing, name) ? existing[name] : undefined;
    return [name, isStoredMap(old) ? mergePlugins(old, plugin) : plugin];
  });
  return { ...existing, ...Object.fromEntries(merged) };
}

function kindName(value: StoredValue): string {
  if (value === null) return "nil";
  if (Array.isArray(value)) return "a vector";
  if (isStoredSet(value)) return "a set";
  return typeof value === "object" ? "a map with keys that are not names" : "a single value";
}

const failed = (log: ImportLog): ParsedOrcbrew => ({
  success: false,
  data: null,
  log,
  conflicts: [],
  skipped: log["skipped-items"] ?? [],
  packs: [],
  backgroundKeyWarnings: [],
  issues: [],
});

/** The data after each step in turn, with the fixes of all of them. */
function runSteps(data: StoredMap, steps: readonly ((data: StoredMap) => Fixed)[]): Fixed {
  const changes: ImportChange[] = [];
  let current = data;
  for (const step of steps) {
    const fixed = step(current);
    current = fixed.data;
    changes.push(...fixed.changes);
  }
  return { data: current, changes };
}

/**
 * Reads the text of an .orcbrew file. Fixes the text and the data (each fix
 * is in log.changes), finds the keys that it shares with the loaded
 * homebrew, leaves out what is not valid, and merges the rest into
 * `existing`. Key conflicts do not stop the import. A file that does not
 * parse gives log["parse-error"] with the line and the column in the file.
 * A file whose top level is not a map is refused, in both modes. A pack or
 * an item with :disabled? stays in the data.
 */
export function parseOrcbrew(text: string, { name = DEFAULT_NAME, existing, strict = false, known }: ParseOrcbrewOptions = {}): ParsedOrcbrew {
  const original = text.replace(/^\uFEFF/, "");
  const cleaned = cleanText(original);
  const read = readText(cleaned.data, original);
  if ("error" in read) {
    const { error, line, column, hint } = read;
    return failed({ changes: cleaned.changes, errors: [error], message: readErrorMessage(read), "parse-error": true, line, column, hint });
  }

  const normalized = normalizeTexts(read.value);
  const textChanges = [...cleaned.changes, ...normalized.changes];
  if (!isStoredMap(normalized.data)) {
    const errors = [`The file is not an .orcbrew file: its top level must be a map, and it is ${kindName(normalized.data)}`];
    return failed({ changes: textChanges, errors, message: refusedMessage(errors) });
  }

  const fixed = runSteps(normalized.data, [cleanData, fillMissingFields, dedupSelectionOptions, qualifyAbilityKeys, defaultSkillChoose]);
  const multi = isMultiPlugin(fixed.data);
  const conflicts = findKeyConflicts(multi ? (fixed.data as Homebrew) : { [name]: fixed.data }, existing);
  const warnings = keyWarnings(conflicts);
  const result = strict ? validateStrict(fixed.data) : validateProgressive(fixed.data);
  const { data: valid, errors, imported, skipped } = result;
  const log: ImportLog = {
    changes: [...textChanges, ...fixed.changes],
    errors,
    ...(skipped !== undefined && { "skipped-items": skipped, "skipped-count": skipped.length }),
    ...(imported !== undefined && { "imported-count": imported }),
    "key-conflicts": conflicts,
    "key-warnings": warnings,
    message: valid === null ? refusedMessage(errors) : loadedMessage(result, warnings),
  };
  if (valid === null) return { ...failed(log), conflicts: conflictList(conflicts) };

  const packs = multi ? (valid as Homebrew) : { [name]: valid };
  const data = multi ? mergeHomebrew(existing ?? {}, packs) : { ...existing, ...packs };
  return {
    success: true,
    data,
    log,
    conflicts: conflictList(conflicts),
    skipped: skipped ?? [],
    packs: Object.keys(packs),
    backgroundKeyWarnings: backgroundKeyWarnings(data),
    issues: known === undefined ? [] : checkHomebrew(data, known),
  };
}
