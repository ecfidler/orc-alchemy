// The parts that the sections of the gallery share (ORC-417).
import type { ComponentType, ReactNode } from "react";

/**
 * One section of the gallery. `id` is the link target of its heading
 * (`/dev/ui#button`). `shows` names each export of `src/index.ts` that the
 * section shows; `gallery.test.tsx` uses it to find an export with no section.
 */
export type GallerySection = { id: string; title: string; shows: readonly string[]; Body: ComponentType };

/** One state of a control, with a small label above it, for example "Disabled". */
export function Example({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className={className}>
      <p className="mb-1 font-sans text-[12px] font-semibold tracking-[0.04em] text-ink-muted uppercase">{label}</p>
      {children}
    </div>
  );
}

/** The examples of a section in a row that wraps. `stack` puts them in a column, for wide examples. */
export function Examples({ children, stack = false }: { children: ReactNode; stack?: boolean }) {
  return <div className={stack ? "flex flex-col gap-5" : "flex flex-wrap items-start gap-x-6 gap-y-5"}>{children}</div>;
}
