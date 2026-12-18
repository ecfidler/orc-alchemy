import { Button } from "@orc-alchemy/ui";
import { useEffect, useState } from "react";
import { useRouteError } from "react-router";
import { PAGE_TITLE } from "../compendium/entry-parts.tsx";
import { reloadForNewBuild } from "../state/new-build.ts";

/**
 * The error element of the pages (theme.md "A page that fails to load", ORC-544). A page fails when the file of a
 * lazy page does not load, or when the page throws while it renders. The usual cause is a tab that runs an old build:
 * a deploy removed the files of that build. Thus the element first reloads the tab if the server has a newer build,
 * and shows nothing until it knows. The address is already the address of the failed page, so the reload opens that
 * page. With no newer build, it shows the title and a button that reloads.
 */
export function PageError() {
  const error = useRouteError();
  // The error whose check found no newer build. A later error of another page starts a check of its own.
  const [shown, setShown] = useState<unknown>(null);

  useEffect(() => {
    let current = true;
    reloadForNewBuild().then((reloads) => {
      if (current && !reloads) setShown(error);
    });
    return () => {
      current = false;
    };
  }, [error]);

  if (shown !== error) return null;
  return (
    <>
      <h1 className={PAGE_TITLE}>This page failed to load</h1>
      <div className="mt-3">
        <Button onClick={() => window.location.reload()}>Reload this page</Button>
      </div>
    </>
  );
}
