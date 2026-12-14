// A word in a small box (docs/design/spells-panel.md, "The spell view" and
// "The list"): the spell view and the rows of the Spells panel use it.
import type { ReactNode } from "react";

/**
 * A word in a small box, in Inter caps, for example "Ritual" or
 * "Concentration". `label` gives it a name for a screen reader in place of
 * its text, for example "Concentration" for a "C", and the name shows as its
 * tooltip (ORC-414). `filled`: the tag is a state that is on, for example
 * the "C" of the spell with the concentration mark (ORC-487): an ink box
 * with paper text.
 */
export function BoxTag({ children, className = "", label, filled = false }: { children: ReactNode; className?: string; label?: string; filled?: boolean }) {
  const colors = filled ? "border-ink bg-ink text-paper" : "border-rule-strong text-ink-muted";
  return (
    <span
      role={label === undefined ? undefined : "img"}
      aria-label={label}
      title={label}
      className={`inline-block border px-[5px] align-[2px] font-sans text-[10.5px] leading-[1.6] font-semibold tracking-[0.06em] whitespace-nowrap not-italic uppercase ${colors} ${className}`}
    >
      {children}
    </span>
  );
}
