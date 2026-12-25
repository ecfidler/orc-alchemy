// PROTOTYPE, throwaway: the pencil icon of the app as a loading bar. The pencil draws the line that is in its own sprite.
import type { CSSProperties } from "react";
import { PixelRows } from "./StickerIcon.tsx";

/** The pencil of packages/ui/src/Icon.tsx without its last row, which is the line. */
const PENCIL = [
  ".++++...........",
  ".####...........",
  ".####++.........",
  ".##..##.........",
  ".##..##++.......",
  ".oo##..##.......",
  "...##..##++.....",
  "...oo##..##.....",
  ".....##..##++...",
  ".....oo##..##...",
  ".......##..##...",
  ".......oo##..++.",
  ".........##..++.",
  ".........oo++++.",
  "...........++++.",
];

/**
 * The bar moves in whole pixels of the drawing. `travel` is how many of them the pencil moves, and `scale` is the size of one.
 * With `value` (0 to 100) the bar shows real progress. Without it, the pencil draws the line again and again.
 * A travel of 11 ends on the pencil icon exactly as it is today.
 */
export function PencilLoader({ travel = 11, scale = 1, value, label = "Loading" }: { travel?: number; scale?: number; value?: number; label?: string }) {
  const at = value === undefined ? undefined : Math.round((travel * value) / 100);
  return (
    <span
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={value === undefined ? undefined : Math.round(value)}
      className="pencil-bar"
      data-state={value === undefined ? "loop" : value >= 100 ? "done" : "drawing"}
      style={{ "--px": `${scale}px`, "--travel": travel, "--steps": `steps(${travel})`, "--at": at ?? travel } as CSSProperties}
    >
      <span className="pencil-bar-line" />
      <span className="pencil-bar-pencil">
        <PixelRows rows={PENCIL} />
      </span>
    </span>
  );
}
