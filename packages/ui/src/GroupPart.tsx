// The group part (ORC-472, docs/design/features-and-traits.md "The other tabs"): a heading with its children on a grey line at the left.
import { type ReactNode, useId } from "react";
import { type ClosesProps, ClosingName } from "./ChevronButton.tsx";

export type GroupPartProps = ClosesProps & {
  /** The heading, in bold. It is also the name of the group. */
  heading: ReactNode;
  /** The name of the chevron (`onOpenChange`) when the heading is not a string. */
  name?: string;
  /** The parts of the group, below the heading on the line. */
  children: ReactNode;
  /** Layout classes for the group, for example a margin. */
  className?: string;
  /** Sticks the heading to the top of the box that scrolls the group, on the fill of the box (`--ui-sticky-fill`). */
  sticky?: boolean;
};

/**
 * A heading in bold with its children below it on a grey line at the left.
 * It is a group named by its heading. It shows no count of its children.
 * With `onOpenChange` (ORC-473) a chevron before the heading closes and
 * opens the group; a closed group (`open` false) shows only its heading.
 * With `onOpenPopup` (ORC-562) the heading is a button beside the chevron.
 */
export function GroupPart({ heading, name, children, className, sticky = false, open = true, onOpenChange, onOpenPopup }: GroupPartProps) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id} className={className ? `ui-group-part ${className}` : "ui-group-part"} data-closed={open ? undefined : ""}>
      <div className={sticky ? "ui-group-part-head ui-sticky" : "ui-group-part-head"}>
        <ClosingName name={name ?? (typeof heading === "string" ? heading : "")} open={open} onOpenChange={onOpenChange} onOpenPopup={onOpenPopup}>
          <span id={id} className="ui-group-part-heading">
            {heading}
          </span>
        </ClosingName>
      </div>
      {open && <div className="ui-group-part-body">{children}</div>}
    </div>
  );
}
