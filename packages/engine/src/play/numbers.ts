// The numbers of the play state: whole numbers of 0 or more, and records of
// counts.

/** A whole number of 0 or more. Another value is 0. */
export const wholeNumber = (value: number): number => (Number.isFinite(value) ? Math.max(0, Math.trunc(value)) : 0);

/** The counts with a new count of `key`. A count of 0 has no entry. */
export function withCount(counts: Readonly<Record<string, number>>, key: string, count: number): Record<string, number> {
  const { [key]: _, ...others } = counts;
  return count > 0 ? { ...others, [key]: count } : others;
}
