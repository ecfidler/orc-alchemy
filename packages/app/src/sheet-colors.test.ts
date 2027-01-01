import { readFileSync } from "node:fs";
import { join } from "node:path";
import { contrast, mixedColor, modeVariables, tokenColor } from "@orc-alchemy/ui/testing";
import { beforeAll, expect, test } from "vitest";
import { COLORED_DAMAGE_TYPES } from "./components/DamageWords.tsx";
import { engine2014, loadEngine2014 } from "./engine/engine-2014.ts";

// These tests read the CSS files themselves, so the values they check are the values the app gets.
const read = (path: string) => readFileSync(join(import.meta.dirname, path), "utf8");
/** The tokens of a file in each mode. The dark blocks list only the tokens that change. */
const modes = ({ light, darkAttribute }: ReturnType<typeof modeVariables>) => ({ light, dark: new Map([...light, ...darkAttribute]) });
const own = modeVariables(read("sheet-colors.css"));
const [colors, themes] = [modes(own), modes(modeVariables(read("../../ui/theme.css")))];
/** The words with a color: "poisoned" for the prefix "condition". */
const words = (prefix: string, tokens = own.light) => [...tokens.keys()].flatMap((name) => new RegExp(`^--${prefix}-(.+)$`).exec(name)?.[1] ?? []);

const TEXT = 4.5;

beforeAll(() => loadEngine2014());

test("each condition, the concentration mark, the form and exhaustion have the color of a page marker", () => {
  expect(words("condition").sort()).toEqual(["concentration", "form", ...engine2014().CONDITION_KEYS, "exhaustion"].sort());
});

test.each(["light", "dark"] as const)("the label and the X are at least 4.5 : 1 on each page marker in %s mode", (mode) => {
  const share = /color-mix\(in srgb, var\(--marker\) (\d+)%, #ffffff\)/.exec(read("../../ui/src/picker.css"));
  const ink = tokenColor(themes[mode], "--flag-ink");
  for (const name of words("condition")) {
    const end = tokenColor(colors[mode], `--condition-${name}`);
    const body = mixedColor(end, Number(share![1]) / 100, [255, 255, 255]);
    expect(contrast(ink, body), name).toBeGreaterThanOrEqual(TEXT);
    expect(contrast(ink, end), name).toBeGreaterThanOrEqual(TEXT);
  }
});

test("each damage type of the sheet has a color in the two modes, and the two dark blocks are the same", () => {
  expect(words("damage")).toEqual(COLORED_DAMAGE_TYPES);
  expect(words("damage", own.darkAttribute)).toEqual(COLORED_DAMAGE_TYPES);
  expect(own.darkMedia).toEqual(own.darkAttribute);
});

test.each(["light", "dark"] as const)("each damage type is at least 4.5 : 1 on the two paper colors of a box in %s mode", (mode) => {
  for (const type of COLORED_DAMAGE_TYPES)
    for (const paper of ["--paper-raised", "--panel"])
      expect(contrast(tokenColor(colors[mode], `--damage-${type}`), tokenColor(themes[mode], paper)), `${type} on ${paper}`).toBeGreaterThanOrEqual(TEXT);
});
