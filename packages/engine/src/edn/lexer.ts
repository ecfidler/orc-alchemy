// Pure-TypeScript EDN lexer with UTF-8 BOM stripping and exact 1-indexed line/column tracking.
// Spec: docs/design/2014-engine.md ("Pure-TS EDN parser with line numbers").

import { EdnParseError } from "./types.ts";

export interface SourcePos {
  readonly line: number;
  readonly column: number;
}

export type EdnToken =
  | ({ readonly kind: "lparen" | "rparen" | "lbracket" | "rbracket" | "lbrace" | "rbrace" | "set-open" | "discard" | "nil" | "eof" } & SourcePos)
  | ({ readonly kind: "boolean"; readonly value: boolean } & SourcePos)
  | ({ readonly kind: "number"; readonly value: number | bigint } & SourcePos)
  | ({ readonly kind: "string"; readonly value: string } & SourcePos)
  | ({ readonly kind: "char"; readonly value: string } & SourcePos)
  | ({ readonly kind: "keyword"; readonly namespace: string | null; readonly name: string } & SourcePos)
  | ({ readonly kind: "symbol"; readonly namespace: string | null; readonly name: string } & SourcePos)
  | ({ readonly kind: "tag"; readonly value: string } & SourcePos)
  | ({ readonly kind: "ns-map"; readonly namespace: string } & SourcePos);

const INT_RE = /^[+-]?(?:0|[1-9][0-9]*)([NM])?$/;
const FLOAT_RE = /^[+-]?(?:0|[1-9][0-9]*)(?:\.[0-9]+(?:[eE][+-]?[0-9]+)?|[eE][+-]?[0-9]+)M?$/;
const HEX4_RE = /^[0-9a-fA-F]{4}$/;

const NAMED_CHARS: Readonly<Record<string, string>> = {
  newline: "\n",
  return: "\r",
  space: " ",
  tab: "\t",
  formfeed: "\f",
  backspace: "\b",
};

const SIMPLE_ESCAPES: Readonly<Record<string, string>> = {
  '"': '"',
  "\\": "\\",
  n: "\n",
  r: "\r",
  t: "\t",
  b: "\b",
  f: "\f",
};

const DELIMITER_TOKENS: Readonly<Record<string, "lparen" | "rparen" | "lbracket" | "rbracket" | "lbrace" | "rbrace">> = {
  "(": "lparen",
  ")": "rparen",
  "[": "lbracket",
  "]": "rbracket",
  "{": "lbrace",
  "}": "rbrace",
};

function isRealWhitespace(ch: string): boolean {
  return ch === " " || ch === "\t" || ch === "\n" || ch === "\r" || ch === "\f" || ch === "\v";
}

function isWhitespace(ch: string): boolean {
  return isRealWhitespace(ch) || ch === ",";
}

function isDigit(ch: string): boolean {
  return ch >= "0" && ch <= "9";
}

function isTerminator(ch: string): boolean {
  return isWhitespace(ch) || ch in DELIMITER_TOKENS || ch === '"' || ch === ";";
}

function isValidSymbolSegment(segment: string, allowLeadingDigit: boolean): boolean {
  if (segment.length === 0) return false;
  const first = segment[0]!;
  if (first === ":" || first === "#") return false;
  if (!allowLeadingDigit && isDigit(first)) return false;
  if (!allowLeadingDigit && (first === "+" || first === "-" || first === ".") && segment.length > 1 && isDigit(segment[1]!)) {
    return false;
  }
  for (let i = 0; i < segment.length; i++) {
    const code = segment.charCodeAt(i);
    if (code < 0x21 || code === 0x7f) return false;
    const ch = segment[i]!;
    if (ch === "\\" || ch === "@" || ch === "`" || ch === "~" || ch === "^") return false;
  }
  return true;
}

function splitQualified(
  raw: string,
  allowLeadingDigit: boolean,
  errorCode: "invalid-keyword" | "invalid-symbol",
  pos: SourcePos,
): { namespace: string | null; name: string } {
  if (raw === "/") {
    if (errorCode === "invalid-keyword") {
      throw new EdnParseError("invalid-keyword", "Invalid keyword ':/'", pos.line, pos.column);
    }
    return { namespace: null, name: "/" };
  }
  const slash = raw.indexOf("/");
  if (slash === -1) {
    if (!isValidSymbolSegment(raw, allowLeadingDigit)) {
      throw new EdnParseError(errorCode, `Invalid ${errorCode === "invalid-keyword" ? "keyword" : "symbol"} '${raw}'`, pos.line, pos.column);
    }
    return { namespace: null, name: raw };
  }
  const ns = raw.slice(0, slash);
  const name = raw.slice(slash + 1);
  if (name.includes("/") || !isValidSymbolSegment(ns, allowLeadingDigit) || !isValidSymbolSegment(name, allowLeadingDigit)) {
    throw new EdnParseError(errorCode, `Invalid ${errorCode === "invalid-keyword" ? "keyword" : "symbol"} '${raw}'`, pos.line, pos.column);
  }
  return { namespace: ns, name };
}

function parseNumberLiteral(raw: string, pos: SourcePos): number | bigint {
  const intMatch = INT_RE.exec(raw);
  if (intMatch?.[1] === "N") {
    return BigInt(raw.slice(0, -1));
  }
  if (intMatch !== null || FLOAT_RE.test(raw)) {
    const text = raw.endsWith("M") ? raw.slice(0, -1) : raw;
    const value = Number(text);
    if (!Number.isFinite(value)) {
      throw new EdnParseError("invalid-number", `Number out of range '${raw}'`, pos.line, pos.column);
    }
    return Object.is(value, -0) ? 0 : value;
  }
  throw new EdnParseError("invalid-number", `Invalid number literal '${raw}'`, pos.line, pos.column);
}

const SYMBOLIC_VALUES: ReadonlySet<string> = new Set(["NaN", "Inf", "-Inf"]);

/** Reads the tokens of a text one at a time, so that the parser can stop before the end. */
export class EdnLexer {
  private readonly input: string;
  private index = 0;
  private line = 1;
  private column = 1;

  constructor(input: string) {
    this.input = input;
    if (input.charCodeAt(0) === 0xfeff) {
      this.index = 1;
    }
  }

  private eof(): boolean {
    return this.index >= this.input.length;
  }

  private peek(offset = 0): string {
    return this.input[this.index + offset] ?? "";
  }

  private pos(): SourcePos {
    return { line: this.line, column: this.column };
  }

  private advance(): string {
    const ch = this.input[this.index++]!;
    if (ch === "\r") {
      if (this.input[this.index] === "\n") {
        this.index++;
        this.line++;
        this.column = 1;
        return "\r\n";
      }
      this.line++;
      this.column = 1;
      return "\r";
    }
    if (ch === "\n") {
      this.line++;
      this.column = 1;
      return "\n";
    }
    this.column++;
    return ch;
  }

  private skipWhitespaceAndComments(): void {
    while (!this.eof()) {
      const ch = this.peek();
      if (isWhitespace(ch)) {
        this.advance();
        continue;
      }
      if (ch === ";") {
        while (!this.eof() && this.peek() !== "\n" && this.peek() !== "\r") {
          this.advance();
        }
        continue;
      }
      break;
    }
  }

  private readWord(): string {
    let out = "";
    while (!this.eof() && !isTerminator(this.peek())) {
      out += this.advance();
    }
    return out;
  }

  private readEscape(openPos: SourcePos): string {
    const escPos = this.pos();
    this.advance(); // consume '\'
    if (this.eof()) {
      throw new EdnParseError("unterminated-string", "Unterminated string literal", openPos.line, openPos.column);
    }
    const code = this.advance();
    const mapped = SIMPLE_ESCAPES[code];
    if (mapped !== undefined) {
      return mapped;
    }
    if (code === "u") {
      let hex = "";
      for (let i = 0; i < 4; i++) {
        if (this.eof() || this.peek() === "\n" || this.peek() === "\r" || this.peek() === '"') {
          throw new EdnParseError("invalid-escape", "Invalid unicode escape sequence in string", escPos.line, escPos.column);
        }
        hex += this.advance();
      }
      if (!HEX4_RE.test(hex)) {
        throw new EdnParseError("invalid-escape", `Invalid unicode escape '\\u${hex}'`, escPos.line, escPos.column);
      }
      return String.fromCharCode(Number.parseInt(hex, 16));
    }
    throw new EdnParseError("invalid-escape", `Invalid escape sequence '\\${code}'`, escPos.line, escPos.column);
  }

  private readString(): EdnToken {
    const start = this.pos();
    this.advance(); // consume opening '"'
    let out = "";
    while (!this.eof()) {
      const ch = this.peek();
      if (ch === '"') {
        this.advance();
        return { kind: "string", value: out, ...start };
      }
      if (ch === "\\") {
        out += this.readEscape(start);
        continue;
      }
      out += this.advance();
    }
    throw new EdnParseError("unterminated-string", "Unterminated string literal", start.line, start.column);
  }

  private readCharacter(): EdnToken {
    const start = this.pos();
    this.advance(); // consume '\'
    if (this.eof() || isRealWhitespace(this.peek())) {
      throw new EdnParseError("invalid-character", "Expected character literal after '\\'", start.line, start.column);
    }
    const first = this.advance();
    const body = isTerminator(first) ? first : first + this.readWord();
    if (body.length === 1) {
      return { kind: "char", value: body, ...start };
    }
    const named = NAMED_CHARS[body];
    if (named !== undefined) {
      return { kind: "char", value: named, ...start };
    }
    if (body.startsWith("u") && body.length === 5 && HEX4_RE.test(body.slice(1))) {
      return { kind: "char", value: String.fromCharCode(Number.parseInt(body.slice(1), 16)), ...start };
    }
    throw new EdnParseError("invalid-character", `Invalid character literal '\\${body}'`, start.line, start.column);
  }

  private readKeyword(): EdnToken {
    const start = this.pos();
    this.advance(); // consume ':'
    if (this.eof() || isTerminator(this.peek())) {
      throw new EdnParseError("invalid-keyword", "Expected keyword name after ':'", start.line, start.column);
    }
    const body = this.readWord();
    const { namespace, name } = splitQualified(body, true, "invalid-keyword", start);
    return { kind: "keyword", namespace, name, ...start };
  }

  private readDispatch(): EdnToken {
    const start = this.pos();
    this.advance(); // consume '#'
    if (this.eof()) {
      throw new EdnParseError("invalid-dispatch", "Unexpected end of input after '#'", start.line, start.column);
    }
    const next = this.peek();
    if (next === "{") {
      this.advance();
      return { kind: "set-open", ...start };
    }
    if (next === "_") {
      this.advance();
      return { kind: "discard", ...start };
    }
    if (next === ":") {
      return this.readNamespacedMapPrefix(start);
    }
    if (next === "#") {
      return this.readSymbolicValue(start);
    }
    if (isTerminator(next) || isDigit(next)) {
      throw new EdnParseError("invalid-dispatch", `Invalid dispatch macro '#${next}'`, start.line, start.column);
    }
    const raw = this.readWord();
    if (raw === "/") {
      throw new EdnParseError("invalid-dispatch", "Invalid tag '#/'", start.line, start.column);
    }
    splitQualified(raw, false, "invalid-symbol", start);
    return { kind: "tag", value: raw, ...start };
  }

  /** `##NaN`, `##Inf` and `##-Inf`. JSON has none of these numbers, so each one is a value that is not there. */
  private readSymbolicValue(start: SourcePos): EdnToken {
    this.advance(); // consume the second '#'
    const name = this.readWord();
    if (!SYMBOLIC_VALUES.has(name)) {
      throw new EdnParseError("invalid-dispatch", `Invalid symbolic value '##${name}'`, start.line, start.column);
    }
    return { kind: "nil", ...start };
  }

  private readNamespacedMapPrefix(start: SourcePos): EdnToken {
    this.advance(); // consume ':'
    if (this.eof() || isTerminator(this.peek())) {
      throw new EdnParseError("invalid-dispatch", "Expected namespace after '#:'", start.line, start.column);
    }
    const ns = this.readWord();
    if (ns.includes("/") || !isValidSymbolSegment(ns, false)) {
      throw new EdnParseError("invalid-dispatch", `Invalid map namespace '#:${ns}'`, start.line, start.column);
    }
    return { kind: "ns-map", namespace: ns, ...start };
  }

  private readNumberOrSymbol(): EdnToken {
    const start = this.pos();
    const first = this.peek();
    const second = this.peek(1);
    const startsNumber = isDigit(first) || ((first === "+" || first === "-" || first === ".") && second !== "" && isDigit(second));
    const raw = this.readWord();
    if (startsNumber) {
      return { kind: "number", value: parseNumberLiteral(raw, start), ...start };
    }
    if (raw === "nil") return { kind: "nil", ...start };
    if (raw === "true") return { kind: "boolean", value: true, ...start };
    if (raw === "false") return { kind: "boolean", value: false, ...start };
    const { namespace, name } = splitQualified(raw, false, "invalid-symbol", start);
    return { kind: "symbol", namespace, name, ...start };
  }

  /** Reads the next token. At the end of the text, each call gives an "eof" token. */
  next(): EdnToken {
    this.skipWhitespaceAndComments();
    return this.eof() ? { kind: "eof", ...this.pos() } : this.readNextToken();
  }

  private readNextToken(): EdnToken {
    const ch = this.peek();
    const delim = DELIMITER_TOKENS[ch];
    if (delim !== undefined) {
      const start = this.pos();
      this.advance();
      return { kind: delim, ...start };
    }
    if (ch === '"') return this.readString();
    if (ch === "\\") return this.readCharacter();
    if (ch === ":") return this.readKeyword();
    if (ch === "#") return this.readDispatch();
    return this.readNumberOrSymbol();
  }
}
