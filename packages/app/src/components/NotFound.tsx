import { ButtonLink } from "@orc-alchemy/ui";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { PAGE_TITLE } from "../compendium/entry-parts.tsx";

/**
 * The page for a thing that is not there (theme.md "Not found page"): the Back button, the heading as the page title,
 * then the text. The button and the title are where the page that the user asked for has them. With no heading, it is
 * the page for a path that the app does not have, with its one line of text. `children` is the text under a heading.
 */
export function NotFound({
  heading,
  to = "/characters",
  back = "Back to characters",
  children,
}: {
  heading?: string;
  to?: string;
  back?: string;
  children?: ReactNode;
}) {
  const text = children ?? (heading === undefined ? <p>Alchemy 5e has no page at this address.</p> : undefined);
  return (
    <>
      <ButtonLink icon="left" render={<Link to={to} />}>
        {back}
      </ButtonLink>
      {/* A long name with no space, for example the name of a pack, wraps in the title and in the text. The text has
          the measure of the text of a Compendium entry, about 70 characters. */}
      <div className="[overflow-wrap:anywhere]">
        <h1 className={`mt-4 ${PAGE_TITLE}`}>{heading ?? "Page not found"}</h1>
        {text !== undefined && <div className="mt-3 flex max-w-[36rem] flex-col gap-3">{text}</div>}
      </div>
    </>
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
