// The line under a text field that says what the sheet gets from the text
// (docs/design/homebrew-forms.md, "Monster").

/** What the line says, or undefined for an empty line, and the longest text of the field's line, whose space the line always keeps. */
export interface SheetLine {
  text: string | undefined;
  reserve: string;
}

/**
 * The line in muted text. An invisible copy of the reserve text gives the
 * line its height at each width, so typing in the field does not move the
 * parts below it. The line is not a live region: the field names it with
 * aria-describedby.
 */
export function SheetLineText({ id, line: { text, reserve }, className = "" }: { id: string; line: SheetLine; className?: string }) {
  return (
    <p
      id={id}
      data-reserve={reserve}
      className={`grid text-[14.5px] text-ink-muted before:invisible before:content-[attr(data-reserve)] before:[grid-area:1/1] ${className}`}
    >
      <span className="[grid-area:1/1]">{text}</span>
    </p>
  );
}
