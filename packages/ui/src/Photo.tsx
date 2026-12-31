import { type CSSProperties, type ReactNode, useState } from "react";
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
  /** "small" is 66px wide and 73px high, for a row of a list. It has no caption. */
  size?: "normal" | "small";
  /** What shows in place of the photo when its image does not load. Nothing shows while the image loads. */
  fallback?: ReactNode;
}

/**
 * An instant photo, 128px wide and turned by 3 degrees. It shows after its image loads: an image that loads slowly or
 * not at all gives no empty frame. It is decoration, so a screen reader does not see it.
 */
export function Photo({ image, caption, taped = false, style, size = "normal", fallback = null }: PhotoProps) {
  const [loaded, setLoaded] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  if (failed === image) return fallback;
  return (
    <figure aria-hidden hidden={loaded !== image} className="ui-photo" data-size={size === "small" ? size : undefined} style={style}>
      {taped && <Tape width={60} turn={2} up={11} />}
      <img src={image} alt="" onLoad={() => setLoaded(image)} onError={() => setFailed(image)} />
      {size === "normal" && <figcaption>{caption}</figcaption>}
    </figure>
  );
}
