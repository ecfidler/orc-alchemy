// A list of rows that move (ORC-474, docs/design/features-and-traits.md "A move" and "Keyboard and screen reader"):
// each row has a grip, its content, and an up and a down button. The drag uses pointer events on the grip with pointer
// capture: no HTML drag and drop, and no library.
import { type ReactNode, type PointerEvent as ReactPointerEvent, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Button } from "./Button.tsx";

/** A row of a MoveList. */
export type MoveListItem = {
  /** The key of the row. It stays the same when the row moves. */
  id: string;
  /** The name of the row, in the names of its arrows: "Move {name} up" and "Move {name} down". */
  name: string;
  /** The content of the row, between the grip and the arrows. */
  content: ReactNode;
  /** Shows below the row, with it, for example a MoveList of the parts of the row. It moves with the row. */
  below?: ReactNode;
};

/** A move that the user made: the row `id` goes from the place `from` to the place `to`, by a drag or by an arrow. */
export type MoveListMove = { id: string; from: number; to: number; by: "drag" | "arrow" };

export type MoveListProps = {
  /** The name of the list. */
  label: string;
  /** The rows, in their order. */
  items: readonly MoveListItem[];
  /** Gets each move. The owner puts the row at its new place and gives the new `items`. */
  onMove: (move: MoveListMove) => void;
  /** Layout classes for the list, for example a margin. */
  className?: string;
};

/** The distance from the top or the bottom edge of the box that scrolls, in px, where a drag scrolls it. */
const EDGE = 40;

type Arrow = "up" | "down";

/** A drag in progress: the row, the last pointer position, the box that scrolls (null: the window), the frame of the scroll loop. */
type Drag = { pointerId: number; from: number; y: number; scroller: HTMLElement | null; frame: number };

/** The nearest box above the element that scrolls up and down, or null for the window. */
function scrollParent(element: HTMLElement | null): HTMLElement | null {
  for (let parent = element?.parentElement ?? null; parent; parent = parent.parentElement) {
    const { overflowY } = getComputedStyle(parent);
    if ((overflowY === "auto" || overflowY === "scroll") && parent.scrollHeight > parent.clientHeight) return parent;
  }
  return null;
}

/** The place of the row after a drop at the gap `slot` (0: before the first row): the gap after the row is its own place too. */
const placeOf = (from: number, slot: number) => (slot > from ? slot - 1 : slot);

/**
 * A list of rows that move. Each row has a grip at its left, its content, and an up and a down button, named "Move
 * {name} up" and "Move {name} down". The arrow of a row at an end is disabled. After a move with an arrow the focus
 * stays on the same arrow of the row, or goes to its other arrow when the move disabled it. The arrows are Tab stops,
 * the grip is not: the drag is an addition to the arrows.
 *
 * The drag: pointer events on the grip, with pointer capture, and `touch-action: none` on the grip, so the same code
 * works with a finger. A line shows where the row goes, and the drop puts it there. Escape and a pointer cancel put
 * the row back. Near the top or the bottom edge of the box that scrolls the list, the box scrolls. A row can hold a
 * MoveList of its own in `below`. Styles: `src/move-list.css`.
 */
export function MoveList({ label, items, onMove, className }: MoveListProps) {
  const list = useRef<HTMLUListElement>(null);
  const buttons = useRef(new Map<string, Partial<Record<Arrow, HTMLButtonElement | null>>>());
  const focusAfter = useRef<{ id: string; arrow: Arrow; to: number; items: readonly MoveListItem[] } | null>(null);
  const drag = useRef<Drag | null>(null);
  const [shown, setShown] = useState<{ from: number; slot: number } | null>(null);
  const latest = useRef({ items, onMove });
  latest.current = { items, onMove };

  // After a move with an arrow, when the row is at its new place, the focus goes back to its arrow.
  useLayoutEffect(() => {
    const pending = focusAfter.current;
    if (!pending) return;
    if (items.findIndex((item) => item.id === pending.id) !== pending.to) {
      if (items !== pending.items) focusAfter.current = null;
      return;
    }
    focusAfter.current = null;
    const own = buttons.current.get(pending.id);
    const button = own?.[pending.arrow];
    (button && !button.disabled ? button : own?.[pending.arrow === "up" ? "down" : "up"])?.focus();
  });

  const rows = () => [...(list.current?.children ?? [])] as HTMLElement[];
  /** The gap where a drop at the height `y` puts the row: the number of rows with their middle above it. */
  const slotAt = (y: number) => rows().filter((row) => (({ top, height }) => y > top + height / 2)(row.getBoundingClientRect())).length;
  const update = () => {
    const now = drag.current;
    if (!now) return;
    const slot = slotAt(now.y);
    setShown((before) => (before?.slot === slot && before.from === now.from ? before : { from: now.from, slot }));
  };

  const finish = (drop: boolean) => {
    const done = drag.current;
    if (!done) return;
    drag.current = null;
    cancelAnimationFrame(done.frame);
    setShown(null);
    const to = placeOf(done.from, slotAt(done.y));
    const item = latest.current.items[done.from];
    if (drop && item && to !== done.from) latest.current.onMove({ id: item.id, from: done.from, to, by: "drag" });
  };
  const finishRef = useRef(finish);
  finishRef.current = finish;

  // Escape puts the row back. The listener is on the document: the focus can be anywhere during a drag.
  const dragging = shown !== null;
  useEffect(() => {
    if (!dragging) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      finishRef.current(false);
    };
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, [dragging]);
  // A drag stops when the list goes.
  useEffect(() => () => finishRef.current(false), []);

  /** One frame of the scroll loop: near an edge of the box that scrolls, it scrolls, and the line follows. */
  const scroll = () => {
    const now = drag.current;
    if (!now) return;
    const box = now.scroller?.getBoundingClientRect();
    const top = Math.max(box?.top ?? 0, 0);
    const bottom = Math.min(box?.bottom ?? window.innerHeight, window.innerHeight);
    const by = now.y < top + EDGE ? -Math.ceil((top + EDGE - now.y) / 4) : now.y > bottom - EDGE ? Math.ceil((now.y - bottom + EDGE) / 4) : 0;
    if (by !== 0) {
      (now.scroller ?? window).scrollBy(0, by);
      update();
    }
    now.frame = requestAnimationFrame(scroll);
  };

  const gripProps = (index: number) => ({
    onPointerDown: (event: ReactPointerEvent<HTMLElement>) => {
      if (event.button !== 0 || drag.current) return;
      event.preventDefault();
      event.currentTarget.setPointerCapture?.(event.pointerId);
      drag.current = { pointerId: event.pointerId, from: index, y: event.clientY, scroller: scrollParent(list.current), frame: 0 };
      setShown({ from: index, slot: index });
      drag.current.frame = requestAnimationFrame(scroll);
    },
    onPointerMove: (event: ReactPointerEvent<HTMLElement>) => {
      if (drag.current?.pointerId !== event.pointerId) return;
      drag.current.y = event.clientY;
      update();
    },
    onPointerUp: (event: ReactPointerEvent<HTMLElement>) => {
      if (drag.current?.pointerId !== event.pointerId) return;
      drag.current.y = event.clientY;
      finish(true);
    },
    onPointerCancel: () => finish(false),
    onLostPointerCapture: () => finish(false),
  });

  const arrow = (item: MoveListItem, index: number, direction: Arrow) => {
    const to = direction === "up" ? index - 1 : index + 1;
    focusAfter.current = { id: item.id, arrow: direction, to, items };
    onMove({ id: item.id, from: index, to, by: "arrow" });
  };
  const buttonRef = (id: string, direction: Arrow) => (element: HTMLButtonElement | null) => {
    const own = buttons.current.get(id) ?? {};
    own[direction] = element;
    if (element || own[direction === "up" ? "down" : "up"]) buttons.current.set(id, own);
    else buttons.current.delete(id);
  };

  // The line: before the row at the gap, or after the last row. A drop at the place of the row shows no line.
  const line = shown && placeOf(shown.from, shown.slot) !== shown.from ? shown.slot : -1;
  const lineAt = (index: number) => (line === index ? "before" : line === items.length && index === items.length - 1 ? "after" : undefined);
  return (
    <ul ref={list} aria-label={label} className={className ? `ui-move-list ${className}` : "ui-move-list"} data-dragging={dragging ? "" : undefined}>
      {items.map((item, index) => (
        <li key={item.id} className="ui-move-item" data-drop={lineAt(index)} data-dragged={shown?.from === index ? "" : undefined}>
          <div className="ui-move-row">
            <span className="ui-move-grip ui-tap-area" aria-hidden="true" title="Drag to move" {...gripProps(index)}>
              <svg aria-hidden="true" width="10" height="16" viewBox="0 0 10 16" fill="currentColor">
                {[3, 8, 13].map((y) => (
                  <g key={y}>
                    <circle cx="2.5" cy={y} r="1.4" />
                    <circle cx="7.5" cy={y} r="1.4" />
                  </g>
                ))}
              </svg>
            </span>
            <span className="ui-move-content">{item.content}</span>
            <Button
              ref={buttonRef(item.id, "up")}
              size="small"
              icon="up"
              className="ui-tap-area"
              aria-label={`Move ${item.name} up`}
              disabled={index === 0}
              onClick={() => arrow(item, index, "up")}
            />
            <Button
              ref={buttonRef(item.id, "down")}
              size="small"
              icon="down"
              className="ui-tap-area"
              aria-label={`Move ${item.name} down`}
              disabled={index === items.length - 1}
              onClick={() => arrow(item, index, "down")}
            />
          </div>
          {item.below}
        </li>
      ))}
    </ul>
  );
}
