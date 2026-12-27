// Character files (doc 03): a strict entity saved from the old app, the old
// server's EDN for one character or the list, the app's dmv-character
// envelope, or a dmv-export bundle, whose characters can hold the old
// server's EDN as text, and custom magic items. Each character goes
// through importCharacter of the engine, which also checks an envelope's
// custom content (ORC-137), and each one written through its
// exportCharacter. The texts are in import-texts.ts.

import type * as Orcbrew from "@orc-alchemy/engine/2014/orcbrew";
import type { SavedCharacter } from "./character-2014.ts";
import { optionsOf } from "./character-2014.ts";
import { closedIds, setClosedIds } from "./closed.ts";
import { magicItemKey, magicItemName, tag } from "./content.ts";
import { type Content, engine, type Rules } from "./engine.ts";
import { type CharacterImportIssue, type Entity2014, engine2014, type StoredPlugin } from "./engine-2014.ts";
import { fieldProblems, importErrorText, importIssueText } from "./import-texts.ts";
import { importOrganization } from "./organization.ts";
import { type UnresolvedChoice, unresolvedChoices } from "./unresolved.ts";

/**
 * The version of the dmv-character envelope and the dmv-export bundle that
 * the app writes: plain JSON with the entity and the play state. The app
 * also reads the versions 1 and 2, which hold a strict entity.
 */
export const FILE_VERSION = 3;

/** A character of a file. `custom` is checked, and has only the items that the entity selects. */
export interface CharacterFileEntry extends SavedCharacter {
  rules: Rules;
  /** The old app's id, or null. */
  legacyId: string | null;
  name: string | null;
  /** The choices that neither the homebrew nor the custom content has (quirk R8). Not stored. */
  unresolved: UnresolvedChoice[];
}

export interface CharacterFile {
  characters: CharacterFileEntry[];
  /** Why each character in a bundle or list that did not import failed, and what the import of each other one changed or left out. */
  failures: string[];
}

/**
 * Reads a character file's text and imports every character in it. Throws
 * with a reason the user can read for anything that is not a character file.
 * A character in a bundle, or in an EDN list of two or more, that fails is
 * reported in failures, not thrown. Each character's keys are checked against the content, or against
 * the SRD alone without it, with the character's custom content. What
 * the import changed or left out, such as custom content that is not valid,
 * is in failures too; the character still imports.
 */
export function readCharacterFile(text: string, content?: Content): CharacterFile {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return readServerCharacters(text, content);
  }
  if (!isObject(data)) throw new Error("This is not a character file");

  switch (data.format) {
    case undefined:
    case "dmv-character":
      return importOne(data, content);
    case "dmv-export": {
      checkVersion(data);
      // The homebrew is read by readBundleHomebrew, and the magic items by readBundleMagicItems.
      const { characters, failures } = bundleCharacters(Array.isArray(data.characters) ? data.characters : []);
      if (characters.length === 0 && failures.length === 0 && bundlePacks(data) === null && !(Array.isArray(data.magicItems) && data.magicItems.length > 0)) {
        throw new Error("This export has no characters");
      }
      const file = importEach(characters, content);
      file.failures.unshift(...failures);
      return file;
    }
    default:
      throw new Error(`Unsupported file format: ${String(data.format)}`);
  }
}

/**
 * The old server's EDN: one character from GET /dnd/5e/characters/<id>, or
 * the list from GET /dnd/5e/characters. Neither has a rules value, so each
 * character is 2014.
 */
function readServerCharacters(text: string, content: Content | undefined): CharacterFile {
  let values: object[];
  try {
    values = engine2014().readServerEdn(text);
  } catch {
    throw new Error("This file is not JSON or EDN");
  }
  if (values.length === 0) throw new Error("This file has no characters");
  if (values.length === 1) return importOne(values[0], content);
  return importEach(values, content);
}

/** The ids of the items that are custom items now. The closed entries and the organization of the sheet name them. */
function movedItemId(issues: readonly CharacterImportIssue[]) {
  const moved = issues.flatMap((issue) =>
    issue.reason === "converted-item" ? [{ from: `item/other-magic-items/${issue.key}`, to: `item/custom/${issue.id}` }] : [],
  );
  return (id: string) => {
    const item = moved.find(({ from }) => id === from || id.startsWith(`${from}/`));
    return item ? item.to + id.slice(item.from.length) : id;
  };
}

/** A character from importCharacter in the form that the app stores, with what the import changed or left out. */
function importedCharacter(input: unknown, content: Content | undefined): { character: CharacterFileEntry; issues: CharacterImportIssue[] } {
  const imported = engine2014().importCharacter(input, { packs: optionsOf(content).packs });
  const { storedPlay, custom, legacyId, name, issues } = imported;
  const idOf = movedItemId(issues);
  const entity: Entity2014 = importOrganization(setClosedIds(imported.entity, closedIds(imported.entity, idOf)), idOf);
  const unresolved = unresolvedChoices(imported);
  return { character: { entity, play: storedPlay, ...(custom && { custom }), rules: "2014", legacyId, name, unresolved }, issues };
}

/** The lines of the import for its issues. */
const issueLines = (issues: readonly CharacterImportIssue[]) => issues.map(importIssueText).filter((line) => line !== null);

/**
 * One character, a strict entity or a dmv-character envelope, and what the
 * import changed or left out. A version 1 file has no custom content as doc
 * 03 defines it, but the app wrote the stored record's custom into version 1
 * files before ORC-137, so the engine reads custom from each version.
 */
function importOne(value: unknown, content: Content | undefined): CharacterFile {
  try {
    const { character, issues } = importedCharacter(value, content);
    const name = character.name ?? "Unnamed character";
    return { characters: [character], failures: issueLines(issues).map((line) => `${name}: ${line}`) };
  } catch (error) {
    // The text for the user does not name the damaged part. The message of the engine has its path.
    if (error instanceof engine2014().CharacterImportError && error.code === "damaged-character") console.error(error.message);
    throw new Error(importErrorText(error), { cause: error });
  }
}

/** The key of the values of a strict entity in Transit form. */
export const OLD_VALUES = "~:orcpub.entity.strict/values";

/**
 * The spent uses of Dungeon Master's Vault stay in a stored strict entity after its import, which made counts of them
 * one time. They are not the play state of the record.
 */
function withoutOldUses(entity: unknown): unknown {
  if (!isObject(entity) || !isObject(entity[OLD_VALUES])) return entity;
  const { [tag("orcpub.dnd.e5.character/features-used")]: _, ...values } = entity[OLD_VALUES];
  return { ...entity, [OLD_VALUES]: values };
}

/**
 * A stored character of version 1 or 2, a strict entity, as the app stores
 * it now. Throws when the engine cannot read or build it.
 */
export function convertOldCharacter({ entity, custom }: { entity: unknown; custom?: object }, content: Content): SavedCharacter {
  const { character, issues } = importedCharacter({ format: "dmv-character", version: 2, entity: withoutOldUses(entity), custom }, content);
  if (issues.length > 0) console.warn("The stored character changed in its new form:", issues);
  return { entity: character.entity, play: character.play, ...(character.custom && { custom: character.custom }) };
}

/** The mark of the engine for the feats that a conversion could not place. A constant here, because the app reads it before the engine loads. */
const UNPLACED_FEATS: typeof Orcbrew.UNPLACED_FEATS = "orc-alchemy.content/unplaced-feats";

/** True for a converted character with feats to place when each of its classes has a record (placeMarkedFeats of the engine). */
export const hasUnplacedFeats = ({ values }: Entity2014): boolean => values?.other?.[UNPLACED_FEATS] !== undefined;

/**
 * A bundle's character values. A string entry is the raw text of an old
 * server response, as the exporter bookmarklet writes it, and gives each
 * character in it; one that is not EDN is a failure.
 */
function bundleCharacters(entries: unknown[]): { characters: unknown[]; failures: string[] } {
  const characters: unknown[] = [];
  const failures: string[] = [];
  entries.forEach((entry, i) => {
    if (typeof entry !== "string") {
      characters.push(entry);
      return;
    }
    try {
      characters.push(...engine2014().readServerEdn(entry));
    } catch {
      failures.push(`Character list ${i + 1} of ${entries.length}: This is not the old server's EDN`);
    }
  });
  return { characters, failures };
}

/**
 * Imports each character, a strict entity or a dmv-character envelope, and
 * reports each one that fails, and what the import of each other one
 * changed or left out, in failures.
 */
function importEach(characters: unknown[], content: Content | undefined): CharacterFile {
  const file: CharacterFile = { characters: [], failures: [] };
  characters.forEach((character, i) => {
    try {
      const one = importOne(character, content);
      file.characters.push(...one.characters);
      file.failures.push(...one.failures);
    } catch (e) {
      file.failures.push(`Character ${i + 1} of ${characters.length}: ${e instanceof Error ? e.message : String(e)}`);
    }
  });
  return file;
}

/** A stored character that did not convert to the form of the app: its file is its record, of version 1 or 2. */
type OldRecord = { version: 1 | 2; entity: unknown };

/**
 * A stored character as a dmv-character file of version FILE_VERSION: the
 * record, with its entity, its play state and its custom content through
 * exportCharacter. Generic over the record so that src/engine needs no
 * storage type.
 */
export function characterFile<T extends SavedCharacter | OldRecord>(record: T) {
  return "play" in record ? { ...record, ...engine2014().exportCharacter({ ...record, custom: record.custom as StoredPlugin | undefined }) } : record;
}

/** A pack's flags, which only this app has: the old app and .orcbrew files do not. */
export interface PackFlags {
  enabled: boolean;
  /** Items left out of the homebrew, as [content type, key], such as ["~:orcpub.dnd.e5/spells", "~:fireball"]. */
  disabledItems: [contentType: string, key: string][];
  /** The name that the app shows for the pack in the place of its stored name (ORC-412); absent when the user gave none. */
  displayName?: string;
}

/** The homebrew of a dmv-export bundle: the multi-plugin map, and the flags of each pack in it. */
export interface BundleHomebrew {
  homebrew: Record<string, object>;
  /** Only for the packs that have flags; a pack without flags loads enabled. */
  flags: Record<string, PackFlags>;
}

/**
 * A dmv-export bundle of these stored characters, packs and magic items
 * (doc 03), as version FILE_VERSION: each character is its dmv-character
 * file (characterFile), with its custom content. homebrew is the
 * multi-plugin map, as the old app's :plugins; homebrewFlags is this app's
 * own. Both are left out with no packs. magicItems holds the item maps, in
 * the old server's form.
 */
export function exportBundle<T extends SavedCharacter | OldRecord>(records: T[], exportedFrom: string, packs?: BundleHomebrew, magicItems: object[] = []) {
  const hasPacks = packs !== undefined && Object.keys(packs.homebrew).length > 0;
  return {
    format: "dmv-export",
    version: FILE_VERSION,
    exportedFrom,
    characters: records.map((record) => characterFile(record)),
    magicItems,
    ...(hasPacks && { homebrew: packs.homebrew, homebrewFlags: packs.flags }),
  };
}

/** Whether the text is a dmv-export bundle, with or without homebrew. */
export function isBundleText(text: string): boolean {
  try {
    const data: unknown = JSON.parse(text);
    return isObject(data) && data.format === "dmv-export";
  } catch {
    return false;
  }
}

/**
 * The homebrew of a dmv-export bundle's text, or null for any other file or a
 * bundle with no packs. Throws when a pack is not a map. Flags that are not
 * well formed are dropped, so their pack keeps its stored flags. The packs'
 * content is checked when they are loaded.
 */
export function readBundleHomebrew(text: string): BundleHomebrew | null {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isObject(data) || data.format !== "dmv-export") return null;
  checkVersion(data);
  const homebrew = bundlePacks(data);
  if (homebrew === null) return null;
  // parseOrcbrew would skip a pack that is not a map. The export is damaged, so refuse all of it.
  const notPack = Object.keys(homebrew).find((pack) => !isObject(homebrew[pack]));
  if (notPack !== undefined) throw new Error(`The export's homebrew pack ${notPack} is not a pack`);
  const flags: Record<string, PackFlags> = {};
  if (isObject(data.homebrewFlags)) {
    for (const [pack, value] of Object.entries(data.homebrewFlags)) {
      if (pack in homebrew && isFlags(value)) {
        // A display name of only spaces is no display name (ORC-412).
        const displayName = typeof value.displayName === "string" ? value.displayName.trim() : "";
        flags[pack] = { enabled: value.enabled, disabledItems: value.disabledItems, ...(displayName !== "" && { displayName }) };
      }
    }
  }
  return { homebrew, flags };
}

/** The custom magic items of a dmv-export bundle, each one valid, and why each other one was skipped. */
export interface BundleMagicItems {
  /** The item maps to store, in the old server's form, one for each key: a later item replaces an earlier one with its key. */
  items: object[];
  failures: string[];
}

/**
 * The custom magic items of a dmv-export bundle's text, or null for any
 * other file or a bundle with no items, valid or not. A string entry is the raw text of the
 * old server's GET /dnd/5e/items, as the exporter bookmarklet writes it, and
 * gives each item in it; an object entry is one item map, as this app's
 * export writes it. Each item is checked with validate.magicItem, and one
 * that fails is reported in failures, not thrown.
 */
export function readBundleMagicItems(text: string): BundleMagicItems | null {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isObject(data) || data.format !== "dmv-export") return null;
  checkVersion(data);
  const entries = Array.isArray(data.magicItems) ? data.magicItems : [];
  const items = new Map<string, object>();
  const failures: string[] = [];
  entries.forEach((entry, i) => {
    let values: unknown[] = [entry];
    if (typeof entry === "string") {
      try {
        values = engine().readServerEdn(entry);
      } catch {
        failures.push(`Magic item list ${i + 1} of ${entries.length}: This is not the old server's EDN`);
        return;
      }
    }
    for (const value of values) {
      if (!isObject(value)) {
        failures.push("Unnamed magic item: This is not a magic item");
        continue;
      }
      const name = magicItemName(value) || "Unnamed magic item";
      const { ok, problems, item } = engine().validate.magicItem(value);
      if (ok) items.set(magicItemKey(item), item);
      else failures.push(`${name}: ${fieldProblems(problems)}`);
    }
  });
  return items.size === 0 && failures.length === 0 ? null : { items: [...items.values()], failures };
}

function bundlePacks(data: Record<string, unknown>): Record<string, object> | null {
  const { homebrew } = data;
  if (!isObject(homebrew) || Object.keys(homebrew).length === 0) return null;
  return homebrew as Record<string, object>; // readBundleHomebrew checks each pack
}

function isFlags(value: unknown): value is PackFlags {
  const isItem = (item: unknown) => Array.isArray(item) && item.length === 2 && item.every((s) => typeof s === "string");
  return isObject(value) && typeof value.enabled === "boolean" && Array.isArray(value.disabledItems) && value.disabledItems.every(isItem);
}

/** Throws for a version the app cannot read: it reads 1 to FILE_VERSION. */
function checkVersion(data: Record<string, unknown>) {
  if (![1, 2, FILE_VERSION].includes(data.version as number)) throw new Error(`Unsupported ${String(data.format)} version: ${String(data.version)}`);
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
