// The tab row on a rule (ORC-472, docs/design/features-and-traits.md "The tab row"): one line, and a More menu for the tabs that do not fit.
import { Menu as BaseMenu } from "@base-ui/react/menu";
import { type KeyboardEvent, type ReactNode, useCallback, useId, useLayoutEffect, useRef, useState } from "react";

/** A tab of a TabRow: its id, and its name. `full`: its name is not cut, at most at the width of the row. */
export type TabRowTab = { id: string; label: string; full?: boolean };

export type TabRowProps = {
  /** The name of the tab list. */
  label: string;
  tabs: readonly TabRowTab[];
  /** The id of the open tab. */
  value: string;
  /** Gets the id of the tab that the user opens. The owner sets the new `value`. */
  onChange: (id: string) => void;
  /**
   * The id of the panel of the owner. Each tab controls it. Give the panel `role="tabpanel"`, `tabIndex={0}` and
   * `aria-labelledby={tabRowOpenId(panelId)}`, so the name of the open tab names it.
   */
  panelId: string;
  /** Layout classes for the row, for example a margin. */
  className?: string;
  /**
   * A small control at the end of the row, after the tabs and the More button, on the same rule, for example a button
   * that adds a tab. It is not a part of the tab list, so it is a Tab stop of its own. The tabs fit in the room before it.
   */
  end?: ReactNode;
  /** The line under the open tab: an ink line, or a strip of the tape that `tapeStyle` gives. "ink" by default. */
  line?: "ink" | "tape";
};

/**
 * The id of a hidden copy of the open tab's name, for the `aria-labelledby` of the panel. It is not the id of a tab:
 * the open tab can be in the row or in the menu, and a change of the id of the More button makes Base UI mount it again.
 */
export function tabRowOpenId(panelId: string): string {
  return `${panelId}-open-tab`;
}

/** The text of the More button when the open tab is in the row. */
const MORE = "More tabs";

/** The number of tabs that fit before a More button of width `more`, or all of them when they all fit. */
function fitCount(widths: readonly number[], row: number, gap: number, more: number): number {
  const all = widths.reduce((sum, width, i) => sum + width + (i ? gap : 0), 0);
  // Half a pixel for the rounding of the browser.
  if (all <= row + 0.5) return widths.length;
  let used = more;
  let count = 0;
  while (count < widths.length && used + widths[count] + gap <= row + 0.5) {
    used += widths[count] + gap;
    count++;
  }
  return count;
}

/**
 * A row of tabs on a rule, in small capitals. The open tab has an ink line
 * below it, or a strip of tape with `line="tape"`. The row is one line: when the tabs do not fit, the last place is
 * a More button with a menu of the other tabs, in row order. When the open
 * tab is in the menu, the More button shows its name. The text of a name is cut at 128px, but for a `full` tab;
 * its title and its accessible name are the full name. The owner shows the
 * panel; see `panelId`. A ResizeObserver measures the row. With no layout
 * (a width of 0), the row shows all the tabs.
 */
export function TabRow({ label, tabs, value, onChange, panelId, className, end, line = "ink" }: TabRowProps) {
  const listRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLDivElement>(null);
  const stops = useRef<(HTMLButtonElement | null)[]>([]);
  const titleId = useId();
  const [count, setCount] = useState(tabs.length);
  const openIndex = tabs.findIndex((tab) => tab.id === value);
  const open = tabs[openIndex];

  const measure = useCallback(() => {
    const list = listRef.current;
    const layer = measureRef.current;
    if (!list || !layer) return;
    const row = list.getBoundingClientRect().width;
    if (row <= 0) {
      setCount(tabs.length);
      return;
    }
    const width = (el: Element) => el.getBoundingClientRect().width;
    const widths = [...layer.querySelectorAll("[data-measure-tab]")].map(width);
    const [moreWidth = 0, openWidth = 0] = [...layer.querySelectorAll("[data-measure-more]")].map(width);
    const gap = Number.parseFloat(getComputedStyle(list).columnGap) || 0;
    const first = fitCount(widths, row, gap, moreWidth);
    // With the open tab in the menu, the More button shows its name, so it needs the room of the longer text.
    setCount(first < widths.length && openIndex >= first ? fitCount(widths, row, gap, Math.max(moreWidth, openWidth)) : first);
  }, [tabs.length, openIndex]);

  useLayoutEffect(() => {
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => measure());
    if (listRef.current) observer.observe(listRef.current);
    // The measure layer changes size when the fonts load.
    if (measureRef.current) observer.observe(measureRef.current);
    return () => observer.disconnect();
  }, [measure]);

  const shown = Math.min(count, tabs.length);
  const inRow = tabs.slice(0, shown);
  const inMenu = tabs.slice(shown);
  const openInMenu = openIndex >= shown;
  // The stop that the Tab key reaches: the open tab, or the More button for a tab of the menu, or the first tab.
  const current = openIndex < 0 ? 0 : Math.min(openIndex, shown);
  const stopCount = shown + (inMenu.length ? 1 : 0);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const at = stops.current.indexOf(document.activeElement as HTMLButtonElement | null);
    if (at < 0) return;
    const to = { ArrowRight: (at + 1) % stopCount, ArrowLeft: (at - 1 + stopCount) % stopCount, Home: 0, End: stopCount - 1 }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    stops.current[to]?.focus();
  };

  const moreText = openInMenu && open ? open.label : MORE;
  return (
    <div className={className ? `ui-tab-row ${className}` : "ui-tab-row"} data-end={end ? "" : undefined} data-line={line}>
      <div ref={listRef} role="tablist" aria-label={label} onKeyDown={onKeyDown} className="ui-tab-row-list">
        {inRow.map((tab, i) => (
          <button
            key={tab.id}
            ref={(el) => {
              stops.current[i] = el;
            }}
            type="button"
            role="tab"
            aria-selected={i === openIndex}
            aria-controls={panelId}
            tabIndex={i === current ? 0 : -1}
            title={tab.label}
            data-full={tab.full ? "" : undefined}
            onClick={() => onChange(tab.id)}
            className="ui-tab-row-tab"
          >
            {tab.label}
          </button>
        ))}
        {inMenu.length > 0 && (
          <BaseMenu.Root>
            {/* The More button is a tab with a menu: it is the open tab when the open tab is in its menu. */}
            <BaseMenu.Trigger
              ref={(el: HTMLButtonElement | null) => {
                stops.current[shown] = el;
              }}
              role="tab"
              aria-selected={openInMenu}
              aria-controls={panelId}
              aria-label={openInMenu && open ? open.label : "More tabs"}
              title={openInMenu && open ? open.label : undefined}
              tabIndex={current === shown ? 0 : -1}
              data-full={openInMenu && open?.full ? "" : undefined}
              className="ui-tab-row-tab ui-tab-row-more"
            >
              <span className="ui-tab-row-more-text">{moreText}</span>
              <span aria-hidden className="ui-tab-row-caret" />
            </BaseMenu.Trigger>
            <BaseMenu.Portal>
              <BaseMenu.Positioner sideOffset={2} align="end" className="ui-select-positioner">
                <BaseMenu.Popup aria-labelledby={titleId} className="ui-select-popup ui-tab-row-menu">
                  <div id={titleId} aria-hidden className="ui-menu-title">
                    More tabs
                  </div>
                  <BaseMenu.RadioGroup value={openInMenu ? value : null}>
                    {inMenu.map((tab) => (
                      <BaseMenu.RadioItem key={tab.id} value={tab.id} closeOnClick onClick={() => onChange(tab.id)} className="ui-select-item ui-tab-row-item">
                        {tab.label}
                      </BaseMenu.RadioItem>
                    ))}
                  </BaseMenu.RadioGroup>
                </BaseMenu.Popup>
              </BaseMenu.Positioner>
            </BaseMenu.Portal>
          </BaseMenu.Root>
        )}
      </div>
      {end && <div className="ui-tab-row-end">{end}</div>}
      <span id={tabRowOpenId(panelId)} hidden>
        {open?.label}
      </span>
      {/* A copy of each name and of the More button, out of sight, so the row can measure the tabs that are in the menu. */}
      <div ref={measureRef} aria-hidden className="ui-tab-row-list ui-tab-row-measure">
        {tabs.map((tab) => (
          <span key={tab.id} data-measure-tab data-full={tab.full ? "" : undefined} className="ui-tab-row-tab">
            {tab.label}
          </span>
        ))}
        {[MORE, open?.label ?? MORE].map((text, i) => (
          <span key={i} data-measure-more data-full={i === 1 && open?.full ? "" : undefined} className="ui-tab-row-tab ui-tab-row-more">
            <span className="ui-tab-row-more-text">{text}</span>
            <span className="ui-tab-row-caret" />
          </span>
        ))}
      </div>
    </div>
  );
}
