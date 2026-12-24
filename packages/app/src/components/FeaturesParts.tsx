// Small parts that more than one file of the box "Features & traits" shows (ORC-475): the links of the footer, the name
// of a row that moves, and the text of a tab with no entries.
import type { ReactNode } from "react";

/** The controls of a part of the footer of the box, in a row, in the small sans text of the footer. */
export function FooterLinks({ children }: { children: ReactNode }) {
  return <span className="flex gap-3 font-sans text-[11px] font-medium">{children}</span>;
}

/**
 * The name of a row of the Organize mode and of Edit tabs. The serif line box puts the capitals above the middle of a
 * row; a 2px offset moves them to the middle of the arrows, and the row keeps its height (ORC-481 polish).
 */
export const MOVE_ROW_NAME = "relative top-0.5 font-semibold";

/** The text of a tab with no entries, in play and in the Organize mode. */
export function NoEntries() {
  return <p className="m-0 text-ink-muted">No entries yet. Choose Organize, then add entries.</p>;
}
