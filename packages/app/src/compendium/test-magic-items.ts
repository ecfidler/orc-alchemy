import type { StoredMap } from "../engine/engine-2014.ts";
// The homebrew magic items of the tests, as the store has them: maps with Transit keys.

/** The start of each Transit key of a magic item. */
export const MI = "~:orcpub.dnd.e5.magic-items/";

/** A homebrew magic item with a name and a type. `more` has its other fields. */
export const magicItem = (name: string, type: string, more: StoredMap = {}): StoredMap => ({
  [`${MI}name`]: name,
  [`${MI}type`]: `~:${type}`,
  ...more,
});

/** The field of the subtypes of a magic weapon or armor, such as "sword" or "longsword". */
export const subtypes = (...words: string[]) => ({ [`${MI}subtypes`]: words.map((word) => `~:${word}`) });
