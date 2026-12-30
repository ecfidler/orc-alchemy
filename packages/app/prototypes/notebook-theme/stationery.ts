// PROTOTYPE, throwaway: the stationery of the notebook look. Tape patterns, class colors, and the switches of the mixer.

/** `bg` and `fg` are the tape, `body` is the main color of a sticker, and `deep` is its outline and the color of pencil. */
export type ClassInk = { name: string; body: string; bg: string; fg: string; deep: string; pattern: keyof typeof PATTERNS; icon: string };

/**
 * Each pattern is pixel art, 10 pixels high. A pixel is 2 CSS pixels, as in the app icons at their real size, so a tape is
 * 20px high. "#" is the dark color of the tape, "+" is a half tone, and "." is the tape. A pattern is its rows, or a rule for
 * the pixel at x and y with the width of one repeat.
 */
type Pattern = readonly string[] | { width: number; at: (x: number, y: number) => string };
const ROWS = 10;
const PATTERNS = {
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
  diagonal: { width: 5, at: (x, y) => ((x + y) % 5 < 2 ? "#" : ".") },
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
  kraft: [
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
} satisfies Record<string, Pattern>;

/** One repeat of a pattern as an SVG. With `edge`, the tape has a light row at the top and a dark one at the bottom, as the icons have. */
function repeatOf(pattern: Pattern, color: string, edge: boolean): string {
  const width = "width" in pattern ? pattern.width : pattern[0].length;
  const rows = "width" in pattern ? Array.from({ length: ROWS }, (_, y) => Array.from({ length: width }, (_, x) => pattern.at(x, y)).join("")) : pattern;
  const tone = (runs: RegExp) =>
    rows.map((row, y) => [...row.matchAll(runs)].map((run) => `M${run.index} ${y}h${run[0].length}v1h-${run[0].length}z`).join("")).join("");
  const edges = edge ? `<path d='M0 0h${width}v1H0z' fill='#fff' opacity='.4'/><path d='M0 9h${width}v1H0z' fill='${color}' opacity='.35'/>` : "";
  const body = `<g shape-rendering='crispEdges'><path d='${tone(/#+/g)}' fill='${color}'/><path d='${tone(/\++/g)}' fill='${color}' opacity='.45'/>${edges}</g>`;
  return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${width * 2}' height='${ROWS * 2}' viewBox='0 0 ${width} ${ROWS}'>${body}</svg>`)}")`;
}

/** The torn end of a tape, in steps of one pixel, for a tape of this height in CSS pixels. */
export function teeth(height: number): string {
  const depth = [0, 1, 2, 1];
  const steps = Array.from({ length: height / 2 }, (_, row) => ({ x: depth[row % 4] * 2, top: row * 2 }));
  const right = steps.flatMap(({ x, top }) => [`calc(100% - ${x}px) ${top}px`, `calc(100% - ${x}px) ${top + 2}px`]);
  const left = steps.toReversed().flatMap(({ x, top }) => [`${x}px ${top + 2}px`, `${x}px ${top}px`]);
  return `polygon(${[...right, ...left].join(",")})`;
}

/** One tape for each SRD class, and kraft tape for a class from a pack. No tape is red: red means "failed" in the app. */
export const CLASSES: Record<string, ClassInk> = {
  barbarian: { name: "Barbarian", body: "#f58f4f", bg: "#f2a97e", fg: "#c2602b", deep: "#a1430f", pattern: "zigzag", icon: "anger" },
  bard: { name: "Bard", body: "#f786b9", bg: "#f7b3d2", fg: "#d0588f", deep: "#ad2f6b", pattern: "waves", icon: "note" },
  cleric: { name: "Cleric", body: "#f2c94e", bg: "#f1dca2", fg: "#c4962a", deep: "#7d5c00", pattern: "suns", icon: "sun" },
  druid: { name: "Druid", body: "#7ccf77", bg: "#afdba6", fg: "#4f9a50", deep: "#2a7032", pattern: "leaves", icon: "leaf" },
  fighter: { name: "Fighter", body: "#b4c0cc", bg: "#c6ced6", fg: "#7c8894", deep: "#4d5965", pattern: "diagonal", icon: "helmet" },
  monk: { name: "Monk", body: "#3fcfc3", bg: "#93dcd5", fg: "#2e9a92", deep: "#0d6f69", pattern: "rings", icon: "figure" },
  paladin: { name: "Paladin", body: "#74c0f0", bg: "#a9d6f3", fg: "#3f93c9", deep: "#176594", pattern: "checks", icon: "shield" },
  ranger: { name: "Ranger", body: "#b9c24e", bg: "#cdd392", fg: "#838c2f", deep: "#5b630f", pattern: "chevrons", icon: "arrow" },
  rogue: { name: "Rogue", body: "#a99bc0", bg: "#bdb6c8", fg: "#6c617d", deep: "#544a66", pattern: "diamonds", icon: "dagger" },
  sorcerer: { name: "Sorcerer", body: "#d985ea", bg: "#e6b1f0", fg: "#a852bc", deep: "#87309c", pattern: "spirals", icon: "spiral" },
  warlock: { name: "Warlock", body: "#a77cf0", bg: "#c3abec", fg: "#7046b8", deep: "#5b32a2", pattern: "scallops", icon: "chain" },
  wizard: { name: "Wizard", body: "#8ea2fa", bg: "#b0bef7", fg: "#5566c9", deep: "#3a4bad", pattern: "stars", icon: "book" },
  pack: { name: "From a pack", body: "#d3a766", bg: "#d9bd94", fg: "#a07c48", deep: "#75541f", pattern: "kraft", icon: "import" },
};

const tape = (ink: ClassInk, edge: boolean) => `${repeatOf(PATTERNS[ink.pattern], ink.fg, edge)} 0 0 repeat-x, ${ink.bg}`;

/** Half the height of a tape, for the open tab: the first of the two equal lines of a line pattern, or the middle of a motif. */
const tapeLine = (ink: ClassInk) => ("width" in PATTERNS[ink.pattern] ? tape(ink, false) : tape(ink, false).replace(" 0 0 ", " 0 50% "));

/** Stripes in a see-through black, for a tape that has the color of a section. */
export const STRIPES = `${repeatOf(PATTERNS.diagonal, "#00000026", false)} 0 0 repeat-x`;

/** The CSS variables of a class: its tape, its flat tape color, and its pencil color. `pattern` is the class whose pattern the tape has. */
export const inkVars = (key: string, pattern = key) => {
  const ink = { ...(CLASSES[key] ?? CLASSES.pack), pattern: (CLASSES[pattern] ?? CLASSES.pack).pattern };
  return {
    "--tape": tape(ink, true),
    "--tape-long": tape(ink, false),
    "--tape-thin": tapeLine(ink),
    "--tape-flat": ink.bg,
    "--sticker-body": ink.body,
    "--pencil-dark": ink.deep,
    "--pencil-light": ink.bg,
  } as React.CSSProperties;
};

/** The pencil color of each ability. */
export const ABILITY_INK: Record<string, [string, string]> = {
  str: ["#a84710", "#ff9f66"],
  dex: ["#2a7032", "#7ddb87"],
  con: ["#ad2f6b", "#ff94c4"],
  int: ["#2f55b5", "#94b4ff"],
  wis: ["#0d6f69", "#6bdcd3"],
  cha: ["#7a35a8", "#d3a3ff"],
};

/** The color of each magical damage type, light then dark. Weapon damage (slashing and so on) stays ink. */
export const DAMAGE: Record<string, [string, string]> = {
  acid: ["#4a6a00", "#b7e04a"],
  cold: ["#17629c", "#8fd0ff"],
  fire: ["#a84000", "#ff9f5c"],
  force: ["#8a2f6e", "#ff9fdc"],
  lightning: ["#3d4fc0", "#a9b6ff"],
  necrotic: ["#564a68", "#c3b5d8"],
  poison: ["#22702f", "#7fe08d"],
  psychic: ["#a52a78", "#ff9ad0"],
  radiant: ["#7a5a00", "#ffd95c"],
  thunder: ["#6a3a9c", "#d0a8ff"],
};

export type Part =
  | "damage"
  | "ability"
  | "marker"
  | "scribble"
  | "underline"
  | "cut"
  | "stock"
  | "spiral"
  | "strips"
  | "labels"
  | "photo"
  | "stickers"
  | "stamp"
  | "hand"
  | "doodles";
export type Ruling = "plain" | "dot" | "graph" | "lined";
/** The look of the tabs of Features & traits. "today" is the ink line of the app. */
export type Tabs = "today" | "tape" | "color" | "paper" | "flags";
export const TABS: [Tabs, string][] = [
  ["today", "As today"],
  ["tape", "Tape line"],
  ["color", "Color line"],
  ["paper", "Paper tabs"],
  ["flags", "Page flags"],
];
/** The look of the conditions. The stickers follow the "Stickers" switch, and the menu tabs do not. */
export type Conditions = "stickers" | "tabs";
export const CONDITIONS: [Conditions, string][] = [
  ["stickers", "Stickers"],
  ["tabs", "Menu tabs"],
];
/** `color` is the tape that the player picked, as a key of CLASSES. Without it, the sheet has the tape of the class. */
export type Mix = { on: Part[]; ruling: Ruling; tape: "class" | "section"; tabs: Tabs; who: string; color?: string; conditions?: Conditions };

/** The tapes that a player can pick (Ethan, 2026-12-25: the player picks the color, and the class color is the start). */
export const TAPES: [string, string][] = [
  ["barbarian", "Orange zigzag"],
  ["cleric", "Yellow suns"],
  ["pack", "Kraft paper"],
  ["ranger", "Olive chevrons"],
  ["druid", "Green leaves"],
  ["monk", "Teal rings"],
  ["paladin", "Light blue checks"],
  ["wizard", "Blue stars"],
  ["warlock", "Violet scallops"],
  ["sorcerer", "Purple spirals"],
  ["bard", "Pink waves"],
  ["rogue", "Mauve diamonds"],
  ["fighter", "Gray stripes"],
];

/** The names of the colors and of the patterns, each by the class that has it by default. */
export const COLOR_NAMES: Record<string, string> = {
  barbarian: "Orange",
  cleric: "Yellow",
  pack: "Brown",
  ranger: "Olive",
  druid: "Green",
  monk: "Teal",
  paladin: "Light blue",
  wizard: "Blue",
  warlock: "Violet",
  sorcerer: "Purple",
  bard: "Pink",
  rogue: "Mauve",
  fighter: "Gray",
};
export const PATTERN_NAMES: Record<string, string> = {
  barbarian: "Zigzag",
  bard: "Waves",
  cleric: "Suns",
  druid: "Leaves",
  fighter: "Stripes",
  monk: "Rings",
  paladin: "Checks",
  ranger: "Chevrons",
  rogue: "Diamonds",
  sorcerer: "Spirals",
  warlock: "Scallops",
  wizard: "Stars",
  pack: "Kraft paper",
};

export const PARTS: { group: string; parts: [Part, string][] }[] = [
  {
    group: "Color",
    parts: [
      ["damage", "Damage words"],
      ["ability", "Ability colors"],
      ["marker", "Highlighter"],
      ["scribble", "Crossed-out slots"],
      ["underline", "Pencil underline"],
    ],
  },
  {
    group: "Paper",
    parts: [
      ["cut", "Cut-out boxes"],
      ["stock", "Colored card"],
      ["spiral", "Spiral binding"],
    ],
  },
  {
    group: "Stuck on",
    parts: [
      ["strips", "Washi strips"],
      ["labels", "Tape labels"],
      ["photo", "Photo"],
      ["stickers", "Stickers"],
      ["stamp", "Rubber stamps"],
      ["hand", "Handwriting"],
      ["doodles", "Margin doodles"],
    ],
  },
];

export const PRESETS: Record<string, Omit<Mix, "who">> = {
  today: { on: [], ruling: "plain", tape: "class", tabs: "today" },
  pencils: { on: ["damage", "ability", "scribble", "underline"], ruling: "plain", tape: "class", tabs: "today" },
  notebook: { on: ["damage", "marker", "scribble", "cut", "strips", "labels", "photo", "stickers", "stamp"], ruling: "dot", tape: "class", tabs: "paper" },
  scrapbook: {
    on: ["damage", "ability", "marker", "scribble", "underline", "cut", "stock", "spiral", "strips", "labels", "photo", "stickers", "stamp", "hand", "doodles"],
    ruling: "graph",
    tape: "section",
    tabs: "flags",
  },
  // The mix that Ethan sent in a comment on 2026-12-25, with the tabs that he chose on 2026-12-28, and without the doodles since 2026-12-30.
  pick: { on: ["damage", "marker", "scribble", "cut", "strips", "photo", "stickers"], ruling: "dot", tape: "class", tabs: "tape" },
  // The conditions as the page markers of the menu, next to the stickers of D (Ethan, 2026-12-30).
  markers: { on: ["damage", "marker", "scribble", "cut", "strips", "photo", "stickers"], ruling: "dot", tape: "class", tabs: "tape", conditions: "tabs" },
  // E with the tape turned off in Preferences: the open tab with the ink line of today, or with a plain line in the accent color.
  noTapeInk: { on: ["damage", "marker", "scribble", "cut", "photo", "stickers"], ruling: "dot", tape: "class", tabs: "today", conditions: "tabs" },
  noTapeColor: { on: ["damage", "marker", "scribble", "cut", "photo", "stickers"], ruling: "dot", tape: "class", tabs: "color", conditions: "tabs" },
};
