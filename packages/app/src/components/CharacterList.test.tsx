import "fake-indexeddb/auto";
import { answerConfirmDialog } from "@orc-alchemy/ui/testing";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeAll, expect, test, vi } from "vitest";
import { engine2014, loadEngine2014 } from "../engine/engine-2014.ts";
import { sheetOf } from "../engine/sheet.ts";
import type { SheetStyle } from "../engine/sheet-style.ts";
import { strictCharacter } from "../engine/test-characters.ts";
import { TAPE_KEY } from "../state/notebook-preferences.ts";
import { getCharacter, listSummaries, saveCharacter, useStorage } from "../storage/characters.ts";
import { CharacterList } from "./CharacterList.tsx";
import { summaryStyle } from "./character-hooks.ts";

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
});

beforeAll(() => loadEngine2014());

function store(
  id: string,
  fixture: string,
  { portrait = null, fingerprint = "", name, style }: { portrait?: string | null; fingerprint?: string; name?: string | null; style?: SheetStyle } = {},
) {
  const sheet = sheetOf(strictCharacter(fixture));
  const { emptyCharacter, NEW_PLAY } = engine2014();
  sheet.portrait = portrait;
  if (style) sheet.style = style;
  if (name !== undefined) sheet.name = name;
  return saveCharacter(
    {
      format: "dmv-character",
      version: 3,
      rules: "2014",
      id,
      name: sheet.name,
      updatedAt: "2026-10-03T00:00:00.000Z",
      legacyId: null,
      entity: emptyCharacter(),
      play: NEW_PLAY,
    },
    sheet,
    fingerprint,
  );
}

test("the list follows the summaries index, and delete asks first", async () => {
  render(
    <MemoryRouter>
      <CharacterList />
    </MemoryRouter>,
  );
  expect(await screen.findByText("No characters yet. Make a new character, or import a character file.")).toBeTruthy();

  await act(() => store("a", "fighter-3-wizard-2"));
  await act(() => store("b", "wizard-5", { portrait: "https://example.com/fimble.png" }));
  const corvin = await screen.findByRole("listitem", { name: "Corvin Half-Elven" });
  expect(within(corvin).getByRole("link", { name: "Corvin Half-Elven" }).getAttribute("href")).toBe("/sheet/a");
  expect(within(corvin).getByText("Half-Elf · Fighter 3 / Wizard 2")).toBeTruthy();
  expect(corvin.querySelector("img")).toBeNull();
  expect(screen.getByRole("listitem", { name: "Fimble Nackle" }).querySelector("img")?.getAttribute("src")).toBe("https://example.com/fimble.png");
  expect(screen.getAllByRole("listitem").map((item) => item.getAttribute("aria-label"))).toEqual(["Corvin Half-Elven", "Fimble Nackle"]);

  fireEvent.click(within(corvin).getByRole("button", { name: "Delete Corvin Half-Elven" }));
  expect(await answerConfirmDialog("Cancel")).toBe("Delete Corvin Half-Elven? This cannot be undone.");
  expect(await getCharacter("a")).toBeDefined();

  fireEvent.click(within(corvin).getByRole("button", { name: "Delete Corvin Half-Elven" }));
  await answerConfirmDialog("Delete");
  await vi.waitFor(() => expect(screen.queryByRole("listitem", { name: "Corvin Half-Elven" })).toBeNull());
  expect(await getCharacter("a")).toBeUndefined();
  expect((await listSummaries()).map((s) => s.id)).toEqual(["b"]);
  expect(screen.getByRole("listitem", { name: "Fimble Nackle" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Export Fimble Nackle" })).toBeTruthy();
  // Focus stays in the list rather than falling to the page.
  expect(document.activeElement).toBe(screen.getByRole("list", { name: "Characters" }).parentElement);
});

test("a failed read says so, without reporting a failed save, and Try again re-reads", async () => {
  await store("e", "barbarian-5");
  vi.spyOn(IDBObjectStore.prototype, "getAll").mockImplementationOnce(() => {
    throw new DOMException("Read failed", "UnknownError");
  });
  render(
    <MemoryRouter>
      <CharacterList />
    </MemoryRouter>,
  );
  expect((await screen.findByRole("alert")).textContent).toBe("The characters could not be read from this browser");
  expect(useStorage.getState().failed).toBe(false);

  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByRole("listitem", { name: "Korga Stormhide" })).toBeTruthy();
  expect(screen.queryByRole("alert")).toBeNull();
});

test("a summary built with other homebrew is rebuilt with the loaded homebrew", async () => {
  // Built with a pack since removed: the stored summary is Brannor's, but the record's entity is a new character.
  // Not Korga, whom the test before leaves stored.
  await store("f", "fighter-1", { fingerprint: "stale" });
  render(
    <MemoryRouter>
      <CharacterList />
    </MemoryRouter>,
  );
  expect(await screen.findByRole("listitem", { name: "Brannor Ironfist" })).toBeTruthy();
  expect(await screen.findByRole("listitem", { name: "Unnamed character" }, { timeout: 10000 })).toBeTruthy();
  expect((await listSummaries()).find((s) => s.id === "f")).toMatchObject({ name: null, fingerprint: "" });
}, 20000);

test("a character with no name has its place by the name that its row shows", async () => {
  await store("g", "wizard-1");
  await store("h", "fighter-20", { name: null });
  await store("i", "wizard-11");
  render(
    <MemoryRouter>
      <CharacterList />
    </MemoryRouter>,
  );
  await screen.findByRole("listitem", { name: "Ilyana Starweave" });
  const names = screen.getAllByRole("listitem").map((item) => item.getAttribute("aria-label") ?? "");
  expect(names).toContain("Unnamed character");
  expect(names.at(-1)).toBe("Zariel Ashenwright");
  expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
});

const stickerOf = (row: HTMLElement) => row.querySelector<SVGElement>("[data-sticker]")?.dataset.sticker;

test("a row has the tape of its character, and the photo when its image link loads, else the sticker (ORC-652)", async () => {
  await store("j", "fighter-5", { name: "Row with a photo", portrait: "https://example.com/durga.png" });
  await store("k", "wizard-5", { name: "Row with a dead link", portrait: "https://example.com/gone.png" });
  await store("l", "barbarian-5", { name: "Row with no link" });
  // The tape of the sheet is off, and the rows keep theirs.
  localStorage.setItem(TAPE_KEY, "off");
  render(
    <MemoryRouter>
      <CharacterList />
    </MemoryRouter>,
  );
  const [photo, gone, none] = await Promise.all(
    ["Row with a photo", "Row with a dead link", "Row with no link"].map((name) => screen.findByRole("listitem", { name })),
  );
  for (const row of [photo, gone, none]) expect(row.querySelector(".ui-tape-side")).not.toBeNull();
  expect(new Set([photo, gone, none].map((row) => row.style.getPropertyValue("--tape-side"))).size).toBe(3);

  // Nothing shows while an image loads.
  expect([photo, gone, none].map(stickerOf)).toEqual([undefined, undefined, "anger"]);
  fireEvent.load(photo.querySelector("img")!);
  fireEvent.error(gone.querySelector("img")!);
  expect(photo.querySelector("figure")!.hidden).toBe(false);
  expect(photo.querySelector("figcaption")).toBeNull();
  expect(gone.querySelector("img")).toBeNull();
  expect([photo, gone, none].map(stickerOf)).toEqual([undefined, "book", "anger"]);
});

test("the summary has the style that the player picked, and a summary from before the change gives the default of the first class (ORC-652)", async () => {
  await store("m", "fighter-3-wizard-2", { style: { pattern: "leaves", color: "pink", icon: "paw" } });
  const summary = (await listSummaries()).find(({ id }) => id === "m")!;
  expect(summaryStyle(summary)).toEqual({ pattern: "leaves", color: "pink", icon: "paw" });
  const { style: _, ...before } = summary;
  expect(summaryStyle(before)).toEqual({ pattern: "stripes", color: "gray", icon: "helmet" });
  expect(summaryStyle({ ...before, classes: [] }).icon).toBe("potion");
});
