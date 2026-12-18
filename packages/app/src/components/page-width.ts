import type { PageWidth } from "@orc-alchemy/ui";
import { type Params, type UIMatch, useMatches } from "react-router";

/**
 * The handle of a route that is a page: the width of the page in the page column (ORC-428). A function picks the width
 * from the parameters of the address, for example a Compendium list by its type. `title` is the fixed title of the page
 * for the browser tab (page-title.ts); a page whose title comes from its data gives it with usePageTitle.
 */
export type PageHandle = { width: PageWidth | ((params: Params) => PageWidth); title?: string };

const isPage = (handle: unknown): handle is PageHandle => typeof handle === "object" && handle !== null && "width" in handle;

/** The deepest page route of the matches, if a route names a page. */
const pageOf = (matches: readonly Pick<UIMatch, "handle" | "params">[]) =>
  matches.findLast((match): match is { handle: PageHandle; params: Params } => isPage(match.handle));

/** The width that the deepest page route of the matches names; "full" when no route names one. */
export function widthOf(matches: readonly Pick<UIMatch, "handle" | "params">[]): PageWidth {
  const page = pageOf(matches);
  if (!page) return "full";
  const { width } = page.handle;
  return typeof width === "function" ? width(page.params) : width;
}

/** The fixed title that the deepest page route of the matches names, if it names one. */
export const titleOf = (matches: readonly Pick<UIMatch, "handle" | "params">[]): string | undefined => pageOf(matches)?.handle.title;

/** The width of the open page. */
export const usePageWidth = () => widthOf(useMatches());
