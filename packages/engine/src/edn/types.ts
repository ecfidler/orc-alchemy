// Lossless EDN AST types, constructors, guards, error types, and parser/printer options.
// Spec: docs/design/2014-engine.md ("Pure-TS EDN parser with line numbers").

export interface EdnChar {
  readonly kind: "char";
  readonly value: string;
}

export interface EdnKeyword {
  readonly kind: "keyword";
  readonly namespace: string | null;
  readonly name: string;
}

export interface EdnSymbol {
  readonly kind: "symbol";
  readonly namespace: string | null;
  readonly name: string;
}

export interface EdnList {
  readonly kind: "list";
  readonly items: readonly EdnValue[];
}

export interface EdnVector {
  readonly kind: "vector";
  readonly items: readonly EdnValue[];
}

export interface EdnSet {
  readonly kind: "set";
  readonly items: readonly EdnValue[];
}

export type EdnMapEntry = readonly [key: EdnValue, value: EdnValue];

export interface EdnMap {
  readonly kind: "map";
  readonly entries: readonly EdnMapEntry[];
}

export interface EdnTagged {
  readonly kind: "tagged";
  readonly tag: string;
  readonly value: EdnValue;
}

export type EdnValue = null | boolean | number | bigint | string | EdnChar | EdnKeyword | EdnSymbol | EdnList | EdnVector | EdnSet | EdnMap | EdnTagged;

export function ednChar(value: string): EdnChar {
  return { kind: "char", value };
}

function splitQualifiedName(first: string | null, second: string | undefined, stripColon: boolean): { namespace: string | null; name: string } {
  if (second !== undefined) {
    return { namespace: first, name: second };
  }
  if (first === null) {
    return { namespace: null, name: "" };
  }
  const raw = stripColon && first.startsWith(":") ? first.slice(1) : first;
  const slash = raw.indexOf("/");
  if (slash > 0 && slash < raw.length - 1) {
    return { namespace: raw.slice(0, slash), name: raw.slice(slash + 1) };
  }
  return { namespace: null, name: raw };
}

export function ednKeyword(name: string): EdnKeyword;
export function ednKeyword(namespace: string | null, name: string): EdnKeyword;
export function ednKeyword(first: string | null, second?: string): EdnKeyword {
  return { kind: "keyword", ...splitQualifiedName(first, second, true) };
}

export function ednSymbol(name: string): EdnSymbol;
export function ednSymbol(namespace: string | null, name: string): EdnSymbol;
export function ednSymbol(first: string | null, second?: string): EdnSymbol {
  return { kind: "symbol", ...splitQualifiedName(first, second, false) };
}

export function ednList(items: readonly EdnValue[]): EdnList {
  return { kind: "list", items };
}

export function ednVector(items: readonly EdnValue[]): EdnVector {
  return { kind: "vector", items };
}

export function ednSet(items: readonly EdnValue[]): EdnSet {
  return { kind: "set", items };
}

export function ednMap(entries: readonly EdnMapEntry[]): EdnMap {
  return { kind: "map", entries };
}

export function ednTagged(tag: string, value: EdnValue): EdnTagged {
  return { kind: "tagged", tag, value };
}

export function isEdnKeyword(value: EdnValue): value is EdnKeyword {
  return typeof value === "object" && value !== null && value.kind === "keyword";
}

export function isEdnMap(value: EdnValue): value is EdnMap {
  return typeof value === "object" && value !== null && value.kind === "map";
}

/** Formats an EDN keyword as its EDN text (`":name"` or `":ns/name"`). */
export function keywordString(kw: EdnKeyword): string {
  return kw.namespace !== null ? `:${kw.namespace}/${kw.name}` : `:${kw.name}`;
}

/** Formats an EDN symbol as its EDN text (`"name"` or `"ns/name"`). */
export function symbolString(sym: EdnSymbol): string {
  return sym.namespace !== null ? `${sym.namespace}/${sym.name}` : sym.name;
}

export type EdnErrorCode =
  | "unexpected-eof"
  | "unclosed-delimiter"
  | "unmatched-delimiter"
  | "odd-map-forms"
  | "unknown-tag"
  | "invalid-tagged-value"
  | "unterminated-string"
  | "invalid-escape"
  | "invalid-character"
  | "invalid-number"
  | "invalid-keyword"
  | "invalid-symbol"
  | "invalid-dispatch"
  | "trailing-forms"
  | "non-map-pack";

export interface EdnParseErrorLog {
  readonly parseError: true;
  readonly line: number;
  readonly column: number;
  readonly code: EdnErrorCode;
  readonly message: string;
}

export class EdnParseError extends Error {
  readonly line: number;
  readonly column: number;
  readonly code: EdnErrorCode;
  readonly log: EdnParseErrorLog;

  constructor(code: EdnErrorCode, message: string, line: number, column: number) {
    super(`${message} (line ${line}, column ${column})`);
    this.name = "EdnParseError";
    this.line = line;
    this.column = column;
    this.code = code;
    this.log = { parseError: true, line, column, code, message };
  }
}

export interface ParseEdnOptions {
  /** Additional known tag names beyond built-in `"inst"` and `"uuid"`. */
  readonly knownTags?: readonly string[] | ReadonlySet<string>;
  /** When true, accept any `#tag` instead of failing with `"unknown-tag"`. Default `false`. */
  readonly allowUnknownTags?: boolean;
  /** What to do with text after the first value, when one value is parsed: fail (`"error"`, the default), or do not read it. */
  readonly trailing?: "error" | "ignore";
}

export type ParseEdnResult<T extends EdnValue = EdnValue> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: EdnParseError; readonly log: EdnParseErrorLog };

export interface PrintEdnOptions {
  /** Pretty-print nested collections with indentation and newlines. Default `false`. */
  readonly pretty?: boolean;
  /** Number of spaces per indentation level when `pretty` is `true`. Default `2`. */
  readonly indent?: number;
}
