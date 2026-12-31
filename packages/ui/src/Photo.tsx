import { type CSSProperties, useState } from "react";
import { Tape } from "./Tape.tsx";

export interface PhotoProps {
  /** The address of the image. */
  image: string;
  /** The words under the image, on one line. Without them, the strip under the image is empty. */
  caption?: string;
  /** A strip of washi tape over the top edge, in the tape of `tapeStyle` on the photo or on an element around it. */
  taped?: boolean;
  /** The variables of `tapeStyle`. */
  style?: CSSProperties;
}

/**
 * An instant photo, 128px wide and turned by 3 degrees. It shows after its image loads: an image that loads slowly or
 * not at all gives no empty frame. It is decoration, so a screen reader does not see it.
 */
export function Photo({ image, caption, taped = false, style }: PhotoProps) {
  const [loaded, setLoaded] = useState<string | null>(null);
  return (
    <figure aria-hidden hidden={loaded !== image} className="ui-photo" style={style}>
      {taped && <Tape width={60} turn={2} up={11} />}
      <img src={image} alt="" onLoad={() => setLoaded(image)} onError={() => setLoaded(null)} />
      <figcaption>{caption}</figcaption>
    </figure>
  );
}
