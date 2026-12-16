// SRD 5.2.1 corrections for the upstream 5e-bits magic items data (ORC-258).
// Each correction names its verified SRD 5.2.1 page and throws if the upstream
// value is no longer the known error.

import type { MagicItemRecord } from "../src/format/schema.ts";
import type { Correction } from "./srd-corrections.ts";

interface MagicItemCorrection {
  page: number;
  what: string;
  known: (item: MagicItemRecord) => boolean;
  fix: (item: MagicItemRecord) => MagicItemRecord;
}

function rodCorrection(page: number): MagicItemCorrection {
  return {
    page,
    what: 'Category is "rod", not "wondrous-item".',
    known: (item) => item.category === "wondrous-item",
    fix: (item) => ({ ...item, category: "rod" }),
  };
}

const AMMUNITION_1_FROM = "You have a bonus to attack rolls and damage rolls made with this piece of magic ammunition.";
const AMMUNITION_1_TO = "You have a +1 bonus to attack rolls and damage rolls made with this piece of magic ammunition.";
const RING_OF_SPELL_STORING_FROM = "1d6 1 levels";
const RING_OF_SPELL_STORING_TO = "1d6 - 1 levels";
const ROD_OF_LORDLY_MIGHT_FROM = "grants a+3 bonus";
const ROD_OF_LORDLY_MIGHT_TO = "grants a +3 bonus";

const MAGIC_ITEMS: Record<string, MagicItemCorrection> = {
  "immovable-rod": rodCorrection(227),
  "ring-of-spell-storing": {
    page: 239,
    what: 'Text has "1d6 - 1 levels" (not "1d6 1 levels").',
    known: (item) => item.description?.includes(RING_OF_SPELL_STORING_FROM) ?? false,
    fix: (item) => ({
      ...item,
      description: item.description?.replace(RING_OF_SPELL_STORING_FROM, RING_OF_SPELL_STORING_TO),
    }),
  },
  "rod-of-absorption": rodCorrection(241),
  "rod-of-alertness": rodCorrection(241),
  "rod-of-lordly-might": {
    page: 241,
    what: 'Category is "rod", not "wondrous-item", and text has "grants a +3 bonus" (not "grants a+3 bonus").',
    known: (item) => item.category === "wondrous-item" && (item.description?.includes(ROD_OF_LORDLY_MIGHT_FROM) ?? false),
    fix: (item) => ({
      ...item,
      category: "rod",
      description: item.description?.replace(ROD_OF_LORDLY_MIGHT_FROM, ROD_OF_LORDLY_MIGHT_TO),
    }),
  },
  "rod-of-resurrection": rodCorrection(242),
  "rod-of-rulership": rodCorrection(242),
  "rod-of-security": rodCorrection(242),
  "spell-scroll": {
    page: 244,
    what: 'Category is "scroll", not "wondrous-item".',
    known: (item) => item.category === "wondrous-item",
    fix: (item) => ({ ...item, category: "scroll" }),
  },
  "ammunition-1": {
    page: 209,
    what: 'Subtype is "Any Ammunition" (not "Uncommon"), and text grants a "+1 bonus" (not "a bonus").',
    known: (item) => item.subtype === "Uncommon" && (item.description?.includes(AMMUNITION_1_FROM) ?? false),
    fix: (item) => ({
      ...item,
      subtype: "Any Ammunition",
      description: item.description?.replace(AMMUNITION_1_FROM, AMMUNITION_1_TO),
    }),
  },
  "ammunition-2": {
    page: 209,
    what: 'Subtype is "Any Ammunition", not "Rare".',
    known: (item) => item.subtype === "Rare",
    fix: (item) => ({ ...item, subtype: "Any Ammunition" }),
  },
  "ammunition-3": {
    page: 209,
    what: 'Subtype is "Any Ammunition", not "Very Rare".',
    known: (item) => item.subtype === "Very Rare",
    fix: (item) => ({ ...item, subtype: "Any Ammunition" }),
  },
};

export function correctMagicItems(items: MagicItemRecord[]): MagicItemRecord[] {
  const missing = Object.keys(MAGIC_ITEMS).filter((key) => !items.some((item) => item.key === key));
  if (missing.length) throw new Error(`No magic item ${missing.join(", ")} to correct`);
  return items.map((item) => {
    const correction = MAGIC_ITEMS[item.key];
    if (!correction) return item;
    if (!correction.known(item)) throw new Error(`The correction of ${item.key} does not apply: ${correction.what}`);
    return correction.fix(item);
  });
}

export const MAGIC_ITEM_CORRECTION_LIST: Correction[] = Object.entries(MAGIC_ITEMS).map(([record, entry]) => ({
  record: `magicItem ${record}`,
  page: entry.page,
  what: entry.what,
}));
