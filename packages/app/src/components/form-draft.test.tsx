// The draft of a homebrew form (ORC-514, docs/design/homebrew-forms.md "The draft of a form").
import "fake-indexeddb/auto";
import { answerConfirmDialog, warnsBeforeUnload } from "@orc-alchemy/ui/testing";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeAll, expect, test, vi } from "vitest";
import { loadEngine2014, type StoredMap } from "../engine/engine-2014.ts";
import { useHomebrew } from "../state/homebrew.ts";
import { useStorage } from "../storage/characters.ts";
import { type FormDraft, newDraftId, packItemDraftId, readFormDraft, saveFormDraft } from "../storage/form-drafts.ts";
import { draftTime } from "./form-draft.tsx";
import { HomebrewBuilder } from "./HomebrewBuilder.tsx";

beforeAll(() => loadEngine2014());

afterEach(async () => {
  cleanup();
  vi.restoreAllMocks();
  for (const { id } of useHomebrew.getState().packs) await useHomebrew.getState().remove(id);
});

const PACK = "My Spells";
const SPELLS = "~:orcpub.dnd.e5/spells";
const NEW = newDraftId("spell");
const STORED = packItemDraftId(PACK, "orcpub.dnd.e5/spells", "fire-pop");
const FIRE_POP = {
  "~:name": "Fire Pop",
  "~:key": "~:fire-pop",
  "~:option-pack": PACK,
  "~:level": 1,
  "~:school": "evocation",
  "~:casting-time": "1 action",
  "~:range": "60 feet",
  "~:duration": "Instantaneous",
  "~:description": "A small burst of fire.",
  "~:components": { "~:verbal": true },
  "~:spell-lists": { "~:wizard": true },
};
const EMPTY_SPELL = { "~:level": 0, "~:school": "abjuration", "~:option-pack": "Default Option Source" };
const TIME = new Date(2026, 11, 18, 15, 14).toISOString();

function renderAt(path: string) {
  const router = createMemoryRouter(
    [
      { path: "/content", element: <h1>My Content</h1> },
      { path: "/content/new/:type", element: <HomebrewBuilder /> },
      { path: "/content/edit/:type/:pack/:key", element: <HomebrewBuilder /> },
    ],
    { initialEntries: ["/content", path], initialIndex: 1 },
  );
  render(<RouterProvider router={router} />);
  return router;
}

const name = () => screen.getByRole<HTMLInputElement>("textbox", { name: "Name" });
const type = (value: string) => fireEvent.change(name(), { target: { value } });
/** The text of the blue note, without its tone label and its X; null when none shows. */
const note = () => document.querySelector(".ui-alert-note-message")?.textContent ?? null;
/** The text of the status toast; "" when none shows. */
const toast = () => document.querySelector("[data-toast-status]")?.textContent ?? "";
const problems = (label: string) => screen.queryByRole("list", { name: `Problems: ${label}` })?.textContent ?? null;
const draftName = async (id: string) => (await readFormDraft(id))?.record["~:name"];
const storeFirePop = () => useHomebrew.getState().saveItem(PACK, SPELLS, FIRE_POP);
const draft = (id: string, record: StoredMap, base: StoredMap): FormDraft => ({ id, record, base, updatedAt: TIME });

test("the time of a draft is local, in the same format in each locale, with the year only when it is not this year", () => {
  const now = new Date(2026, 11, 18, 16, 0);
  expect(draftTime(TIME, now)).toBe("18 Dec, 3:14 PM");
  expect(draftTime(new Date(2025, 11, 18, 15, 14).toISOString(), now)).toBe("18 Dec 2025, 3:14 PM");
  expect(draftTime(new Date(2026, 0, 3, 0, 5).toISOString(), now)).toBe("3 Jan, 12:05 AM");
  expect(draftTime(new Date(2026, 6, 4, 12, 0).toISOString(), now)).toBe("4 Jul, 12:00 PM");
});

test("a change of a new form goes into the draft after the wait; then a reload asks nothing and opens the changes with the note", async () => {
  renderAt("/content/new/spell");
  await screen.findByRole("form", { name: "New spell" });
  type("Fire Pop");
  // The browser warns while the change is not in the draft yet.
  expect(warnsBeforeUnload()).toBe(true);
  await waitFor(async () => expect(await draftName(NEW)).toBe("Fire Pop"), { timeout: 3000 });
  await waitFor(() => expect(warnsBeforeUnload()).toBe(false));
  const { updatedAt } = (await readFormDraft(NEW))!;
  cleanup();

  renderAt("/content/new/spell");
  await screen.findByRole("form", { name: "New spell" });
  expect(name().value).toBe("Fire Pop");
  expect(note()).toBe(`This form has your changes from ${draftTime(updatedAt)}. They are not saved. Discard changes`);
  // The form is changed, so navigation in the app asks.
  fireEvent.click(screen.getByRole("link", { name: "Cancel" }));
  expect(await answerConfirmDialog("Stay")).toBe("This spell has changes that are not saved. Leave anyway?");
});

test("the draft of a stored item opens on its edit form, and the note says when the saved item changed after it", async () => {
  await storeFirePop();
  await saveFormDraft(draft(STORED, { ...FIRE_POP, "~:name": "Fire Burst" }, { ...FIRE_POP, "~:range": "30 feet" }));
  renderAt(`/content/edit/spell/${encodeURIComponent(PACK)}/fire-pop`);
  await screen.findByRole("form", { name: "Edit spell" });
  expect(name().value).toBe("Fire Burst");
  expect(note()).toBe(
    `This form has your changes from ${draftTime(TIME)}. They are not saved. The saved spell changed after that. A Save replaces it. Discard changes`,
  );
  cleanup();
  // With the base of the saved item, the note has the first sentences only.
  await saveFormDraft(draft(STORED, { ...FIRE_POP, "~:name": "Fire Burst" }, FIRE_POP));
  renderAt(`/content/edit/spell/${encodeURIComponent(PACK)}/fire-pop`);
  await screen.findByRole("form", { name: "Edit spell" });
  expect(note()).toBe(`This form has your changes from ${draftTime(TIME)}. They are not saved. Discard changes`);
});

test("a draft of a new item never says that the saved item changed", async () => {
  await saveFormDraft(draft(NEW, { ...EMPTY_SPELL, "~:name": "Fire Pop" }, { "~:level": 3 }));
  renderAt("/content/new/spell");
  await screen.findByRole("form", { name: "New spell" });
  expect(note()).toBe(`This form has your changes from ${draftTime(TIME)}. They are not saved. Discard changes`);
});

test("the draft of one item does not show on another item or another type", async () => {
  await storeFirePop();
  await saveFormDraft(draft(NEW, { ...EMPTY_SPELL, "~:name": "Fire Pop" }, EMPTY_SPELL));
  renderAt("/content/new/feat");
  await screen.findByRole("form", { name: "New feat" });
  // The feat form shows its fields after a lazy load.
  await screen.findByRole("textbox", { name: "Name" });
  expect([name().value, note()]).toEqual(["", null]);
  cleanup();
  renderAt(`/content/edit/spell/${encodeURIComponent(PACK)}/fire-pop`);
  await screen.findByRole("form", { name: "Edit spell" });
  expect([name().value, note()]).toEqual(["Fire Pop", null]);
});

test("Discard changes puts the saved item back and offers Undo in the toast; Undo puts the changes, the draft and the note back", async () => {
  await saveFormDraft(draft(NEW, { ...EMPTY_SPELL, "~:name": "Fire Pop" }, EMPTY_SPELL));
  renderAt("/content/new/spell");
  await screen.findByRole("form", { name: "New spell" });
  fireEvent.click(screen.getByRole("button", { name: "Discard changes" }));
  expect(name().value).toBe("");
  expect(note()).toBeNull();
  expect(toast()).toBe("Discarded the changes.");
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole("button", { name: "Undo" })));
  await waitFor(async () => expect(await readFormDraft(NEW)).toBeUndefined());
  expect(warnsBeforeUnload()).toBe(false);

  fireEvent.click(screen.getByRole("button", { name: "Undo" }));
  expect(name().value).toBe("Fire Pop");
  expect(note()).toBe(`This form has your changes from ${draftTime(TIME)}. They are not saved. Discard changes`);
  expect([toast(), screen.queryByRole("button", { name: "Undo" })]).toEqual(["", null]);
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole("button", { name: "Discard changes" })));
  // The draft is back with its old time.
  await waitFor(async () => expect(await readFormDraft(NEW)).toEqual(draft(NEW, { ...EMPTY_SPELL, "~:name": "Fire Pop" }, EMPTY_SPELL)));
});

test("after Undo, the note shows the time that the draft has, also for a change that was not written yet", async () => {
  await saveFormDraft(draft(NEW, { ...EMPTY_SPELL, "~:name": "Fire Pop" }, EMPTY_SPELL));
  renderAt("/content/new/spell");
  await screen.findByRole("form", { name: "New spell" });
  type("Fire Burst");
  fireEvent.click(screen.getByRole("button", { name: "Discard changes" }));
  fireEvent.click(screen.getByRole("button", { name: "Undo" }));
  await waitFor(async () => expect(await draftName(NEW)).toBe("Fire Burst"));
  const { updatedAt } = (await readFormDraft(NEW))!;
  expect(updatedAt).not.toBe(TIME);
  expect(note()).toBe(`This form has your changes from ${draftTime(updatedAt)}. They are not saved. Discard changes`);
});

test("a change after Discard changes takes the toast and its Undo away", async () => {
  await saveFormDraft(draft(NEW, { ...EMPTY_SPELL, "~:name": "Fire Pop" }, EMPTY_SPELL));
  renderAt("/content/new/spell");
  await screen.findByRole("form", { name: "New spell" });
  fireEvent.click(screen.getByRole("button", { name: "Discard changes" }));
  type("Ice Pop");
  expect([toast(), screen.queryByRole("button", { name: "Undo" })]).toEqual(["", null]);
  expect(name().value).toBe("Ice Pop");
});

test("the X of the toast hides it, and the changes stay discarded", async () => {
  await saveFormDraft(draft(NEW, { ...EMPTY_SPELL, "~:name": "Fire Pop" }, EMPTY_SPELL));
  renderAt("/content/new/spell");
  await screen.findByRole("form", { name: "New spell" });
  fireEvent.click(screen.getByRole("button", { name: "Discard changes" }));
  fireEvent.click(screen.getByRole("button", { name: "Dismiss the message" }));
  expect([toast(), screen.queryByRole("button", { name: "Undo" }), name().value, note()]).toEqual(["", null, "", null]);
  await waitFor(async () => expect(await readFormDraft(NEW)).toBeUndefined());
});

test("a page that goes to the background writes the draft at once, before the wait ends", async () => {
  renderAt("/content/new/spell");
  await screen.findByRole("form", { name: "New spell" });
  type("Fire Pop");
  const hidden = Date.now();
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
  document.dispatchEvent(new Event("visibilitychange"));
  await waitFor(async () => expect(await draftName(NEW)).toBe("Fire Pop"), { timeout: 400, interval: 10 });
  expect(Date.now() - hidden).toBeLessThan(500);
});

test("a draft write that fails keeps the warning of the browser and does not show the save alert of the characters", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const put = vi.spyOn(IDBObjectStore.prototype, "put").mockImplementation(() => {
    throw new DOMException("The disk is full", "QuotaExceededError");
  });
  renderAt("/content/new/spell");
  await screen.findByRole("form", { name: "New spell" });
  type("Fire Pop");
  await waitFor(() => expect(put).toHaveBeenCalled(), { timeout: 3000 });
  await waitFor(() => expect(console.error).toHaveBeenCalledWith("The draft of the form could not be written:", expect.anything()));
  expect(useStorage.getState().failed).toBe(false);
  expect(warnsBeforeUnload()).toBe(true);
});

test("a draft in memory keeps the warning of the browser, because a reload loses it", async () => {
  useStorage.setState({ inMemory: true });
  try {
    renderAt("/content/new/spell");
    await screen.findByRole("form", { name: "New spell" });
    type("Fire Pop");
    await waitFor(async () => expect(await draftName(NEW)).toBe("Fire Pop"), { timeout: 3000 });
    // The write ended: a draft in the database would stop the warning here.
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(warnsBeforeUnload()).toBe(true);
  } finally {
    useStorage.setState({ inMemory: false });
  }
});

test("the X of the note hides it and keeps the changes and the draft", async () => {
  await saveFormDraft(draft(NEW, { ...EMPTY_SPELL, "~:name": "Fire Pop" }, EMPTY_SPELL));
  renderAt("/content/new/spell");
  await screen.findByRole("form", { name: "New spell" });
  fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
  expect([note(), name().value]).toEqual([null, "Fire Pop"]);
  expect(await draftName(NEW)).toBe("Fire Pop");
});

test("a user who reverses each change leaves no draft", async () => {
  await saveFormDraft(draft(NEW, { ...EMPTY_SPELL, "~:name": "Fire Pop" }, EMPTY_SPELL));
  renderAt("/content/new/spell");
  await screen.findByRole("form", { name: "New spell" });
  type("");
  await waitFor(async () => expect(await readFormDraft(NEW)).toBeUndefined());
  expect(note()).toBeNull();
});

test("a draft that is the same as the saved item is no draft: it is deleted, and no note shows", async () => {
  await storeFirePop();
  await saveFormDraft(draft(STORED, FIRE_POP, FIRE_POP));
  renderAt(`/content/edit/spell/${encodeURIComponent(PACK)}/fire-pop`);
  await screen.findByRole("form", { name: "Edit spell" });
  expect(note()).toBeNull();
  await waitFor(async () => expect(await readFormDraft(STORED)).toBeUndefined());
});

test("a form that opens with a draft shows no problem under a field before the user changes the field or presses Save", async () => {
  await saveFormDraft(draft(NEW, { ...EMPTY_SPELL, "~:name": "1 Fire" }, EMPTY_SPELL));
  renderAt("/content/new/spell");
  await screen.findByRole("form", { name: "New spell" });
  fireEvent.change(screen.getByLabelText("Range"), { target: { value: "60 feet" } });
  fireEvent.blur(screen.getByLabelText("Range"));
  expect(problems("Name")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  expect(problems("Name")).toBe("Name must start with a letter.");
});

test("a Save deletes the draft", async () => {
  await storeFirePop();
  await saveFormDraft(draft(STORED, { ...FIRE_POP, "~:name": "Fire Burst" }, FIRE_POP));
  const router = renderAt(`/content/edit/spell/${encodeURIComponent(PACK)}/fire-pop`);
  await screen.findByRole("form", { name: "Edit spell" });
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(router.state.location.pathname).toBe("/content"), { timeout: 10_000 });
  expect(await readFormDraft(STORED)).toBeUndefined();
});

test("Stay keeps the draft, and Leave deletes it", async () => {
  await saveFormDraft(draft(NEW, { ...EMPTY_SPELL, "~:name": "Fire Pop" }, EMPTY_SPELL));
  const router = renderAt("/content/new/spell");
  await screen.findByRole("form", { name: "New spell" });
  fireEvent.click(screen.getByRole("link", { name: "Cancel" }));
  await answerConfirmDialog("Stay");
  expect(await draftName(NEW)).toBe("Fire Pop");
  fireEvent.click(screen.getByRole("link", { name: "Cancel" }));
  await answerConfirmDialog("Leave");
  await waitFor(() => expect(router.state.location.pathname).toBe("/content"));
  await waitFor(async () => expect(await readFormDraft(NEW)).toBeUndefined());
});

test("a delete of an item deletes its draft, and a delete of a pack deletes the draft of each of its items", async () => {
  await storeFirePop();
  await useHomebrew.getState().saveItem(PACK, SPELLS, { ...FIRE_POP, "~:name": "Ice Pop", "~:key": "~:ice-pop" });
  // The form writes the draft by the untagged content type and key, and the delete of the item has the tagged ones.
  renderAt(`/content/edit/spell/${encodeURIComponent(PACK)}/fire-pop`);
  await screen.findByRole("form", { name: "Edit spell" });
  type("Fire Burst");
  await waitFor(async () => expect(await draftName(STORED)).toBe("Fire Burst"), { timeout: 3000 });
  cleanup();
  const icePop = packItemDraftId(PACK, "orcpub.dnd.e5/spells", "ice-pop");
  const feat = packItemDraftId(PACK, "orcpub.dnd.e5/feats", "fire-pop");
  const others = [icePop, feat].map((id) => draft(id, { "~:name": "Changed" }, {}));
  for (const other of others) await saveFormDraft(other);
  await useHomebrew.getState().removeItem(PACK, SPELLS, "~:fire-pop");
  expect([await readFormDraft(STORED), await readFormDraft(icePop), await readFormDraft(feat)]).toEqual([undefined, ...others]);
  await useHomebrew.getState().remove(PACK);
  expect([await readFormDraft(icePop), await readFormDraft(feat)]).toEqual([undefined, undefined]);
});
