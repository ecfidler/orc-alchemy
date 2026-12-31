// The style of a character on its sheet (ORC-646, docs/design/notebook.md "The style of a character" and "The record"): the
// tape pattern, the accent color and the sticker icon. Each class has a default for the three. What the player chose is
// in the value orc-alchemy.sheet/style of the entity. Only this file reads and writes it.
//
// A key that the app does not know reads as no choice, and the record keeps it. The keys do not change, because saved
// characters name them.
import { ACCENT_COLORS, type AccentColor, type PixelIconName, TAPE_PATTERNS, type TapePattern } from "@orc-alchemy/ui";
import { isMap } from "./content.ts";
import { type Entity2014, engine2014 } from "./engine-2014.ts";
import { sheetValue, withSheetValue } from "./sheet-value.ts";

const STYLE = "orc-alchemy.sheet/style";

/**
 * The icons that a player can pick, as key and name, in their groups and in the order of the popup (notebook.md, "The
 * icons"). A class icon has the name of its class.
 */
const STICKER_ICONS = {
  Classes: {
    anger: "Barbarian",
    note: "Bard",
    sun: "Cleric",
    leaf: "Druid",
    helmet: "Fighter",
    figure: "Monk",
    shield: "Paladin",
    arrow: "Ranger",
    dagger: "Rogue",
    spiral: "Sorcerer",
    chain: "Warlock",
    book: "Wizard",
  },
  "Major arcana": {
    fool: "The Fool",
    magician: "The Magician",
    priestess: "The High Priestess",
    empress: "The Empress",
    emperor: "The Emperor",
    hierophant: "The Hierophant",
    lovers: "The Lovers",
    chariot: "The Chariot",
    strength: "Strength",
    hermit: "The Hermit",
    fortune: "Wheel of Fortune",
    justice: "Justice",
    hanged: "The Hanged Man",
    death: "Death",
    temperance: "Temperance",
    devil: "The Devil",
    tower: "The Tower",
    "star-card": "The Star",
    "moon-card": "The Moon",
    "sun-card": "The Sun",
    judgement: "Judgement",
    world: "The World",
  },
  Miscellaneous: {
    potion: "Potion",
    magnifier: "Magnifying glass",
    question: "Question mark",
    exclamation: "Exclamation point",
    heart: "Heart",
    arm: "Strong arm",
    eye: "Eye",
    skull: "Skull",
    ghost: "Ghost",
    mask: "Mask",
    drop: "Drop",
    flame: "Flame",
    bolt: "Lightning",
    snowflake: "Snowflake",
    gem: "Gem",
    key: "Key",
    gear: "Gear",
    hammer: "Hammer",
    axe: "Axe",
    swords: "Crossed swords",
    bomb: "Bomb",
    anchor: "Anchor",
    paw: "Paw",
    cat: "Cat",
    bat: "Bat",
    spider: "Spider",
    fish: "Fish",
    mushroom: "Mushroom",
    tree: "Tree",
    feather: "Feather",
    candle: "Candle",
    bell: "Bell",
    hourglass: "Hourglass",
    bow: "Bow",
    staff: "Staff",
    spear: "Spear",
    mug: "Mug",
    horns: "Horns",
    dragon: "Dragon",
    foot: "Footprint",
    compass: "Compass",
    crown: "Crown",
    lute: "Lute",
    drum: "Drum",
    lantern: "Lantern",
  },
} as const satisfies Record<string, Partial<Record<PixelIconName, string>>>;

type IconsOf<Groups> = Groups extends unknown ? keyof Groups : never;
export type StickerIcon = IconsOf<(typeof STICKER_ICONS)[keyof typeof STICKER_ICONS]>;

/** The groups of icons with their names, for the popup of the builder. */
export const STICKER_GROUPS = Object.entries(STICKER_ICONS).map(([name, icons]) => ({ name, icons: Object.entries(icons) as [StickerIcon, string][] }));

const ICON_KEYS: ReadonlySet<unknown> = new Set(STICKER_GROUPS.flatMap(({ icons }) => icons.map(([key]) => key)));

/** The look of a sheet: the pattern and the color of its tape, and its sticker. The color is also that of the marks. */
export interface SheetStyle {
  pattern: TapePattern;
  color: AccentColor;
  icon: StickerIcon;
}

/** What the player chose. A part that the player did not choose is not there. */
export type StyleChoice = Partial<SheetStyle>;

/** The default of each SRD class, by the class key, which is the same in both editions. */
const CLASS_STYLES = {
  barbarian: { pattern: "zigzag", color: "orange", icon: "anger" },
  bard: { pattern: "waves", color: "pink", icon: "note" },
  cleric: { pattern: "suns", color: "yellow", icon: "sun" },
  druid: { pattern: "leaves", color: "green", icon: "leaf" },
  fighter: { pattern: "stripes", color: "gray", icon: "helmet" },
  monk: { pattern: "rings", color: "teal", icon: "figure" },
  paladin: { pattern: "checks", color: "light-blue", icon: "shield" },
  ranger: { pattern: "chevrons", color: "olive", icon: "arrow" },
  rogue: { pattern: "diamonds", color: "mauve", icon: "dagger" },
  sorcerer: { pattern: "spirals", color: "purple", icon: "spiral" },
  warlock: { pattern: "scallops", color: "violet", icon: "chain" },
  wizard: { pattern: "stars", color: "blue", icon: "book" },
} satisfies Record<string, SheetStyle>;

/** The default of a homebrew class, and of a character with no class. */
const OTHER_STYLE: SheetStyle = { pattern: "paper", color: "brown", icon: "potion" };

const srdStyle = (classKey: string) => (Object.hasOwn(CLASS_STYLES, classKey) ? CLASS_STYLES[classKey as keyof typeof CLASS_STYLES] : undefined);

/** The default style of a class. A character has that of its first class, the one that it took at level 1. */
export const classStyle = (classKey: string | undefined): SheetStyle => (classKey !== undefined && srdStyle(classKey)) || OTHER_STYLE;

/** The icon of an SRD class, or undefined for another class. */
export const classIcon = (classKey: string) => srdStyle(classKey)?.icon;

/** The raw value of the record; a value that is not a map gives none. */
function rawStyle(entity: Entity2014): Record<string, unknown> {
  const value = sheetValue(entity, STYLE);
  return isMap(value) ? value : {};
}

/** What the player chose for the character. */
export function styleChoice(entity: Entity2014): StyleChoice {
  const { pattern, color, icon } = rawStyle(entity);
  return {
    ...(typeof pattern === "string" && Object.hasOwn(TAPE_PATTERNS, pattern) ? { pattern: pattern as TapePattern } : {}),
    ...(typeof color === "string" && Object.hasOwn(ACCENT_COLORS, color) ? { color: color as AccentColor } : {}),
    ...(ICON_KEYS.has(icon) ? { icon: icon as StickerIcon } : {}),
  };
}

/**
 * The default style of a character, from its first class. The first class comes from the picks and not from the build,
 * because the build leaves out a class whose pack is not loaded.
 */
export const defaultStyle = (entity: Entity2014): SheetStyle => classStyle(engine2014().optionsAt(entity, ["class"])[0]?.key);

/** The style of a character: the default of its first class, with what the player chose on top. */
export const characterStyle = (entity: Entity2014): SheetStyle => ({ ...defaultStyle(entity), ...styleChoice(entity) });

/** Writes one choice, or removes it with undefined, for "Default". The other parts stay as they are. With no part, the value goes. */
export function setStyleChoice<Part extends keyof SheetStyle>(entity: Entity2014, part: Part, choice: SheetStyle[Part] | undefined): Entity2014 {
  const { [part]: _, ...others } = rawStyle(entity);
  const next = choice === undefined ? others : { ...others, [part]: choice };
  return withSheetValue(entity, STYLE, Object.keys(next).length > 0 ? next : undefined);
}
