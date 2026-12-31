// The washi tape of the notebook look (ORC-646, docs/design/notebook.md "The colors" and "The tape"): the accent colors, the
// patterns, and the CSS variables that draw a tape. The keys are in the record of a character, so they do not change.
import type { CSSProperties } from "react";

/** The name of an accent color, and its four values, the same in light and in dark mode. */
interface Accent {
  name: string;
  /** The body of a sticker. */
  sticker: string;
  /** The paper of the tape. */
  tape: string;
  /** The pattern on the tape. */
  pattern: string;
  /** The outline of a sticker. */
  outline: string;
}

/** The accent colors, in the order that a picker shows. No accent color is red: red means "failed". */
export const ACCENT_COLORS = {
  orange: { name: "Orange", sticker: "#f58f4f", tape: "#f2a97e", pattern: "#c2602b", outline: "#a1430f" },
  yellow: { name: "Yellow", sticker: "#f2c94e", tape: "#f1dca2", pattern: "#c4962a", outline: "#7d5c00" },
  brown: { name: "Brown", sticker: "#d3a766", tape: "#d9bd94", pattern: "#a07c48", outline: "#75541f" },
  olive: { name: "Olive", sticker: "#b9c24e", tape: "#cdd392", pattern: "#838c2f", outline: "#5b630f" },
  green: { name: "Green", sticker: "#7ccf77", tape: "#afdba6", pattern: "#4f9a50", outline: "#2a7032" },
  teal: { name: "Teal", sticker: "#3fcfc3", tape: "#93dcd5", pattern: "#2e9a92", outline: "#0d6f69" },
  "light-blue": { name: "Light blue", sticker: "#74c0f0", tape: "#a9d6f3", pattern: "#3f93c9", outline: "#176594" },
  blue: { name: "Blue", sticker: "#8ea2fa", tape: "#b0bef7", pattern: "#5566c9", outline: "#3a4bad" },
  violet: { name: "Violet", sticker: "#a77cf0", tape: "#c3abec", pattern: "#7046b8", outline: "#5b32a2" },
  purple: { name: "Purple", sticker: "#d985ea", tape: "#e6b1f0", pattern: "#a852bc", outline: "#87309c" },
  pink: { name: "Pink", sticker: "#f786b9", tape: "#f7b3d2", pattern: "#d0588f", outline: "#ad2f6b" },
  mauve: { name: "Mauve", sticker: "#a99bc0", tape: "#bdb6c8", pattern: "#6c617d", outline: "#544a66" },
  gray: { name: "Gray", sticker: "#b4c0cc", tape: "#c6ced6", pattern: "#7c8894", outline: "#4d5965" },
} satisfies Record<string, Accent>;

export type AccentColor = keyof typeof ACCENT_COLORS;

/**
 * Each pattern is pixel art, 10 pixels high. One pixel is 2 CSS pixels, so a tape is 20px high. "#" is the pattern color,
 * "+" is a half tone of it, and "." is the paper of the tape. A pattern is its rows, or a rule for the pixel at x and y with
 * the width of one repeat.
 */
type Grid = readonly string[] | { width: number; at: (x: number, y: number) => string };
const ROWS = 10;
const GRIDS = {
  zigzag: { width: 8, at: (x, y) => ((y - Math.abs(x - 4) + 10) % 5 === 0 ? "#" : ".") },
  waves: { width: 10, at: (x, y) => ((y - [0, 0, 1, 2, 3, 3, 3, 2, 1, 0][x] + 10) % 5 === 0 ? "#" : ".") },
  suns: [
    ".............",
    ".....##......",
    "..#......#...",
    "....####.....",
    ".#..#++#..#..",
    ".#..#++#..#..",
    "....####.....",
    "..#......#...",
    ".....##......",
    ".............",
  ],
  leaves: [
    "............",
    "...###......",
    "..####......",
    ".###+#......",
    ".##+##...#..",
    ".#+##...###.",
    ".+##...##+#.",
    ".......#+##.",
    ".......+##..",
    "............",
  ],
  stripes: { width: 5, at: (x, y) => ((x + y) % 5 < 2 ? "#" : ".") },
  rings: ["..........", "...####...", "..#....#..", ".#......#.", ".#..##..#.", ".#..##..#.", ".#......#.", "..#....#..", "...####...", ".........."],
  checks: { width: 10, at: (x, y) => ["#", "+", "."][(x < 5 ? 0 : 1) + (y < 5 ? 0 : 1)] },
  chevrons: { width: 5, at: (x, y) => ((x + (y < 5 ? 4 - y : y - 5)) % 5 < 2 ? "#" : ".") },
  diamonds: ["..........", "....##....", "...####...", "..##++##..", ".##++++##.", ".##++++##.", "..##++##..", "...####...", "....##....", ".........."],
  spirals: ["..........", ".#######..", ".#.....#..", ".#.###.#..", ".#.#.#.#..", ".#.#...#..", ".#.#####..", ".#........", "##########", ".........."],
  scallops: ["#........#", "#........#", ".#......#.", "..##..##..", "....##....", "....##....", "....##....", "...#..#...", ".##....##.", "#........#"],
  stars: [
    "..............",
    "....#.........",
    "....#......#..",
    "...###....###.",
    ".#######...#..",
    "...###........",
    "....#.........",
    "....#....+....",
    "............+.",
    "..............",
  ],
  paper: [
    "....................",
    ".++++.......++......",
    "....................",
    ".......+++......+++.",
    "....................",
    "..++..........++....",
    "........++++........",
    "....................",
    ".+++........+++.....",
    "....................",
  ],
} satisfies Record<string, Grid>;

export type TapePattern = keyof typeof GRIDS;

/** The patterns with their names, in the order that a picker shows. */
export const TAPE_PATTERNS: Record<TapePattern, string> = {
  zigzag: "Zigzag",
  waves: "Waves",
  suns: "Suns",
  leaves: "Leaves",
  stripes: "Stripes",
  rings: "Rings",
  checks: "Checks",
  chevrons: "Chevrons",
  diamonds: "Diamonds",
  spirals: "Spirals",
  scallops: "Scallops",
  stars: "Stars",
  paper: "Paper",
};

/** The pixels of `mark` in the rows, as the data of one SVG path. */
const pathOf = (rows: readonly string[], mark: RegExp) =>
  rows.map((row, y) => [...row.matchAll(mark)].map((run) => `M${run.index} ${y}h${run[0].length}v1h-${run[0].length}z`).join("")).join("");

/**
 * One repeat of a pattern as a CSS image. With `edges`, the top row of pixels is lighter and the bottom row is darker, as in
 * the app icons. With `down`, the strip goes down in place of across: the drawing is mirrored at its diagonal.
 */
function repeatOf(grid: Grid, color: string, { edges = false, down = false }: { edges?: boolean; down?: boolean }): string {
  const isRule = "width" in grid;
  const width = isRule ? grid.width : grid[0].length;
  const rows = isRule ? Array.from({ length: ROWS }, (_, y) => Array.from({ length: width }, (_, x) => grid.at(x, y)).join("")) : grid;
  const edge = edges ? `<path d='M0 0h${width}v1H0z' fill='#fff' opacity='.4'/><path d='M0 ${ROWS - 1}h${width}v1H0z' fill='${color}' opacity='.35'/>` : "";
  const pixels = `<path d='${pathOf(rows, /#+/g)}' fill='${color}'/><path d='${pathOf(rows, /\++/g)}' fill='${color}' opacity='.45'/>`;
  const [w, h] = down ? [ROWS, width] : [width, ROWS];
  const turn = down ? " transform='matrix(0 1 1 0 0 0)'" : "";
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${w * 2}' height='${h * 2}' viewBox='0 0 ${w} ${h}'><g shape-rendering='crispEdges'${turn}>${pixels}${edge}</g></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

/**
 * The CSS variables of an accent color, for the element that holds the marks: the highlighter (`ui-highlighter`) and the
 * scribble of a SlotCircles. `--accent` is the tape color, and `--accent-dark` the outline color. `tapeStyle` gives them too.
 */
export const accentStyle = (color: AccentColor) => ({ "--accent": ACCENT_COLORS[color].tape, "--accent-dark": ACCENT_COLORS[color].outline }) as CSSProperties;

/**
 * The CSS variables of a tape, for the element that holds the parts: `--tape` is the background of a strip (Tape),
 * `--tape-side` that of a strip down an edge (Tape with `side`), and `--tape-line` that of the 10px line under the open tab
 * (TabRow). The line is the first of the two equal halves of a line pattern, or the middle of a motif.
 */
export function tapeStyle(pattern: TapePattern, color: AccentColor): CSSProperties {
  const grid: Grid = GRIDS[pattern];
  const accent = ACCENT_COLORS[color];
  const middle = "width" in grid ? "0" : "50%";
  return {
    ...accentStyle(color),
    "--tape": `${repeatOf(grid, accent.pattern, { edges: true })} 0 0 repeat-x, ${accent.tape}`,
    "--tape-side": `${repeatOf(grid, accent.pattern, { edges: true, down: true })} 0 0 repeat-y, ${accent.tape}`,
    "--tape-line": `${repeatOf(grid, accent.pattern, {})} 0 ${middle} repeat-x, ${accent.tape}`,
  } as CSSProperties;
}
