import { ButtonLink } from "@orc-alchemy/ui";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { PAGE_TITLE } from "../compendium/entry-parts.tsx";
import { usePageTitle } from "./page-title.ts";

/**
 * The frame of the page for a thing that is not there (theme.md "Not found page"): the Back button, the heading as the
 * page title, then the text. The button and the title are where a Compendium entry and a list have them. `children`
 * is the text under the heading.
 */
export function NotFound({
  heading,
  to = "/characters",
  back = "Back to characters",
  children,
}: {
  heading: string;
  to?: string;
  back?: string;
  children?: ReactNode;
}) {
  // The heading is the tab title too (ORC-512).
  usePageTitle(heading);
  return (
    <>
      <ButtonLink icon="left" render={<Link to={to} />}>
        {back}
      </ButtonLink>
      {/* A long name with no space, for example the name of a pack, wraps in the title and in the text. The text has
          the measure of the text of a Compendium entry, about 70 characters. */}
      <div className="[overflow-wrap:anywhere]">
        <h1 className={`mt-5 ${PAGE_TITLE}`}>{heading}</h1>
        {children !== undefined && <div className="mt-3 flex max-w-[36rem] flex-col gap-3">{children}</div>}
      </div>
    </>
  );
}

/** The page for a path that the app does not have. The Compendium gives its own Back button, to its first page. */
export function PageNotFound({ to, back }: { to?: string; back?: string }) {
  return (
    <NotFound heading="Page not found" to={to} back={back}>
      <p>Alchemy 5e has no page at this address.</p>
    </NotFound>
  );
}

/**
 * The page for a character that this browser does not have. A link to a sheet from another person gives this page,
 * because each person keeps their characters in their own browser.
 */
export function CharacterNotFound() {
  return (
    <NotFound heading="Character not found">
      <p>
        This browser does not have a character with this address. Each person keeps their characters in their own browser, so a link to a character opens only
        in the browser that has it. The character was possibly deleted.
      </p>
      <p>
        To open a character here, export it in the browser that has it, then import the file on the{" "}
        <Link to="/import" className="underline">
          Import page
        </Link>
        .
      </p>
    </NotFound>
  );
}
