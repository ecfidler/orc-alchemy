import { PixelIcon } from "@orc-alchemy/ui";
import type { ReactNode } from "react";
import { Link } from "react-router";

/**
 * The page for a path that the app does not have. The Compendium uses its frame, with its own heading and link, for an
 * entry that is not there. `children` is the text between the heading and the link.
 */
export function NotFound({
  heading = "Page not found",
  to = "/characters",
  back = "Back to characters",
  children,
}: {
  heading?: string;
  to?: string;
  back?: string;
  children?: ReactNode;
}) {
  return (
    <>
      <h1 className="text-xl">{heading}</h1>
      {children !== undefined && <div className="my-3 flex flex-col gap-3">{children}</div>}
      <Link to={to} className="underline">
        <PixelIcon name="left" />
        {back}
      </Link>
    </>
  );
}
