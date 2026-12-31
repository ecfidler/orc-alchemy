import "fake-indexeddb/auto";
import { beforeAll, expect, test, vi } from "vitest";
import { loadEngine2014, type StoredPlay, type StoredPlugin } from "../engine/engine-2014.ts";
import { sheetOf as sheetOfCharacter } from "../engine/sheet.ts";
import { strictCharacter } from "../engine/test-characters.ts";
import {
  type CharacterRecord,
  customHash,
  deleteCharacter,
  deleteDraft,
  getCharacter,
  getDraft,
  getOldCharacter,
  listSummaries,
  type OldCharacterRecord,
  saveCharacter,
  saveDraft,
  saveSummaries,
  summaryFingerprint,
  useStorage,
} from "./characters.ts";

beforeAll(() => loadEngine2014());

const sheetOf = (name: string) => sheetOfCharacter(strictCharacter(name));

const PLAY: StoredPlay = {
  currentHp: 7,
  tempHp: 0,
  deathSaves: { successes: 0, failures: 0 },
  hitDiceSpent: {},
  spent: {},
  slotsSpent: { regular: {}, pact: 0 },
  concentration: null,
  conditions: [],
  exhaustion: 0,
  inspiration: false,
};
const DRAFT = { entity: { selections: [{ key: "race" }] }, play: PLAY };

const envelopeOf = (id: string, name: string | null) => ({
  format: "dmv-character" as const,
  rules: "2014" as const,
  id,
  name,
  updatedAt: "2026-10-03T00:00:00.000Z",
  legacyId: null,
});
const record = (id: string, name: string | null): CharacterRecord => ({
  ...envelopeOf(id, name),
  version: 3,
  entity: { selections: [] },
  play: PLAY,
});

test("create, update, delete and list characters and their summaries", async () => {
  const fighter = sheetOf("fighter-3-wizard-2");
  await saveCharacter(record("a", fighter.name), fighter, "");
  const wizard = sheetOf("wizard-5");
  await saveCharacter(record("b", wizard.name), wizard, "");

  expect(await getCharacter("a")).toEqual(record("a", "Corvin Half-Elven"));
  expect(await listSummaries()).toEqual([
    {
      id: "a",
      rules: "2014",
      name: "Corvin Half-Elven",
      race: "Half-Elf",
      classes: [
        { key: "2014/fighter", name: "Fighter", level: 3 },
        { key: "2014/wizard", name: "Wizard", level: 2 },
      ],
      portrait: null,
      style: { pattern: "stripes", color: "gray", icon: "helmet" },
      updatedAt: "2026-10-03T00:00:00.000Z",
      fingerprint: "",
    },
    expect.objectContaining({ id: "b", rules: "2014", name: "Fimble Nackle" }),
  ]);

  // Saving again replaces the record and refreshes its summary.
  await saveCharacter({ ...record("a", "Corvin"), updatedAt: "2026-10-04T00:00:00.000Z" }, { ...fighter, name: "Corvin" }, "");
  expect((await getCharacter("a"))?.name).toBe("Corvin");
  expect((await listSummaries()).find((s) => s.id === "a")).toMatchObject({ name: "Corvin", updatedAt: "2026-10-04T00:00:00.000Z" });

  await saveDraft({ id: "a", ...DRAFT, updatedAt: "2026-10-04T00:00:00.000Z" });
  await deleteCharacter("a");
  expect(await getCharacter("a")).toBeUndefined();
  expect(await getDraft("a")).toBeUndefined();
  expect((await listSummaries()).map((s) => s.id)).toEqual(["b"]);
  await deleteCharacter("b");
  expect(useStorage.getState().inMemory).toBe(false);
});

test("rebuilt summaries are written only for records stored as they were built from", async () => {
  const fighter = sheetOf("fighter-3-wizard-2");
  for (const id of ["g", "h", "i"]) await saveCharacter(record(id, fighter.name), fighter, "old");
  // h is saved again and i is deleted after their rebuilds read them.
  await saveCharacter({ ...record("h", "Corvin"), updatedAt: "2026-10-04T00:00:00.000Z" }, { ...fighter, name: "Corvin" }, "old");
  await deleteCharacter("i");

  const wizard = sheetOf("wizard-5");
  await saveSummaries(["g", "h", "i"].map((id) => ({ record: record(id, wizard.name), sheet: wizard, fingerprint: "new" })));
  const summaries = await listSummaries();
  expect(summaries.find((s) => s.id === "g")).toMatchObject({ name: "Fimble Nackle", fingerprint: "new" });
  expect(summaries.find((s) => s.id === "h")).toMatchObject({ name: "Corvin", fingerprint: "old" });
  expect(summaries.find((s) => s.id === "i")).toBeUndefined();
  await deleteCharacter("g");
  await deleteCharacter("h");
});

test("a record's custom content is stored, and its summary has its hash in the fingerprint", async () => {
  const sheet = sheetOf("wizard-5");
  const custom = { "~:orcpub.dnd.e5/feats": { "~:keen-custom": { "~:key": "~:keen-custom", "~:name": "Keen Custom" } } };
  await saveCharacter({ ...record("k", sheet.name), custom }, sheet, "packs");
  expect(await getCharacter("k")).toEqual({ ...record("k", sheet.name), custom });
  const summary = (await listSummaries()).find((s) => s.id === "k");
  expect(summary).toMatchObject({ customHash: customHash(custom), fingerprint: summaryFingerprint("packs", customHash(custom)) });

  // Without custom content, the summary has the homebrew fingerprint alone.
  await saveCharacter(record("k", sheet.name), sheet, "packs");
  expect((await listSummaries()).find((s) => s.id === "k")).toMatchObject({ fingerprint: "packs" });
  expect((await listSummaries()).find((s) => s.id === "k")).not.toHaveProperty("customHash");

  await saveSummaries([{ record: { ...record("k", sheet.name), custom }, sheet, fingerprint: "new" }]);
  expect((await listSummaries()).find((s) => s.id === "k")).toMatchObject({ fingerprint: summaryFingerprint("new", customHash(custom)) });
  await deleteCharacter("k");
});

test("the old record that a save replaces is kept one time, and goes with its character", async () => {
  const sheet = sheetOf("wizard-5");
  const old: OldCharacterRecord = { ...envelopeOf("o", "Old"), version: 2, entity: { "~:orcpub.entity.strict/selections": [] } };
  await saveCharacter(record("o", sheet.name), sheet, "", old);
  expect(await getOldCharacter("o")).toEqual(old);
  await saveCharacter(record("o", sheet.name), sheet, "", { ...old, name: "Other" });
  await saveCharacter(record("o", sheet.name), sheet, "");
  expect(await getOldCharacter("o")).toEqual(old);
  await deleteCharacter("o");
  expect(await getOldCharacter("o")).toBeUndefined();
});

test("drafts are kept until deleted", async () => {
  const draft = { id: "c", ...DRAFT, updatedAt: "2026-10-03T00:00:00.000Z" };
  await saveDraft(draft);
  expect(await getDraft("c")).toEqual(draft);
  await deleteDraft("c");
  expect(await getDraft("c")).toBeUndefined();
});

test("a failed write is thrown and reported, and storage stays on IndexedDB", async () => {
  const sheet = sheetOf("wizard-5");
  await saveCharacter(record("d", sheet.name), sheet, "");

  // A function cannot be stored, so IndexedDB refuses this draft.
  await expect(saveDraft({ id: "d", ...DRAFT, custom: { notData: () => {} } as unknown as StoredPlugin, updatedAt: "" })).rejects.toThrow();
  expect(useStorage.getState()).toEqual({ inMemory: false, failed: true, outdated: false });
  expect((await getCharacter("d"))?.name).toBe("Fimble Nackle");

  useStorage.setState({ failed: false });
  await deleteCharacter("d");
});

test("a failed read is thrown but not reported as a failed save", async () => {
  // null is not an IndexedDB key, so the read is refused.
  await expect(getCharacter(null as unknown as string)).rejects.toThrow();
  expect(useStorage.getState()).toEqual({ inMemory: false, failed: false, outdated: false });
});

test("without IndexedDB, storage works in memory and says so", async () => {
  vi.resetModules();
  vi.stubGlobal("indexedDB", undefined);
  vi.spyOn(console, "warn").mockImplementation(() => {});
  try {
    const storage = await import("./characters.ts");
    const sheet = sheetOf("wizard-5");
    await storage.saveCharacter(record("m", sheet.name), sheet, "");

    expect(await storage.getCharacter("m")).toEqual(record("m", "Fimble Nackle"));
    const old: OldCharacterRecord = { ...envelopeOf("m", "Old"), version: 1, entity: {} };
    await storage.saveCharacter(record("m", sheet.name), sheet, "", old);
    await storage.saveCharacter(record("m", sheet.name), sheet, "", { ...old, name: "Other" });
    expect(await storage.getOldCharacter("m")).toEqual(old);
    expect((await storage.listSummaries()).map((s) => s.id)).toEqual(["m"]);
    expect(storage.useStorage.getState().inMemory).toBe(true);
  } finally {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  }
});

test("an upgrade in another tab closes this tab's database and says to reload", async () => {
  await getCharacter("any"); // opens this tab's connection
  const later = indexedDB.open("alchemy-5e", 99);
  await new Promise((resolve, reject) => {
    later.onsuccess = () => resolve(later.result.close());
    later.onerror = () => reject(later.error);
  });
  expect(useStorage.getState().outdated).toBe(true);
  await expect(getCharacter("any")).rejects.toThrow();
  useStorage.setState({ outdated: false });
});
