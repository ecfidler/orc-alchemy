import type { PageWidth } from "@orc-alchemy/ui";
import { type Params, type UIMatch, useMatches } from "react-router";

/**
 * The handle of a route that is a page: the width of the page in the page column (ORC-428). A function picks the width
 * from the parameters of the address, for example a Compendium list by its type.
 */
export type PageHandle = { width: PageWidth | ((params: Params) => PageWidth) };

const isPage = (handle: unknown): handle is PageHandle => typeof handle === "object" && handle !== null && "width" in handle;

/** The width that the deepest page route of the matches names; "full" when no route names one. */
export function widthOf(matches: readonly Pick<UIMatch, "handle" | "params">[]): PageWidth {
  const page = matches.findLast((match): match is { handle: PageHandle; params: Params } => isPage(match.handle));
  if (!page) return "full";
  const { width } = page.handle;
  return typeof width === "function" ? width(page.params) : width;
}

/** The width of the open page. */
export const usePageWidth = () => widthOf(useMatches());
