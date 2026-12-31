// When the tab of a form is open (ORC-662, docs/design/features-and-traits.md "The open tab" and docs/design/wild-shape.md
// "The tab of the form"). It opens when the form starts and after a click on the name of the token. It is never the stored
// tab, so the box Features & traits keeps the last other tab, and that one opens when the form ends.
import { useLayoutEffect, useState } from "react";

/** The attribute of the box Features & traits with its tabs. */
export const FEATURES_BOX = "data-features-box";

/** The open tab in the tab row of the box Features & traits, or null when the box does not show. */
export const openTabElement = () => document.querySelector<HTMLElement>(`[${FEATURES_BOX}] [role="tab"][aria-selected="true"]`);

export interface FormTabState {
  /** True while the tab of the form is the open one. It says nothing for a character with no form. */
  open: boolean;
  setOpen: (open: boolean) => void;
  /** Opens the tab, scrolls to it and gives it the focus. */
  show: () => void;
  /** The open flag tab on a phone. */
  flag: string;
  setFlag: (flag: string) => void;
}

/** The flag tabs of the sheet on a phone that this file opens: the first one, and the one with the box Features & traits. */
export const STATS_FLAG = "stats";
export const FEATURES_FLAG = "features";

/** The state of the tab for the character `id`. `starts` counts the Transforms of the page: a new one opens the tab. */
export function useFormTab(id: string | undefined, starts = 0): FormTabState {
  const [state, setState] = useState({ id, starts, open: false, flag: STATS_FLAG });
  const [shows, setShows] = useState(0);
  if (state.id !== id) setState({ id, starts, open: false, flag: STATS_FLAG });
  else if (state.starts !== starts) setState({ id, starts, open: true, flag: FEATURES_FLAG });
  useLayoutEffect(() => {
    if (shows === 0) return;
    const tab = openTabElement();
    const box = tab?.closest(`[${FEATURES_BOX}]`);
    // The tab can be open already, with its list scrolled.
    box?.querySelector('[role="tabpanel"]')?.scrollTo?.(0, 0);
    // jsdom has no scrollIntoView and no scrollTo.
    box?.scrollIntoView?.({ block: "start" });
    tab?.focus({ preventScroll: true });
  }, [shows]);
  return {
    open: state.open,
    setOpen: (open) => setState((last) => ({ ...last, open })),
    show: () => {
      setState((last) => ({ ...last, open: true, flag: FEATURES_FLAG }));
      setShows((n) => n + 1);
    },
    flag: state.flag,
    setFlag: (flag) => setState((last) => ({ ...last, flag })),
  };
}
