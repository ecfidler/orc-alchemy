// The header of a wide popup with two panes (docs/design/spells-panel.md "The header" and "On a phone"): the title, a line
// under it, and the numbers in boxes at the right. The Spells panel and the popup of the forms use it.
import { FramedBox } from "@orc-alchemy/ui";
import { type ReactNode, useId } from "react";
import { usePhone } from "../state/phone.ts";

/** The title and the line under it, with the boxes as `children`. */
export function PopupHeader({ title, line, children }: { title: string; line?: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3.5 gap-y-2 max-[600px]:gap-x-2.5">
      {/* The title keeps its width: when the boxes do not fit beside it, they go on the next line. */}
      <div className="min-w-fit flex-1">
        <h2 className="text-[26px] leading-[1.1] font-semibold max-[600px]:text-[22px]">{title}</h2>
        {line && <p className="font-sans text-[13px] text-ink-muted max-[600px]:leading-[1.3]">{line}</p>}
      </div>
      {children}
    </div>
  );
}

/** A number of the header: its short label, its full name for a screen reader, and its value. */
export interface HeaderNumberParts {
  label: string;
  name: string;
  value: ReactNode;
}

/** The boxes of the header. On a phone the numbers are on one line beside the title, with no frames (ORC-501). */
export function HeaderBoxes({ boxes }: { boxes: readonly HeaderNumberParts[] }) {
  const Cell = usePhone() ? HeaderNumber : HeaderBox;
  return (
    <div className="flex gap-2">
      {boxes.map(({ label, name, value }) => (
        <Cell key={label} label={label} name={name}>
          {value}
        </Cell>
      ))}
    </div>
  );
}

/**
 * A number of the header on a phone: the short label above the value, with no
 * frame. As in a box, the value is a group with the full name, and the short
 * label is hidden from a screen reader.
 */
function HeaderNumber({ label, name, children }: { label: string; name: string; children: ReactNode }) {
  return (
    <div className="flex flex-col items-center">
      <span aria-hidden className="ui-label">
        {label}
      </span>
      <span role="group" aria-label={name} className="text-[17px] leading-[1.2] font-medium tabular-nums">
        {children}
      </span>
    </div>
  );
}

/**
 * A framed box of the header, with more space above its value than the
 * boxes of the sheet. The value is a group with the full name, so a screen
 * reader reads "Spell save DC 15", and not the short label as well.
 */
function HeaderBox({ label, name, children }: { label: string; name: string; children: ReactNode }) {
  const id = useId();
  return (
    <FramedBox
      label={<span aria-hidden>{label}</span>}
      labelId={id}
      className="min-w-[60px] gap-1 px-2.5 pt-3 pb-1 text-center max-[600px]:min-w-0 max-[600px]:px-1.5"
    >
      <span role="group" aria-label={name} className="text-[19px] leading-[1.15] font-medium tabular-nums">
        {children}
      </span>
    </FramedBox>
  );
}
