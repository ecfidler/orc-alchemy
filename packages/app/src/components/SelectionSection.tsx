// The section of a selection: its heading with the left mark, and its control. The steps of the builder and the pages of
// the Level up popup share it.
import { type ReactNode, useId } from "react";
import type { BuilderSelection } from "../engine/builder.ts";
import { Heading } from "./selection-heading.tsx";

/** `children` is the control. The heading names the section for a screen reader. */
export function SelectionSection({ selection, children }: { selection: BuilderSelection; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="space-y-2">
      <Heading id={id} selection={selection} />
      {children}
    </section>
  );
}
