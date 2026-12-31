import type { CSSProperties } from "react";
import { iconRows, type PixelIconName, TONES, tonePath } from "./Icon.tsx";
import { ACCENT_COLORS, type AccentColor } from "./tape-style.ts";

export interface StickerProps {
  icon: PixelIconName;
  color: AccentColor;
  /** The width and the height in px, with the outline and the white edge. The drawing has 24 pixels in it, so each size keeps them sharp. */
  size?: 24 | 48 | 72;
  /** The turn in degrees. */
  turn?: number;
  /** For layout, and for the class `ui-slap`, which makes the sticker land with a slap when it mounts. */
  className?: string;
}

const SIDE = 16;

/** The shape of an icon with its holes filled, as rows of "#": all pixels that a flood from outside does not reach. */
function filledRows(rows: readonly string[]): string[] {
  const outside = new Set(["-1,-1"]);
  // A Set gives the values that the loop adds to it, so this loop is the flood.
  for (const at of outside) {
    const [x, y] = at.split(",").map(Number);
    for (const [nx, ny] of [
      [x + 1, y],
      [x - 1, y],
      [x, y + 1],
      [x, y - 1],
    ]) {
      const inFrame = nx >= -1 && ny >= -1 && nx <= SIDE && ny <= SIDE;
      if (inFrame && (rows[ny]?.[nx] ?? ".") === ".") outside.add(`${nx},${ny}`);
    }
  }
  return rows.map((row, y) => [...row].map((_, x) => (outside.has(`${x},${y}`) ? "." : "#")).join(""));
}

/**
 * A pixel icon as a die-cut sticker: a dark outline and then a white edge follow its shape. The shape has the sticker color,
 * with a lighter edge above it and a darker shadow below it, the opposite of an ink icon. It is decoration, and a screen
 * reader does not see it: put a text beside it when it has a meaning.
 */
export function Sticker({ icon, color, size = 48, turn = 0, className }: StickerProps) {
  const rows = iconRows(icon);
  const shape = tonePath(filledRows(rows), /#+/g);
  const { sticker, outline } = ACCENT_COLORS[color];
  return (
    <svg
      aria-hidden="true"
      viewBox="-4 -4 24 24"
      width={size}
      height={size}
      data-sticker={icon}
      className={className ? `ui-sticker ${className}` : "ui-sticker"}
      style={{ "--sticker": sticker, "--sticker-outline": outline, rotate: `${turn}deg` } as CSSProperties}
    >
      <path className="ui-sticker-paper" d={shape} />
      <path className="ui-sticker-outline" d={shape} />
      <g shapeRendering="crispEdges">
        {TONES.map(([runs, , tone]) => (
          <path key={tone} className={`ui-sticker-${tone}`} d={tonePath(rows, runs)} />
        ))}
      </g>
    </svg>
  );
}
