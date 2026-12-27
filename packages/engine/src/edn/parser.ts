// Pure-TypeScript recursive-descent EDN parser and .orcbrew pack map validator.
// Spec: docs/design/2014-engine.md ("Pure-TS EDN parser with line numbers").

import { EdnLexer, type EdnToken, type SourcePos } from "./lexer.ts";
import {
  type EdnMap,
  type EdnMapEntry,
  EdnParseError,
  type EdnValue,
  ednChar,
  ednKeyword,
  ednList,
  ednMap,
  ednSet,
  ednSymbol,
  ednTagged,
  ednVector,
  isEdnMap,
  type ParseEdnOptions,
  type ParseEdnResult,
} from "./types.ts";

type CloserKind = "rparen" | "rbracket" | "rbrace";
type SequenceOpenerKind = "lparen" | "lbracket" | "set-open";

interface ParsedForm {
  readonly value: EdnValue;
  readonly pos: SourcePos;
  readonly mapValuePositions?: readonly SourcePos[];
}

const CLOSER_CHARS: Readonly<Record<CloserKind, string>> = {
  rparen: ")",
  rbracket: "]",
  rbrace: "}",
};

const OPENER_CHARS: Readonly<Record<SequenceOpenerKind, string>> = {
  lparen: "(",
  lbracket: "[",
  "set-open": "#{",
};

function isCloser(kind: EdnToken["kind"]): kind is CloserKind {
  return kind === "rparen" || kind === "rbracket" || kind === "rbrace";
}

function applyMapNamespace(key: EdnValue, ns: string): EdnValue {
  if (typeof key !== "object" || key === null) {
    return key;
  }
  if (key.kind === "keyword") {
    if (key.namespace === null) return ednKeyword(ns, key.name);
    if (key.namespace === "_") return ednKeyword(null, key.name);
    return key;
  }
  if (key.kind === "symbol") {
    if (key.namespace === null) return ednSymbol(ns, key.name);
    if (key.namespace === "_") return ednSymbol(null, key.name);
    return key;
  }
  return key;
}

class EdnParser {
  private readonly lexer: EdnLexer;
  private token: EdnToken | undefined;
  private readonly knownTags: ReadonlySet<string>;
  private readonly allowUnknownTags: boolean;
  private readonly ignoreTrailing: boolean;

  constructor(input: string, options?: ParseEdnOptions) {
    this.lexer = new EdnLexer(input);
    this.knownTags = new Set(options?.knownTags ?? []);
    this.allowUnknownTags = options?.allowUnknownTags ?? false;
    this.ignoreTrailing = options?.trailing === "ignore";
  }

  private peek(): EdnToken {
    this.token ??= this.lexer.next();
    return this.token;
  }

  private advance(): EdnToken {
    const token = this.peek();
    this.token = undefined;
    return token;
  }

  private skipDiscards(): void {
    while (this.peek().kind === "discard") {
      this.advance();
      this.parseForm(false);
    }
  }

  private parseSequence(open: SourcePos, openKind: SequenceOpenerKind, closeKind: CloserKind, build: (items: readonly EdnValue[]) => EdnValue): ParsedForm {
    const items: EdnValue[] = [];
    while (true) {
      this.skipDiscards();
      const next = this.peek();
      if (next.kind === closeKind) {
        this.advance();
        return { value: build(items), pos: open };
      }
      if (next.kind === "eof") {
        throw new EdnParseError("unclosed-delimiter", `Unclosed '${OPENER_CHARS[openKind]}', expected '${CLOSER_CHARS[closeKind]}'`, open.line, open.column);
      }
      if (isCloser(next.kind)) {
        throw new EdnParseError(
          "unmatched-delimiter",
          `Mismatched closing delimiter '${CLOSER_CHARS[next.kind]}', expected '${CLOSER_CHARS[closeKind]}'`,
          next.line,
          next.column,
        );
      }
      items.push(this.parseForm(false).value);
    }
  }

  private parseMap(open: EdnToken, mapNamespace: string | null, recordValuePositions: boolean): ParsedForm {
    const entries: EdnMapEntry[] = [];
    const valuePositions: SourcePos[] = [];
    while (true) {
      this.skipDiscards();
      const keyTok = this.peek();
      if (keyTok.kind === "rbrace") {
        this.advance();
        return recordValuePositions ? { value: ednMap(entries), pos: open, mapValuePositions: valuePositions } : { value: ednMap(entries), pos: open };
      }
      this.assertMapEntryToken(keyTok, open);
      const parsedKey = this.parseForm(false);
      const key = mapNamespace !== null ? applyMapNamespace(parsedKey.value, mapNamespace) : parsedKey.value;
      this.skipDiscards();
      const valTok = this.peek();
      if (valTok.kind === "rbrace") {
        throw new EdnParseError("odd-map-forms", "Odd number of forms in map: missing value for key", parsedKey.pos.line, parsedKey.pos.column);
      }
      this.assertMapEntryToken(valTok, open);
      const parsedValue = this.parseForm(false);
      entries.push([key, parsedValue.value]);
      if (recordValuePositions) {
        valuePositions.push(parsedValue.pos);
      }
    }
  }

  private assertMapEntryToken(token: EdnToken, open: EdnToken): void {
    if (token.kind === "eof") {
      throw new EdnParseError("unclosed-delimiter", "Unclosed '{', expected '}'", open.line, open.column);
    }
    if (isCloser(token.kind)) {
      throw new EdnParseError("unmatched-delimiter", `Mismatched closing delimiter '${CLOSER_CHARS[token.kind]}', expected '}'`, token.line, token.column);
    }
  }

  private parseNamespacedMap(nsToken: EdnToken & { readonly kind: "ns-map" }, recordValuePositions: boolean): ParsedForm {
    this.skipDiscards();
    const next = this.peek();
    if (next.kind === "eof") {
      throw new EdnParseError("unexpected-eof", `Expected '{' after '#:${nsToken.namespace}'`, next.line, next.column);
    }
    if (next.kind !== "lbrace") {
      throw new EdnParseError("invalid-dispatch", `Expected '{' after '#:${nsToken.namespace}'`, next.line, next.column);
    }
    const open = this.advance();
    const mapResult = this.parseMap(open, nsToken.namespace, recordValuePositions);
    return mapResult.mapValuePositions !== undefined
      ? { value: mapResult.value, pos: nsToken, mapValuePositions: mapResult.mapValuePositions }
      : { value: mapResult.value, pos: nsToken };
  }

  private parseTagged(tagToken: EdnToken & { readonly kind: "tag" }): ParsedForm {
    const tag = tagToken.value;
    const isBuiltIn = tag === "inst" || tag === "uuid";
    const isKnown = isBuiltIn || this.knownTags.has(tag);
    this.skipDiscards();
    const next = this.peek();
    if (next.kind === "eof") {
      throw new EdnParseError("unexpected-eof", `Expected value after tag '#${tag}'`, next.line, next.column);
    }
    if (!isKnown && !this.allowUnknownTags) {
      throw new EdnParseError("unknown-tag", `Unknown EDN tag '#${tag}'`, tagToken.line, tagToken.column);
    }
    const inner = this.parseForm(false);
    if (isBuiltIn && typeof inner.value !== "string") {
      throw new EdnParseError("invalid-tagged-value", `Tag '#${tag}' requires a string value`, inner.pos.line, inner.pos.column);
    }
    return { value: ednTagged(tag, inner.value), pos: tagToken };
  }

  private parseAtom(token: EdnToken): EdnValue | undefined {
    switch (token.kind) {
      case "nil":
        return null;
      case "boolean":
      case "number":
      case "string":
        return token.value;
      case "char":
        return ednChar(token.value);
      case "keyword":
        return ednKeyword(token.namespace, token.name);
      case "symbol":
        return ednSymbol(token.namespace, token.name);
      default:
        return undefined;
    }
  }

  private parseForm(recordValuePositions: boolean): ParsedForm {
    this.skipDiscards();
    const tok = this.peek();
    if (tok.kind === "eof") {
      throw new EdnParseError("unexpected-eof", "Unexpected end of input", tok.line, tok.column);
    }
    if (isCloser(tok.kind)) {
      throw new EdnParseError("unmatched-delimiter", `Unexpected closing delimiter '${CLOSER_CHARS[tok.kind]}'`, tok.line, tok.column);
    }
    this.advance();
    const atom = this.parseAtom(tok);
    if (atom !== undefined) {
      return { value: atom, pos: tok };
    }
    if (tok.kind === "lparen") return this.parseSequence(tok, "lparen", "rparen", ednList);
    if (tok.kind === "lbracket") return this.parseSequence(tok, "lbracket", "rbracket", ednVector);
    if (tok.kind === "set-open") return this.parseSequence(tok, "set-open", "rbrace", ednSet);
    if (tok.kind === "lbrace") return this.parseMap(tok, null, recordValuePositions);
    if (tok.kind === "ns-map") return this.parseNamespacedMap(tok, recordValuePositions);
    if (tok.kind === "tag") return this.parseTagged(tok);
    throw new EdnParseError("unexpected-eof", "Unexpected token", tok.line, tok.column);
  }

  parseSingle(recordTopLevelEntries: boolean): ParsedForm {
    this.skipDiscards();
    const first = this.peek();
    if (first.kind === "eof") {
      throw new EdnParseError("unexpected-eof", "Unexpected end of input: expected an EDN value", first.line, first.column);
    }
    const result = this.parseForm(recordTopLevelEntries);
    if (this.ignoreTrailing) return result;
    this.skipDiscards();
    const trailing = this.peek();
    if (trailing.kind !== "eof") {
      if (isCloser(trailing.kind)) {
        throw new EdnParseError("unmatched-delimiter", `Unexpected closing delimiter '${CLOSER_CHARS[trailing.kind]}'`, trailing.line, trailing.column);
      }
      throw new EdnParseError("trailing-forms", "Unexpected trailing form after top-level EDN value", trailing.line, trailing.column);
    }
    return result;
  }

  parseAll(): EdnValue[] {
    const values: EdnValue[] = [];
    while (true) {
      this.skipDiscards();
      if (this.peek().kind === "eof") {
        return values;
      }
      values.push(this.parseForm(false).value);
    }
  }
}

/** Parses a single EDN value from text. Throws `EdnParseError` on invalid input. */
export function parseEdn(input: string, options?: ParseEdnOptions): EdnValue {
  return new EdnParser(input, options).parseSingle(false).value;
}

/** Parses zero or more top-level EDN values from text. Throws `EdnParseError` on invalid input. */
export function parseEdnAll(input: string, options?: ParseEdnOptions): EdnValue[] {
  return new EdnParser(input, options).parseAll();
}

/** Parses a single EDN value and returns a tagged result with structured error log on failure. */
export function tryParseEdn(input: string, options?: ParseEdnOptions): ParseEdnResult {
  try {
    return { ok: true, value: parseEdn(input, options) };
  } catch (err) {
    if (err instanceof EdnParseError) {
      return { ok: false, error: err, log: err.log };
    }
    throw err;
  }
}

/**
 * Parses an `.orcbrew` pack file and validates that the top-level value is an EDN map
 * and that every string-keyed pack entry in a multi-plugin map has an EDN map value.
 */
export function parseOrcbrewPack(input: string, options?: ParseEdnOptions): ParseEdnResult<EdnMap> {
  try {
    const parsed = new EdnParser(input, options).parseSingle(true);
    if (!isEdnMap(parsed.value)) {
      const error = new EdnParseError("non-map-pack", "Expected top-level EDN map for .orcbrew pack", parsed.pos.line, parsed.pos.column);
      return { ok: false, error, log: error.log };
    }
    const positions = parsed.mapValuePositions ?? [];
    for (let i = 0; i < parsed.value.entries.length; i++) {
      const [entryKey, entryValue] = parsed.value.entries[i]!;
      if (typeof entryKey === "string" && !isEdnMap(entryValue)) {
        const valPos = positions[i] ?? parsed.pos;
        const error = new EdnParseError("non-map-pack", `Expected EDN map for pack ${JSON.stringify(entryKey)}`, valPos.line, valPos.column);
        return { ok: false, error, log: error.log };
      }
    }
    return { ok: true, value: parsed.value };
  } catch (err) {
    if (err instanceof EdnParseError) {
      return { ok: false, error: err, log: err.log };
    }
    throw err;
  }
}
