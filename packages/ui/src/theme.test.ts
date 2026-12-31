import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { ACCENT_COLORS } from "./tape-style.ts";
import { contrast, cssVariables, hexColor, mixedColor, modeVariables, tokenColor } from "./testing/contrast.ts";

// These tests read theme.css itself, so the values they check are the values the app gets.
const css = readFileSync(join(import.meta.dirname, "../theme.css"), "utf8");
const highlighterCss = readFileSync(join(import.meta.dirname, "highlighter.css"), "utf8");

const { light, darkMedia, darkAttribute } = modeVariables(css);
// The dark blocks list only the tokens that change.
const dark = new Map([...light, ...darkAttribute]);

const TEXT = 4.5;
const MARK = 3;

// [foreground, background, minimum]. When you add a text token, add its pairs here.
const pairs: [string, string, number][] = [
  ...["--paper", "--paper-raised", "--panel"].flatMap((background): [string, string, number][] => [
    ["--ink", background, TEXT],
    ["--ink-muted", background, TEXT],
    ["--danger", background, TEXT],
    ["--success", background, TEXT],
    ["--info", background, TEXT],
    ["--warning", background, TEXT],
    // --caution is text on the page (4.55 : 1 in light), but only a mark on the shaded panel (4.06 : 1).
    ["--caution", background, background === "--panel" ? MARK : TEXT],
    ["--rule-strong", background, MARK],
  ]),
  ["--ink", "--bubble", TEXT],
  ["--ink-muted", "--bubble", TEXT],
  ["--note-ink", "--note", TEXT],
  ["--note-ink-muted", "--note", TEXT],
  ["--note-ink", "--note-red", TEXT],
  ["--note-ink", "--note-blue", TEXT],
  ...["--flag-yellow", "--flag-blue", "--flag-green", "--flag-orange", "--flag-purple"].map((flag): [string, string, number] => ["--flag-ink", flag, TEXT]),
];

describe.each([
  ["light", light],
  ["dark", dark],
])("%s mode", (_, tokens) => {
  test.each(pairs)("%s on %s is at least %d : 1", (foreground, background, minimum) => {
    expect(contrast(tokenColor(tokens, foreground), tokenColor(tokens, background))).toBeGreaterThanOrEqual(minimum);
  });

  // ORC-647: the stroke is a part of the tape color over the raised box, and the muted text on it is a mix of the ink and the tape color.
  test.each(Object.entries(ACCENT_COLORS))("--ink and the muted text on the highlighter in %s are at least 4.5 : 1", (_name, { tape }) => {
    const share = /--ink-muted: color-mix\(in srgb, var\(--ink\) (\d+)%, var\(--accent\)\);/.exec(highlighterCss);
    const stroke = mixedColor(hexColor(tape), parseInt(tokens.get("--highlighter-mix")!, 10) / 100, tokenColor(tokens, "--paper-raised"));
    const ink = tokenColor(tokens, "--ink");
    expect(contrast(ink, stroke)).toBeGreaterThanOrEqual(TEXT);
    expect(contrast(mixedColor(ink, Number(share![1]) / 100, hexColor(tape)), stroke)).toBeGreaterThanOrEqual(TEXT);
  });
});

test("the contrast math matches the spec's figures", () => {
  expect(contrast(tokenColor(light, "--ink"), tokenColor(light, "--paper"))).toBeCloseTo(15.53, 2);
  expect(contrast(tokenColor(light, "--caution"), tokenColor(light, "--paper"))).toBeCloseTo(4.55, 2);
  expect(contrast(tokenColor(dark, "--ink-muted"), tokenColor(dark, "--paper"))).toBeCloseTo(9.36, 2);
});

test("the media-query dark block and the attribute dark block are the same", () => {
  expect(darkMedia).toEqual(darkAttribute);
});

test("every token has a utility, except the non-colors", () => {
  const mapped = cssVariables(css, "@theme inline");
  const missing = [...light.keys()].filter((name) => !mapped.has(`--color-${name.slice(2)}`));
  expect(missing).toEqual(["--stain-op", "--lift", "--grain-opacity", "--highlighter-mix", "--scribble-mix", "--marker-rim"]);
});
