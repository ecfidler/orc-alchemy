// The open character (character.ts): its store, the autosave and the sheet changes. character-content.test.ts has the tests
// with homebrew and custom content, and old-characters.test.ts the ones of the older records.
import "fake-indexeddb/auto";
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeAll, expect, test, vi } from "vitest";
import { loadEngine } from "../engine/engine.ts";
import { engine2014 } from "../engine/engine-2014.ts";
import { strictCharacter } from "../engine/test-characters.ts";
import { type CharacterRecord, deleteCharacter, getCharacter, getDraft, listSummaries, saveDraft, useStorage } from "../storage/characters.ts";
import {
  AUTOSAVE_DELAY_MS,
  addCharacter,
  flushAutosave,
  readCharacter,
  removeCharacter,
  SHEET_SAVE_DELAY_MS,
  useCharacter,
  useOpenCharacter,
} from "./character.ts";
import { closeCharacter, empty, named, openCharacter } from "./test-open-character.ts";

beforeAll(() => loadEngine());
afterEach(closeCharacter);

/** Stores a new character with no choices. */
const addEmpty = () => addCharacter(empty());

const rename = (name: string) => useCharacter.getState().update((entity) => named(entity, name));

test("built, sheet and selections follow the entity; a mutation marks it dirty", () => {
  const { result } = renderHook(() => useOpenCharacter());
  expect(result.current).toEqual({
    entity: null,
    play: null,
    built: null,
    sheet: null,
    selections: null,
    contributions: null,
    dirty: false,
    unsaved: false,
    content: { homebrew: undefined },
  });

  act(() =>
    useCharacter.getState().load("x", { entity: engine2014().select(engine2014().emptyCharacter(), ["class"], "barbarian", { rules: "2014", packs: [] }) }),
  );
  expect(result.current.built?.classes).toEqual(["barbarian"]);
  expect(result.current.sheet?.classes.map((c) => c.name)).toEqual(["Barbarian"]);
  expect(result.current.selections).not.toHaveLength(0);
  expect(result.current.dirty).toBe(false);

  act(() => rename("Grog"));
  expect(result.current.built?.name).toBe("Grog");
  expect(result.current.sheet?.name).toBe("Grog");
  expect(result.current.dirty).toBe(true);
});

test("an added character is stored with its summary and opens as stored", async () => {
  const { entity } = strictCharacter("fighter-1");
  const play = { ...engine2014().NEW_PLAY, tempHp: 3 };
  const id = await addCharacter({ entity, play }, "17");

  const record = await getCharacter(id);
  expect(record).toEqual({
    format: "dmv-character",
    version: 3,
    rules: "2014",
    id,
    name: "Brannor Ironfist",
    updatedAt: record!.updatedAt,
    legacyId: "17",
    entity,
    play,
  });
  expect((await listSummaries()).find((s) => s.id === id)).toMatchObject({ rules: "2014", name: "Brannor Ironfist", classes: [{ key: "2014/fighter" }] });

  expect(await openCharacter(id)).toBe(true);
  expect(useCharacter.getState()).toMatchObject({ id, entity, play, dirty: false });
  expect(await openCharacter("no-such-id")).toBe(false);
  await deleteCharacter(id);
});

test("autosave keeps a draft at once and saves the record once changes stop", async () => {
  const id = await addEmpty();
  await openCharacter(id);
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });

  rename("Vex");
  await vi.waitFor(async () => expect(await getDraft(id)).toBeDefined());
  rename("Vex'ahlia");
  await vi.advanceTimersByTimeAsync(AUTOSAVE_DELAY_MS - 1);
  expect((await getCharacter(id))?.name).toBeNull();

  await vi.advanceTimersByTimeAsync(1);
  await vi.waitFor(async () => expect((await getCharacter(id))?.name).toBe("Vex'ahlia"));
  expect((await listSummaries()).find((s) => s.id === id)?.name).toBe("Vex'ahlia");
  await vi.waitFor(async () => expect(await getDraft(id)).toBeUndefined());
  expect(useCharacter.getState().dirty).toBe(false);
  await deleteCharacter(id);
});

test("a flush waits for a save the timer already started", async () => {
  const id = await addEmpty();
  await openCharacter(id);
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });

  rename("Keyleth");
  vi.advanceTimersByTime(AUTOSAVE_DELAY_MS); // starts the save without waiting for it
  await flushAutosave();
  expect((await getCharacter(id))?.name).toBe("Keyleth");
  await deleteCharacter(id);
});

test("an autosave that fails reading the stored character reports a failed save and keeps its draft", async () => {
  const id = await addEmpty();
  await openCharacter(id);

  rename("Percy");
  await vi.waitFor(async () => expect(await getDraft(id)).toBeDefined());
  vi.spyOn(IDBObjectStore.prototype, "get").mockImplementationOnce(() => {
    throw new DOMException("Read failed", "UnknownError");
  });
  await expect(flushAutosave()).rejects.toThrow("Read failed");
  expect(useStorage.getState().failed).toBe(true);
  expect(await getDraft(id)).toBeDefined();
  expect(useCharacter.getState().dirty).toBe(true);

  // The changes are pending again, so the next flush saves them and clears the notice.
  vi.restoreAllMocks();
  await flushAutosave();
  expect((await getCharacter(id))?.name).toBe("Percy");
  expect(useStorage.getState().failed).toBe(false);
  expect(useCharacter.getState().dirty).toBe(false);
  expect(await getDraft(id)).toBeUndefined();
  await deleteCharacter(id);
});

test("a save that fails while newer changes are pending does not replace them", async () => {
  const id = await addEmpty();
  await openCharacter(id);
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });

  rename("Trinket");
  vi.spyOn(IDBObjectStore.prototype, "get").mockImplementationOnce(() => {
    throw new DOMException("Read failed", "UnknownError");
  });
  const failing = flushAutosave();
  rename("Trinket the bear"); // while the first save is under way
  await expect(failing).rejects.toThrow("Read failed");
  vi.restoreAllMocks();

  vi.advanceTimersByTime(AUTOSAVE_DELAY_MS);
  await flushAutosave(); // waits for the save the timer started
  expect((await getCharacter(id))?.name).toBe("Trinket the bear");
  expect(useStorage.getState().failed).toBe(false);
  await deleteCharacter(id);
});

test("a save that fails after a newer save of the character does not replace it", async () => {
  const id = await addEmpty();
  await openCharacter(id);
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });

  rename("Vax");
  vi.spyOn(IDBObjectStore.prototype, "get").mockImplementationOnce(() => {
    throw new DOMException("Read failed", "UnknownError");
  });
  const failing = flushAutosave();
  rename("Vex");
  const newer = flushAutosave(); // under way when the first save fails; it waits for both
  await expect(failing).rejects.toThrow("Read failed");
  await expect(newer).rejects.toThrow("Read failed");
  vi.restoreAllMocks();

  await flushAutosave(); // nothing is pending: the failed save is not retried over the newer one
  expect((await getCharacter(id))?.name).toBe("Vex");
  expect(useCharacter.getState().dirty).toBe(false);
  expect(await getDraft(id)).toBeUndefined();
  expect(useStorage.getState().failed).toBe(false);
  await deleteCharacter(id);
});

test("a save that fails when another character is opened is retried by the next flush", async () => {
  const id = await addEmpty();
  const other = await addEmpty();
  await openCharacter(id);
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  rename("Keyleth");

  const found = (await readCharacter(other))!;
  vi.spyOn(IDBObjectStore.prototype, "get").mockImplementationOnce(() => {
    throw new DOMException("Read failed", "UnknownError");
  });
  useCharacter.getState().load(other, found.character); // saves the pending changes of the first, and that fails
  await expect(flushAutosave()).rejects.toThrow("Read failed");
  expect(useStorage.getState().failed).toBe(true);
  vi.restoreAllMocks();

  await flushAutosave();
  expect((await getCharacter(id))?.name).toBe("Keyleth");
  expect(await getDraft(id)).toBeUndefined();
  expect(useStorage.getState().failed).toBe(false);
  await deleteCharacter(id);
  await deleteCharacter(other);
});

// Sheet changes (ORC-281, docs/design/spells-panel.md "How a sheet change saves").

/** A sheet change. The name stands in for the play state, because the summary shows it. */
const sheetRename = (name: string) => useCharacter.getState().sheetChange(({ entity }) => ({ entity: named(entity, name) }));
const setPlayer = (name: string) => useCharacter.getState().update((entity) => engine2014().setValue(entity, "details", { playerName: name }));
const SHEET_TIMERS: Parameters<typeof vi.useFakeTimers>[0] = { toFake: ["setTimeout", "clearTimeout", "Date"] };
/** Waits for a draft without vi.waitFor, which moves the fake timers on. */
async function draftWritten(id: string) {
  for (let i = 0; i < 100 && (await getDraft(id)) === undefined; i++) await new Promise((resolve) => setImmediate(resolve));
  return (await getDraft(id)) !== undefined;
}
/** Counts the writes of character records from here on. */
function countRecordSaves() {
  const put = IDBObjectStore.prototype.put;
  let saves = 0;
  vi.spyOn(IDBObjectStore.prototype, "put").mockImplementation(function (this: IDBObjectStore, ...args: Parameters<IDBObjectStore["put"]>) {
    if (this.name === "characters") saves++;
    return put.apply(this, args);
  });
  return () => saves;
}

test("a sheet change keeps a draft at once, saves the record after the short delay, and the status stays Saved", async () => {
  const id = await addEmpty();
  await openCharacter(id);
  const { result } = renderHook(() => useOpenCharacter());
  vi.useFakeTimers(SHEET_TIMERS);

  act(() => sheetRename("Pike"));
  expect(result.current.sheet?.name).toBe("Pike");
  expect(result.current).toMatchObject({ dirty: true, unsaved: false });
  expect(await draftWritten(id)).toBe(true);
  await vi.advanceTimersByTimeAsync(SHEET_SAVE_DELAY_MS - 1);
  expect((await getCharacter(id))?.name).toBeNull();

  await vi.advanceTimersByTimeAsync(1);
  await vi.waitFor(async () => expect((await getCharacter(id))?.name).toBe("Pike"));
  await vi.waitFor(async () => expect(await getDraft(id)).toBeUndefined());
  expect(result.current).toMatchObject({ dirty: false, unsaved: false });
  await deleteCharacter(id);
});

test("three sheet changes in 300 ms make one save, after the last one", async () => {
  const id = await addEmpty();
  await openCharacter(id);
  vi.useFakeTimers(SHEET_TIMERS);
  const saves = countRecordSaves();

  sheetRename("S");
  await vi.advanceTimersByTimeAsync(150);
  sheetRename("Sc");
  await vi.advanceTimersByTimeAsync(150);
  sheetRename("Scanlan");
  await vi.advanceTimersByTimeAsync(SHEET_SAVE_DELAY_MS - 1);
  expect(saves()).toBe(0);

  await vi.advanceTimersByTimeAsync(1);
  await vi.waitFor(async () => expect((await getCharacter(id))?.name).toBe("Scanlan"));
  await flushAutosave();
  expect(saves()).toBe(1);
  vi.restoreAllMocks();
  await deleteCharacter(id);
});

test("a sheet change with a pending builder change saves the two together, and the status stays Saved (ORC-488)", async () => {
  const id = await addEmpty();
  await openCharacter(id);
  vi.useFakeTimers(SHEET_TIMERS);
  const saves = countRecordSaves();

  setPlayer("Ashley");
  await vi.advanceTimersByTimeAsync(1000);
  sheetRename("Pike");
  expect(useCharacter.getState()).toMatchObject({ dirty: true, unsaved: false });
  await vi.advanceTimersByTimeAsync(SHEET_SAVE_DELAY_MS);
  await vi.waitFor(async () => expect((await getCharacter(id))?.name).toBe("Pike"));
  await flushAutosave();
  expect(((await getCharacter(id)) as CharacterRecord).entity.values?.details?.playerName).toBe("Ashley");
  expect(saves()).toBe(1);
  expect(useCharacter.getState()).toMatchObject({ dirty: false, unsaved: false });
  vi.restoreAllMocks();
  await deleteCharacter(id);
});

test("a builder change after a sheet change does not move the save of the sheet change", async () => {
  const id = await addEmpty();
  await openCharacter(id);
  vi.useFakeTimers(SHEET_TIMERS);

  const saves = countRecordSaves();
  /** True if the page asks before it unloads. */
  const asksBeforeUnload = () => !window.dispatchEvent(new Event("beforeunload", { cancelable: true }));

  expect(asksBeforeUnload()).toBe(false);
  sheetRename("Pike");
  expect(asksBeforeUnload()).toBe(true);
  await vi.advanceTimersByTimeAsync(200);
  setPlayer("Ashley");
  expect(useCharacter.getState().unsaved).toBe(false);
  await vi.advanceTimersByTimeAsync(SHEET_SAVE_DELAY_MS - 200 - 1);
  expect(saves()).toBe(0);
  await vi.advanceTimersByTimeAsync(1);
  await flushAutosave(); // waits for the save that the timer started; nothing more is pending
  expect(saves()).toBe(1);
  expect((await getCharacter(id))?.name).toBe("Pike");
  expect(asksBeforeUnload()).toBe(false);
  vi.restoreAllMocks();

  // A builder change alone still waits the long delay.
  setPlayer("Ashley J");
  await vi.advanceTimersByTimeAsync(AUTOSAVE_DELAY_MS - 1);
  expect(useCharacter.getState().dirty).toBe(true);
  await vi.advanceTimersByTimeAsync(1);
  await vi.waitFor(() => expect(useCharacter.getState().dirty).toBe(false));
  await deleteCharacter(id);
});

test("a sheet change that fails to save reports it, keeps its draft, shows as unsaved, and Save tries again", async () => {
  const id = await addEmpty();
  await openCharacter(id);
  vi.useFakeTimers(SHEET_TIMERS);

  sheetRename("Grog");
  expect(await draftWritten(id)).toBe(true);
  vi.spyOn(IDBObjectStore.prototype, "get").mockImplementationOnce(() => {
    throw new DOMException("Read failed", "UnknownError");
  });
  await vi.advanceTimersByTimeAsync(SHEET_SAVE_DELAY_MS);
  await vi.waitFor(() => expect(useStorage.getState().failed).toBe(true));
  expect(useCharacter.getState()).toMatchObject({ dirty: true, unsaved: true });
  expect(await getDraft(id)).toBeDefined();
  expect((await getCharacter(id))?.name).toBeNull();

  // The Save button calls flushAutosave.
  vi.restoreAllMocks();
  await flushAutosave();
  expect((await getCharacter(id))?.name).toBe("Grog");
  expect(useStorage.getState().failed).toBe(false);
  expect(useCharacter.getState()).toMatchObject({ dirty: false, unsaved: false });
  expect(await getDraft(id)).toBeUndefined();
  await deleteCharacter(id);
});

test("removing the open character closes it, and its pending save does not store it again", async () => {
  const id = await addEmpty();
  await openCharacter(id);
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });

  rename("Grog");
  await removeCharacter(id);
  expect(useCharacter.getState()).toMatchObject({ id: null, entity: null, dirty: false });
  await vi.advanceTimersByTimeAsync(AUTOSAVE_DELAY_MS);
  expect(await getCharacter(id)).toBeUndefined();
  expect(await getDraft(id)).toBeUndefined();
  expect((await listSummaries()).find((s) => s.id === id)).toBeUndefined();
});

test("opening a character recovers its draft", async () => {
  const id = await addEmpty();
  // As after a reload mid-edit: the draft is stored, the record not yet saved.
  const draft = { entity: named(empty().entity, "Scanlan"), play: { ...engine2014().NEW_PLAY, tempHp: 5 } };
  await saveDraft({ id, ...draft, updatedAt: "2026-10-03T00:00:00.000Z" });

  expect(await openCharacter(id)).toBe(true);
  expect(useCharacter.getState()).toMatchObject({ dirty: true, ...draft });
  await deleteCharacter(id);
});
