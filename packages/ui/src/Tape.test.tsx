import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { Tape } from "./Tape.tsx";
import { ACCENT_COLORS, type AccentColor, TAPE_PATTERNS, type TapePattern, tapeStyle } from "./tape-style.ts";

afterEach(cleanup);

const patterns = Object.keys(TAPE_PATTERNS) as TapePattern[];
const vars = (pattern: TapePattern, color: AccentColor) => tapeStyle(pattern, color) as Record<"--tape" | "--tape-side" | "--tape-line", string>;
const svgOf = (background: string) => decodeURIComponent(/url\("data:image\/svg\+xml,([^"]+)"\)/.exec(background)![1]);

test("a strip is decoration: a screen reader does not see it", () => {
  const { container } = render(<Tape at={16} turn={1.2} up={14} />);
  const strip = container.firstElementChild as HTMLElement;
  expect(strip.getAttribute("aria-hidden")).toBe("true");
  expect(strip.style.getPropertyValue("--tape-at")).toBe("16%");
  expect(strip.style.getPropertyValue("--tape-turn")).toBe("1.2deg");
  expect(strip.style.getPropertyValue("--tape-up")).toBe("14px");
});

test("each of the 13 patterns is an own drawing, 20px high, in the two colors of the tape", () => {
  expect(patterns).toHaveLength(13);
  const drawings = patterns.map((pattern) => {
    const { "--tape": tape } = vars(pattern, "pink");
    expect(tape.endsWith(ACCENT_COLORS.pink.tape)).toBe(true);
    const svg = svgOf(tape);
    expect(svg).toContain("height='20'");
    expect(svg).toContain(`fill='${ACCENT_COLORS.pink.pattern}'`);
    return svg;
  });
  expect(new Set(drawings).size).toBe(13);
});

test("the light and the dark row of pixels are on a strip, and not on the line under a tab", () => {
  const { "--tape": tape, "--tape-line": line } = vars("stars", "blue");
  expect(svgOf(tape)).toContain("fill='#fff'");
  expect(svgOf(line)).not.toContain("fill='#fff'");
});

test("a strip down an edge is the drawing of the strip mirrored at its diagonal", () => {
  const { "--tape": tape, "--tape-side": side } = vars("leaves", "green");
  const [across, down] = [svgOf(tape), svgOf(side)];
  expect(across).toContain("width='24' height='20'");
  expect(down).toContain("width='20' height='24'");
  expect(side).toContain("repeat-y");
  const pixels = (svg: string) => [...svg.matchAll(/<path[^>]+>/g)].map(([path]) => path);
  expect(pixels(down)).toEqual(pixels(across));
});
