// The parts that the sections of the gallery share (ORC-417).
import { type ComponentType, type ReactNode, useCallback, useEffect, useRef, useState } from "react";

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

/** A line of muted text that says what the last action was, so a person sees that a click did something. */
export function Said({ children }: { children?: ReactNode }) {
  return (
    <p role="status" className="mt-3 min-h-[1.5em] text-sm text-ink-muted">
      {children}
    </p>
  );
}

/** A fake save: `start` sets busy, and 1200 ms later clears it and calls `onDone`. The timer stops on unmount. */
export function useFakeBusy(onDone?: () => void): [busy: boolean, start: () => void] {
  const [busy, setBusy] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => () => clearTimeout(timer.current), []);
  const start = useCallback(() => {
    clearTimeout(timer.current);
    setBusy(true);
    timer.current = setTimeout(() => {
      setBusy(false);
      done.current?.();
    }, 1200);
  }, []);
  return [busy, start];
}
