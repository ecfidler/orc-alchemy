// Lossless EDN printer supporting compact and pretty-printed output.
// Spec: docs/design/2014-engine.md ("Pure-TS EDN parser with line numbers").

import { type EdnChar, type EdnMap, type EdnValue, keywordString, type PrintEdnOptions, symbolString } from "./types.ts";

function escapeEdnString(value: string): string {
  let out = '"';
  for (let i = 0; i < value.length; i++) {
    const ch = value[i]!;
    const code = value.charCodeAt(i);
    if (ch === "\\") out += "\\\\";
    else if (ch === '"') out += '\\"';
    else if (ch === "\n") out += "\\n";
    else if (ch === "\r") out += "\\r";
    else if (ch === "\t") out += "\\t";
    else if (ch === "\b") out += "\\b";
    else if (ch === "\f") out += "\\f";
    else if (code < 0x20 || code === 0x7f) out += `\\u${code.toString(16).padStart(4, "0")}`;
    else out += ch;
  }
  return `${out}"`;
}

function printChar(ch: EdnChar): string {
  if (ch.value === "\n") return "\\newline";
  if (ch.value === "\r") return "\\return";
  if (ch.value === " ") return "\\space";
  if (ch.value === "\t") return "\\tab";
  const code = ch.value.charCodeAt(0);
  if (code < 0x20 || code === 0x7f) {
    return `\\u${code.toString(16).padStart(4, "0")}`;
  }
  return `\\${ch.value}`;
}

function printNumber(value: number): string {
  if (!Number.isFinite(value)) {
    throw new RangeError(`Cannot print non-finite number as EDN: ${String(value)}`);
  }
  return Object.is(value, -0) ? "0" : String(value);
}

function isScalar(value: EdnValue): boolean {
  if (value === null || typeof value !== "object") return true;
  return value.kind === "char" || value.kind === "keyword" || value.kind === "symbol";
}

function printSequence(open: string, close: string, items: readonly EdnValue[], pretty: boolean, indent: number, depth: number): string {
  if (items.length === 0) return `${open}${close}`;
  if (!pretty) {
    return `${open}${items.map((item) => printNode(item, false, indent, depth)).join(" ")}${close}`;
  }
  if (items.every(isScalar)) {
    const inline = `${open}${items.map((item) => printNode(item, false, indent, depth)).join(" ")}${close}`;
    if (inline.length <= 80) return inline;
  }
  const childIndent = " ".repeat((depth + 1) * indent);
  const closingIndent = " ".repeat(depth * indent);
  const body = items.map((item) => `${childIndent}${printNode(item, true, indent, depth + 1)}`).join("\n");
  return `${open}\n${body}\n${closingIndent}${close}`;
}

function printMap(map: EdnMap, pretty: boolean, indent: number, depth: number): string {
  if (map.entries.length === 0) return "{}";
  if (!pretty) {
    const body = map.entries.map(([k, v]) => `${printNode(k, false, indent, depth)} ${printNode(v, false, indent, depth)}`).join(" ");
    return `{${body}}`;
  }
  const childIndent = " ".repeat((depth + 1) * indent);
  const closingIndent = " ".repeat(depth * indent);
  const body = map.entries.map(([k, v]) => `${childIndent}${printNode(k, true, indent, depth + 1)} ${printNode(v, true, indent, depth + 1)}`).join("\n");
  return `{\n${body}\n${closingIndent}}`;
}

function printNode(value: EdnValue, pretty: boolean, indent: number, depth: number): string {
  if (value === null) return "nil";
  if (typeof value === "boolean") return value ? "true" : "false";
  if (typeof value === "number") return printNumber(value);
  if (typeof value === "bigint") return `${value}N`;
  if (typeof value === "string") return escapeEdnString(value);
  switch (value.kind) {
    case "char":
      return printChar(value);
    case "keyword":
      return keywordString(value);
    case "symbol":
      return symbolString(value);
    case "list":
      return printSequence("(", ")", value.items, pretty, indent, depth);
    case "vector":
      return printSequence("[", "]", value.items, pretty, indent, depth);
    case "set":
      return printSequence("#{", "}", value.items, pretty, indent, depth);
    case "map":
      return printMap(value, pretty, indent, depth);
    case "tagged":
      return `#${value.tag} ${printNode(value.value, pretty, indent, depth)}`;
  }
}

/** Formats an EDN value as EDN text in compact (default) or pretty-printed form. */
export function printEdn(value: EdnValue, options?: PrintEdnOptions): string {
  const pretty = options?.pretty ?? false;
  const indent = options?.indent ?? 2;
  return printNode(value, pretty, indent, 0);
}
