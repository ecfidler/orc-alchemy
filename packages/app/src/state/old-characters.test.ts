// The records and the drafts of version 1 and 2 (ORC-543): the app converts one when it reads it, its first save writes
// version 3 and keeps the old record, and one that does not convert stays as it is.
import "fake-indexeddb/auto";
import { afterEach, beforeAll, expect, test, vi } from "vitest";
import { loadEngine } from "../engine/engine.ts";
import { engine2014 } from "../engine/engine-2014.ts";
import { usesChange } from "../engine/play-change.ts";
import { fromStrict, type OldEntity, strictCharacter, strictEntity, withOldValues } from "../engine/test-characters.ts";
import { afterActions } from "../engine/test-play.ts";
import { deleteCharacter, getCharacter, getDraft, getOldCharacter, listSummaries, type OldCharacterRecord, write } from "../storage/characters.ts";
import { checkStoredCharacter, flushAutosave, readCharacter, recordToExport, refreshSummaries, remapStoredCharacter, useCharacter } from "./character.ts";
import { closeCharacter, named, openCharacter } from "./test-open-character.ts";

const SURGE = "class/fighter/action-surge";

const oldRecord = (id: string, entity: OldEntity, more: Partial<OldCharacterRecord> = {}): OldCharacterRecord => ({
  format: "dmv-character",
  version: 2,
  rules: "2014",
  id,
  name: "Old name",
  updatedAt: "2026-10-03T00:00:00.000Z",
  legacyId: "17",
  entity,
  ...more,
});
/** fighter-11 with 12 hit points and Action Surge used, as an old record has them. */
const usedFighter = () =>
  withOldValues(strictEntity("fighter-11"), { "orcpub.dnd.e5.character/current-hit-points": 12, "orc-alchemy.play/spent": { [SURGE]: 1 } });
const USED = { currentHp: 12, spent: { [SURGE]: 1 } };

const store = (record: OldCharacterRecord) => write([{ store: "characters", put: record }]);
const rename = (name: string) => useCharacter.getState().update((entity) => named(entity, name));

/** A database of version 4, as an app before the change left it, with one character. */
function seedVersion4(record: OldCharacterRecord): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("alchemy-5e", 4);
    request.onupgradeneeded = () => {
      for (const name of ["characters", "summaries", "drafts", "packs", "magicItems", "formDrafts"]) request.result.createObjectStore(name, { keyPath: "id" });
      request.transaction!.objectStore("characters").put(record);
    };
    request.onsuccess = () => resolve(request.result.close());
    request.onerror = () => reject(request.error);
  });
}

beforeAll(async () => {
  await seedVersion4(oldRecord("seeded", usedFighter()));
  await loadEngine();
});
afterEach(async () => {
  await closeCharacter();
  vi.restoreAllMocks();
});

test("a character of a version 4 database opens with its play state, and stays as it is until its first save", async () => {
  const old = oldRecord("seeded", usedFighter());
  expect(await getCharacter("seeded")).toEqual(old);
  expect(await openCharacter("seeded")).toBe(true);
  const { entity, play } = fromStrict(usedFighter());
  expect(play).toMatchObject(USED);
  expect(useCharacter.getState()).toMatchObject({ entity, play, dirty: false });
  expect(await getCharacter("seeded")).toEqual(old);
  expect(await getOldCharacter("seeded")).toBeUndefined();

  rename("Vex");
  await flushAutosave();
  const saved = await getCharacter("seeded");
  expect(saved).toEqual({ ...old, version: 3, name: "Vex", updatedAt: saved!.updatedAt, entity: named(entity, "Vex"), play });
  expect(await getOldCharacter("seeded")).toEqual(old);
  expect((await listSummaries()).find(({ id }) => id === "seeded")).toMatchObject({ name: "Vex" });

  // A later save, and another old record with the id, leave the first one.
  rename("Vax");
  await flushAutosave();
  await store(oldRecord("seeded", strictEntity("wizard-5")));
  await openCharacter("seeded");
  rename("Percy");
  await flushAutosave();
  expect((await getCharacter("seeded"))?.name).toBe("Percy");
  expect(await getOldCharacter("seeded")).toEqual(old);

  await deleteCharacter("seeded");
  expect(await getCharacter("seeded")).toBeUndefined();
  expect(await getOldCharacter("seeded")).toBeUndefined();
});

test("an old draft opens with its changes, and its save keeps the old record", async () => {
  const old = oldRecord("draft", strictEntity("fighter-11"), { version: 1 });
  await store(old);
  await write([{ store: "drafts", put: { id: "draft", entity: usedFighter(), updatedAt: "2026-10-04T00:00:00.000Z" } as { id: string } }]);
  expect(await openCharacter("draft")).toBe(true);
  expect(useCharacter.getState()).toMatchObject({ dirty: true, play: USED });

  useCharacter.getState().sheetChange((character) => ({ play: afterActions(character, [usesChange(SURGE, 0)]).play }));
  await flushAutosave();
  expect(await getCharacter("draft")).toMatchObject({ version: 3, play: { currentHp: 12, spent: {} } });
  expect(await getOldCharacter("draft")).toEqual(old);
  expect(await getDraft("draft")).toBeUndefined();
  await deleteCharacter("draft");
});

test("the spent uses of Dungeon Master's Vault in a stored record do not come back", async () => {
  const uses = { "orcpub.dnd.e5.character/features-used": { "~:orcpub.dnd.e5.units/rest": { "~#set": ["Action Surge-0"] } } };
  await store(oldRecord("dmv", withOldValues(strictEntity("fighter-11"), uses)));
  expect((await readCharacter("dmv"))?.character.play).toEqual(engine2014().NEW_PLAY);
  await deleteCharacter("dmv");
});

test("a summary of an old record is built again, and the record stays as it is", async () => {
  const old = oldRecord("summary", usedFighter());
  await store(old);
  await write([{ store: "summaries", put: { id: "summary", fingerprint: "other" } as { id: string } }]);
  await refreshSummaries(await listSummaries(), () => true);
  expect((await listSummaries()).find(({ id }) => id === "summary")).toMatchObject({ classes: [{ key: "2014/fighter", level: 11 }], fingerprint: "" });
  expect(await getCharacter("summary")).toEqual(old);
  await deleteCharacter("summary");
});

test("a missing choice of an old record is found, and its replacement saves the new form", async () => {
  const old = oldRecord("remap", JSON.parse(JSON.stringify(strictEntity("fighter-1")).replace('"~:acolyte"', '"~:acolytee"')));
  await store(old);
  expect(await checkStoredCharacter("remap")).toMatchObject([{ kind: "background", key: "acolytee", path: ["background", "acolytee"] }]);
  expect(await getCharacter("remap")).toEqual(old);
  expect(await remapStoredCharacter("remap", ["background", "acolytee"], "acolyte")).toEqual([]);
  expect(await getCharacter("remap")).toMatchObject({ version: 3, legacyId: "17", entity: strictCharacter("fighter-1").entity });
  expect(await getOldCharacter("remap")).toEqual(old);
  await deleteCharacter("remap");
});

test("the file of an old record has the new form", async () => {
  const old = oldRecord("file", usedFighter());
  expect(recordToExport(old)).toEqual({ ...old, version: 3, ...fromStrict(usedFighter()) });
});

test("a record that does not convert stays as it is: it does not open, its file is the record, and its summary stays", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const old = oldRecord("bad", { "~:orcpub.entity.strict/selections": "text" });
  const summary = { id: "bad", name: "Old name", fingerprint: "other" };
  await store(old);
  await write([{ store: "summaries", put: summary }]);
  await expect(readCharacter("bad")).rejects.toThrow();
  await expect(checkStoredCharacter("bad")).rejects.toThrow();
  expect(recordToExport(old)).toBe(old);
  await refreshSummaries(await listSummaries(), () => true);
  expect(await listSummaries()).toContainEqual(summary);
  expect(await getCharacter("bad")).toEqual(old);
  expect(await getOldCharacter("bad")).toBeUndefined();
  await deleteCharacter("bad");
});
