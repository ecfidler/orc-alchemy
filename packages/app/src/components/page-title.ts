import { useEffect, useState } from "react";
import { useLocation, useMatches } from "react-router";
import { create } from "zustand";
import { titleOf } from "./page-width.ts";

/** The name of the app: the tab title of Home, and the last part of each other tab title. */
const APP_NAME = "Alchemy 5e";

/**
 * The title of the browser tab for the title of a page (theme.md "The title of the browser tab", ORC-512): the page,
 * then the app. No page title, or an empty one, gives the name of the app alone.
 */
const tabTitle = (page: string | undefined): string => (page ? `${page} - ${APP_NAME}` : APP_NAME);

/** A page title that a page gives: its text, the location (key) it belongs to, and the order of the page's mount. */
type Given = { order: number; at: string; text: string };

/** The page titles that the mounted pages give, by the order of their mount. */
const useGiven = create<{ given: ReadonlyMap<number, Given> }>(() => ({ given: new Map() }));

const give = (order: number, given: Given | undefined) =>
  useGiven.setState((state) => {
    const next = new Map(state.given);
    if (given) next.set(order, given);
    else next.delete(order);
    return { given: next };
  });

/** The order of the last page that mounted. A page renders before the pages in it, so an inner page has a larger order. */
let lastOrder = 0;

/** The page title of the location: the text that the innermost page gives for this location, if a page gives one. */
function pageTitleAt(given: ReadonlyMap<number, Given>, at: string): string | undefined {
  let found: Given | undefined;
  for (const page of given.values()) if (page.at === at && (!found || page.order > found.order)) found = page;
  return found?.text;
}

/**
 * The one writer of the tab title, in the shell: the page title that a page gives (usePageTitle), else the fixed title
 * of the page route (PageHandle `title`), else the name of the app alone.
 *
 * The title of the page before never stays on the next page. Each location has its own key (a new path, a new search,
 * Back and Forward), and the shell reads only the texts that a page gave for the key of the current location. A text
 * of the location before thus never matches, in each order of the effects of the shell and the pages.
 */
export function useTabTitle() {
  const { key } = useLocation();
  const route = titleOf(useMatches());
  const page = useGiven((state) => pageTitleAt(state.given, key));
  useEffect(() => {
    document.title = tabTitle(page ?? route);
  }, [page, route]);
}

/**
 * Gives the title of the page to the tab title, for a page whose title comes from its data: the name of a character, of
 * an entry, of a pack. Give the text of the page title (h1), and only when it is the text for the current address.
 * Undefined, while the page has no name yet, gives no text: the tab has the title of the route. The text goes away when
 * the page unmounts or gives undefined. When a page and a page in it both give a text, the inner page wins (it mounts
 * later); of two pages side by side, the page that mounted last wins.
 */
export function usePageTitle(text: string | undefined) {
  const { key } = useLocation();
  const [order] = useState(() => ++lastOrder);
  useEffect(() => {
    if (text === undefined) return;
    give(order, { order, at: key, text });
    return () => give(order, undefined);
  }, [order, key, text]);
}
