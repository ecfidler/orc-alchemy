import { PixelIcon } from "@orc-alchemy/ui";
import { Link } from "react-router";

/**
 * The page for a path that the app does not have. The Compendium uses its frame, with its own heading and link, for an
 * entry that is not there.
 */
export function NotFound({ heading = "Page not found", to = "/characters", back = "Back to characters" }: { heading?: string; to?: string; back?: string }) {
  return (
    <>
      <h1 className="text-xl">{heading}</h1>
      <Link to={to} className="underline">
        <PixelIcon name="left" />
        {back}
      </Link>
    </>
  );
}
