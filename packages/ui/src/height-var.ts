// A CSS variable with the height of an element (ORC-481): a part that sticks below a stuck row reads it as its `top`.
import { type RefObject, useLayoutEffect } from "react";

/**
 * Sets the CSS variable `name` on `holder` to the height of `measured` in px, and keeps it current with a
 * ResizeObserver. Without a ResizeObserver (as in jsdom) the variable gets the first height only.
 */
export function useHeightVar(measured: RefObject<HTMLElement | null>, holder: RefObject<HTMLElement | null>, name: `--${string}`): void {
  useLayoutEffect(() => {
    const element = measured.current;
    const target = holder.current;
    if (!element || !target) return;
    const set = () => target.style.setProperty(name, `${element.offsetHeight}px`);
    set();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(set);
    observer.observe(element);
    return () => observer.disconnect();
  }, [measured, holder, name]);
}
