import type { CSSProperties } from "react";
import { ACCENT_COLORS, type AccentColor } from "./tape-style.ts";

/** A dot in an accent color with its outline color, 24px, for a pick of the color. It is decoration: give the color a name beside it. */
export function AccentSwatch({ color }: { color: AccentColor }) {
  const { sticker, outline } = ACCENT_COLORS[color];
  return <span aria-hidden="true" className="ui-accent-swatch" style={{ "--sticker": sticker, "--sticker-outline": outline } as CSSProperties} />;
}
