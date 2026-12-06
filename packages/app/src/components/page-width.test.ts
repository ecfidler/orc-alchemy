import type { RouteObject } from "react-router";
import { expect, test } from "vitest";
import { routes } from "../routes/routes.tsx";
import { widthOf } from "./page-width.ts";

test("the deepest route that names a width gives the width of the page; a function reads the address", () => {
  const spells = { handle: { width: ({ type }: { type?: string }) => (type === "spells" ? "full" : "standard") } };
  expect(
    widthOf([
      { handle: undefined, params: {} },
      { handle: { width: "text" }, params: {} },
    ]),
  ).toBe("text");
  expect(
    widthOf([
      { handle: { width: "text" }, params: {} },
      { ...spells, params: { type: "spells" } },
    ]),
  ).toBe("full");
  expect(
    widthOf([
      { handle: undefined, params: {} },
      { ...spells, params: { type: "races" } },
    ]),
  ).toBe("standard");
  expect(widthOf([{ handle: undefined, params: {} }])).toBe("full");
});

/** The routes that show a page: the routes with no children. */
const pages = (list: readonly RouteObject[]): RouteObject[] => list.flatMap((route) => (route.children ? pages(route.children) : [route]));

test("each page route names its width (ORC-428)", () => {
  const unnamed = pages(routes).filter((route) => !(route.handle && "width" in route.handle));
  expect(unnamed.map((route) => route.path ?? "(index)")).toEqual([]);
});
