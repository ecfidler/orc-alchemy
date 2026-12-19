// The Source tag (docs/design/theme.md, "Source tag"; ORC-345, ORC-504): a small box that only shows where a value comes
// from. The ability boxes of the builder ("+2 Race") and the "Already has" line of the Proficiencies step
// ("Insight (Acolyte)") use it.
import type { ComponentProps } from "react";

/**
 * A Source tag: 11.5px Inter text in `--ink`, the `--paper-raised` fill and a 1px `--rule-strong` border. It is not a
 * ui Token: it has no X and no action, and the lighter rule border keeps it apart from the Ink border of a pick. It
 * has `data-source-tag`. The other props go to its `<span>`.
 */
export function SourceTag(props: Omit<ComponentProps<"span">, "className">) {
  return (
    <span
      data-source-tag=""
      className="border border-rule-strong bg-paper-raised px-[5px] font-sans text-[11.5px] leading-[18px] whitespace-nowrap text-ink"
      {...props}
    />
  );
}
