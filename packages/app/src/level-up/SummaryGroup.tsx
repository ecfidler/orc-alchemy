// A group of the Summary (docs/design/level-up.md, "The Summary"): its heading and its content.
import { type ReactNode, useId } from "react";

/** The group. It does not show when it is empty. */
export function SummaryGroup({ title, isEmpty, children }: { title: string; isEmpty: boolean; children: ReactNode }) {
  const id = useId();
  if (isEmpty) return null;
  return (
    <section aria-labelledby={id} className="space-y-1.5">
      <h3 id={id} className="border-b border-rule-strong pb-0.5 font-sans text-[12px] font-semibold tracking-[0.08em] text-ink-muted uppercase">
        {title}
      </h3>
      {children}
    </section>
  );
}
