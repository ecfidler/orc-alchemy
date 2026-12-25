// PROTOTYPE, throwaway: the stationery of the notebook look. Tape patterns, class colors, and the switches of the mixer.

const svg = (w: number, h: number, body: string) =>
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}' viewBox='0 0 ${w} ${h}'>${body}</svg>`)}")`;

export type ClassInk = { name: string; bg: string; fg: string; deep: string; pattern: keyof typeof PATTERNS; icon: string };

/** Each pattern is one repeat of a tape 20px high, in the darker color of the tape. */
const PATTERNS = {
  zigzag: (c: string) => [16, 20, `<path d='M0 6l4 5 4-5 4 5 4-5M0 13l4 5 4-5 4 5 4-5' fill='none' stroke='${c}' stroke-width='2'/>`],
  waves: (c: string) => [20, 20, `<path d='M0 6q5-6 10 0t10 0M0 14q5-6 10 0t10 0' fill='none' stroke='${c}' stroke-width='2'/>`],
  suns: (c: string) => [
    22,
    20,
    `<circle cx='11' cy='10' r='3.4' fill='${c}'/><path d='M11 2v3M11 15v3M3 10h3M16 10h3M5.500 4.500l2 2M14.500 13.500l2 2M5.500 15.500l2-2M14.500 6.500l2-2' stroke='${c}' stroke-width='1.600'/>`,
  ],
  leaves: (c: string) => [24, 20, `<path d='M3 13q1-8 9-9 0 8-9 9zM15 18q1-7 8-7 0 7-8 7z' fill='${c}'/>`],
  diagonal: (c: string) => [14, 20, `<path d='M-4 20L10 0M3 20L17 0M10 20L24 0M-11 20L3 0' stroke='${c}' stroke-width='3'/>`],
  rings: (c: string) => [
    20,
    20,
    `<circle cx='10' cy='10' r='6.500' fill='none' stroke='${c}' stroke-width='1.600'/><circle cx='10' cy='10' r='2.500' fill='${c}'/>`,
  ],
  checks: (c: string) => [20, 20, `<path d='M0 0h10v10H0zM10 10h10v10H10z' fill='${c}' opacity='.55'/>`],
  chevrons: (c: string) => [14, 20, `<path d='M2 3l6 7-6 7M8 3l6 7-6 7' fill='none' stroke='${c}' stroke-width='2'/>`],
  diamonds: (c: string) => [18, 20, `<path d='M9 3l5 7-5 7-5-7z' fill='${c}'/>`],
  spirals: (c: string) => [22, 20, `<path d='M11 10q2-2 3 1t-4 3-5-4 5-7 8 5' fill='none' stroke='${c}' stroke-width='1.800'/>`],
  scallops: (c: string) => [16, 20, `<path d='M0 0a8 8 0 0 0 16 0M-8 10a8 8 0 0 0 16 0M8 10a8 8 0 0 0 16 0' fill='none' stroke='${c}' stroke-width='1.800'/>`],
  stars: (c: string) => [
    24,
    20,
    `<path d='M7 3l1.500 4L13 8.500 8.500 10 7 14 5.500 10 1 8.500 5.500 7z' fill='${c}'/><circle cx='18' cy='14' r='1.800' fill='${c}'/><circle cx='17' cy='4' r='1.200' fill='${c}'/>`,
  ],
  kraft: (c: string) => [40, 20, `<path d='M2 5h9M18 3h6M28 9h8M6 14h7M20 16h10' stroke='${c}' stroke-width='1' opacity='.6'/>`],
} satisfies Record<string, (c: string) => [number, number, string]>;

/** One tape for each SRD class, and kraft tape for a class from a pack. No tape is red: red means "failed" in the app. */
export const CLASSES: Record<string, ClassInk> = {
  barbarian: { name: "Barbarian", bg: "#f2a97e", fg: "#c2602b", deep: "#a1430f", pattern: "zigzag", icon: "anger" },
  bard: { name: "Bard", bg: "#f7b3d2", fg: "#d0588f", deep: "#ad2f6b", pattern: "waves", icon: "note" },
  cleric: { name: "Cleric", bg: "#f1dca2", fg: "#c4962a", deep: "#7d5c00", pattern: "suns", icon: "sun" },
  druid: { name: "Druid", bg: "#afdba6", fg: "#4f9a50", deep: "#2a7032", pattern: "leaves", icon: "leaf" },
  fighter: { name: "Fighter", bg: "#c6ced6", fg: "#7c8894", deep: "#4d5965", pattern: "diagonal", icon: "helmet" },
  monk: { name: "Monk", bg: "#93dcd5", fg: "#2e9a92", deep: "#0d6f69", pattern: "rings", icon: "figure" },
  paladin: { name: "Paladin", bg: "#a9d6f3", fg: "#3f93c9", deep: "#176594", pattern: "checks", icon: "shield" },
  ranger: { name: "Ranger", bg: "#cdd392", fg: "#838c2f", deep: "#5b630f", pattern: "chevrons", icon: "arrow" },
  rogue: { name: "Rogue", bg: "#bdb6c8", fg: "#6c617d", deep: "#544a66", pattern: "diamonds", icon: "dagger" },
  sorcerer: { name: "Sorcerer", bg: "#e6b1f0", fg: "#a852bc", deep: "#87309c", pattern: "spirals", icon: "spiral" },
  warlock: { name: "Warlock", bg: "#c3abec", fg: "#7046b8", deep: "#5b32a2", pattern: "scallops", icon: "chain" },
  wizard: { name: "Wizard", bg: "#b0bef7", fg: "#5566c9", deep: "#3a4bad", pattern: "stars", icon: "book" },
  pack: { name: "From a pack", bg: "#d9bd94", fg: "#a07c48", deep: "#75541f", pattern: "kraft", icon: "import" },
};

export const tape = (ink: ClassInk) => {
  const [w, h, body] = PATTERNS[ink.pattern](ink.fg);
  return `${svg(w as number, h as number, body as string)} 0 50% repeat-x, ${ink.bg}`;
};

/** The CSS variables of a class: its tape, its flat tape color, and its pencil color. */
export const inkVars = (key: string) => {
  const ink = CLASSES[key] ?? CLASSES.pack;
  return { "--tape": tape(ink), "--tape-flat": ink.bg, "--pencil-dark": ink.deep, "--pencil-light": ink.bg } as React.CSSProperties;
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
  | "dividers"
  | "stamp"
  | "hand"
  | "doodles";
export type Ruling = "plain" | "dot" | "graph" | "lined";
/** `color` is the tape that the player picked, as a key of CLASSES. Without it, the sheet has the tape of the class. */
export type Mix = { on: Part[]; ruling: Ruling; tape: "class" | "section"; who: string; color?: string };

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
      ["photo", "Clipped photo"],
      ["stickers", "Stickers"],
      ["dividers", "Index tabs"],
      ["stamp", "Rubber stamps"],
      ["hand", "Handwriting"],
      ["doodles", "Margin doodles"],
    ],
  },
];

export const PRESETS: Record<string, Omit<Mix, "who">> = {
  today: { on: [], ruling: "plain", tape: "class" },
  pencils: { on: ["damage", "ability", "scribble", "underline"], ruling: "plain", tape: "class" },
  notebook: { on: ["damage", "marker", "scribble", "cut", "strips", "labels", "photo", "stickers", "dividers", "stamp"], ruling: "dot", tape: "class" },
  scrapbook: {
    on: [
      "damage",
      "ability",
      "marker",
      "scribble",
      "underline",
      "cut",
      "stock",
      "spiral",
      "strips",
      "labels",
      "photo",
      "stickers",
      "dividers",
      "stamp",
      "hand",
      "doodles",
    ],
    ruling: "graph",
    tape: "section",
  },
  // The mix that Ethan sent in a comment on 2026-12-25.
  pick: { on: ["damage", "marker", "scribble", "cut", "strips", "photo", "stickers", "doodles"], ruling: "dot", tape: "class" },
};
