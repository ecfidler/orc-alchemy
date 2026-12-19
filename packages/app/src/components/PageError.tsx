import { Button } from "@orc-alchemy/ui";
import { useEffect, useState } from "react";
import { useRouteError } from "react-router";
import { PAGE_TITLE } from "../compendium/entry-parts.tsx";
import { flushAutosave } from "../state/character.ts";
import { reloadForNewBuild } from "../state/new-build.ts";
import { usePageTitle } from "./page-title.ts";

/** How long the element waits for a reload that it started. After that, the user stopped the reload, and the title shows. */
export const RELOAD_WAIT_MS = 3000;

const PAGE_FAILED = "Page failed to load";

/**
 * The error element of the pages (theme.md "A page that fails to load", ORC-544). A page fails when the file of a
 * lazy page does not load, or when the page throws while it renders. The usual cause is a tab that runs an old build:
 * a deploy removed the files of that build. Thus the element first reloads the tab if the server has a newer build,
 * and shows nothing until it knows. The address is already the address of the failed page, so the reload opens that
 * page. With no newer build, it shows the title and a button that reloads.
 */
export function PageError() {
  const error = useRouteError();
  // The error whose check is done with no reload. A later error of another page starts a check of its own.
  const [shown, setShown] = useState<unknown>(null);
  // Once the title shows, it is the tab title too (ORC-512). Before, the tab keeps the title of the route.
  usePageTitle(shown === error ? PAGE_FAILED : undefined);

  useEffect(() => {
    let current = true;
    let wait: ReturnType<typeof setTimeout> | undefined;
    // While a save of the character is pending, the browser asks before it leaves the page. Thus the save goes first.
    // A save that fails reports for itself, and the browser then asks: if the user stays, the title shows.
    flushAutosave()
      .catch(() => {})
      .then(() => reloadForNewBuild())
      .then((reloads) => {
        if (!current) return;
        if (reloads) wait = setTimeout(() => setShown(error), RELOAD_WAIT_MS);
        else setShown(error);
      });
    return () => {
      current = false;
      clearTimeout(wait);
    };
  }, [error]);

  if (shown !== error) return null;
  return (
    <>
      <h1 className={PAGE_TITLE}>{PAGE_FAILED}</h1>
      <div className="mt-3">
        <Button onClick={() => window.location.reload()}>Reload this page</Button>
      </div>
    </>
  );
}
