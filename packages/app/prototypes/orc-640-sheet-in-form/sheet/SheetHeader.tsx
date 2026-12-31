// PROTOTYPE (ORC-640), throwaway: a copy of src/components/SheetHeader.tsx with the parts for a form.
// The header of the character sheet: the character name, then the class, background and race.
import { Label } from "@orc-alchemy/ui";
import { type RefObject, useId, useLayoutEffect, useRef } from "react";
import type { Sheet } from "../../../src/engine/sheet.ts";
import { useForm } from "../view.tsx";

/** The header of the sheet: the name box, and the box of the class, background and race. `heading` gets the h1, the character name. */
export function SheetHeader({ sheet, heading }: { sheet: Sheet; heading: RefObject<HTMLHeadingElement> }) {
  const view = useForm();
  const race = sheet.subrace ? `${sheet.race} (${sheet.subrace})` : sheet.race;
  const classes = sheet.classes.map((c) => `${c.name} ${c.level}${c.subclass ? ` (${c.subclass})` : ""}`).join(" / ");
  return (
    <header className="grid items-start gap-3.5 @min-[720px]:grid-cols-[minmax(0,1fr)_minmax(0,1.9fr)]">
      <div className="grid content-end rounded-[6px_26px_26px_6px] border-[1.5px] border-rule-strong bg-paper-raised px-[18px] py-1.5">
        <Name heading={heading}>{sheet.name ?? "Unnamed character"}</Name>
        <span className="flex items-baseline justify-between gap-3">
          <Label>Character name</Label>
          {view?.looks.place === "header" && <span className="-my-0.5 truncate font-sans text-[12px] leading-[16.6px] font-semibold">{view.name}</span>}
        </span>
      </div>
      <div className="grid grid-cols-[repeat(2,minmax(0,auto))] items-end gap-x-[18px] gap-y-1.5 rounded-md border-[1.5px] border-rule-strong px-3.5 py-2 @min-[720px]:grid-cols-[minmax(0,1fr)_minmax(0,max-content)_minmax(0,max-content)]">
        <Detail label="Class" className="col-span-2 @min-[720px]:col-span-1" value={classes} />
        {/* Background and race take at most a fifth of the sheet each, so the class gets the space first. */}
        <Detail label="Background" className="@min-[720px]:max-w-[20cqw]" value={sheet.background} />
        <Detail label="Race" className="@min-[720px]:max-w-[20cqw]" value={race} />
      </div>
    </header>
  );
}

/**
 * The character name. The box keeps the height of one line at the largest
 * size: a long name gets smaller, and wraps to two lines only when two lines
 * fit in that height.
 */
function Name({ heading, children }: { heading: RefObject<HTMLHeadingElement>; children: string }) {
  const nameText = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const box = heading.current?.parentElement;
    if (!heading.current || !nameText.current || !box) return;
    // Each try is one forced layout, so the size is computed and not searched: a step for each pixel froze a phone for
    // seconds with a long name (ORC-485). The text width grows with the size, so the size where one line fits is
    // the largest size times the space over the width of the text.
    const fitName = () => {
      const element = heading.current!;
      const span = nameText.current!;
      element.style.cssText = "";
      // A width of 0 is a name that is not laid out (hidden, or in jsdom).
      const width = element.clientWidth;
      if (width === 0) return;
      const style = getComputedStyle(element);
      const largest = parseFloat(style.fontSize);
      const leading = parseFloat(style.lineHeight) / largest;
      // The space for text: one line at the largest size.
      const height = element.clientHeight - parseFloat(style.paddingBottom);
      element.style.height = `${element.offsetHeight}px`;
      // The scroll size is the size of the text, also when the text is wider than the span.
      const fits = (size: number) => {
        element.style.fontSize = `${size}px`;
        const lines = 2 * size * leading <= height ? 2 : 1;
        element.style.whiteSpace = lines === 2 ? "normal" : "nowrap";
        return span.scrollWidth <= width && span.scrollHeight <= lines * size * leading + 1;
      };
      if (fits(largest)) return;
      // A span with no scroll width is not laid out, for example in a test that stubs clientWidth only, so there is no
      // size to compute.
      const textWidth = span.scrollWidth;
      if (!(textWidth > 0)) return;
      // 12px is the smallest size; a longer name is cut off.
      const oneLine = Math.max(12, Math.floor((largest * width) / textWidth));
      const twoLines = Math.floor(height / (2 * leading));
      // A name that can wrap holds about twice the text on two lines, less the space left at the end of the first line.
      const wrapped = /[\s-]/.test(children.trim()) && oneLine <= twoLines ? Math.min(twoLines, Math.floor(oneLine * 1.8)) : oneLine;
      if (wrapped > oneLine && fits(wrapped)) return;
      // The widths of the letters do not grow exactly with the size, so a size that does not fit is computed again from
      // its own width. This is one step or two.
      let size = oneLine;
      while (!fits(size) && size > 12) size = Math.max(12, Math.min(size - 1, Math.floor((size * width) / span.scrollWidth)));
    };
    fitName();
    // The fallback font has other widths, so the name fits again when the fonts load. A font can start to load after
    // `ready` resolves, so each font load that ends fits the name again too.
    document.fonts?.ready.then(fitName);
    document.fonts?.addEventListener("loadingdone", fitName);
    // The box, not the name: fitName sets the name's height, which would start the observer again. The observer
    // also reports the first size, which fitName has fitted, so only a change of the width fits the name again.
    let boxWidth = box.getBoundingClientRect().width;
    const observer = new ResizeObserver(([entry]) => {
      const next = entry.target.getBoundingClientRect().width;
      if (next === boxWidth) return;
      boxWidth = next;
      fitName();
    });
    observer.observe(box);
    return () => {
      observer.disconnect();
      document.fonts?.removeEventListener("loadingdone", fitName);
    };
  }, [children, heading]);
  // The name sits on the rule. A name too long for two lines at 12px keeps its start, and a hover shows all of it.
  // The span can be narrower than its text (min-w-0), so a long word does not set the width of the layout; a word
  // does not break, and the text that does not fit is cut off.
  return (
    <h1
      ref={heading}
      // The place of the focus when the element that had it goes with a level (StatusToast).
      tabIndex={-1}
      title={children}
      className="flex items-end-safe overflow-hidden border-b border-rule-strong pb-0.5 text-[clamp(26px,4vw,36px)] leading-[1.05] font-medium text-balance whitespace-nowrap"
    >
      <span ref={nameText} className="min-w-0">
        {children}
      </span>
    </h1>
  );
}

/**
 * A header value on one line, truncated, with its label under it. A hover shows the whole value. An empty value shows
 * a muted "—" on a rule of at least 6rem, so the field does not shrink to the width of its label (ORC-485).
 */
function Detail({ label, className, value }: { label: string; className?: string; value: string | null }) {
  const id = useId();
  const empty = !value;
  return (
    <div className={className ? `grid min-w-0 ${className}` : "grid min-w-0"}>
      <span
        role="group"
        aria-labelledby={id}
        title={value || undefined}
        className={`min-h-[26px] truncate border-b border-rule-strong ${empty ? "min-w-24 text-ink-muted" : ""}`}
      >
        {empty ? "—" : value}
      </span>
      <Label id={id}>{label}</Label>
    </div>
  );
}
