// Curated SRD 5.1 numeric weights (in lb.) missing from @pubdoor/dmv (ORC-528).
// Source: SRD 5.1 Armor and Tools tables.

/** Missing armor weights in @pubdoor/dmv (Shield = 6 lb.; the 7 magic shields inherit it). */
export const SRD51_MISSING_ARMOR_WEIGHTS: Readonly<Record<string, number>> = {
  shield: 6,
};

/** Missing artisan's tools weights (17 items, SRD 5.1 Tools table). */
export const SRD51_ARTISANS_TOOL_WEIGHTS: Readonly<Record<string, number>> = {
  "alchemists-supplies": 8,
  "brewers-supplies": 9,
  "calligraphers-supplies": 5,
  "carpenters-tools": 6,
  "cartographers-tools": 6,
  "cobblers-tools": 5,
  "cooks-utensils": 8,
  "glassblowers-tools": 5,
  "jewelers-tools": 2,
  "leatherworkers-tools": 5,
  "masons-tools": 8,
  "painters-supplies": 5,
  "potters-tools": 3,
  "smiths-tools": 8,
  "tinkers-tools": 10,
  "weavers-tools": 5,
  "woodcarvers-tools": 5,
};

/** Missing miscellaneous tools and kits weights (6 items, SRD 5.1 Tools table). */
export const SRD51_MISC_TOOL_WEIGHTS: Readonly<Record<string, number>> = {
  "disguise-kit": 3,
  "forgery-kit": 5,
  "herbalism-kit": 3,
  "navigators-tools": 2,
  "poisoners-kit": 2,
  "thieves-tools": 1,
};

/** Missing musical instrument weights (10 items, SRD 5.1 Tools table). */
export const SRD51_MUSICAL_INSTRUMENT_WEIGHTS: Readonly<Record<string, number>> = {
  bagpipes: 6,
  drum: 3,
  dulcimer: 10,
  flute: 1,
  lute: 2,
  lyre: 2,
  horn: 2,
  "pan-flute": 2,
  shawm: 1,
  viol: 1,
};

/** Combined missing equipment weights (23 tools/kits + 10 musical instruments = 33 items). */
export const SRD51_MISSING_EQUIPMENT_WEIGHTS: Readonly<Record<string, number>> = {
  ...SRD51_ARTISANS_TOOL_WEIGHTS,
  ...SRD51_MISC_TOOL_WEIGHTS,
  ...SRD51_MUSICAL_INSTRUMENT_WEIGHTS,
};

/**
 * Parse a DMV weight value (numeric or string such as `"6"`, `"1½ lb."`, `"1/2 lb."`, `"5 lb. (full)"`, `"—"`).
 * Returns `undefined` when weight is omitted or `"—"`.
 */
export function parseDmvWeight(raw: unknown): number | undefined {
  if (typeof raw === "number") return Number.isFinite(raw) ? raw : undefined;
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim();
  if (!trimmed || trimmed === "—" || trimmed === "-") return undefined;

  if (/^\d+(?:\.\d+)?$/.test(trimmed)) return Number(trimmed);

  const mixedHalf = /^(\d+)½\s*lb\.?/i.exec(trimmed);
  if (mixedHalf) return Number(mixedHalf[1]) + 0.5;

  const fraction = /^(\d+)\s*\/\s*(\d+)\s*lb\.?/i.exec(trimmed);
  if (fraction) return Number(fraction[1]) / Number(fraction[2]);

  const numeric = /^(\d+(?:\.\d+)?)\s*lb\.?/i.exec(trimmed);
  if (numeric) return Number(numeric[1]);

  return undefined;
}
