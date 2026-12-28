// PROTOTYPE, throwaway: the dice icon of the app as a loading picture. The die hops, turns, and lands on 1, 2, then 3.
import type { CSSProperties } from "react";
import { PixelRows } from "./StickerIcon.tsx";

const WIDTH = 22;
const HEIGHT = 27;
const GROUND = 25;

/** The pips of each face, from the middle of the die: 1 in the middle, 2 on a diagonal, and 3 on the diagonal with the middle. */
const PIPS: Record<number, [number, number][]> = {
  1: [[0, 0]],
  2: [
    [-3, -3],
    [3, 3],
  ],
  3: [
    [-3, -3],
    [0, 0],
    [3, 3],
  ],
};

/** One frame in pixels: the face, its turn in degrees, and how high the die is above the ground. */
function frame(face: number, turn: number, lift: number): string[] {
  const angle = (turn * Math.PI) / 180;
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const [cx, cy] = [WIDTH / 2, GROUND - 7 - lift];
  const pips = PIPS[face].map(([x, y]) => [Math.round(cx + x * cos - y * sin), Math.round(cy + x * sin + y * cos)]);
  const drawn = (x: number, y: number) => {
    const [dx, dy] = [x + 0.5 - cx, y + 0.5 - cy];
    const [u, v] = [Math.abs(dx * cos + dy * sin), Math.abs(dy * cos - dx * sin)];
    const corner = turn !== 0 && Math.min(u, v) > 5.8;
    if (Math.max(u, v) < 7 && Math.max(u, v) > 5 && !corner) return true;
    return pips.some(([px, py]) => (x === px || x === px - 1) && (y === py || y === py - 1));
  };
  // A turned edge can leave single pixels that stick out. They have one neighbor, and all others have two or more.
  const body = (x: number, y: number) =>
    drawn(x, y) && Number(drawn(x - 1, y)) + Number(drawn(x + 1, y)) + Number(drawn(x, y - 1)) + Number(drawn(x, y + 1)) > 1;
  return Array.from({ length: HEIGHT }, (_, y) =>
    Array.from({ length: WIDTH }, (_, x) => {
      if (body(x, y)) return "#";
      if (body(x, y + 1)) return "+";
      // The shadow of the die stays on the ground, and gets smaller as the die goes up.
      if (y === GROUND) return Math.abs(x + 0.5 - cx) < 7 - lift * 0.7 ? "o" : ".";
      return body(x, y - 1) && y < cy + 4 ? "o" : ".";
    }).join(""),
  );
}

/** Each face rests for 8 beats, then turns to the next face in 5. */
const FRAMES = [1, 2, 3].flatMap((face) => {
  const next = (face % 3) + 1;
  const rest = frame(face, 0, 0);
  return [...Array.from({ length: 8 }, () => rest), frame(face, 16, 3), frame(face, 34, 5), frame(next, -38, 6), frame(next, -20, 5), frame(next, -7, 2)];
});

export function DieLoader({ scale = 1, label = "Rolling" }: { scale?: number; label?: string }) {
  return (
    <span role="progressbar" aria-label={label} className="die" style={{ "--px": `${scale}px`, "--frames": FRAMES.length } as CSSProperties}>
      <span className="die-film" style={{ animationTimingFunction: `steps(${FRAMES.length})` }}>
        <PixelRows rows={FRAMES.flat()} />
      </span>
    </span>
  );
}
