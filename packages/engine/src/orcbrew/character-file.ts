// The forms in which a character comes to the importer, and the form in
// which it goes out: a `dmv-character` envelope of version 3.
// Spec: docs/design/2014-engine.md ("Legacy DMV character and magic-item
// import/export").

import { EdnParseError } from "../edn/index.ts";
import { isObject } from "../format/zod-issues.ts";
import type { StoredPlay } from "../play/state.ts";
import type { Entity2014 } from "../rules2014/built.ts";
import { parseEntity, parsePlay } from "./character-schema.ts";
import { CharacterImportError } from "./import-error.ts";
import { readServerEdn } from "./server-edn.ts";
import type { StoredPlugin } from "./stored.ts";
import { DuplicateKeyError } from "./stored-edn.ts";

const FORMAT = "dmv-character";
const RULES = "2014";

/** The version of the envelope that exportCharacter writes. The versions 1 and 2 hold a strict entity. */
const CHARACTER_FILE_VERSION = 3;

/** A character as exportCharacter takes it, and as importCharacter gives it back. */
export interface CharacterData {
  entity: Entity2014;
  play: StoredPlay;
  /** The custom content of the character in its stored form. */
  custom?: StoredPlugin;
  /** The id of the character in the old app. */
  legacyId?: string | null;
}

/** The envelope of one character: plain JSON, with Transit tags only in `custom`. */
export interface CharacterFile2014 {
  format: typeof FORMAT;
  version: typeof CHARACTER_FILE_VERSION;
  rules: typeof RULES;
  entity: Entity2014;
  play: StoredPlay;
  custom?: StoredPlugin;
  legacyId?: string;
}

/** The parts of an envelope, or a strict entity alone. The entity of a strict one is not checked yet. */
export type CharacterSource = { custom?: unknown; legacyId: string | null } & (
  | { form: "strict"; entity: unknown }
  | { form: "plain"; entity: Entity2014; play: StoredPlay }
);

/** R10: the one character in the EDN of the old server. */
function characterOfEdn(text: string): unknown {
  let characters: unknown[];
  try {
    characters = readServerEdn(text);
  } catch (cause) {
    const place = cause instanceof EdnParseError ? { line: cause.line, column: cause.column } : {};
    const isBadText = cause instanceof EdnParseError || cause instanceof DuplicateKeyError;
    const reason = cause instanceof Error ? cause.message : String(cause);
    if (isBadText) throw new CharacterImportError("not-json-or-edn", `The text is not JSON, and as EDN: ${reason}`, { ...place, cause });
    throw new CharacterImportError("not-a-character", reason, { cause });
  }
  if (characters.length > 1) {
    throw new CharacterImportError("several-characters", `The text has ${characters.length} characters. Import each one.`, { value: characters.length });
  }
  return characters[0];
}

function valueOfText(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return characterOfEdn(text);
  }
}

/** The id in the database of the old server: a number of Datomic, or a text of an envelope. */
const readLegacyId = (id: unknown): string | null => (typeof id === "string" || typeof id === "number" ? String(id) : null);

const databaseIdOf = (entity: unknown): string | null => readLegacyId(isObject(entity) ? entity["~:db/id"] : undefined);

/** Throws for an envelope that this engine cannot read. */
function checkEnvelope({ format, version, rules = RULES }: Record<string, unknown>): void {
  if (format !== FORMAT)
    throw new CharacterImportError("unsupported-format", `The file has the format ${String(format)}, and not ${FORMAT}.`, { value: format });
  if (version !== 1 && version !== 2 && version !== CHARACTER_FILE_VERSION) {
    throw new CharacterImportError("unsupported-version", `The file has the version ${String(version)}.`, { value: version });
  }
  // The first files had no rules, and each of them is a 2014 character.
  if (rules !== RULES) throw new CharacterImportError("unsupported-rules", `The character uses the ${String(rules)} rules.`, { value: rules });
}

/** The character in a text or in a parsed value. Throws a CharacterImportError for another value. */
export function readCharacterSource(input: unknown): CharacterSource {
  const value = typeof input === "string" ? valueOfText(input) : input;
  if (!isObject(value)) throw new CharacterImportError("not-a-character", "A character is an object.");
  if (value.format === undefined) return { form: "strict", entity: value, legacyId: databaseIdOf(value) };
  checkEnvelope(value);
  const { version, entity, play, custom } = value;
  const legacyId = readLegacyId(value.legacyId) ?? databaseIdOf(entity);
  if (version === CHARACTER_FILE_VERSION) return { form: "plain", entity: parseEntity(entity), play: parsePlay(play), custom, legacyId };
  return { form: "strict", entity, custom, legacyId };
}

/**
 * The file of a 2014 character. It is a new plain object with no undefined values, so JSON keeps all of it, and
 * importCharacter gives the same character back with the same packs. The custom content stays in its stored form.
 */
export function exportCharacter({ entity, play, custom, legacyId }: CharacterData): CharacterFile2014 {
  const file: CharacterFile2014 = {
    format: FORMAT,
    version: CHARACTER_FILE_VERSION,
    rules: RULES,
    entity,
    play,
    ...(custom ? { custom } : {}),
    ...(legacyId ? { legacyId } : {}),
  };
  return JSON.parse(JSON.stringify(file)) as CharacterFile2014;
}
