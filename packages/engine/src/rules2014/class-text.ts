// The texts of the 2014 class records (ORC-543): the features that the class text lists, and the texts without the
// links of the Compendium, `[[<type word>:<key>|<text>]]`.

import type { ClassFeatureSpec2014, ClassRecord2014 } from "../format/srd51-class-schema.ts";

const MARKED_LINK = /\[\[([^:|\]]+):([^|\]]+)\|(.+?)\]\]/g;

/**
 * The text with each marked link as its plain text. A record keeps its links for the Compendium. A built character has
 * no links in its features and in the help of its options.
 */
export const withoutLinks2014 = (text: string): string => text.replace(MARKED_LINK, "$3");

export type ClassTextFeature2014 = Pick<ClassFeatureSpec2014, "name" | "level" | "text">;

/**
 * The features of a class or a subclass as its text lists them, in the order of the text: without the entries that only
 * the sheet has (`partOf`), and with the features that the sheet has only as parts (`splitFeatures`).
 */
export function classTextFeatures2014({ features = [], splitFeatures = [] }: Pick<ClassRecord2014, "features" | "splitFeatures">): ClassTextFeature2014[] {
  return [...features.filter(({ partOf }) => partOf === undefined), ...splitFeatures]
    .map(({ name, level, text }) => ({ name, level, text }))
    .sort((a, b) => a.level - b.level);
}
