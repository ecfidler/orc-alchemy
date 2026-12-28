// PROTOTYPE, throwaway: the new sticker icons (Ethan, 2026-12-24). The major arcana have a second round in arcana-full.ts
// and a third in arcana-third.ts.
// Here each icon is a drawing of 7 by 7 blocks. A block is 2 pixels,
// and the edge above and the shadow below make it 16 pixels, as in the sprite sheet of the app icons.

import { FULL } from "./arcana-full.ts";
import { THIRD } from "./arcana-third.ts";

export type NewIcon = { id: string; name: string; ink: string; grid: string; number?: string; about?: string; round?: 1 | 2 };

/** One icon for each card of the major arcana. */
export const ARCANA: NewIcon[] = [
  {
    id: "fool",
    name: "The Fool",
    number: "0",
    ink: "sorcerer",
    grid: ".XX.XX. X.XXX.X X.XXX.X .XXXXX. .X.X.X. .XXXXX. ..XXX..",
    about: "A jester's hood with bells",
  },
  {
    id: "magician",
    name: "The Magician",
    number: "I",
    ink: "barbarian",
    grid: "....... .XX.XX. X..X..X X..X..X X..X..X .XX.XX. .......",
    about: "The endless loop over his head",
  },
  {
    id: "priestess",
    name: "The High Priestess",
    number: "II",
    ink: "wizard",
    grid: ".X...X. X..X..X X.XXX.X X.XXX.X X.XXX.X X..X..X .X...X.",
    about: "The moon between her two pillars",
  },
  {
    id: "empress",
    name: "The Empress",
    number: "III",
    ink: "bard",
    grid: "..XXX.. .X...X. .X...X. ..XXX.. ...X... .XXXXX. ...X...",
    about: "The crown of the chess queen",
  },
  {
    id: "emperor",
    name: "The Emperor",
    number: "IV",
    ink: "cleric",
    grid: "X..X..X X.XXX.X XXXXXXX XXXXXXX XXXXXXX ....... XXXXXXX",
    about: "The crown of the chess king",
  },
  {
    id: "hierophant",
    name: "The Hierophant",
    number: "V",
    ink: "warlock",
    grid: "...X... .XXXXX. ...X... XXXXXXX ...X... ...X... ...X...",
    about: "His staff with two crossbars",
  },
  {
    id: "lovers",
    name: "The Lovers",
    number: "VI",
    ink: "bard",
    grid: ".X.X... XXXXX.. XXX.X.X .X.XXXX ...XXXX ....XX. .......",
    about: "Two hearts",
  },
  {
    id: "chariot",
    name: "The Chariot",
    number: "VII",
    ink: "paladin",
    grid: "...X.X. ..XXXX. .XX.XXX XXXXXXX XX.XXXX ...XXXX ..XXXXX",
    about: "The horse that pulls it",
  },
  {
    id: "strength",
    name: "Strength",
    number: "VIII",
    ink: "barbarian",
    grid: ".XXXXX. XX...XX X.X.X.X X.....X X.XXX.X XX.X.XX .XXXXX.",
    about: "The calm lion",
  },
  { id: "hermit", name: "The Hermit", number: "IX", ink: "fighter", grid: "..XXX.. ..X.X.. .XXXXX. .X...X. .X.X.X. .X.X.X. .XXXXX.", about: "His lantern" },
  { id: "fortune", name: "Wheel of Fortune", number: "X", ink: "ranger", grid: "..XXX.. .X.X.X. X..X..X XXXXXXX X..X..X .X.X.X. ..XXX..", about: "The wheel" },
  { id: "justice", name: "Justice", number: "XI", ink: "paladin", grid: "XXXXXXX X..X..X X..X..X XX.X.XX ...X... ...X... .XXXXX.", about: "Her scales" },
  {
    id: "hanged",
    name: "The Hanged Man",
    number: "XII",
    ink: "monk",
    grid: "...X... ...X... .XXXXX. ...X... ...X... ..X.X.. ..XXX..",
    about: "A man who hangs upside down",
  },
  { id: "death", name: "Death", number: "XIII", ink: "rogue", grid: ".XXXX.X XX..XXX X....X. ....X.. ...X... ..X.... .X.....", about: "The scythe" },
  {
    id: "temperance",
    name: "Temperance",
    number: "XIV",
    ink: "monk",
    grid: "XX..... XXXX... .XX.X.. ....X.. X.....X XXXXXXX .XXXXX.",
    about: "A chalice",
  },
  { id: "devil", name: "The Devil", number: "XV", ink: "barbarian", grid: "X.....X XX...XX .XXXXX. .X.X.X. .XXXXX. ..XXX.. ...X...", about: "The horned goat" },
  {
    id: "tower",
    name: "The Tower",
    number: "XVI",
    ink: "fighter",
    grid: "X.X.... XXX.X.X .XX.XXX .XX.XX. .XX.XX. .XX.XX. XXX.XXX",
    about: "The tower, and the lightning that hits it",
  },
  {
    id: "star-card",
    name: "The Star",
    number: "XVII",
    ink: "cleric",
    grid: "...X... ...X... XXXXXXX .XXXXX. ..XXX.. .XX.XX. .X...X.",
    about: "A star with five points",
  },
  {
    id: "moon-card",
    name: "The Moon",
    number: "XVIII",
    ink: "wizard",
    grid: "..XXX.. .XX.... XX....X XX..... XX...X. .XX..XX ..XXXX.",
    about: "The moon with a face",
  },
  {
    id: "sun-card",
    name: "The Sun",
    number: "XIX",
    ink: "cleric",
    grid: "...X... X..X..X ..XXX.. .XXXXX. XXXXXXX ....... XXXXXXX",
    about: "The sun with a face",
  },
  {
    id: "judgement",
    name: "Judgement",
    number: "XX",
    ink: "warlock",
    grid: "......X X....XX XXXXXXX X....XX ..XXX.X ..XXX.. .......",
    about: "The trumpet and its banner",
  },
  {
    id: "world",
    name: "The World",
    number: "XXI",
    ink: "druid",
    grid: "X.XXX.X .X...X. X..X..X X.XXX.X X..X..X .X...X. X.XXX.X",
    about: "The dancer in the wreath, with the four corners",
  },
];

/** Things for a character or a class that has no icon of its own. */
export const THINGS: NewIcon[] = [
  { id: "potion", name: "Potion", ink: "sorcerer", grid: "..XXX.. ...X... ..X.X.. .X...X. X.....X XXXXXXX .XXXXX." },
  { id: "magnifier", name: "Magnifying glass", ink: "paladin", grid: ".XXX... X...X.. X...X.. X...X.. .XXXX.. .....X. ......X" },
  { id: "question", name: "Question mark", ink: "wizard", grid: ".XXXXX. XX...XX .....XX ...XXX. ...XX.. ....... ...XX.." },
  { id: "exclamation", name: "Exclamation point", ink: "barbarian", grid: "..XXX.. ..XXX.. ..XXX.. ...X... ....... ..XXX.. ..XXX.." },
  { id: "heart", name: "Heart", ink: "bard", grid: ".XX.XX. X.XXXXX X.XXXXX XXXXXXX .XXXXX. ..XXX.. ...X..." },
  { id: "arm", name: "Strong arm", ink: "barbarian", grid: ".XXXX.. XXXXX.. XXX.... .XX.XX. .XXXXXX ..XXXXX ....XXX" },
  { id: "eye", name: "Eye", ink: "warlock", grid: "....... ..XXX.. .X...X. X..X..X .X...X. ..XXX.. ......." },
  { id: "skull", name: "Skull", ink: "rogue", grid: ".XXXXX. XXXXXXX X..X..X X..X..X XXX.XXX ..XXX.. ..X.X.." },
  { id: "ghost", name: "Ghost", ink: "fighter", grid: ".XXXXX. XXXXXXX XX.X.XX XX.X.XX XXXXXXX XXXXXXX X.X.X.X" },
  { id: "mask", name: "Mask", ink: "rogue", grid: "XXXXXXX X.XXX.X X..X..X XXXXXXX .X...X. .XXXXX. ..XXX.." },
  { id: "drop", name: "Drop", ink: "bard", grid: "...X... ...X... ..XXX.. .XXXXX. .X.XXX. .X.XXX. ..XXX.." },
  { id: "flame", name: "Flame", ink: "barbarian", grid: "...X... ..XX... ..XXX.X XXXXXXX XXX.XXX XX...XX .XX.XX." },
  { id: "bolt", name: "Lightning", ink: "cleric", grid: "...XXX. ..XXX.. .XXX... XXXXXX. ...XX.. ..XX... .XX...." },
  { id: "snowflake", name: "Snowflake", ink: "paladin", grid: "X..X..X .X.X.X. ..X.X.. XX.X.XX ..X.X.. .X.X.X. X..X..X" },
  { id: "gem", name: "Gem", ink: "monk", grid: "...X... ..XXX.. .X.XXX. X..XXXX .X.XXX. ..XXX.. ...X..." },
  { id: "key", name: "Key", ink: "cleric", grid: "....... .XX.... X..X... X..XXXX X..X.X. .XX..X. ......." },
  { id: "gear", name: "Gear", ink: "fighter", grid: "..X.X.. .XXXXX. XXX.XXX .X...X. XXX.XXX .XXXXX. ..X.X.." },
  { id: "hammer", name: "Hammer", ink: "pack", grid: "XXXXXX. XXXXXXX XXXXXX. ..XX... ..XX... ..XX... ..XX..." },
  { id: "axe", name: "Axe", ink: "fighter", grid: "XX.X.XX XXXXXXX XXXXXXX XX.X.XX ...X... ...X... ...X..." },
  { id: "swords", name: "Crossed swords", ink: "rogue", grid: "X.....X .X...X. ..X.X.. ...X... X.X.X.X .X...X. X.X.X.X" },
  { id: "bomb", name: "Bomb", ink: "rogue", grid: ".....X. ...XX.X .XXX... XXXXX.. X.XXX.. XXXXX.. .XXX..." },
  { id: "anchor", name: "Anchor", ink: "wizard", grid: "..XXX.. ..X.X.. ..XXX.. ...X... X..X..X XX.X.XX .XXXXX." },
  { id: "paw", name: "Paw", ink: "pack", grid: "..X.X.. X.X.X.X X.....X ..XXX.. .XXXXX. .XXXXX. .XX.XX." },
  { id: "cat", name: "Cat", ink: "rogue", grid: "X.....X XX...XX XXXXXXX X.XXX.X XXXXXXX XXX.XXX .XXXXX." },
  { id: "bat", name: "Bat", ink: "warlock", grid: "X.....X XX.X.XX XXXXXXX XXXXXXX X.XXX.X ...X... ......." },
  { id: "spider", name: "Spider", ink: "rogue", grid: "X.....X .X.X.X. ..XXX.. XXXXXXX ..XXX.. .XXXXX. X.XXX.X" },
  { id: "fish", name: "Fish", ink: "monk", grid: "....... ..XXX.X .XXXXXX X.XXXX. .XXXXXX ..XXX.X ......." },
  { id: "mushroom", name: "Mushroom", ink: "barbarian", grid: "..XXX.. .XX.XX. XXXXX.X XXXXXXX ..X.X.. ..X.X.. ..XXX.." },
  { id: "tree", name: "Tree", ink: "druid", grid: "...X... ..XXX.. .XXXXX. ..XXX.. .XXXXX. XXXXXXX ...X..." },
  { id: "feather", name: "Feather", ink: "paladin", grid: ".....XX ...XXXX ..XXX.X .XXX.X. .XX.XX. .X.XX.. X......" },
  { id: "candle", name: "Candle", ink: "cleric", grid: "...X... ..XX... ...X... ....... ..XXX.. ..XXX.. .XXXXX." },
  { id: "bell", name: "Bell", ink: "cleric", grid: "...X... ..XXX.. .XXXXX. .XXXXX. XXXXXXX ....... ...X..." },
  { id: "hourglass", name: "Hourglass", ink: "pack", grid: "XXXXXXX .X...X. ..X.X.. ...X... ..XXX.. .XXXXX. XXXXXXX" },
];

/** More drawings for the margin doodles (2026-12-28): what a character carries, and one for each kind of race. */
export const DOODLES: NewIcon[] = [
  { id: "bow", name: "Bow", ink: "ranger", grid: "XXXX... X...XX. .X....X ..X...X ...X..X ....X.X .....XX" },
  { id: "staff", name: "Staff", ink: "wizard", grid: ".X.X.X. .X...X. ..XXX.. ...X... ...X... ...X... ...X..." },
  { id: "spear", name: "Spear", ink: "fighter", grid: "....XXX ....XXX ....XXX ...X... ..X.... .X..... X......" },
  { id: "mug", name: "Mug", ink: "pack", grid: ".XXXX.. XXXXX.. X.X.XXX X.X.X.X X.X.XXX XXXXX.. ......." },
  { id: "horns", name: "Horns", ink: "barbarian", grid: "X.....X X.....X XX...XX .XXXXX. .X.X.X. .XXXXX. ..XXX.." },
  { id: "dragon", name: "Dragon", ink: "druid", grid: "" },
  { id: "foot", name: "Footprint", ink: "pack", grid: "X.X.X.. ......X .XXXX.. .XXXX.. ..XXX.. ..XX... ..XXX.." },
  { id: "compass", name: "Compass", ink: "paladin", grid: "..XXX.. .X...X. X..XX.X X..X..X X.XX..X .X...X. ..XXX.." },
  { id: "crown", name: "Crown", ink: "cleric", grid: "....... X..X..X X.XXX.X XXXXXXX XXXXXXX ....... XXXXXXX" },
  { id: "lute", name: "Lute", ink: "bard", grid: ".....XX ....XX. ...X... .XXX... XX.XX.. XXXXX.. .XXX..." },
  { id: "drum", name: "Drum", ink: "bard", grid: ".XXXXX. X.....X XXXXXXX X.X.X.X XX.X.XX X.X.X.X .XXXXX." },
  { id: "lantern", name: "Lantern", ink: "rogue", grid: "..XXX.. .X...X. .XXXXX. .X.X.X. .X.X.X. .XXXXX. XXXXXXX" },
];
const DRAGON = [
  "...##...##....",
  "....##...##...",
  "....########..",
  "...##########.",
  "..####..######",
  "..####..######",
  ".#############",
  ".#############",
  ".######.......",
  "#######.#.#.#.",
  "########......",
  "############..",
  "#############.",
  "######........",
];

/** An earlier round of the arcana, to compare. Its ids end in the number of the round. */
const earlier = (round: 1 | 2): NewIcon[] => ARCANA.map(({ about: _, ...icon }) => ({ ...icon, id: `${icon.id}-${round}`, round }));
export const ROUNDS = { 1: earlier(1), 2: earlier(2), 3: ARCANA };

export const NEW_ICONS: Record<string, NewIcon> = Object.fromEntries(
  [...ROUNDS[1], ...ROUNDS[2], ...ARCANA, ...THINGS, ...DOODLES].map((icon) => [icon.id, icon]),
);

/** The 16 rows of an icon, in its round. */
export function rowsFor(icon: NewIcon): readonly string[] {
  if (icon.round === 2) return FULL[icon.id.slice(0, -2)];
  if (Object.hasOwn(THIRD, icon.id)) return withEdge(["", ...THIRD[icon.id].map((row) => `.${row}.`), ""]);
  if (icon.id === "dragon") return withEdge(["", ...DRAGON.map((row) => `.${row}.`), ""]);
  return rowsOf(icon.grid);
}

/** Adds the edge above the shape and the shadow below it. The same form as PIXEL_ICONS: "#" the shape, "+" the edge, "o" the shadow. */
function withEdge(rows: readonly string[]): string[] {
  const full = (x: number, y: number) => rows[y]?.[x] === "#";
  return Array.from({ length: 16 }, (_, y) =>
    Array.from({ length: 16 }, (_, x) => (full(x, y) ? "#" : full(x, y + 1) ? "+" : full(x, y - 1) ? "o" : ".")).join(""),
  );
}

/** The rows of a drawing of 7 by 7 blocks. */
function rowsOf(grid: string): string[] {
  const blocks = grid.split(" ");
  return withEdge(
    Array.from({ length: 16 }, (_, y) =>
      Array.from({ length: 16 }, (_, x) => (x > 0 && y > 0 && blocks[(y - 1) >> 1]?.[(x - 1) >> 1] === "X" ? "#" : ".")).join(""),
    ),
  );
}
