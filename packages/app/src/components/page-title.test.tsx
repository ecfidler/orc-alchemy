import { act, cleanup, render } from "@testing-library/react";
import { type ReactNode, useState } from "react";
import { createMemoryRouter, Outlet, RouterProvider, useSearchParams } from "react-router";
import { afterEach, expect, test } from "vitest";
import { usePageTitle, useTabTitle } from "./page-title.ts";
import type { PageHandle } from "./page-width.ts";

afterEach(() => {
  cleanup();
  document.title = "";
});

function Shell() {
  useTabTitle();
  return <Outlet />;
}

/** A page whose title comes from its data: undefined while it has no name yet. */
function Named({ name, children }: { name?: string; children?: ReactNode }) {
  usePageTitle(name);
  return children;
}

/** A page that gives the search `name` as its title, as a sheet that names the character of its search. */
function FromSearch() {
  const [params] = useSearchParams();
  usePageTitle(params.get("name") ?? undefined);
  return null;
}

const handle = (title?: string): PageHandle => ({ width: "text", title });

function renderAt(path: string, nested: ReactNode = null) {
  const router = createMemoryRouter(
    [
      {
        element: <Shell />,
        children: [
          { path: "/", handle: handle(), element: null },
          { path: "/list", handle: handle("List"), element: null },
          { path: "/titled", handle: handle("List"), element: <Named name="Thing" /> },
          { path: "/one/:id", handle: handle(), element: <Named name="Same" /> },
          { path: "/fireball", handle: handle(), element: <Named name="Fireball" /> },
          { path: "/loading", handle: handle(), element: <Named /> },
          { path: "/empty", handle: handle("List"), element: <Named name="" /> },
          { path: "/search", handle: handle(), element: <FromSearch /> },
          { path: "/nested", handle: handle(), element: nested },
        ],
      },
    ],
    { initialEntries: [path] },
  );
  render(<RouterProvider router={router} />);
  return { router };
}

test("a route title, a page title from data, and no title", () => {
  renderAt("/list");
  expect(document.title).toBe("List - Alchemy 5e");
  cleanup();
  renderAt("/fireball");
  expect(document.title).toBe("Fireball - Alchemy 5e");
  cleanup();
  renderAt("/");
  expect(document.title).toBe("Alchemy 5e");
  cleanup();
  // The title from the data of the page wins over the title of its route.
  renderAt("/titled");
  expect(document.title).toBe("Thing - Alchemy 5e");
  cleanup();
  // An empty page title gives the name of the app alone.
  renderAt("/empty");
  expect(document.title).toBe("Alchemy 5e");
});

test("the title of the page before does not stay while the next page has no name", async () => {
  const { router } = renderAt("/fireball");
  expect(document.title).toBe("Fireball - Alchemy 5e");
  await act(() => router.navigate("/loading"));
  expect(document.title).toBe("Alchemy 5e");
  await act(() => router.navigate("/list"));
  expect(document.title).toBe("List - Alchemy 5e");
});

test("a page that stays at a new address with the same text gives its title again", async () => {
  const { router } = renderAt("/one/1");
  expect(document.title).toBe("Same - Alchemy 5e");
  await act(() => router.navigate("/one/2"));
  expect(document.title).toBe("Same - Alchemy 5e");
});

/** A page that the test changes: its text, and the page in it. */
let change: (to: { outer?: string; inner?: string; nested: boolean }) => void = () => {};
function Changing() {
  const [state, setState] = useState<{ outer?: string; inner?: string; nested: boolean }>({ outer: "Fireball", nested: false });
  change = setState;
  return <Named name={state.outer}>{state.nested && <Named name={state.inner} />}</Named>;
}

test("a page that takes its text away at the same address gives the title of the route again", () => {
  renderAt("/nested", <Changing />);
  expect(document.title).toBe("Fireball - Alchemy 5e");
  act(() => change({ nested: false }));
  expect(document.title).toBe("Alchemy 5e");
});

test("the inner page wins over the page that it is in, also when it mounts later", () => {
  renderAt("/nested", <Changing />);
  act(() => change({ outer: "Outer", inner: "Inner", nested: true }));
  expect(document.title).toBe("Inner - Alchemy 5e");
  // The outer page changes its text: the inner page still wins.
  act(() => change({ outer: "Outer again", inner: "Inner", nested: true }));
  expect(document.title).toBe("Inner - Alchemy 5e");
  // The inner page has no text yet, then unmounts: the outer page has the title.
  act(() => change({ outer: "Outer again", nested: true }));
  expect(document.title).toBe("Outer again - Alchemy 5e");
  act(() => change({ outer: "Outer again", inner: "Inner", nested: true }));
  act(() => change({ outer: "Outer again", nested: false }));
  expect(document.title).toBe("Outer again - Alchemy 5e");
  cleanup();
  // Mounted together, the inner page wins too.
  renderAt(
    "/nested",
    <Named name="Outer">
      <Named name="Inner" />
    </Named>,
  );
  expect(document.title).toBe("Inner - Alchemy 5e");
});

test("a new search is a new address: the title of the search before does not stay", async () => {
  const { router } = renderAt("/search?name=Mira");
  expect(document.title).toBe("Mira - Alchemy 5e");
  await act(() => router.navigate("/search"));
  expect(document.title).toBe("Alchemy 5e");
  await act(() => router.navigate("/search?name=Odo"));
  expect(document.title).toBe("Odo - Alchemy 5e");
  // Back gives the title of that address again.
  await act(() => router.navigate(-1));
  expect(document.title).toBe("Alchemy 5e");
  await act(() => router.navigate(-1));
  expect(document.title).toBe("Mira - Alchemy 5e");
});
