// Shared ordering helpers for the core build and availability layers.

/** Compares two optional numbers ascending, sorting absent (`undefined`) values last. */
export function compareOptionalNumberAscLast(a: number | undefined, b: number | undefined): number {
  if (a === b) return 0;
  if (a === undefined) return 1;
  if (b === undefined) return -1;
  return a - b;
}
