import "fake-indexeddb/auto";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, expect, onTestFinished, test, vi } from "vitest";
import { RELOAD_WAIT_MS } from "../components/PageError.tsx";
import { flushAutosave } from "../state/character.ts";
import { reloadForNewBuild } from "../state/new-build.ts";
import { routes } from "./routes.tsx";

vi.mock("../state/new-build.ts", () => ({ reloadForNewBuild: vi.fn() }));
vi.mock("../state/character.ts", async (original) => ({ ...(await original<typeof import("../state/character.ts")>()), flushAutosave: vi.fn(async () => {}) }));
// The file of the first Compendium page is not on the server: its import fails.
vi.mock("../compendium/CompendiumHome.tsx", () => ({
  get CompendiumHome(): never {
    throw new TypeError("error loading dynamically imported module");
  },
}));
// The Preferences page throws while it renders.
vi.mock("../components/Preferences.tsx", () => ({
  Preferences: (): never => {
    throw new Error("render failed");
  },
}));

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.mocked(reloadForNewBuild).mockReset();
  vi.mocked(flushAutosave).mockClear();
});

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  return router;
}

const TITLE = { level: 1, name: "Page failed to load" } as const;
const tab = (path: string) => screen.getByRole("navigation", { name: "Main" }).querySelector<HTMLElement>(`a[href="${path}"]`)!;

test("a page that fails with a newer build on the server shows nothing while the tab reloads", async () => {
  vi.mocked(reloadForNewBuild).mockResolvedValue(true);
  const router = renderAt("/compendium");
  // The shell stays, and the address is the address of the failed page, so the reload opens that page.
  expect(await screen.findByRole("navigation", { name: "Main" })).toBeTruthy();
  await vi.waitFor(() => expect(reloadForNewBuild).toHaveBeenCalledTimes(1));
  expect(router.state.location.pathname).toBe("/compendium");
  expect(screen.getByRole("main").textContent).toBe("");
  // A pending save of the character is saved first, so that the browser does not ask before the reload.
  expect(vi.mocked(flushAutosave).mock.invocationCallOrder[0]!).toBeLessThan(vi.mocked(reloadForNewBuild).mock.invocationCallOrder[0]!);
});

test("when the user stops the reload, the title and the button show", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.mocked(flushAutosave).mockRejectedValueOnce(new Error("the save failed"));
  vi.mocked(reloadForNewBuild).mockResolvedValue(true);
  renderAt("/compendium");
  await vi.waitFor(() => expect(reloadForNewBuild).toHaveBeenCalledTimes(1));
  expect(screen.queryByRole("heading", TITLE)).toBeNull();
  await act(() => vi.advanceTimersByTimeAsync(RELOAD_WAIT_MS));
  expect(screen.getByRole("heading", TITLE)).toBeTruthy();
  expect(screen.getByRole("button", { name: "Reload this page" })).toBeTruthy();
});

test("a page that fails with no newer build shows the title and the button, in the shell", async () => {
  vi.mocked(reloadForNewBuild).mockResolvedValue(false);
  const router = renderAt("/compendium");
  expect(await screen.findByRole("heading", TITLE)).toBeTruthy();
  expect(screen.getByRole("button", { name: "Reload this page" })).toBeTruthy();
  expect(router.state.location.pathname).toBe("/compendium");
  // The title is the tab title too (ORC-512).
  await vi.waitFor(() => expect(document.title).toBe("Page failed to load - Alchemy 5e"));

  // The other pages still open, and a page that fails later has a check of its own.
  fireEvent.click(tab("/characters"));
  expect(await screen.findByRole("heading", { level: 1, name: "Characters" })).toBeTruthy();
  expect(screen.queryByRole("heading", TITLE)).toBeNull();
  fireEvent.click(tab("/compendium"));
  expect(await screen.findByRole("heading", TITLE)).toBeTruthy();
  expect(reloadForNewBuild).toHaveBeenCalledTimes(2);
});

test("a page that throws while it renders shows the title and the button", async () => {
  vi.mocked(reloadForNewBuild).mockResolvedValue(false);
  // React throws the error of a render again on the window, and jsdom prints it unless a listener takes it.
  const taken = (event: ErrorEvent) => event.preventDefault();
  window.addEventListener("error", taken);
  onTestFinished(() => window.removeEventListener("error", taken));
  renderAt("/preferences");
  expect(await screen.findByRole("heading", TITLE)).toBeTruthy();
  expect(screen.getByRole("button", { name: "Reload this page" })).toBeTruthy();
  expect(reloadForNewBuild).toHaveBeenCalledTimes(1);
});
