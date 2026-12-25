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

/** The pixels of an icon, as "x,y". An app icon gives only its drawing, so read the runs of its paths. */
function pixelsOf(name: string): Set<string> {
  const pixels = new Set<string>();
  if (Object.hasOwn(NEW_ICONS, name)) {
    for (const [y, row] of rowsFor(NEW_ICONS[name]).entries()) for (const [x, tone] of [...row].entries()) if (tone !== ".") pixels.add(`${x},${y}`);
    return pixels;
  }
  for (const path of PixelIcon({ name: name as PixelIconName }).props.children)
    for (const [, x, y, width] of path.props.d.matchAll(/M(\d+) (\d+)h(\d+)/g)) for (let i = 0; i < +width; i++) pixels.add(`${+x + i},${y}`);
  return pixels;
}

/** The outline of an icon with its holes filled: all that a flood from outside does not reach. One rectangle for each run. */
function shapeOf(name: string): string {
  const pixels = pixelsOf(name);
  const outside = new Set(["-1,-1"]);
  for (const at of outside) {
    const [x, y] = at.split(",").map(Number);
    for (const [nx, ny] of [
      [x + 1, y],
      [x - 1, y],
      [x, y + 1],
      [x, y - 1],
    ]) {
      const next = `${nx},${ny}`;
      if (nx >= -1 && ny >= -1 && nx <= 16 && ny <= 16 && !pixels.has(next)) outside.add(next);
    }
  }
  const rows = Array.from({ length: 16 }, (_, y) => Array.from({ length: 16 }, (_, x) => (outside.has(`${x},${y}`) ? "." : "#")).join(""));
  return rows.map((row, y) => [...row.matchAll(/#+/g)].map((run) => `M${run.index} ${y}h${run[0].length}v1h-${run[0].length}z`).join("")).join("");
}

/** The paper of a die-cut sticker: a colored field and a white edge, each with round corners, that follow the shape of the icon. */
export function DieCut({ name }: { name: string }) {
  const shape = shapeOf(name);
  return (
    <svg className="die-cut" viewBox="-4 -4 24 24" aria-hidden="true">
      <path className="die-cut-edge" d={shape} />
      <path className="die-cut-field" d={shape} />
    </svg>
  );
}
