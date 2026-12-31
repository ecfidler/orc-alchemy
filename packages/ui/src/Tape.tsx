import type { CSSProperties } from "react";

export interface TapeProps {
  /** The middle of the strip along the top edge of the box, in percent of its width. */
  at?: number;
  /** The turn of the strip in degrees, at most 2 in each direction. */
  turn?: number;
  /** The space between the top of the strip and the top edge of the box, in px. A box with less padding needs more. */
  up?: number;
  /** The width of the strip in px. */
  width?: number;
  /** A strip that lies in the flow of its line with no turn, for a picture of the tape and not on a box. */
  flat?: boolean;
}

/**
 * A strip of washi tape, 96px wide, over the top edge of a box: the first child of a FramedBox or of a `ui-cut-box`. The
 * box makes room, so the strip never covers a word. It takes no clicks, and a screen reader does not see it. The tape comes
 * from the CSS variables of `tapeStyle`, on the box or on an element around it.
 */
export function Tape({ at = 50, turn = -1.5, up = 9, width = 96, flat = false }: TapeProps) {
  const place = { "--tape-at": `${at}%`, "--tape-turn": `${turn}deg`, "--tape-up": `${up}px`, "--tape-width": `${width}px` };
  return <span aria-hidden className="ui-tape" data-flat={flat ? "" : undefined} style={place as CSSProperties} />;
}
