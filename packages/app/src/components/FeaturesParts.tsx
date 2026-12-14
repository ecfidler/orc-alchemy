// Small parts that more than one file of the box "Features & traits" shows (ORC-475): the links of the footer, and the
// text of a tab with no entries.
import type { ReactNode } from "react";

/** The controls of a part of the footer of the box, in a row, in the small sans text of the footer. */
export function FooterLinks({ children }: { children: ReactNode }) {
  return <span className="flex gap-3 font-sans text-[11px] font-medium">{children}</span>;
}

/** The text of a tab with no entries, in play and in the Organize mode. */
export function NoEntries() {
  return <p className="m-0 text-ink-muted">This tab has no entries.</p>;
}
