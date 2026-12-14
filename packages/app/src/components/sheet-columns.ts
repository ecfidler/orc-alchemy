// The balance of the two columns of layout F (ORC-498): the last parts of the left column move under the right
// column, and the Equipment list takes one or two columns, so that the two columns end nearer to the same height.
// docs/design/theme.md, "Column balance".
import { type RefObject, useLayoutEffect, useState } from "react";

/** The height of a column: its `fixed` height, and each part of `heights` with the `gap` before it. */
const total = (fixed: number, heights: readonly number[], gap: number) => heights.reduce((sum, height) => sum + gap + height, fixed);

/**
 * The measurements of the two columns for one Equipment layout. `leftFixed` and `rightFixed` are the heights of the
 * two columns without the movable parts, `parts` are the heights of the movable parts in the left column, in their
 * order, and `gap` is the space between two parts.
 */
interface Measure {
  leftFixed: number;
  rightFixed: number;
  parts: readonly number[];
  gap: number;
}

/** The difference between the column bottoms when the last `moved` parts go to the right column. */
function difference({ leftFixed, rightFixed, parts, gap }: Measure, moved: number): number {
  const stays = parts.length - moved;
  return Math.abs(total(leftFixed, parts.slice(0, stays), gap) - total(rightFixed, parts.slice(stays), gap));
}

/** The count of moved parts with the smallest difference between the column bottoms, and that difference. */
function nearest(measure: Measure): { moved: number; difference: number } {
  let best = { moved: 0, difference: difference(measure, 0) };
  for (let moved = 1; moved <= measure.parts.length; moved++) {
    const next = difference(measure, moved);
    if (next < best.difference) best = { moved, difference: next };
  }
  return best;
}

/**
 * The number of movable parts that go to the right column. The parts move from the end of the list, so that each
 * column keeps their order. The result is the count that gives the smallest difference between the column bottoms; on
 * a tie, the smaller count. A part is wider in the right column, thus not taller, so the right column can only end
 * higher than this sum.
 */
export const movedParts = (measure: Measure): number => nearest(measure).moved;

/** The layout of the two columns: the number of moved parts, and the number of columns of the Equipment list. */
export interface ColumnLayout {
  moved: number;
  equipmentColumns: 1 | 2;
}

/**
 * The layout with the nearest column bottoms. `twoColumns` holds the measurements with the Equipment list in two
 * columns, and `oneColumnLeftFixed` the height of the left column without the movable parts with the list in one
 * column. Each layout gets its count of moved parts (`movedParts`), and the layout with the smaller difference wins;
 * on a tie, two columns.
 */
export function balance(twoColumns: Measure, oneColumnLeftFixed: number): ColumnLayout {
  const one = nearest({ ...twoColumns, leftFixed: oneColumnLeftFixed });
  const two = nearest(twoColumns);
  return two.difference <= one.difference ? { moved: two.moved, equipmentColumns: 2 } : { moved: one.moved, equipmentColumns: 1 };
}

/** The inputs of a decision. A change of one of them decides again. `parts` holds the keys of the movable parts. */
interface Inputs {
  key: unknown;
  width: number;
  parts: string;
  fonts: boolean;
}

const sameInputs = (a: Inputs, b: Inputs) => a.key === b.key && a.width === b.width && a.parts === b.parts && a.fonts === b.fonts;

/** The measurements of the first step of a decision, with the Equipment list in two columns. */
interface Probe {
  inputs: Inputs;
  measure: Measure;
  equipment: number;
}

/** A decision: the inputs that it is for, and the layout that it chose. */
interface Placement {
  inputs: Inputs;
  layout: ColumnLayout;
}

/** The height of the Equipment list, which changes with its number of columns. It is in the left column. */
const equipmentHeight = (column: HTMLElement) => column.querySelector("[data-equipment-list]")?.getBoundingClientRect().height ?? 0;

/**
 * The layout of the two columns: the number of the movable parts, the last children of the `left` column, that go
 * under the `right` column, and the number of columns of the Equipment list (the `[data-equipment-list]` element in
 * the left column). `parts` holds the keys of the movable parts, in their order. The hook decides only on a change of
 * layout: on load, when the fonts are ready, on a change of the column width, of the set of movable parts, or of
 * `key`. A change of a column height alone, as from a play change or from a part that moves, does not decide again,
 * so a part cannot jump while the user plays or move back and forth (theme spec, "Column balance").
 * To decide, it renders all the parts in the left column, first with two Equipment columns, then with one, and
 * measures each before paint. With `enabled` false (one column), the Equipment list has one column and no part moves.
 * When nothing is laid out (jsdom), the Equipment list has two columns and no part moves.
 */
export function useBalancedColumns(
  left: RefObject<HTMLElement | null>,
  right: RefObject<HTMLElement | null>,
  parts: readonly string[],
  key: unknown,
  enabled: boolean,
): ColumnLayout {
  const [width, setWidth] = useState(0);
  const [fonts, setFonts] = useState(false);
  const count = parts.length;
  const inputs: Inputs = { key, width, parts: parts.join("|"), fonts };
  const [placement, setPlacement] = useState<Placement>({ inputs, layout: { moved: 0, equipmentColumns: 2 } });
  const [probe, setProbe] = useState<Probe | null>(null);
  const decided = sameInputs(placement.inputs, inputs);
  const deciding = enabled && width > 0 && !decided;
  // The second step of a decision: the two-column measurements are there, and the list shows in one column.
  const probed = deciding && probe !== null && sameInputs(probe.inputs, inputs);

  // The width of the left column. The width of a column comes from the sheet width only, not from its parts.
  useLayoutEffect(() => {
    const element = left.current;
    if (!enabled || !element) return;
    const measure = () => setWidth(element.clientWidth);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [left, enabled]);

  // A font that loads late changes the line breaks, so the hook decides again when the fonts are ready.
  useLayoutEffect(() => {
    let live = true;
    document.fonts?.ready.then(() => live && setFonts(true));
    return () => {
      live = false;
    };
  }, []);

  useLayoutEffect(() => {
    const leftColumn = left.current;
    const rightColumn = right.current;
    if (!deciding || !leftColumn || !rightColumn) return;
    if (probed) {
      const oneColumnLeftFixed = probe.measure.leftFixed - probe.equipment + equipmentHeight(leftColumn);
      setPlacement({ inputs, layout: balance(probe.measure, oneColumnLeftFixed) });
      return;
    }
    const gap = Number.parseFloat(getComputedStyle(leftColumn).rowGap) || 0;
    const heights = count > 0 ? [...leftColumn.children].slice(-count).map((part) => part.getBoundingClientRect().height) : [];
    const leftFixed = leftColumn.getBoundingClientRect().height - total(0, heights, gap);
    const measure = { leftFixed, rightFixed: rightColumn.getBoundingClientRect().height, parts: heights, gap };
    setProbe({ inputs, measure, equipment: equipmentHeight(leftColumn) });
  });

  if (!enabled) return { moved: 0, equipmentColumns: 1 };
  if (decided) return placement.layout;
  return { moved: 0, equipmentColumns: probed ? 1 : 2 };
}
