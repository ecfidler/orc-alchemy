// The weights of the old engine.

/** True for no weight: nothing, a blank text, or a dash. */
export const isNoWeight = (raw: unknown): boolean => raw === undefined || raw === null || (typeof raw === "string" && /^[—-]?$/.test(raw.trim()));

/**
 * Parse a DMV weight value (numeric or string such as `"6"`, `"1½ lb."`, `"1/2 lb."`, `"5 lb. (full)"`, `"—"`).
 * Returns `undefined` when weight is omitted or `"—"`.
 */
export function parseDmvWeight(raw: unknown): number | undefined {
  if (typeof raw === "number") return Number.isFinite(raw) ? raw : undefined;
  if (typeof raw !== "string" || isNoWeight(raw)) return undefined;
  const trimmed = raw.trim();

  if (/^\d+(?:\.\d+)?$/.test(trimmed)) return Number(trimmed);

  const mixedHalf = /^(\d+)½\s*lb\.?/i.exec(trimmed);
  if (mixedHalf) return Number(mixedHalf[1]) + 0.5;

  const fraction = /^(\d+)\s*\/\s*(\d+)\s*lb\.?/i.exec(trimmed);
  if (fraction) return Number(fraction[1]) / Number(fraction[2]);

  const numeric = /^(\d+(?:\.\d+)?)\s*lb\.?/i.exec(trimmed);
  if (numeric) return Number(numeric[1]);

  return undefined;
}
