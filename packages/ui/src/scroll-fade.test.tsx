import { cleanup, fireEvent, render } from "@testing-library/react";
import { useRef } from "react";
import { afterEach, expect, test } from "vitest";
import { type ScrollFadeAxis, scrollEdges, useScrollFade } from "./scroll-fade.ts";

afterEach(cleanup);

/** Gives `element` a fixed size of 100px and content of 300px on both axes (jsdom lays out nothing). */
function sized(element: HTMLElement) {
  for (const [name, value] of [
    ["clientHeight", 100],
    ["scrollHeight", 300],
    ["clientWidth", 100],
    ["scrollWidth", 300],
  ] as const)
    Object.defineProperty(element, name, { configurable: true, value });
  return element;
}

function List({ axis }: { axis?: ScrollFadeAxis }) {
  const ref = useRef<HTMLDivElement>(null);
  useScrollFade(ref, axis);
  return <div ref={ref} data-testid="list" className="ui-scroll-fade" />;
}

test("scrollEdges gives the edges with more content past them, on each axis", () => {
  const element = sized(document.createElement("div"));
  expect(scrollEdges(element, "block")).toEqual({ start: false, end: true });
  element.scrollTop = 120;
  expect(scrollEdges(element, "block")).toEqual({ start: true, end: true });
  element.scrollTop = 200;
  expect(scrollEdges(element, "block")).toEqual({ start: true, end: false });
  // A part of a pixel is not more content.
  element.scrollTop = 199.5;
  expect(scrollEdges(element, "block")).toEqual({ start: true, end: false });
  element.scrollLeft = 200;
  expect(scrollEdges(element, "inline")).toEqual({ start: true, end: false });
});

test("useScrollFade marks the edge that fades, and follows the scroll", () => {
  // The first render has no size in jsdom, so nothing fades; a scroll reads the size again.
  const { getByTestId } = render(<List />);
  const list = sized(getByTestId("list"));
  expect(list.hasAttribute("data-fade-end")).toBe(false);
  fireEvent.scroll(list);
  expect([list.hasAttribute("data-fade-start"), list.hasAttribute("data-fade-end")]).toEqual([false, true]);
  list.scrollTop = 200;
  fireEvent.scroll(list);
  expect([list.hasAttribute("data-fade-start"), list.hasAttribute("data-fade-end")]).toEqual([true, false]);
});
