import type { CSSProperties } from "react";

/** The place of a strip over the top edge of a box. */
interface StripProps {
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
  side?: false;
}

export type TapeProps = StripProps | SideProps;

interface SideProps {
  /** A strip down the left edge of the box, 20px wide and as high as the box, with no turn and no torn ends. The box is `relative` and keeps the room for it. */
  side: true;
}

/**
 * A strip of washi tape, 96px wide, over the top edge of a box: the first child of a FramedBox or of a `ui-cut-box`. The
 * box makes room, so the strip never covers a word. It takes no clicks, and a screen reader does not see it. The tape comes
 * from the CSS variables of `tapeStyle`, on the box or on an element around it.
 */
export function Tape(props: TapeProps) {
  if (props.side) return <span aria-hidden className="ui-tape-side" />;
  const { at = 50, turn = -1.5, up = 9, width = 96, flat = false } = props;
  const place = { "--tape-at": `${at}%`, "--tape-turn": `${turn}deg`, "--tape-up": `${up}px`, "--tape-width": `${width}px` };
  return <span aria-hidden className="ui-tape" data-flat={flat ? "" : undefined} style={place as CSSProperties} />;
}
