import "fake-indexeddb/auto";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeAll, expect, test, vi } from "vitest";
import { engine2014, loadEngine2014 } from "../engine/engine-2014.ts";
import { addCharacter, flushAutosave, useCharacter } from "../state/character.ts";
import { useHomebrew } from "../state/homebrew.ts";
import { routes } from "./routes.tsx";

// The title of the browser tab of each page (theme.md "The title of the browser tab", ORC-512).

beforeAll(() => loadEngine2014());

afterEach(async () => {
  cleanup();
  vi.restoreAllMocks();
  await flushAutosave();
  useCharacter.setState({ id: null, entity: null, play: null, dirty: false });
  document.title = "";
});

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  return router;
}

/**
 * Opens the path, and returns the tab title once the page shows its h1. The rule: the tab title is the text of the h1,
 * then the name of the app.
 */
async function titleAt(path: string) {
  cleanup();
  renderAt(path);
  const h1 = await screen.findByRole("heading", { level: 1 }, { timeout: 5000 });
  await vi.waitFor(() => expect(document.title).toBe(`${h1.textContent} - Alchemy 5e`));
  return document.title;
}

const named = (name: string) => {
  const { emptyCharacter, setValue } = engine2014();
  return addCharacter({ entity: setValue(emptyCharacter(), "name", name) });
};

test("Home has the name of the app, and a page with a fixed h1 has it before the name of the app", async () => {
  // Home has no page title: its h1 is the wordmark of the app.
  renderAt("/");
  await screen.findByRole("heading", { level: 1 });
  expect(document.title).toBe("Alchemy 5e");
  expect(await titleAt("/characters")).toBe("Characters - Alchemy 5e");
  expect(await titleAt("/import")).toBe("Import - Alchemy 5e");
  expect(await titleAt("/import/dmv")).toBe("Moving from Dungeon Master's Vault - Alchemy 5e");
  expect(await titleAt("/content")).toBe("My Content - Alchemy 5e");
  expect(await titleAt("/preferences")).toBe("Preferences - Alchemy 5e");
  expect(await titleAt("/compendium")).toBe("Compendium - Alchemy 5e");
  expect(await titleAt("/dev/ui")).toBe("UI gallery - Alchemy 5e");
});

test("a page of one thing names it: a Compendium list, an entry, a pack and its review", async () => {
  await useHomebrew.getState().saveItem("Tome of Tricks", "~:orcpub.dnd.e5/feats", { "~:key": "~:bookish", "~:name": "Bookish", "~:option-pack": "x" });
  expect(await titleAt("/compendium/spells")).toBe("Spells - Alchemy 5e");
  expect(await titleAt("/compendium/spells/srd/fireball")).toBe("Fireball - Alchemy 5e");
  expect(await titleAt("/compendium/feats/pack/Tome%20of%20Tricks/bookish")).toBe("Bookish - Alchemy 5e");
  expect(await titleAt("/content/pack/Tome%20of%20Tricks")).toBe("Tome of Tricks - Alchemy 5e");
  expect(await titleAt("/content/review-interactivity/Tome%20of%20Tricks")).toBe("Review interactivity: Tome of Tricks - Alchemy 5e");
  // The old path of the review page goes to the new one (ORC-547).
  expect(await titleAt("/content/review-uses/Tome%20of%20Tricks")).toBe("Review interactivity: Tome of Tricks - Alchemy 5e");
  expect(await titleAt("/content/review-abilities")).toBe("Review abilities: Magic items - Alchemy 5e");
  // A homebrew form has its h1.
  expect(await titleAt("/content/new/race")).toBe("New race - Alchemy 5e");
  expect(await titleAt("/content/edit/feat/Tome%20of%20Tricks/bookish")).toBe("Edit feat: Bookish - Alchemy 5e");
  const fireball = { "~:key": "~:fireball", "~:name": "Fireball", "~:level": 3, "~:option-pack": "x" };
  await useHomebrew.getState().saveItem("Tome of Tricks", "~:orcpub.dnd.e5/spells", fireball);
  expect(await titleAt("/content/edit/spell/Tome%20of%20Tricks/fireball")).toBe("Edit spell: Fireball - Alchemy 5e");
  await useHomebrew.getState().remove("Tome of Tricks");
});

test("a not found page has the heading of its frame", async () => {
  expect(await titleAt("/no-such-page")).toBe("Page not found - Alchemy 5e");
  expect(await titleAt("/dev/2024")).toBe("Page not found - Alchemy 5e");
  expect(await titleAt("/sheet/no-such-id")).toBe("Character not found - Alchemy 5e");
  expect(await titleAt("/compendium/spells/srd/no-such-spell")).toBe("This entry is not in the Compendium - Alchemy 5e");
  expect(await titleAt("/content/pack/No%20such%20pack")).toBe("There is no pack No such pack - Alchemy 5e");
  expect(await titleAt("/content/new/potion")).toBe("There is no form for this content type - Alchemy 5e");
});

test("the sheet and the builder have the name of the character, and a character with no name has the name the list shows", async () => {
  const mira = await named("Mira Vale");
  renderAt(`/sheet/${mira}`);
  await screen.findByRole("link", { name: "Edit" });
  expect(document.title).toBe("Mira Vale - Alchemy 5e");
  fireEvent.click(screen.getByRole("link", { name: "Edit" }));
  await screen.findByRole("link", { name: "Done" });
  expect(document.title).toBe("Mira Vale - Alchemy 5e");
  fireEvent.click(screen.getByRole("link", { name: "Back to List" }));
  await screen.findByRole("heading", { level: 1, name: "Characters" });
  expect(document.title).toBe("Characters - Alchemy 5e");

  cleanup();
  const unnamed = await addCharacter({ entity: engine2014().emptyCharacter() });
  renderAt(`/sheet/${unnamed}`);
  await screen.findByRole("link", { name: "Edit" });
  expect(document.title).toBe("Unnamed character - Alchemy 5e");
});

test("while the next page opens its character, the tab has the name of the app, not the title of the page before", async () => {
  const mira = await named("Mira Vale");
  const odo = await named("Odo Brand");
  const router = renderAt(`/sheet/${mira}`);
  await screen.findByRole("link", { name: "Edit" });
  expect(document.title).toBe("Mira Vale - Alchemy 5e");

  // The writes in between show only with a spy on the setter.
  const set = vi.spyOn(Document.prototype, "title", "set");
  await act(() => router.navigate(`/sheet/${odo}`));
  await vi.waitFor(() => expect(document.title).toBe("Odo Brand - Alchemy 5e"));
  expect(set.mock.calls.map(([title]) => title)).not.toContain("Mira Vale - Alchemy 5e");
});

test("from a character that is not found to another character, the tab never says that the second is not found", async () => {
  const odo = await named("Odo Brand");
  const router = renderAt("/sheet/no-such-id");
  await screen.findByRole("heading", { level: 1, name: "Character not found" }, { timeout: 5000 });
  expect(document.title).toBe("Character not found - Alchemy 5e");

  const set = vi.spyOn(Document.prototype, "title", "set");
  await act(() => router.navigate(`/sheet/${odo}`));
  // At the new address, the Not found frame does not show.
  expect(screen.queryByRole("heading", { level: 1, name: "Character not found" })).toBeNull();
  await vi.waitFor(() => expect(document.title).toBe("Odo Brand - Alchemy 5e"));
  expect(set.mock.calls.map(([title]) => title)).not.toContain("Character not found - Alchemy 5e");
});
