// The scroll cue (ORC-512, docs/design/theme.md "Scroll cue"): a list that has more content past an edge has a shade at
// that edge. The first use is the body of the ListModal. The inline axis and `scrollEdges` stay for a later use: the step
// rail of the builder scrolls on the inline axis.
import { type RefObject, useLayoutEffect } from "react";

/** The axis on which an element scrolls: "block" is top to bottom, "inline" is left to right. */
export type ScrollFadeAxis = "block" | "inline";

/** The edges of `element` with more content past them on `axis`. A part of a pixel is not more content. */
export function scrollEdges(element: HTMLElement, axis: ScrollFadeAxis): { start: boolean; end: boolean } {
  const at = axis === "block" ? element.scrollTop : Math.abs(element.scrollLeft);
  const size = axis === "block" ? element.clientHeight : element.clientWidth;
  const full = axis === "block" ? element.scrollHeight : element.scrollWidth;
  return { start: at > 1, end: at + size < full - 1 };
}

/**
 * Keeps `data-fade-start` and `data-fade-end` on the element of `scroller` while it has more content past its start
 * or its end edge on `axis`. Give the element the class `ui-scroll-fade` (and `data-axis="inline"` for the inline
 * axis): the CSS then gives each such edge a shade that fades out over about 12px. The attributes follow the scroll, a
 * change of the size of the element (a ResizeObserver) and a change of its content (a MutationObserver). Without the
 * observers (as in jsdom) they follow the scroll only. The hook reads the ref one time after the first render, so the
 * element must be there for the life of the component: a ref whose element changes later is not followed.
 */
export function useScrollFade(scroller: RefObject<HTMLElement | null>, axis: ScrollFadeAxis = "block"): void {
  useLayoutEffect(() => {
    const element = scroller.current;
    if (!element) return;
    const update = () => {
      const { start, end } = scrollEdges(element, axis);
      element.toggleAttribute("data-fade-start", start);
      element.toggleAttribute("data-fade-end", end);
    };
    update();
    element.addEventListener("scroll", update, { passive: true });
    const resize = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(update);
    resize?.observe(element);
    const mutation = typeof MutationObserver === "undefined" ? undefined : new MutationObserver(update);
    mutation?.observe(element, { childList: true, subtree: true });
    return () => {
      element.removeEventListener("scroll", update);
      resize?.disconnect();
      mutation?.disconnect();
    };
  }, [scroller, axis]);
}
