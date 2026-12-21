import { type PointerEvent as ReactPointerEvent, useCallback, useState } from "react";

/** The size of the Questions panel in pixels. `height: null` lets the panel take the height of its content. */
export type PanelSize = { width: number; height: number | null };

const KEY = "prototype:questions-size";
const DEFAULT: PanelSize = { width: 400, height: null };
const MIN_WIDTH = 300;
const MIN_HEIGHT = 160;
/** The space between the panel and the edges of the window (proto.css). */
const MARGIN = 12;

function readSize(): PanelSize {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (typeof value === "object" && value !== null && typeof (value as PanelSize).width === "number") {
      const { width, height } = value as PanelSize;
      return { width, height: typeof height === "number" ? height : null };
    }
  } catch {
    // No storage in this frame: the default size.
  }
  return DEFAULT;
}

function writeSize(size: PanelSize) {
  try {
    localStorage.setItem(KEY, JSON.stringify(size));
  } catch {
    // No storage in this frame: the size lasts until a reload.
  }
}

/** The largest size: the whole window, less the margins. */
function largest(): { width: number; height: number } {
  return { width: window.innerWidth - 2 * MARGIN, height: window.innerHeight - 2 * MARGIN };
}

function clamp(size: PanelSize): PanelSize {
  const most = largest();
  return {
    width: Math.round(Math.min(Math.max(size.width, MIN_WIDTH), most.width)),
    height: size.height === null ? null : Math.round(Math.min(Math.max(size.height, MIN_HEIGHT), most.height)),
  };
}

/** Which edges a handle moves. The panel is at the bottom right, so it grows to the left and up. */
export type Edge = "left" | "top" | "corner";

/**
 * The size of the Questions panel (ORC-549): the viewer drags the left edge, the top edge or the top-left corner, or
 * makes it large with one button. The browser storage keeps the size for each prototype page.
 */
export function usePanelSize() {
  const [size, setSize] = useState(readSize);
  const [large, setLarge] = useState(false);

  const startDrag = useCallback(
    (edge: Edge, event: ReactPointerEvent<HTMLElement>) => {
      const panel = event.currentTarget.parentElement;
      if (!panel || event.button !== 0) return;
      event.preventDefault();
      const box = panel.getBoundingClientRect();
      const start = { x: event.clientX, y: event.clientY, width: box.width, height: box.height };
      const handle = event.currentTarget;
      handle.setPointerCapture(event.pointerId);
      let last = size;
      const move = (moved: PointerEvent) => {
        last = clamp({
          width: edge === "top" ? start.width : start.width + start.x - moved.clientX,
          height: edge === "left" ? (large ? start.height : size.height) : start.height + start.y - moved.clientY,
        });
        setLarge(false);
        setSize(last);
      };
      const stop = () => {
        handle.removeEventListener("pointermove", move);
        handle.removeEventListener("pointerup", stop);
        handle.removeEventListener("pointercancel", stop);
        writeSize(last);
      };
      handle.addEventListener("pointermove", move);
      handle.addEventListener("pointerup", stop);
      handle.addEventListener("pointercancel", stop);
    },
    [size, large],
  );

  return {
    /** The size to apply: the largest size while `large` is on. */
    size: large ? largest() : clamp(size),
    large,
    toggleLarge: () => setLarge((on) => !on),
    startDrag,
  };
}
