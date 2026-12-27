// The error of the character importer. The app shows its own text for each
// code, and the message is for a developer.

/** Why a file or a value is not a character that the engine can import. */
export type CharacterImportErrorCode =
  /** The text is not JSON or EDN. An EDN error has the `line` and the `column`. */
  | "not-json-or-edn"
  /** The value is not a character. */
  | "not-a-character"
  /** The text has more than one character, and `value` has their number. */
  | "several-characters"
  /** Another file format, such as an export of the whole app. `value` has it. */
  | "unsupported-format"
  | "unsupported-version"
  | "unsupported-rules"
  /** The value is a character, and the part of it at `path` is damaged. */
  | "damaged-character"
  /** The engine cannot build the character. `cause` has the error of the engine. */
  | "does-not-build";

/** What an error can tell more than its code. */
interface ErrorDetails {
  line?: number;
  column?: number;
  value?: unknown;
  path?: readonly (string | number)[];
  cause?: unknown;
}

/** The one error that importCharacter throws. */
export class CharacterImportError extends Error {
  readonly code: CharacterImportErrorCode;
  readonly line?: number;
  readonly column?: number;
  readonly value?: unknown;
  readonly path?: readonly (string | number)[];

  constructor(code: CharacterImportErrorCode, message: string, { cause, ...details }: ErrorDetails = {}) {
    super(message, cause === undefined ? undefined : { cause });
    this.name = "CharacterImportError";
    this.code = code;
    Object.assign(this, details);
  }
}
