// PROTOTYPE, throwaway: the new sticker icons (Ethan, 2026-12-24). Each is a drawing of 7 by 7 blocks. A block is 2 pixels,
// and the edge above and the shadow below make it 16 pixels, as in the sprite sheet of the app icons.

export type NewIcon = { id: string; name: string; ink: string; grid: string; number?: string; about?: string };

/** One icon for each card of the major arcana. */
export const ARCANA: NewIcon[] = [
  {
    id: "fool",
    name: "The Fool",
    number: "0",
    ink: "sorcerer",
    grid: ".XX.XX. X.XXX.X X.XXX.X .XXXXX. .X.X.X. .XXXXX. ..XXX..",
    about: "A jester's hood with two bells",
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
    about: "The moon between two crescents, from her crown",
  },
  {
    id: "empress",
    name: "The Empress",
    number: "III",
    ink: "bard",
    grid: "..XXX.. .X...X. .X...X. ..XXX.. ...X... .XXXXX. ...X...",
    about: "The sign of Venus on her shield",
  },
  { id: "emperor", name: "The Emperor", number: "IV", ink: "cleric", grid: "X..X..X X.XXX.X XXXXXXX XXXXXXX XXXXXXX ....... XXXXXXX", about: "His crown" },
  {
    id: "hierophant",
    name: "The Hierophant",
    number: "V",
    ink: "warlock",
    grid: "...X... .XXXXX. ...X... XXXXXXX ...X... ...X... ...X...",
    about: "The staff with two crossbars",
  },
  {
    id: "lovers",
    name: "The Lovers",
    number: "VI",
    ink: "bard",
    grid: ".X.X... XXXXX.. XXX.X.X .X.XXXX ...XXXX ....XX. .......",
    about: "Two hearts, one over the other",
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
    about: "A figure with its head down",
  },
  { id: "death", name: "Death", number: "XIII", ink: "rogue", grid: ".XXXX.X XX..XXX X....X. ....X.. ...X... ..X.... .X.....", about: "The scythe" },
  {
    id: "temperance",
    name: "Temperance",
    number: "XIV",
    ink: "monk",
    grid: "XX..... XXXX... .XX.X.. ....X.. X.....X XXXXXXX .XXXXX.",
    about: "A jug that pours into a bowl",
  },
  { id: "devil", name: "The Devil", number: "XV", ink: "barbarian", grid: "X.....X XX...XX .XXXXX. .X.X.X. .XXXXX. ..XXX.. ...X...", about: "The horned head" },
  {
    id: "tower",
    name: "The Tower",
    number: "XVI",
    ink: "fighter",
    grid: "X.X.... XXX.X.X .XX.XXX .XX.XX. .XX.XX. .XX.XX. XXX.XXX",
    about: "The tower, split in two",
  },
  { id: "star-card", name: "The Star", number: "XVII", ink: "cleric", grid: "...X... ...X... XXXXXXX .XXXXX. ..XXX.. .XX.XX. .X...X.", about: "The star" },
  { id: "moon-card", name: "The Moon", number: "XVIII", ink: "wizard", grid: "..XXX.. .XX.... XX....X XX..... XX...X. .XX..XX ..XXXX.", about: "The crescent" },
  {
    id: "sun-card",
    name: "The Sun",
    number: "XIX",
    ink: "cleric",
    grid: "...X... X..X..X ..XXX.. .XXXXX. XXXXXXX ....... XXXXXXX",
    about: "The sun as it comes up",
  },
  {
    id: "judgement",
    name: "Judgement",
    number: "XX",
    ink: "warlock",
    grid: "......X X....XX XXXXXXX X....XX ..XXX.X ..XXX.. .......",
    about: "The trumpet with its banner",
  },
  {
    id: "world",
    name: "The World",
    number: "XXI",
    ink: "druid",
    grid: "X.XXX.X .X...X. X..X..X X.XXX.X X..X..X .X...X. X.XXX.X",
    about: "A wreath with the four figures in the corners",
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

export const NEW_ICONS: Record<string, NewIcon> = Object.fromEntries([...ARCANA, ...THINGS].map((icon) => [icon.id, icon]));

/** The 16 rows of an icon: "#" is the shape, "+" the edge above it, "o" the shadow below it. The same form as PIXEL_ICONS. */
export function rowsOf(grid: string): string[] {
  const blocks = grid.split(" ");
  const full = (x: number, y: number) => blocks[(y - 1) >> 1]?.[(x - 1) >> 1] === "X" && x > 0 && y > 0;
  return Array.from({ length: 16 }, (_, y) =>
    Array.from({ length: 16 }, (_, x) => (full(x, y) ? "#" : full(x, y + 1) ? "+" : full(x, y - 1) ? "o" : ".")).join(""),
  );
}
