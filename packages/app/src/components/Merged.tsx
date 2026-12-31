// The look of what has no effect in a form (ORC-662, docs/design/wild-shape.md "Merged items" and "Features and traits in a
// replacing form"): the muted colors, and the tag "Merged" of an item.
import type { ReactNode } from "react";
import { BoxTag } from "./BoxTag.tsx";

/** The colors of an entry with no effect in a form. Its text keeps a contrast of 4.5:1, and its controls still work. */
const NO_EFFECT = "text-ink-muted [--ink:var(--ink-muted)]";

/** An item with its tag after its name, muted. `children` gets the tag, or undefined for an item that is not merged. */
export function Merged({ on, children }: { on: boolean; children: (tag?: ReactNode) => ReactNode }) {
  if (!on) return children();
  return (
    <div data-merged="" className={NO_EFFECT}>
      {children(<BoxTag>Merged</BoxTag>)}
    </div>
  );
}

/** An entry of the features and traits, muted when a replacing form gives it no effect. */
export function NoEffect({ on, children }: { on: boolean; children: ReactNode }) {
  if (!on) return children;
  return (
    <div data-no-effect="" className={NO_EFFECT}>
      {children}
    </div>
  );
}
