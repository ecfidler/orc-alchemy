// The letter mark (ORC-472, docs/design/features-and-traits.md "The type mark"): a short code in a small square with an ink outline.
export type LetterMarkProps = {
  /** The letters in the square, for example "QS". A screen reader does not read them. */
  letter: string;
  /** The word that the letters stand for, for example "Quick step". It shows on hover, and a screen reader reads it. */
  label: string;
};

/**
 * A small square with an ink outline and one or two letters, after a name.
 * Its title and its accessible name are the label. It fits the `mark` slot
 * of ResourceOption and of UseBubble.
 */
export function LetterMark({ letter, label }: LetterMarkProps) {
  return (
    <span role="img" aria-label={label} title={label} className="ui-letter-mark">
      {letter}
    </span>
  );
}
