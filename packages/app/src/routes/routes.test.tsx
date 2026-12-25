import "fake-indexeddb/auto";
import { answerConfirmDialog } from "@orc-alchemy/ui/testing";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeAll, expect, test, vi } from "vitest";
import { pickIn, picksIn, section } from "../components/test-pick.ts";
import { optionsOf } from "../engine/character-2014.ts";
import { loadEngine } from "../engine/engine.ts";
import { engine2014 } from "../engine/engine-2014.ts";
import { sheetOf } from "../engine/sheet.ts";
import { buildCharacter } from "../engine/test-characters.ts";
import { addCharacter, flushAutosave, useCharacter } from "../state/character.ts";
import { useHomebrew } from "../state/homebrew.ts";
import { type CharacterRecord, getCharacter, getDraft, saveDraft, useStorage } from "../storage/characters.ts";
import { routes } from "./routes.tsx";

beforeAll(() => loadEngine());

afterEach(async () => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  await flushAutosave();
  useCharacter.setState({ id: null, entity: null, play: null, dirty: false });
  useStorage.setState({ inMemory: false, failed: false, outdated: false });
});

/** The race of the stored character. */
const savedRace = async (id: string) => sheetOf((await getCharacter(id)) as CharacterRecord).race;

function renderAt(path: string) {
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />);
}

test("the index route is Home, inside the shell", async () => {
  renderAt("/");
  expect(screen.getByRole("link", { name: "Alchemy 5e" }).getAttribute("href")).toBe("/");
  expect(screen.getByRole("heading", { level: 1, name: "Alchemy 5e" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "New character" })).toBeTruthy();
  expect(screen.getByRole("link", { name: "Import from Dungeon Master's Vault" }).getAttribute("href")).toBe("/import/dmv");
  expect(await screen.findByText("Characters you make or import show here.")).toBeTruthy();
});

test("the characters route shows the list, inside the shell", () => {
  renderAt("/characters");
  expect(screen.getByRole("heading", { name: "Characters" })).toBeTruthy();
  expect(screen.getByRole("link", { name: "Import" }).getAttribute("href")).toBe("/import");
  expect(screen.getByRole("link", { name: "Import homebrew and characters" }).getAttribute("href")).toBe("/import");
});

test("the flag tab of the page's section is current", async () => {
  // A tab with a short label for a phone holds the two labels, and the CSS shows one (ORC-413).
  const nameOf = (link: HTMLElement) => (link.querySelector(".ui-flag-tab-full") ?? link).textContent;
  const current = () =>
    within(screen.getByRole("navigation", { name: "Main" }))
      .getAllByRole("link")
      .filter((link) => link.getAttribute("aria-current") === "page")
      .map(nameOf);

  renderAt("/");
  expect(current()).toEqual([]);
  cleanup();
  renderAt("/characters");
  expect(
    within(screen.getByRole("navigation", { name: "Main" }))
      .getAllByRole("link")
      .map(nameOf),
  ).toEqual(["Characters", "Compendium", "Import", "My Content", "Preferences"]);
  expect(current()).toEqual(["Characters"]);
  cleanup();
  renderAt("/sheet/no-such-id");
  expect(current()).toEqual(["Characters"]);
  cleanup();
  for (const path of [
    "/compendium",
    "/compendium/spells",
    "/compendium/spells/srd/fireball",
    "/compendium/feats/pack/Reef/x",
    "/compendium/no-such-type/x/y",
  ]) {
    renderAt(path);
    // A Compendium page is a lazy route, so the shell shows once its chunk is there.
    await screen.findByRole("navigation", { name: "Main" });
    expect(current()).toEqual(["Compendium"]);
    cleanup();
  }
  renderAt("/import/dmv");
  expect(current()).toEqual(["Import"]);
  cleanup();
  renderAt("/content/new/spell");
  expect(current()).toEqual(["My Content"]);
  cleanup();
  renderAt("/preferences");
  expect(current()).toEqual(["Preferences"]);
  expect(screen.getByRole("heading", { level: 1, name: "Preferences" })).toBeTruthy();
});

test("the storage alerts are alert notes, and the outdated one reloads the page", () => {
  const reload = vi.fn();
  vi.spyOn(window, "location", "get").mockReturnValue({ ...window.location, reload });
  useStorage.setState({ outdated: true });
  renderAt("/");
  const alert = screen.getByRole("alert");
  expect(alert.textContent).toBe("Action neededAlchemy 5e was updated in another tab. Reload to keep saving. Reload this page");
  fireEvent.click(within(alert).getByRole("button", { name: "Reload this page" }));
  expect(reload).toHaveBeenCalled();
  cleanup();

  useStorage.setState({ outdated: false, inMemory: true, failed: true });
  renderAt("/");
  expect(screen.getByRole("alert").textContent).toMatch(/^Action neededThis browser is not letting Alchemy 5e save\./);
  cleanup();

  useStorage.setState({ inMemory: false });
  renderAt("/");
  expect(screen.getByRole("alert").textContent).toMatch(/^FailedSaving to this browser failed\./);
});

test("the import route shows the import steps", () => {
  renderAt("/import");
  expect(screen.getByRole("heading", { level: 1, name: "Import" })).toBeTruthy();
  expect(screen.getByLabelText("Load homebrew file")).toBeTruthy();
  expect(screen.getByLabelText("Import dmv-export.json")).toBeTruthy();
  expect(screen.getByLabelText("Import character file")).toBeTruthy();
});

test("the sheet route for an unknown character says so once the engine loads, and says how to bring the character here (ORC-490)", async () => {
  renderAt("/sheet/no-such-id");
  const title = await screen.findByRole("heading", { level: 1, name: "Character not found" });
  // The Back button is before the title.
  const back = screen.getByRole("link", { name: "Back to characters" });
  expect(back.getAttribute("href")).toBe("/characters");
  expect(back.compareDocumentPosition(title) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(screen.getByText(/^This browser does not have a character with this address\./)).toBeTruthy();
  expect(screen.getByRole("link", { name: "Import page" }).getAttribute("href")).toBe("/import");
});

test("a character that the browser cannot read shows the problem as the title, with the Back button (ORC-490)", async () => {
  vi.spyOn(IDBObjectStore.prototype, "get").mockImplementation(() => {
    throw new DOMException("Read failed", "UnknownError");
  });
  renderAt("/sheet/no-such-id");
  expect(await screen.findByRole("heading", { level: 1, name: "The character could not be read from this browser" })).toBeTruthy();
  expect(screen.getByRole("link", { name: "Back to characters" })).toBeTruthy();
  expect(screen.queryByRole("link", { name: "Import page" })).toBeNull();
});

test("the build route for an unknown character says so once the engine loads", async () => {
  renderAt("/build/no-such-id");
  expect(await screen.findByRole("heading", { name: "Character not found" })).toBeTruthy();
});

/** Opens a step of the builder with the step rail. */
const openStep = (name: string) =>
  fireEvent.click(within(screen.getByRole("navigation", { name: "Steps" })).getByRole("button", { name: new RegExp(`^${name}`) }));

test("New character opens the builder on Name with the focus in the field, with no class, and a pick updates the summary card", async () => {
  renderAt("/");
  fireEvent.click(screen.getByRole("button", { name: "New character" }));
  const summary = await screen.findByRole("region", { name: "Summary" });
  expect(within(summary).getByLabelText("Class").textContent).toBe("");
  expect(screen.getByRole("link", { name: "Done" })).toBeTruthy();
  expect(screen.getByRole("link", { name: "Back to List" }).getAttribute("href")).toBe("/characters");
  expect(screen.getByRole("heading", { level: 2 }).textContent).toBe("Name");
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole("textbox", { name: "Character name" })));
  // The Class step shows Choose 1.
  expect(within(screen.getByRole("navigation", { name: "Steps" })).getByRole("button", { name: "Class, choose 1" })).toBeTruthy();

  openStep("Race");
  await pickIn(section("Race"), "Dwarf");
  expect(picksIn(section("Race"))).toEqual(["Dwarf"]);
  // The Dwarf has one subrace: the pick picks it too, and the block has no Subrace row (ORC-348).
  expect(within(summary).getByText("Dwarf (Hill Dwarf)")).toBeTruthy();
  expect(screen.queryByRole("region", { name: /^Subrace/ })).toBeNull();
});

test("a builder pick keeps its draft, so the status stays Saved; Done saves the record before the sheet opens (ORC-488)", async () => {
  renderAt("/");
  fireEvent.click(screen.getByRole("button", { name: "New character" }));
  await screen.findByRole("region", { name: "Summary" });
  expect(screen.getByRole("status", { name: "Save status" }).textContent).toBe("Saved");
  expect(screen.queryByRole("button", { name: "Save" })).toBeNull();

  openStep("Race");
  await pickIn(section("Race"), "Halfling");
  const id = useCharacter.getState().id!;
  expect(useCharacter.getState().dirty).toBe(true);
  expect(screen.getByRole("status", { name: "Save status" }).textContent).toBe("Saved");
  expect(screen.queryByRole("button", { name: "Save" })).toBeNull();
  await waitFor(async () => expect((await getDraft(id)) === undefined).toBe(false));

  fireEvent.click(screen.getByRole("link", { name: "Done" }));
  await screen.findByRole("link", { name: "Edit" });
  await waitFor(async () => expect(await savedRace(id)).toBe("Halfling"));
  expect(await getDraft(id)).toBeUndefined();
  expect(useCharacter.getState().dirty).toBe(false);
});

test("a sheet change leaves the status at Saved with no Save button, and a failed save shows them", async () => {
  renderAt("/");
  fireEvent.click(screen.getByRole("button", { name: "New character" }));
  await screen.findByRole("region", { name: "Summary" });

  act(() => useCharacter.getState().sheetChange(({ entity }) => ({ entity: engine2014().setValue(entity, "name", "Pike") })));
  expect(useCharacter.getState().dirty).toBe(true);
  expect(screen.getByRole("status", { name: "Save status" }).textContent).toBe("Saved");
  expect(screen.queryByRole("button", { name: "Save" })).toBeNull();

  vi.spyOn(IDBObjectStore.prototype, "get").mockImplementationOnce(() => {
    throw new DOMException("Read failed", "UnknownError");
  });
  await act(() => flushAutosave().catch(() => {}));
  vi.restoreAllMocks();
  expect(screen.getByRole("status", { name: "Save status" }).textContent).toBe("Unsaved changes");
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(screen.getByRole("status", { name: "Save status" }).textContent).toBe("Saved"));
  expect((await getCharacter(useCharacter.getState().id!))?.name).toBe("Pike");
});

test("Try again on the note of a failed save at the top of the app saves again, and the note goes away (ORC-172)", async () => {
  renderAt("/");
  fireEvent.click(screen.getByRole("button", { name: "New character" }));
  await screen.findByRole("region", { name: "Summary" });
  act(() => useCharacter.getState().sheetChange(({ entity }) => ({ entity: engine2014().setValue(entity, "name", "Pike") })));
  vi.spyOn(IDBObjectStore.prototype, "get").mockImplementationOnce(() => {
    throw new DOMException("Read failed", "UnknownError");
  });
  await act(() => flushAutosave().catch(() => {}));
  vi.restoreAllMocks();

  const note = screen.getByRole("alert");
  expect(note.textContent).toBe("FailedSaving to this browser failed. Recent changes may not be kept. Try again");
  fireEvent.click(within(note).getByRole("button", { name: "Try again" }));
  await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
  expect(screen.getByRole("status", { name: "Save status" }).textContent).toBe("Saved");
  expect((await getCharacter(useCharacter.getState().id!))?.name).toBe("Pike");
});

test("Export them now on the note of a browser that does not save starts Export everything (ORC-172)", async () => {
  const downloads: string[] = [];
  // A chunk can load during this test, and the load makes a URL, so the stub is a class.
  vi.stubGlobal(
    "URL",
    class extends URL {
      static createObjectURL = () => "blob:test";
      static revokeObjectURL = () => {};
    },
  );
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
    downloads.push(this.download);
  });
  await addCharacter({ entity: engine2014().emptyCharacter() });
  useStorage.setState({ inMemory: true });
  renderAt("/");

  const note = screen.getByRole("alert");
  expect(note.textContent).toBe(
    "Action neededThis browser is not letting Alchemy 5e save. Your characters are kept only until you close this tab. Export them now",
  );
  // A link button with no icon, as the other actions of the notes.
  expect(within(note).getByRole("button", { name: "Export them now" }).querySelector("svg")).toBeNull();
  fireEvent.click(within(note).getByRole("button", { name: "Export them now" }));
  await waitFor(() => expect(downloads).toEqual(["dmv-export.json"]));
});

test("leaving the character after a failed save asks first", async () => {
  renderAt("/");
  fireEvent.click(screen.getByRole("button", { name: "New character" }));
  const summary = await screen.findByRole("region", { name: "Summary" });
  openStep("Race");
  await pickIn(section("Race"), "Elf");
  useStorage.setState({ failed: true });

  fireEvent.click(screen.getByRole("link", { name: "Alchemy 5e" }));
  expect(await answerConfirmDialog("Cancel")).toBe("Saving your changes to this browser failed. Leave anyway?");
  expect(screen.getByRole("region", { name: "Summary" })).toBe(summary);

  fireEvent.click(screen.getByRole("link", { name: "Alchemy 5e" }));
  await answerConfirmDialog("Leave");
  expect(await screen.findByRole("heading", { level: 1, name: "Alchemy 5e" })).toBeTruthy();
});

test("Edit on a sheet opens the first step with a mark, or Class when no step has one", async () => {
  // A barbarian with no background.
  const id = await addCharacter(buildCharacter([["barbarian", 1]]));
  renderAt(`/sheet/${id}`);
  fireEvent.click(await screen.findByRole("link", { name: "Edit" }));
  expect((await screen.findByRole("heading", { level: 2 })).textContent).toBe("Background");
  // The name field does not take the focus.
  expect(document.activeElement).not.toBe(screen.queryByRole("textbox", { name: "Character name" }));
  cleanup();
  // A complete character.
  const done = await addCharacter({ entity: engine2014().autofill(engine2014().emptyCharacter(), { seed: 7, ...optionsOf() }) });
  renderAt(`/sheet/${done}`);
  fireEvent.click(await screen.findByRole("link", { name: "Edit" }));
  expect((await screen.findByRole("heading", { level: 2 })).textContent).toBe("Class");
});

test("opening a character with a draft saves the draft at once, with no note (ORC-488)", async () => {
  const id = await addCharacter({ entity: engine2014().emptyCharacter() });
  await saveDraft({ id, ...buildCharacter([], [[["race"], "gnome"]]), updatedAt: "2026-10-08T00:00:00.000Z" });
  renderAt(`/sheet/${id}`);
  expect((await screen.findByLabelText("Race")).textContent).toBe("Gnome");
  await waitFor(async () => expect(await savedRace(id)).toBe("Gnome"));
  expect(await getDraft(id)).toBeUndefined();
  expect(screen.getByRole("status", { name: "Save status" }).textContent).toBe("Saved");
  expect(screen.queryByText(/were recovered/)).toBeNull();
});

test("a draft that does not save on open shows the note, Unsaved changes and Save (ORC-488)", async () => {
  const id = await addCharacter({ entity: engine2014().emptyCharacter() });
  await saveDraft({ id, ...buildCharacter([], [[["race"], "gnome"]]), updatedAt: "2026-10-08T00:00:00.000Z" });
  const get = IDBObjectStore.prototype.get;
  let reads = 0;
  // The two reads of the open succeed; the read of the save fails.
  vi.spyOn(IDBObjectStore.prototype, "get").mockImplementation(function (this: IDBObjectStore, key) {
    if (++reads === 3) throw new DOMException("Read failed", "UnknownError");
    return get.call(this, key);
  });
  renderAt(`/sheet/${id}`);
  expect(await screen.findByText("Unsaved changes from your last visit were recovered.")).toBeTruthy();
  vi.restoreAllMocks();
  expect(screen.getByRole("status", { name: "Save status" }).textContent).toBe("Unsaved changes");
  expect(screen.getByRole("button", { name: "Save" })).toBeTruthy();
  expect(screen.getByLabelText("Race").textContent).toBe("Gnome");
});

test("unknown paths render the not-found page", () => {
  renderAt("/no-such-page");
  expect(screen.getByRole("heading", { level: 1, name: "Page not found" })).toBeTruthy();
  expect(screen.getByText("Alchemy 5e has no page at this address.")).toBeTruthy();
  expect(screen.getByRole("link", { name: "Back to characters" }).getAttribute("href")).toBe("/characters");
});

test("the first page of the Compendium shows the types that have a card as links, with their counts, and the credit line (ORC-391)", async () => {
  const feat = { "~:key": "~:tide-touched", "~:name": "Tide-Touched", "~:option-pack": "Reef" };
  await useHomebrew.getState().saveItem("Reef", "~:orcpub.dnd.e5/feats", feat);
  renderAt("/compendium");
  expect(await screen.findByRole("heading", { level: 1, name: "Compendium" })).toBeTruthy();
  const cards = within(screen.getByRole("list", { name: "Types" })).getAllByRole("listitem");
  const link = (card: HTMLElement) => within(card).getByRole("link");
  expect(cards.map((card) => [link(card).textContent, link(card).getAttribute("href")])).toEqual(
    ["Classes", "Spells", "Races", "Backgrounds", "Feats", "Weapons", "Armor", "Gear", "Magic items"].map((name) => [
      name,
      `/compendium/${name.toLowerCase().replace(" ", "-")}`,
    ]),
  );
  await waitFor(() => expect(cards[1].textContent).toBe("Spells319319 SRD"));
  expect(cards[4].textContent).toBe("Feats21 SRD1 homebrew");
  const credit = screen.getByText(/^This work includes material taken from the System Reference Document 5\.1/);
  expect(credit.textContent).toBe(
    'This work includes material taken from the System Reference Document 5.1 ("SRD 5.1") by Wizards of the Coast LLC and available at https://dnd.wizards.com/resources/systems-reference-document. The SRD 5.1 is licensed under the Creative Commons Attribution 4.0 International License available at https://creativecommons.org/licenses/by/4.0/legalcode. Alchemy 5e modified this material: it changed the form of the text.',
  );
  expect(
    within(credit)
      .getAllByRole("link")
      .map((a) => a.getAttribute("href")),
  ).toEqual(["https://dnd.wizards.com/resources/systems-reference-document", "https://creativecommons.org/licenses/by/4.0/legalcode"]);
  await useHomebrew.getState().remove("Reef");
});

test("a list and an entry of the Compendium show their headings, and an address with no item says so (ORC-391)", async () => {
  await useHomebrew.getState().saveItem("Tome of Tricks", "~:orcpub.dnd.e5/feats", { "~:key": "~:bookish", "~:name": "Bookish", "~:option-pack": "x" });
  const heading = () => screen.findByRole("heading", { level: 1 });
  const at = async (path: string) => {
    cleanup();
    renderAt(path);
    return (await heading()).textContent;
  };
  expect(await at("/compendium/invocations")).toBe("Eldritch invocations");
  expect(await at("/compendium/spells/srd/fireball")).toBe("Fireball");
  expect(await at("/compendium/feats/pack/Tome%20of%20Tricks/bookish")).toBe("Bookish");
  // An unknown key, and a source without the item. TypeList.test.tsx has the pages of a pack address (ORC-422).
  for (const path of ["/compendium/spells/srd/no-such-spell", "/compendium/feats/srd/bookish"]) {
    expect(await at(path)).toBe("This entry is not in the Compendium");
    expect(screen.getByRole("link", { name: /^Back to / }).getAttribute("href")).toBe(`/compendium/${path.split("/")[2]}`);
  }
  await useHomebrew.getState().remove("Tome of Tricks");
  // The eldritch invocations have a list and no card (ORC-404): an entry that is not there links to the list.
  expect(await at("/compendium/invocations/srd/no-such-invocation")).toBe("This entry is not in the Compendium");
  expect(screen.getByRole("link", { name: "Back to eldritch invocations" }).getAttribute("href")).toBe("/compendium/invocations");
  // A subclass has an entry and no list (ORC-404): an entry that is not there links to the first page.
  expect(await at("/compendium/subclasses/srd/champion")).toBe("Champion");
  expect(await at("/compendium/subclasses/srd/no-such-path")).toBe("This entry is not in the Compendium");
  expect(screen.getByRole("link", { name: "Back to Compendium" }).getAttribute("href")).toBe("/compendium");
  expect(await at("/compendium/subclasses")).toBe("Page not found");
  // A type word that the app does not know.
  expect(await at("/compendium/potions")).toBe("Page not found");
  expect(screen.getByText("Alchemy 5e has no page at this address.")).toBeTruthy();
  expect(screen.getByRole("link", { name: "Back to Compendium" }).getAttribute("href")).toBe("/compendium");
  expect(await at("/compendium/potions/srd/x")).toBe("Page not found");
});
