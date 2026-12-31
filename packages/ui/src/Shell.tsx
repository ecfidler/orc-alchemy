import { cloneElement, createContext, type ReactElement, type ReactNode, useContext, useRef, useState } from "react";
import { createPortal } from "react-dom";

/** The width of a page in the page column (ORC-428): text 720px, standard 960px, or the full column. */
export type PageWidth = "text" | "standard" | "full";

/**
 * A skip button (ORC-489, ORC-504): it shows only while it has the focus, and `onSkip` puts the focus past a part of
 * the page. It is a button and not a link, so the address does not change. Without `local` it is the button of the
 * shell, at the top-left corner of the window. With `local` it is under the start of its parent, which has
 * `position: relative`, and out of the flow, so nothing moves when it shows.
 */
export function SkipButton({ local = false, onSkip, children }: { local?: boolean; onSkip: () => void; children: ReactNode }) {
  return (
    <button type="button" className={local ? "ui-skip-link ui-skip-link-local" : "ui-skip-link"} onClick={onSkip}>
      {children}
    </button>
  );
}

/** The place of the shell for `ShellMargin`: the element under the navigation in the rail. */
const MarginPlace = createContext<HTMLElement | null>(null);

/**
 * Puts its children in the margin rail of the shell, under the navigation, from a part of the page. At 680px and below
 * the rail is a strip, and they do not show. Outside a Shell nothing shows.
 */
export function ShellMargin({ children }: { children: ReactNode }) {
  const place = useContext(MarginPlace);
  return place && createPortal(children, place);
}

/**
 * The binder shell: a margin rail with the logo and the navigation, then the
 * page column. At 680px and below the rail is a strip along the top. `width`
 * is the width of the page, which sits at the left of the column. `dots`
 * puts the dots of a notebook page on the page column.
 */
export function Shell({
  logo,
  nav,
  width,
  dots = false,
  children,
}: {
  logo: ReactNode;
  nav: ReactNode;
  width: PageWidth;
  dots?: boolean;
  children: ReactNode;
}) {
  const main = useRef<HTMLElement>(null);
  const [margin, setMargin] = useState<HTMLElement | null>(null);
  return (
    <div className="ui-shell">
      {/* The first Tab stop of each page: it puts the focus on the page (ORC-489). */}
      <SkipButton onSkip={() => main.current?.focus()}>Skip to the page</SkipButton>
      <aside className="ui-shell-rail">
        {logo}
        {nav}
        <div ref={setMargin} className="ui-shell-margin" />
      </aside>
      <main ref={main} tabIndex={-1} className="ui-shell-main" data-dots={dots ? "" : undefined}>
        <div className="ui-shell-page" data-width={width}>
          <MarginPlace.Provider value={margin}>{children}</MarginPlace.Provider>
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
