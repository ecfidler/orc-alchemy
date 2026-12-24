// An old and a new value with an arrow between them: "15 → 21" (docs/design/level-up.md, "Keyboard and screen reader").
import type { ReactNode } from "react";

/** The two values. A screen reader reads the arrow as "to". A new value with nothing before it (`from` null) shows alone. */
export function FromTo({ from, to }: { from: ReactNode; to: ReactNode }) {
  if (from === null) return <b className="font-semibold tabular-nums">{to}</b>;
  return (
    <span className="tabular-nums">
      <span className="text-ink-muted">
        {from}
        <span aria-hidden="true" className="mx-[0.3em]">
          →
        </span>
      </span>
      <span className="sr-only"> to </span>
      <b className="font-semibold">{to}</b>
    </span>
  );
}
