import "fake-indexeddb/auto";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, expect, test, vi } from "vitest";
import { reloadForNewBuild } from "../state/new-build.ts";
import { routes } from "./routes.tsx";

vi.mock("../state/new-build.ts", () => ({ reloadForNewBuild: vi.fn() }));
// The file of the first Compendium page is not on the server: its import fails.
vi.mock("../compendium/CompendiumHome.tsx", () => ({
  get CompendiumHome(): never {
    throw new TypeError("error loading dynamically imported module");
  },
}));

afterEach(() => {
  cleanup();
  vi.mocked(reloadForNewBuild).mockReset();
});

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  return router;
}

const title = () => screen.queryByRole("heading", { level: 1, name: "This page failed to load" });

test("a page that fails with a newer build on the server shows nothing while the tab reloads", async () => {
  vi.mocked(reloadForNewBuild).mockResolvedValue(true);
  vi.spyOn(console, "error").mockImplementation(() => {});
  renderAt("/compendium");
  // The shell stays, and the address is the address of the failed page, so the reload opens that page.
  expect(await screen.findByRole("navigation", { name: "Main" })).toBeTruthy();
  await vi.waitFor(() => expect(reloadForNewBuild).toHaveBeenCalledTimes(1));
  expect(screen.getByRole("main").textContent).toBe("");
  expect(title()).toBeNull();
});

test("a page that fails with no newer build shows the title and the button, in the shell", async () => {
  vi.mocked(reloadForNewBuild).mockResolvedValue(false);
  vi.spyOn(console, "error").mockImplementation(() => {});
  const router = renderAt("/compendium");
  expect(await screen.findByRole("heading", { level: 1, name: "This page failed to load" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Reload this page" })).toBeTruthy();
  expect(router.state.location.pathname).toBe("/compendium");

  // The other pages still open, and a page that fails later has a check of its own.
  fireEvent.click(screen.getByRole("link", { name: /^Preferences/ }));
  expect(await screen.findByRole("heading", { level: 1, name: "Preferences" })).toBeTruthy();
  expect(title()).toBeNull();
  fireEvent.click(screen.getByRole("link", { name: "Compendium" }));
  expect(await screen.findByRole("heading", { level: 1, name: "This page failed to load" })).toBeTruthy();
  expect(reloadForNewBuild).toHaveBeenCalledTimes(2);
});
