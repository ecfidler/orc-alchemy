import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  type EdnErrorCode,
  EdnParseError,
  ednChar,
  ednKeyword,
  ednList,
  ednMap,
  ednSet,
  ednSymbol,
  ednTagged,
  ednVector,
  isEdnKeyword,
  isEdnMap,
  keywordString,
  type ParseEdnOptions,
  parseEdn,
  parseEdnAll,
  parseOrcbrewPack,
  printEdn,
  symbolString,
  tryParseEdn,
} from "./index.ts";

const REPO_ROOT = resolve(import.meta.dirname, "../../../..");
const ORCBREW_DIR = resolve(REPO_ROOT, "fixtures/orcbrew");
const CUSTOM_ITEMS_PATH = resolve(REPO_ROOT, "fixtures/magic-items/custom-items.edn");

function expectParseError(input: string, code: EdnErrorCode, line: number, column: number, options?: ParseEdnOptions): string {
  const res = tryParseEdn(input, options);
  expect(res.ok).toBe(false);
  if (res.ok) throw new Error("unreachable");
  expect(res.error).toBeInstanceOf(EdnParseError);
  expect(res.error.code).toBe(code);
  expect(res.error.line).toBe(line);
  expect(res.error.column).toBe(column);
  expect(res.log.parseError).toBe(true);
  expect(res.log.code).toBe(code);
  expect(res.log.line).toBe(line);
  expect(res.log.column).toBe(column);
  expect(res.log.message.length).toBeGreaterThan(0);
  expect(() => parseEdn(input, options)).toThrow(EdnParseError);
  return res.log.message;
}

describe("EDN spec scenarios (2014-engine.md § Pure-TS EDN parser with line numbers)", () => {
  it("Scenario 1: parses a valid .orcbrew file with BOM, comments, namespaced keywords, and trailing commas", () => {
    const input = [
      "\uFEFF; Pack header comment",
      "{:orcpub.dnd.e5/races",
      " {:star-elf ; inline comment",
      "  {:key :star-elf,",
      "   :abilities {:orcpub.dnd.e5.character/wis 2,},",
      '   :traits [{:name "Starlight",},],',
      "  },",
      " },",
      "}",
    ].join("\n");
    const res = parseOrcbrewPack(input);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.value).toEqual(
      ednMap([
        [
          ednKeyword("orcpub.dnd.e5", "races"),
          ednMap([
            [
              ednKeyword("star-elf"),
              ednMap([
                [ednKeyword("key"), ednKeyword("star-elf")],
                [ednKeyword("abilities"), ednMap([[ednKeyword("orcpub.dnd.e5.character", "wis"), 2]])],
                [ednKeyword("traits"), ednVector([ednMap([[ednKeyword("name"), "Starlight"]])])],
              ]),
            ],
          ]),
        ],
      ]),
    );
  });

  it("Scenario 2: reports line 14 column 7 for an unclosed map on line 14 column 7", () => {
    const lines = [
      "{:orcpub.dnd.e5/races", // 1
      ' {:a {:name "A"}', // 2
      '  :b {:name "B"}', // 3
      '  :c {:name "C"}', // 4
      '  :d {:name "D"}', // 5
      '  :e {:name "E"}', // 6
      '  :f {:name "F"}', // 7
      '  :g {:name "G"}', // 8
      '  :h {:name "H"}', // 9
      '  :i {:name "I"}', // 10
      '  :j {:name "J"}', // 11
      '  :k {:name "K"}', // 12
      '  :l {:name "L"}', // 13
      '  :m  {:name "M"', // 14 -> '{' is at column 7 (1-indexed)
      "       :speed 30", // 15
    ];
    expect(lines[13]![6]).toBe("{");
    expectParseError(lines.join("\n"), "unclosed-delimiter", 14, 7);
  });

  it("Scenario 3: reports line 9 and an odd-map message for odd forms in a map on line 9", () => {
    const lines = [
      "{", // 1
      "  :a 1", // 2
      "  :b 2", // 3
      "  :c 3", // 4
      "  :d 4", // 5
      "  :e 5", // 6
      "  :f 6", // 7
      "  :g 7", // 8
      "  :unpaired-key", // 9, col 3
      "}", // 10
    ];
    const msg = expectParseError(lines.join("\n"), "odd-map-forms", 9, 3);
    expect(msg.toLowerCase()).toContain("odd");
    expect(msg.toLowerCase()).toContain("map");
  });

  it("Scenario 4: rejects a top-level EDN vector [1 2 3] as a non-map pack", () => {
    const res = parseOrcbrewPack("[1 2 3]");
    expect(res.ok).toBe(false);
    if (res.ok) return;
    expect(res.error.code).toBe("non-map-pack");
    expect(res.error.line).toBe(1);
    expect(res.error.column).toBe(1);
    expect(res.log.code).toBe("non-map-pack");
    expect(res.log.line).toBe(1);
    expect(res.log.column).toBe(1);
    expect(res.log.message.toLowerCase()).toContain("map");
  });
});

describe("EDN syntax features and constructors", () => {
  it("supports primitives, numbers, strings, escapes, Unicode, and chars", () => {
    expect(parseEdn("nil")).toBeNull();
    expect(parseEdn("true")).toBe(true);
    expect(parseEdn("false")).toBe(false);
    expect(parseEdn("0")).toBe(0);
    expect(parseEdn("-0")).toBe(0);
    expect(parseEdn("+42")).toBe(42);
    expect(parseEdn("-17")).toBe(-17);
    expect(parseEdn("3.14")).toBe(3.14);
    expect(parseEdn("-1.5e+2")).toBe(-150);
    expect(parseEdn("2E-3")).toBe(0.002);
    expect(parseEdn("9007199254740993N")).toBe(9007199254740993n);
    expect(parseEdn("-10N")).toBe(-10n);
    expect(parseEdn("12.5M")).toBe(12.5);
    expect(parseEdn("42M")).toBe(42);

    // JSON has none of these numbers.
    expect(parseEdn("[##NaN ##Inf ##-Inf 1]")).toEqual(ednVector([null, null, null, 1]));

    expect(parseEdn('"hello\\nworld\\r\\t\\b\\f\\\\\\"\\u03BB"')).toBe('hello\nworld\r\t\b\f\\"\u03BB');
    expect(parseEdn('"Drift 05 – Unicode’s “quotes”… ©™"')).toBe("Drift 05 – Unicode’s “quotes”… ©™");

    expect(parseEdn('[\\a \\newline \\return \\space \\tab \\u03BB \\, \\] \\" \\\\]')).toEqual(
      ednVector([
        ednChar("a"),
        ednChar("\n"),
        ednChar("\r"),
        ednChar(" "),
        ednChar("\t"),
        ednChar("\u03BB"),
        ednChar(","),
        ednChar("]"),
        ednChar('"'),
        ednChar("\\"),
      ]),
    );
  });

  it("supports keywords, namespaced keywords, symbols, collections, and nil map keys", () => {
    const parsed = parseEdn("{nil nil, :a 1, :ns.sub/k (foo bar/baz / + - . ->), :v [1 2,], :s #{:x :y}}");
    expect(parsed).toEqual(
      ednMap([
        [null, null],
        [ednKeyword("a"), 1],
        [
          ednKeyword("ns.sub", "k"),
          ednList([ednSymbol("foo"), ednSymbol("bar", "baz"), ednSymbol("/"), ednSymbol("+"), ednSymbol("-"), ednSymbol("."), ednSymbol("->")]),
        ],
        [ednKeyword("v"), ednVector([1, 2])],
        [ednKeyword("s"), ednSet([ednKeyword("x"), ednKeyword("y")])],
      ]),
    );

    expect(isEdnMap(parsed)).toBe(true);
    expect(isEdnMap(null)).toBe(false);
    expect(isEdnKeyword(ednKeyword("foo"))).toBe(true);
    expect(isEdnKeyword(ednSymbol("foo"))).toBe(false);
    expect(ednKeyword(":a/b")).toEqual(ednKeyword("a", "b"));
    expect(ednSymbol("a/b")).toEqual(ednSymbol("a", "b"));
    expect(keywordString(ednKeyword("foo"))).toBe(":foo");
    expect(keywordString(ednKeyword("orcpub.dnd.e5", "races"))).toBe(":orcpub.dnd.e5/races");
    expect(symbolString(ednSymbol("foo"))).toBe("foo");
    expect(symbolString(ednSymbol("clojure.core", "map"))).toBe("clojure.core/map");
  });

  it("expands Clojure namespaced maps #:ns{...} only at their own top level", () => {
    const parsed = parseEdn('#:orcpub.dnd.e5{:races {:nested-key 1}, :other/keep 2, :_/bare 3, sym 4, other/sym 5, _/bare-sym 6, "str" 7, nil 8}');
    expect(parsed).toEqual(
      ednMap([
        [ednKeyword("orcpub.dnd.e5", "races"), ednMap([[ednKeyword("nested-key"), 1]])],
        [ednKeyword("other", "keep"), 2],
        [ednKeyword("bare"), 3],
        [ednSymbol("orcpub.dnd.e5", "sym"), 4],
        [ednSymbol("other", "sym"), 5],
        [ednSymbol("bare-sym"), 6],
        ["str", 7],
        [null, 8],
      ]),
    );
  });

  it("supports #inst, #uuid, custom knownTags, allowUnknownTags, and chained #_ discards", () => {
    expect(parseEdn('#inst "2024-01-01T00:00:00Z"')).toEqual(ednTagged("inst", "2024-01-01T00:00:00Z"));
    expect(parseEdn('#uuid "f81d4fae-7dec-11d0-a765-00a0c91e6bf6"')).toEqual(ednTagged("uuid", "f81d4fae-7dec-11d0-a765-00a0c91e6bf6"));
    expect(parseEdn("#custom/point [1 2]", { knownTags: ["custom/point"] })).toEqual(ednTagged("custom/point", ednVector([1, 2])));
    expect(parseEdn("#custom/set #{1 2}", { knownTags: new Set(["custom/set"]) })).toEqual(ednTagged("custom/set", ednSet([1, 2])));
    expect(parseEdn("#anything/here {:a 1}", { allowUnknownTags: true })).toEqual(ednTagged("anything/here", ednMap([[ednKeyword("a"), 1]])));

    expect(parseEdn("#_ ignored 42")).toBe(42);
    expect(parseEdn("#_ #_ first second third")).toEqual(ednSymbol("third"));
    expect(parseEdn("{:a 1 #_ #_ :b 2 :c #_ :skip 3} #_ trailing")).toEqual(
      ednMap([
        [ednKeyword("a"), 1],
        [ednKeyword("c"), 3],
      ]),
    );
  });

  it("supports parseEdnAll and tracks line/column accurately across LF, CRLF, CR, and BOM", () => {
    expect(parseEdnAll("")).toEqual([]);
    expect(parseEdnAll("  ; only comment\n #_ :discarded ")).toEqual([]);
    expect(parseEdnAll("1 :two [3]")).toEqual([1, ednKeyword("two"), ednVector([3])]);

    expectParseError("\uFEFF{:a 1\r\n  :b}", "odd-map-forms", 2, 3);
    expectParseError("{:a 1\r  :b}", "odd-map-forms", 2, 3);
    expectParseError("\uFEFF]", "unmatched-delimiter", 1, 1);
  });
});

describe("EDN error reporting (exact 1-indexed line, column, code, log)", () => {
  it("reports opening delimiter line/col for unclosed {, [, (, #{", () => {
    expectParseError("\n  { :a 1", "unclosed-delimiter", 2, 3);
    expectParseError("[\n  1 2", "unclosed-delimiter", 1, 1);
    expectParseError("  (\n  1", "unclosed-delimiter", 1, 3);
    expectParseError("\n   #{1 2", "unclosed-delimiter", 2, 4);
  });

  it("reports offending delimiter line/col for unmatched and mismatched ), ], }", () => {
    expectParseError("]", "unmatched-delimiter", 1, 1);
    expectParseError("  }", "unmatched-delimiter", 1, 3);
    expectParseError("\n )", "unmatched-delimiter", 2, 2);
    expectParseError("[1 2}", "unmatched-delimiter", 1, 5);
    expectParseError("{:a 1]", "unmatched-delimiter", 1, 6);
    expectParseError("(1\n  2]", "unmatched-delimiter", 2, 4);
    expectParseError("[1 2]]", "unmatched-delimiter", 1, 6);
  });

  it("reports exact line/col for odd map forms (single-line, multi-line, with discard)", () => {
    expectParseError("{:a 1 :b}", "odd-map-forms", 1, 7);
    expectParseError("{:a 1\n  :b #_ :ignored}", "odd-map-forms", 2, 3);
  });

  it("reports unknown tags at #tag position and validates #inst/#uuid string values", () => {
    expectParseError("\n  #foo/bar {:a 1}", "unknown-tag", 2, 3);
    expectParseError("#inst 123", "invalid-tagged-value", 1, 7);
    expectParseError("#uuid\n  :not-a-string", "invalid-tagged-value", 2, 3);
  });

  it("reports unterminated strings at opening quote and invalid escapes at backslash", () => {
    expectParseError('  "hello', "unterminated-string", 1, 3);
    expectParseError('{\n  :a "line1\nline2', "unterminated-string", 2, 6);
    expectParseError('"bad \\q escape"', "invalid-escape", 1, 6);
    expectParseError('"bad\n\\u12"', "invalid-escape", 2, 1);
    expectParseError('"bad \\uZZZZ"', "invalid-escape", 1, 6);
  });

  it("reports invalid numbers, keywords, symbols, characters, and dispatch forms", () => {
    expectParseError("123abc", "invalid-number", 1, 1);
    expectParseError("  1.2.3", "invalid-number", 1, 3);
    expectParseError("1e", "invalid-number", 1, 1);
    expectParseError("1e+", "invalid-number", 1, 1);
    expectParseError("012", "invalid-number", 1, 1);
    expectParseError(".5", "invalid-number", 1, 1);
    expectParseError("1.5N", "invalid-number", 1, 1);

    expectParseError(":", "invalid-keyword", 1, 1);
    expectParseError("::foo", "invalid-keyword", 1, 1);
    expectParseError(":/", "invalid-keyword", 1, 1);
    expectParseError(":foo/", "invalid-keyword", 1, 1);
    expectParseError(":a/b/c", "invalid-keyword", 1, 1);

    expectParseError("foo/", "invalid-symbol", 1, 1);
    expectParseError("/foo", "invalid-symbol", 1, 1);
    expectParseError("a/b/c", "invalid-symbol", 1, 1);

    expectParseError("\\ ", "invalid-character", 1, 1);
    expectParseError("\\foo", "invalid-character", 1, 1);
    expectParseError("\\u12", "invalid-character", 1, 1);

    expectParseError("#", "invalid-dispatch", 1, 1);
    expectParseError("#9", "invalid-dispatch", 1, 1);
    expectParseError("[1 ##Nan]", "invalid-dispatch", 1, 4);
    expectParseError("#/", "invalid-dispatch", 1, 1);
    expectParseError("#: {:a 1}", "invalid-dispatch", 1, 1);
    expectParseError("#:a/b{:x 1}", "invalid-dispatch", 1, 1);
    expectParseError("#:ns [1]", "invalid-dispatch", 1, 6);
  });

  it("reports unexpected EOF and trailing forms with exact positions", () => {
    expectParseError("", "unexpected-eof", 1, 1);
    expectParseError("  ; comment\n  ", "unexpected-eof", 2, 3);
    expectParseError("#_", "unexpected-eof", 1, 3);
    expectParseError("#inst", "unexpected-eof", 1, 6);
    expectParseError("#:ns", "unexpected-eof", 1, 5);
    expectParseError("1 2", "trailing-forms", 1, 3);
    expectParseError("{:a 1}\n{:b 2}", "trailing-forms", 2, 1);
  });

  it("does not read the text after the first value with trailing: ignore", () => {
    for (const rest of ["}", " {:b 2}", ' "not closed', " 08x"]) {
      expect(tryParseEdn(`{:a 1}${rest}`).ok).toBe(false);
      expect(printEdn(parseEdn(`#_ 0 {:a 1}${rest}`, { trailing: "ignore" }))).toBe("{:a 1}");
    }
    expectParseError("{:a 1", "unclosed-delimiter", 1, 1, { trailing: "ignore" });
    expectParseError("}", "unmatched-delimiter", 1, 1, { trailing: "ignore" });
  });
});

describe("parseOrcbrewPack validation", () => {
  it("rejects non-map top-level values with exact top-level form line and column", () => {
    const cases: Array<[string, number, number]> = [
      ["[1 2 3]", 1, 1],
      ['\n  "hello"', 2, 3],
      ["  42", 1, 3],
      ["\n\nnil", 3, 1],
    ];
    for (const [input, line, column] of cases) {
      const res = parseOrcbrewPack(input);
      expect(res.ok).toBe(false);
      if (res.ok) continue;
      expect(res.error.code).toBe("non-map-pack");
      expect(res.error.line).toBe(line);
      expect(res.error.column).toBe(column);
      expect(res.log.code).toBe("non-map-pack");
      expect(res.log.line).toBe(line);
      expect(res.log.column).toBe(column);
    }
  });

  it("rejects non-map string-keyed pack entries while allowing keyword and nil keys", () => {
    const bad = parseOrcbrewPack('{"Pack A" {:orcpub.dnd.e5/races {}}\n "Pack B"\n   [1 2 3]}');
    expect(bad.ok).toBe(false);
    if (!bad.ok) {
      expect(bad.error.code).toBe("non-map-pack");
      expect(bad.error.line).toBe(3);
      expect(bad.error.column).toBe(4);
      expect(bad.log.line).toBe(3);
      expect(bad.log.column).toBe(4);
    }

    const singlePlugin = parseOrcbrewPack("{:disabled? false, nil nil, :orcpub.dnd.e5/races {}}");
    expect(singlePlugin.ok).toBe(true);

    const syntaxBad = parseOrcbrewPack('{"Pack A"\n  {:a "line1\r\nline2"\n   :b}');
    expect(syntaxBad.ok).toBe(false);
    if (!syntaxBad.ok) {
      expect(syntaxBad.error.code).toBe("odd-map-forms");
      expect(syntaxBad.log.line).toBe(4);
      expect(syntaxBad.log.column).toBe(4);
    }
  });
});

describe("printEdn and fixture round-trips", () => {
  it("prints compact and pretty EDN and rejects non-finite numbers", () => {
    const sample = ednMap([
      [ednKeyword("a"), 1],
      [ednKeyword("b"), ednVector([ednChar("\n"), ednChar(" "), ednChar("x"), 10n, null, true, false])],
      [ednKeyword("c"), ednTagged("inst", "2024-01-01T00:00:00Z")],
    ]);
    const compact = printEdn(sample);
    expect(compact).toBe('{:a 1 :b [\\newline \\space \\x 10N nil true false] :c #inst "2024-01-01T00:00:00Z"}');
    expect(parseEdn(compact)).toEqual(sample);

    const pretty = printEdn(sample, { pretty: true, indent: 2 });
    expect(pretty).toContain("\n");
    expect(parseEdn(pretty)).toEqual(sample);

    expect(() => printEdn(Number.NaN)).toThrow(RangeError);
    expect(() => printEdn(Number.POSITIVE_INFINITY)).toThrow(RangeError);
  });

  it("parses all 19 committed .orcbrew fixtures and round-trips compact and pretty losslessly", () => {
    const files = readdirSync(ORCBREW_DIR)
      .filter((name) => name.endsWith(".orcbrew"))
      .sort();
    expect(files).toHaveLength(19);

    for (const name of files) {
      const text = readFileSync(resolve(ORCBREW_DIR, name), "utf8");
      const parsed = parseOrcbrewPack(text);
      expect(parsed.ok, `${name} should parse cleanly`).toBe(true);
      if (!parsed.ok) continue;

      const compact = printEdn(parsed.value);
      const reparsedCompact = parseOrcbrewPack(compact);
      expect(reparsedCompact.ok, `${name} compact round-trip`).toBe(true);
      if (reparsedCompact.ok) {
        expect(reparsedCompact.value).toEqual(parsed.value);
      }

      const pretty = printEdn(parsed.value, { pretty: true });
      const reparsedPretty = parseOrcbrewPack(pretty);
      expect(reparsedPretty.ok, `${name} pretty round-trip`).toBe(true);
      if (reparsedPretty.ok) {
        expect(reparsedPretty.value).toEqual(parsed.value);
      }
    }
  });

  it("parses fixtures/magic-items/custom-items.edn as an EdnList of 4 maps and round-trips losslessly", () => {
    const text = readFileSync(CUSTOM_ITEMS_PATH, "utf8");
    const parsed = parseEdn(text);
    expect(parsed).not.toBeNull();
    expect(typeof parsed === "object" && parsed !== null && parsed.kind === "list").toBe(true);
    if (typeof parsed !== "object" || parsed === null || parsed.kind !== "list") return;

    expect(parsed.items).toHaveLength(4);
    for (const item of parsed.items) {
      expect(isEdnMap(item)).toBe(true);
    }

    expect(parseEdn(printEdn(parsed))).toEqual(parsed);
    expect(parseEdn(printEdn(parsed, { pretty: true }))).toEqual(parsed);
  });
});
