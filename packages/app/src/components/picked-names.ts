// The space that the names of the picks keep on the Spells step (ORC-357, ORC-594), so that a pick does not move the
// page below them: the spells (Spells.tsx) and the eldritch invocations (InvocationPick.tsx) share it. A hidden copy of
// the longest names is in the same grid cell as the names.
import type { BuilderSelection } from "../engine/builder.ts";

/** The classes of the text of the picked names and of its hidden copy. */
export const NAMES_CLASSES = "text-sm leading-6 [grid-area:1/1]";

/**
 * The number of names that the space of the picked names keeps: the maximum of the selection, or with no maximum the
 * picks to make, or the picks when they are more.
 */
export const reservedPicks = (selection: Pick<BuilderSelection, "max" | "min" | "selected">) =>
  selection.max ?? Math.max(selection.min ?? 0, selection.selected.length);

/** The texts, the longest first, by the count of characters. */
export const longestFirst = (texts: readonly string[]) => [...texts].sort((a, b) => b.length - a.length);
