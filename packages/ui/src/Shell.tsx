import { cloneElement, type ReactElement, type ReactNode, useRef } from "react";

/** The width of a page in the page column (ORC-428): text 720px, standard 960px, or the full column. */
export type PageWidth = "text" | "standard" | "full";

/**
 * The binder shell: a margin rail with the logo and the navigation, then the
 * page column. At 680px and below the rail is a strip along the top. `width`
 * is the width of the page, which sits at the left of the column.
 */
export function Shell({ logo, nav, width, children }: { logo: ReactNode; nav: ReactNode; width: PageWidth; children: ReactNode }) {
  const main = useRef<HTMLElement>(null);
  return (
    <div className="ui-shell">
      {/* The first Tab stop of each page: it shows on focus and puts the focus on the page (ORC-489). A button, so the
      address does not change. */}
      <button type="button" className="ui-skip-link" onClick={() => main.current?.focus()}>
        Skip to the page
      </button>
      <aside className="ui-shell-rail">
        {logo}
        {nav}
      </aside>
      <main ref={main} tabIndex={-1} className="ui-shell-main">
        <div className="ui-shell-page" data-width={width}>
          {children}
        </div>
      </main>
    </div>
  );
}

export function FlagTabs({ label, children }: { label: string; children: ReactNode }) {
  return (
    <nav aria-label={label} className="ui-flag-tabs">
      {children}
    </nav>
  );
}

export type FlagColor = "yellow" | "blue" | "green" | "orange" | "purple";

type FlagTabProps = { className?: string; "data-flag"?: FlagColor; "aria-current"?: "page" };

/**
 * A flag tab. `render` is the link element, for example the router's link;
 * the tab gives it its class (replacing any class on it), its text and
 * `aria-current`. `short` is the label on a narrow page, where the tabs
 * stand in a row (ORC-413). The CSS shows one of the two labels, so the
 * name of the link is the label that shows.
 */
export function FlagTab({
  color,
  current,
  short,
  render,
  children,
}: { color: FlagColor; current: boolean; render: ReactElement<FlagTabProps> } & (
  | { short: string; children: string }
  | { short?: undefined; children: ReactNode }
)) {
  const props = { className: "ui-flag-tab", "data-flag": color, "aria-current": current ? ("page" as const) : undefined };
  if (short === undefined) return cloneElement(render, props, children);
  return cloneElement(render, props, <span className="ui-flag-tab-full">{children}</span>, <span className="ui-flag-tab-short">{short}</span>);
}
