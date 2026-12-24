/** True when the two values are the same as JSON, with their keys in the same order. */
export const sameJson = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
