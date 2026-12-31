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

/** The keys of the icons that a player can pick, in their groups (notebook.md, "The icons"). */
// biome-ignore format: one line for each part of a group is easier to compare with the spec.
const STICKER_ICONS = [
  // The classes.
  "anger", "note", "sun", "leaf", "helmet", "figure", "shield", "arrow", "dagger", "spiral", "chain", "book",
  // The major arcana.
  "fool", "magician", "priestess", "empress", "emperor", "hierophant", "lovers", "chariot", "strength", "hermit", "fortune",
  "justice", "hanged", "death", "temperance", "devil", "tower", "star-card", "moon-card", "sun-card", "judgement", "world",
  // The others.
  "potion", "magnifier", "question", "exclamation", "heart", "arm", "eye", "skull", "ghost", "mask", "drop", "flame", "bolt", "snowflake", "gem",
  "key", "gear", "hammer", "axe", "swords", "bomb", "anchor", "paw", "cat", "bat", "spider", "fish", "mushroom", "tree", "feather",
  "candle", "bell", "hourglass", "bow", "staff", "spear", "mug", "horns", "dragon", "foot", "compass", "crown", "lute", "drum", "lantern",
] as const satisfies readonly PixelIconName[];

export type StickerIcon = (typeof STICKER_ICONS)[number];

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
    ...(typeof icon === "string" && STICKER_ICONS.includes(icon as StickerIcon) ? { icon: icon as StickerIcon } : {}),
  };
}

/**
 * The style of a character: the default of its first class, with what the player chose on top. The first class comes from
 * the picks and not from the build, because the build leaves out a class whose pack is not loaded.
 */
export const characterStyle = (entity: Entity2014): SheetStyle => ({
  ...classStyle(engine2014().optionsAt(entity, ["class"])[0]?.key),
  ...styleChoice(entity),
});

/** Writes one choice, or removes it with undefined, for "Default". The other parts stay as they are. With no part, the value goes. */
export function setStyleChoice<Part extends keyof SheetStyle>(entity: Entity2014, part: Part, choice: SheetStyle[Part] | undefined): Entity2014 {
  const { [part]: _, ...others } = rawStyle(entity);
  const next = choice === undefined ? others : { ...others, [part]: choice };
  return withSheetValue(entity, STYLE, Object.keys(next).length > 0 ? next : undefined);
}
