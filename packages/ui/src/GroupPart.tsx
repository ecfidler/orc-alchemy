// The group part (ORC-472, docs/design/features-and-traits.md "The other tabs"): a heading with its children on a grey line at the left.
import { type ReactNode, useId } from "react";

export type GroupPartProps = {
  /** The heading, in bold. It is also the name of the group. */
  heading: ReactNode;
  /** The parts of the group, below the heading on the line. */
  children: ReactNode;
  /** Layout classes for the group, for example a margin. */
  className?: string;
};

/**
 * A heading in bold with its children below it on a grey line at the left.
 * It is a group named by its heading. It shows no count of its children.
 * The heading row has room for a later control that closes the group.
 */
export function GroupPart({ heading, children, className }: GroupPartProps) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id} className={className ? `ui-group-part ${className}` : "ui-group-part"}>
      <div className="ui-group-part-head">
        <span id={id} className="ui-group-part-heading">
          {heading}
        </span>
      </div>
      <div className="ui-group-part-body">{children}</div>
    </div>
  );
}
