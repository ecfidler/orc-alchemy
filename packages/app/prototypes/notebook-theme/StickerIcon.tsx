// PROTOTYPE, throwaway: draws an icon of the app or a new sticker icon, by its name.
import { PixelIcon, type PixelIconName } from "@orc-alchemy/ui";
import { NEW_ICONS, rowsFor } from "./new-icons.ts";

const TONES = [
  [/#+/g, 1],
  [/\++/g, 0.75],
  [/o+/g, 0.25],
] as const;

/** Rows of pixels as an SVG in the text color, in the three tones of the app icons. */
export function PixelRows({ rows }: { rows: readonly string[] }) {
  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${rows[0].length} ${rows.length}`}
      width={rows[0].length}
      height={rows.length}
      fill="currentColor"
      shapeRendering="crispEdges"
      className="ui-icon"
    >
      {TONES.map(([runs, opacity]) => (
        <path
          key={opacity}
          opacity={opacity}
          d={rows.map((row, y) => [...row.matchAll(runs)].map((run) => `M${run.index} ${y}h${run[0].length}v1h-${run[0].length}z`).join("")).join("")}
        />
      ))}
    </svg>
  );
}

export function StickerIcon({ name }: { name: string }) {
  return Object.hasOwn(NEW_ICONS, name) ? <PixelRows rows={rowsFor(NEW_ICONS[name])} /> : <PixelIcon name={name as PixelIconName} />;
}
