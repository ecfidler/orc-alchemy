import { cloneElement, type ReactElement, type ReactNode } from "react";

/**
 * The binder shell: a margin rail with the logo and the navigation, then the
 * page column. At 680px and below the rail is a strip along the top.
 */
export function Shell({ logo, nav, children }: { logo: ReactNode; nav: ReactNode; children: ReactNode }) {
  return (
    <div className="ui-shell">
      <aside className="ui-shell-rail">
        {logo}
        {nav}
      </aside>
      <main className="ui-shell-main">{children}</main>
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

type FlagTabProps = { className?: string; "data-flag"?: FlagColor; "aria-current"?: "page"; "aria-label"?: string };

/**
 * A flag tab. `render` is the link element, for example the router's link;
 * the tab gives it its class (replacing any class on it), its text and
 * `aria-current`. `short` is the label on a narrow page, where the tabs
 * stand in a row (ORC-413); `children` must then be the full label as a
 * string, which stays the name of the link.
 */
export function FlagTab({
  color,
  current,
  short,
  render,
  children,
}: {
  color: FlagColor;
  current: boolean;
  short?: string;
  render: ReactElement<FlagTabProps>;
  children: ReactNode;
}) {
  const props = { className: "ui-flag-tab", "data-flag": color, "aria-current": current ? ("page" as const) : undefined };
  if (short === undefined || typeof children !== "string") return cloneElement(render, props, children);
  return cloneElement(
    render,
    { ...props, "aria-label": children },
    <span className="ui-flag-tab-full">{children}</span>,
    <span className="ui-flag-tab-short">{short}</span>,
  );
}
