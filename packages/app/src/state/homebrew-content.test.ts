// What the content of the loaded packs does (state/homebrew.ts): missing content, packs with the same key, a save that the
// engine refuses, and the stored records, which change only when the user changes them.
import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { beforeEach, expect, test, vi } from "vitest";
import type { PackRecord } from "../storage/packs.ts";
import { reload } from "./test-homebrew.ts";

// Each test starts with an empty database.
beforeEach(() => {
  vi.stubGlobal("indexedDB", new IDBFactory());
  return () => vi.unstubAllGlobals();
});

// ORC-310: old packs can name :thunder-cannon, a weapon that no content has.
const THUNDER_CANNON_RACE = `{:orcpub.dnd.e5/races
 {:gearwright {:key :gearwright :name "Gearwright" :option-pack "Weapon Test" :speed 30 :size :medium
               :profs {:weapon-proficiency-options {:choose 1 :options {:longsword true :thunder-cannon true}}}}}}`;
const THUNDER_CANNON_ISSUE = 'The race "Gearwright" of Weapon Test uses the weapon "thunder-cannon", which is not loaded';

test("a file that names an unknown weapon loads as it is, and the import log names the weapon", async () => {
  const { useHomebrew, listPacks, keysOf } = await reload();
  await useHomebrew.getState().load("Weapon Test.orcbrew", THUNDER_CANNON_RACE);
  const { lastImport } = useHomebrew.getState();
  expect(lastImport?.log.changes).toEqual([]);
  expect(lastImport?.issues.map(({ kind, message }) => [kind, message])).toEqual([["unknown-weapon", THUNDER_CANNON_ISSUE]]);
  const [stored] = (await listPacks()) as PackRecord[];
  expect(JSON.stringify(stored.plugin)).toContain("thunder-cannon");
  expect(keysOf("races")).toContain("gearwright");
});

test("an import names the missing content of the packs of its own file only", async () => {
  const { useHomebrew, load } = await reload();
  await useHomebrew.getState().load("Weapon Test.orcbrew", THUNDER_CANNON_RACE);
  await load("warlock-test-content");
  expect(useHomebrew.getState().lastImport?.issues).toEqual([]);
  await useHomebrew.getState().load("Weapon Test.orcbrew", THUNDER_CANNON_RACE);
  expect(useHomebrew.getState().lastImport?.issues).toHaveLength(1);
});

test("the import log names no missing content of an item that the user skips", async () => {
  const { useHomebrew } = await reload();
  await useHomebrew.getState().load("First.orcbrew", THUNDER_CANNON_RACE.replace(" :thunder-cannon true", ""));
  await useHomebrew.getState().load("Weapon Test.orcbrew", THUNDER_CANNON_RACE);
  const [conflict] = useHomebrew.getState().pending!.result.conflicts;
  await useHomebrew.getState().resolveConflicts({ [conflict.id]: "skip" });
  expect(useHomebrew.getState().lastImport?.issues).toEqual([]);
});

test("a stored pack with an unknown weapon loads, and its record does not change", async () => {
  let app = await reload();
  const parsed = app.engine().parseOrcbrew(THUNDER_CANNON_RACE, { name: "Weapon Test" }).data!;
  const plugin = parsed["Weapon Test"];
  await app.savePacks([{ id: "Weapon Test", rules: "2014", enabled: true, disabledItems: [], plugin, updatedAt: "2026-11-01T00:00:00.000Z" }]);
  const before = JSON.stringify(await app.listPacks());

  app = await reload();
  await app.restorePacks();
  expect(app.useHomebrew.getState().quarantined).toEqual([]);
  expect(app.useHomebrew.getState().packs.map((p) => p.id)).toEqual(["Weapon Test"]);
  expect(app.keysOf("races")).toContain("gearwright");
  expect(JSON.stringify(await app.listPacks())).toBe(before);
});

test("a reload, and a second import of the same files, leave each stored record byte for byte as it was", { timeout: 60_000 }, async () => {
  let app = await reload();
  const files = ["warlock-test-content", "community-mezzoloth-race", "community-gmbinder-homebrew", "duplicate-external-a"];
  for (const file of files) await app.load(file);
  const before = JSON.stringify(await app.listPacks());

  app = await reload();
  await app.restorePacks();
  for (const file of files) await app.load(file);
  expect(app.useHomebrew.getState().pending).toBeNull();
  expect(JSON.stringify(await app.listPacks())).toBe(before);
});

test("an import over a loaded pack changes the record of the loaded pack only for the choice replace", async () => {
  const { useHomebrew, load, listPacks } = await reload();
  await load("duplicate-external-a");
  const [before] = await listPacks();
  for (const choice of ["rename", "replace"] as const) {
    await load("duplicate-external-b");
    const { conflicts } = useHomebrew.getState().pending!.result;
    await useHomebrew.getState().resolveConflicts(Object.fromEntries(conflicts.map((c) => [c.id, choice])));
    const [stored] = await listPacks();
    if (choice === "rename") expect(JSON.stringify(stored)).toBe(JSON.stringify(before));
    else expect((stored as PackRecord).plugin).not.toEqual((before as PackRecord).plugin);
    await useHomebrew.getState().remove("duplicate-external-b");
  }
});

const FEATS = "~:orcpub.dnd.e5/feats";
const CLASSES = "~:orcpub.dnd.e5/classes";
const SPELLS = "~:orcpub.dnd.e5/spells";
const SUBCLASSES = "~:orcpub.dnd.e5/subclasses";
const feat = (pack: string) => ({ "~:key": "~:keen", "~:name": `Keen of ${pack}`, "~:option-pack": pack });

test("of two loaded packs with the same key, a character gets the item of the last one that is on", async () => {
  const { useHomebrew, recordsOf } = await reload();
  for (const pack of ["A", "B"]) await useHomebrew.getState().saveItem(pack, FEATS, feat(pack));
  const name = () => recordsOf("feats").findLast(({ key }) => key === "keen")?.record.name;
  expect(name()).toBe("Keen of B");
  await useHomebrew.getState().setPackEnabled("B", false);
  expect(name()).toBe("Keen of A");
});

test("a class of a pack with the key of an SRD class takes its place, and the SRD class returns when the pack is off", async () => {
  const { useHomebrew, recordsOf } = await reload();
  const srd = recordsOf("classes").length;
  await useHomebrew.getState().saveItem("Mine", CLASSES, { "~:key": "~:fighter", "~:name": "Brawler", "~:option-pack": "Mine", "~:hit-die": 12 });
  const fighter = () => recordsOf("classes").filter(({ key }) => key === "fighter");
  expect(fighter().at(-1)?.record).toMatchObject({ name: "Brawler", hitDie: 12 });
  await useHomebrew.getState().setPackEnabled("Mine", false);
  expect(fighter().map(({ record }) => record.name)).toEqual(["Fighter"]);
  expect(recordsOf("classes")).toHaveLength(srd);
});

test("a save takes an item that names missing content, and an item that the engine leaves out stops no other one", async () => {
  const { useHomebrew, listPacks, keysOf } = await reload();
  const { saveItem, saveItems } = useHomebrew.getState();
  await saveItem("Mine", SUBCLASSES, { "~:key": "~:tides", "~:name": "Tides", "~:option-pack": "Mine", "~:class": "~:no-such-class" });
  // An imported pack can have a spell with no level. The Review interactivity page stores it with the other rows.
  const spell = { "~:key": "~:zap", "~:name": "Zap", "~:option-pack": "Mine", "~:school": "evocation" };
  await saveItems("Mine", [
    { contentType: FEATS, key: "~:keen", item: feat("Mine") },
    { contentType: SPELLS, key: "~:zap", item: spell },
  ]);
  const [stored] = (await listPacks()) as PackRecord[];
  expect(stored?.plugin).toMatchObject({ [SPELLS]: { "~:zap": spell }, [FEATS]: { "~:keen": feat("Mine") } });
  expect(keysOf("feats")).toContain("keen");
  expect(keysOf("spells")).not.toContain("zap");
});

test("a bundle with a pack that is not a map loads its other packs, and the log names the damaged one", async () => {
  const app = await reload();
  const text = JSON.stringify({ format: "dmv-export", version: 3, characters: [], homebrew: { damaged: 5, good: { [FEATS]: { "~:keen": feat("good") } } } });
  await app.useHomebrew.getState().loadBundle(app.readBundleHomebrew(text)!, "dmv-export.json");
  expect(app.useHomebrew.getState().packs.map((p) => p.id)).toEqual(["good"]);
  expect(app.useHomebrew.getState().lastImport).toMatchObject({
    success: true,
    packs: ["good"],
    skipped: [{ key: "damaged", errors: ["The pack is not a map"] }],
  });

  const none = JSON.stringify({ format: "dmv-export", version: 3, characters: [], homebrew: { damaged: 5 } });
  await app.useHomebrew.getState().loadBundle(app.readBundleHomebrew(none)!, "dmv-export.json");
  expect(app.useHomebrew.getState().lastImport).toMatchObject({ success: false, packs: [], log: { errors: ["No pack in the file is a map"] } });
  expect(app.useHomebrew.getState().packs.map((p) => p.id)).toEqual(["good"]);
});
