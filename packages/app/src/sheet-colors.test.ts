import { readFileSync } from "node:fs";
import { join } from "node:path";
import { contrast, cssVariables, hexColor, mixedColor, modeVariables, tokenColor } from "@orc-alchemy/ui/testing";
import { beforeAll, expect, test } from "vitest";
import { engine2014, loadEngine2014 } from "./engine/engine-2014.ts";

// These tests read the CSS files themselves, so the values they check are the values the app gets.
const read = (path: string) => readFileSync(join(import.meta.dirname, path), "utf8");
const css = read("sheet-colors.css");
const theme = modeVariables(read("../../ui/theme.css"));
const colors = cssVariables(css, ":root");
/** The tokens of the theme in each mode. The dark blocks list only the tokens that change. */
const themes = { light: theme.light, dark: new Map([...theme.light, ...theme.darkAttribute]) };

const TEXT = 4.5;

beforeAll(() => loadEngine2014());

test("each condition, the concentration mark and exhaustion have the color of a page marker", () => {
  const names = [...colors.keys()].flatMap((name) => /^--condition-(.+)$/.exec(name)?.[1] ?? []);
  expect(names.sort()).toEqual(["concentration", ...engine2014().CONDITION_KEYS, "exhaustion"].sort());
});

test.each(["light", "dark"] as const)("the label and the X are at least 4.5 : 1 on each page marker in %s mode", (mode) => {
  const share = /color-mix\(in srgb, var\(--marker\) (\d+)%, #ffffff\)/.exec(read("../../ui/src/picker.css"));
  const ink = tokenColor(themes[mode], "--flag-ink");
  for (const [name, value] of colors) {
    if (!name.startsWith("--condition-")) continue;
    const end = hexColor(value);
    const body = mixedColor(end, Number(share![1]) / 100, [255, 255, 255]);
    expect(contrast(ink, body), name).toBeGreaterThanOrEqual(TEXT);
    expect(contrast(ink, end), name).toBeGreaterThanOrEqual(TEXT);
  }
});
