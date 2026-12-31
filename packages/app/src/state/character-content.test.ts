// The open character with homebrew and with its custom content (character.ts, ORC-54, ORC-115 and ORC-133).
import "fake-indexeddb/auto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeAll, expect, test, vi } from "vitest";
import { optionsOf } from "../engine/character-2014.ts";
import { CUSTOM_PACK, characterContent } from "../engine/custom.ts";
import { type Built2014, type Content, type Entity2014, engine2014, loadEngine2014, type StoredPlugin } from "../engine/engine-2014.ts";
import { sheetOf } from "../engine/sheet.ts";
import { setStyleChoice } from "../engine/sheet-style.ts";
import { strictCharacter } from "../engine/test-characters.ts";
import { customHash, deleteCharacter, getCharacter, getDraft, listSummaries, saveDraft, saveSummaries, summaryFingerprint } from "../storage/characters.ts";
import { addCharacter, checkStoredCharacter, flushAutosave, readCharacter, refreshSummaries, useCharacter, useOpenCharacter } from "./character.ts";
import { useHomebrew } from "./homebrew.ts";
import { closeCharacter, empty, loadPack, openCharacter, removePack } from "./test-open-character.ts";

beforeAll(() => loadEngine2014());
afterEach(closeCharacter);

const charactersDir = join(import.meta.dirname, "../../../../fixtures/characters");
const readExpected = (name: string) => JSON.parse(readFileSync(join(charactersDir, `${name}.expected.json`), "utf8"));

/** What the oracle has of a character that its pack changes, to compare with the build. */
function expectBuiltAs(built: Built2014 | null, name: string) {
  const expected = readExpected(name);
  expect(built).toMatchObject({
    name: expected["character-name"] ?? "",
    totalLevel: expected["total-levels"],
    classLevels: expected["class-level"],
    maxHitPoints: expected["max-hit-points"],
    initiative: expected.initiative,
    proficiencyBonus: expected["proficiency-bonus"],
  });
}

test("the open character builds with the loaded homebrew, and without it once the pack is removed", async () => {
  const { result } = renderHook(() => useOpenCharacter());
  act(() => useCharacter.getState().load("w", strictCharacter("warlock-10-drow")));
  const paths = ["race/elf/subrace", "background", "feats"];
  const optionCounts = () => paths.map((path) => result.current.selections!.find((s) => s.path.join("/") === path)?.optionCount);
  expect(optionCounts()).toEqual([1, 1, 1]);

  // The pack adds the Drow subrace, the Spy background and the Keen Mind feat.
  await act(() => loadPack("warlock-test-content"));
  expect(optionCounts()).toEqual([2, 2, 2]);
  expectBuiltAs(result.current.built, "warlock-10-drow");

  await act(() => removePack("warlock-test-content"));
  expect(optionCounts()).toEqual([1, 1, 1]);
});

test("a homebrew-only character has its pack's selections while the pack is loaded", async () => {
  const { result } = renderHook(() => useOpenCharacter());
  act(() => useCharacter.getState().load("i", strictCharacter("ironwrought-artificer-3")));
  const specialization = () => result.current.selections!.find((s) => s.key === "artificer-specialization");
  expect(specialization()).toBeUndefined();

  await act(() => loadPack("duplicate-external-b"));
  expect(specialization()?.selected).toEqual(["alchemist"]);
  expect(result.current.selections!.find((s) => s.key === "subrace")?.selected).toEqual(["envoy"]);
  expectBuiltAs(result.current.built, "ironwrought-artificer-3");

  await act(() => removePack("duplicate-external-b"));
  expect(specialization()).toBeUndefined();
});

// The homebrew golden characters (ORC-54): with the fixture's pack loaded, the build has the values of the oracle. The
// tests of @orc-alchemy/engine compare the full builds.
test.each([
  ["duplicate-external-b", "ironwrought-artificer-3"],
  ["warlock-test-content", "warlock-10-drow"],
  ["scaled-uses", "scaled-uses-fighter-6-barbarian-1"],
])("with %s loaded, %s builds as its expected.json", async (pack, fixture) => {
  const { result } = renderHook(() => useOpenCharacter());
  await act(() => loadPack(pack));
  act(() => useCharacter.getState().load("g", strictCharacter(fixture)));
  expectBuiltAs(result.current.built, fixture);
});

test.each([
  ["duplicate-external-a", () => strictCharacter("fighter-1"), "class", 12, 14],
  ["community-mezzoloth-race", () => strictCharacter("fighter-1"), "race", 9, 10],
  ["community-dandwiki-star-elf", () => strictCharacter("warlock-10-drow"), "race/elf/subrace", 1, 2],
  [
    "community-gmbinder-homebrew",
    () => ({ entity: engine2014().addClass(engine2014().emptyCharacter(), "cleric", { rules: "2014", packs: [] }) }),
    "class/cleric/levels/level-1/divine-domain",
    1,
    2,
  ],
])("%s adds its options while it is loaded", async (pack, character, path, without, withPack) => {
  const { result } = renderHook(() => useOpenCharacter());
  act(() => useCharacter.getState().load("p", character()));
  const optionCount = () => result.current.selections!.find((s) => s.path.join("/") === path)?.optionCount;
  expect(optionCount()).toBe(without);

  await act(() => loadPack(pack));
  expect(optionCount()).toBe(withPack);
  await act(() => removePack(pack));
  expect(optionCount()).toBe(without);
});

test("a character's summary is built with the loaded homebrew", async () => {
  await loadPack("duplicate-external-b");
  const id = await addCharacter(strictCharacter("ironwrought-artificer-3"));
  expect((await listSummaries()).find((s) => s.id === id)).toMatchObject({
    race: "Ironwrought",
    classes: [{ name: "Artificer (Alternate) (duplicate-external-b)", level: 3 }],
  });
  await deleteCharacter(id);
});

test("refreshSummaries rebuilds the summaries built with other homebrew, unless it is no longer current", async () => {
  await loadPack("duplicate-external-b");
  const id = await addCharacter(strictCharacter("ironwrought-artificer-3"));
  const summary = async () => (await listSummaries()).find((s) => s.id === id);
  const withPack = { race: "Ironwrought", fingerprint: useHomebrew.getState().fingerprint };
  expect(await summary()).toMatchObject(withPack);

  // Removing the pack leaves the summary as it was built.
  await removePack("duplicate-external-b");
  expect(await summary()).toMatchObject(withPack);

  await refreshSummaries(await listSummaries(), () => false);
  expect(await summary()).toMatchObject(withPack);

  await refreshSummaries(await listSummaries(), () => true);
  const rebuilt = await summary();
  expect(rebuilt).toMatchObject({ fingerprint: "" });
  expect(rebuilt?.race).not.toBe("Ironwrought");

  // Loading the pack again brings the homebrew race back.
  await loadPack("duplicate-external-b");
  await refreshSummaries(await listSummaries(), () => true);
  expect(await summary()).toMatchObject({ race: "Ironwrought", fingerprint: useHomebrew.getState().fingerprint });
  await deleteCharacter(id);
});

test("refreshSummaries gives a style to a summary from before ORC-652", async () => {
  const wizard = strictCharacter("wizard-5");
  const entity = setStyleChoice(wizard.entity, "color", "pink");
  const id = await addCharacter({ ...wizard, entity });
  const style = async () => (await listSummaries()).find((s) => s.id === id)?.style;
  const record = (await getCharacter(id))!;
  const { fingerprint } = useHomebrew.getState();
  await saveSummaries([{ record, sheet: { ...sheetOf({ ...wizard, entity }), style: undefined as never }, fingerprint }]);
  expect(await style()).toBeUndefined();

  await refreshSummaries(await listSummaries(), () => true);
  expect(await style()).toEqual({ pattern: "stars", color: "pink", icon: "book" });
  await deleteCharacter(id);
});

// Character-local content (ORC-133).
const FEATS = "~:orcpub.dnd.e5/feats";
const RACES = "~:orcpub.dnd.e5/races";
const customFeat = (description = "You are an expert.") => ({
  "~:key": "~:skill-expert-custom",
  "~:name": "Skill Expert Custom",
  "~:option-pack": CUSTOM_PACK,
  "~:description": description,
});
const CUSTOM_FEAT = { [FEATS]: { "~:skill-expert-custom": customFeat() } };
const CUSTOM_RACE = { [RACES]: { "~:gnome-custom": { "~:key": "~:gnome-custom", "~:name": "Gnome Custom", "~:option-pack": CUSTOM_PACK, "~:speed": 30 } } };
const PLAIN: Content = { homebrew: undefined };
const optionsWith = (custom: StoredPlugin) => optionsOf(characterContent(PLAIN, custom));
/** The feat selection of the Warlock of the fixture that has no pick. */
const LEVEL_8_FEATS = ["class", "warlock", "levels", "level-8", "asi-or-feat", "feat", "feats"];
const selectFeat = (entity: Entity2014) => engine2014().select(entity, LEVEL_8_FEATS, "skill-expert-custom", optionsWith(CUSTOM_FEAT));
const deselectFeat = (entity: Entity2014) => engine2014().clearChoice(entity, LEVEL_8_FEATS, "skill-expert-custom", optionsWith(CUSTOM_FEAT));

/** Stores a new character with this custom content, changed by mutate, through the open character and autosave. */
async function addWithCustom(character: { entity: Entity2014 }, custom: StoredPlugin, mutate: (e: Entity2014) => Entity2014 = (e) => e) {
  const id = await addCharacter(character);
  await openCharacter(id);
  useCharacter.getState().updateWithCustom(custom, ({ entity }) => ({ entity: mutate(entity) }));
  await flushAutosave();
  return id;
}

test("a character's custom feat is in its feat list and builds; another character neither lists it nor builds with it", async () => {
  const { result } = renderHook(() => useOpenCharacter());
  const feats = () => result.current.selections!.find((s) => s.path.join() === LEVEL_8_FEATS.join());
  const featOptions = () => feats()?.options.map((o) => o.name);
  const featNames = () =>
    Object.values(result.current.sheet!.features)
      .flat()
      .map((f) => f.name);

  const id = await addWithCustom(strictCharacter("warlock-10-drow"), CUSTOM_FEAT, selectFeat);
  expect((await getCharacter(id))?.custom).toEqual(CUSTOM_FEAT);
  const other = await addCharacter(strictCharacter("warlock-10-drow"));

  await act(() => openCharacter(id));
  expect(result.current.content).toEqual({ homebrew: undefined, custom: CUSTOM_FEAT });
  expect(featOptions()).toContain("Skill Expert Custom");
  expect(feats()?.selected).toContain("skill-expert-custom");
  expect(featNames()).toContain("Skill Expert Custom");

  // The other character, even with the key selected, has no such feat.
  await act(() => openCharacter(other));
  expect(useCharacter.getState().custom).toBeUndefined();
  expect(featOptions()).not.toContain("Skill Expert Custom");
  act(() => useCharacter.getState().load(other, { entity: selectFeat(useCharacter.getState().entity!) }));
  expect(featNames()).not.toContain("Skill Expert Custom");
  await deleteCharacter(id);
  await deleteCharacter(other);
});

test("saving a character that no longer selects its custom feat removes the feat from custom", async () => {
  const id = await addWithCustom(strictCharacter("warlock-10-drow"), { ...CUSTOM_FEAT, ...CUSTOM_RACE }, selectFeat);
  // The custom race is not selected, so the first save already drops it.
  expect((await getCharacter(id))?.custom).toEqual(CUSTOM_FEAT);
  expect(useCharacter.getState()).toMatchObject({ custom: CUSTOM_FEAT, dirty: false });

  useCharacter.getState().update(deselectFeat);
  await flushAutosave();
  const record = await getCharacter(id);
  expect(record).not.toHaveProperty("custom");
  expect((await listSummaries()).find((s) => s.id === id)).not.toHaveProperty("customHash");
  // The open character holds what was stored, and the prune is not a change to save.
  expect(useCharacter.getState()).toMatchObject({ custom: undefined, dirty: false });
  expect(await getDraft(id)).toBeUndefined();
  await deleteCharacter(id);
});

test("a change of custom content alone is saved, and a draft keeps the custom content with its entity", async () => {
  const id = await addWithCustom(strictCharacter("warlock-10-drow"), CUSTOM_FEAT, selectFeat);
  const changed = { [FEATS]: { "~:skill-expert-custom": customFeat("You are a true expert.") } };
  const { entity, play } = useCharacter.getState();
  useCharacter.getState().updateWithCustom(changed, () => ({}));
  expect(useCharacter.getState()).toMatchObject({ entity, custom: changed, dirty: true });
  await vi.waitFor(async () => expect((await getDraft(id))?.custom).toEqual(changed));
  await flushAutosave();
  expect((await getCharacter(id))?.custom).toEqual(changed);
  expect(await readCharacter(id)).toMatchObject({ dirty: false, character: { custom: changed } });

  // As after a reload mid-edit: the draft opens, dirty, with its own custom content.
  await saveDraft({ id, entity: entity!, play: play!, custom: CUSTOM_FEAT, updatedAt: "2026-11-15T00:00:00.000Z" });
  expect(await readCharacter(id)).toMatchObject({ dirty: true, character: { custom: CUSTOM_FEAT } });
  await openCharacter(id);
  expect(useCharacter.getState()).toMatchObject({ custom: CUSTOM_FEAT, dirty: true });
  await deleteCharacter(id);
});

test("the summary fingerprint changes with the custom content, and refreshSummaries rebuilds a stale summary with it", async () => {
  const summary = async (id: string) => (await listSummaries()).find((s) => s.id === id);
  const raceIs = (entity: Entity2014) => engine2014().select(entity, ["race"], "gnome-custom", optionsWith(CUSTOM_RACE));
  await loadPack("warlock-test-content");
  const withPack = useHomebrew.getState().fingerprint;
  const id = await addWithCustom(empty(), CUSTOM_RACE, raceIs);
  const hash = customHash(CUSTOM_RACE);
  expect(await summary(id)).toMatchObject({ race: "Gnome Custom", customHash: hash, fingerprint: summaryFingerprint(withPack, hash) });
  expect(summaryFingerprint(withPack, hash)).not.toBe(withPack);

  const renamed = { [RACES]: { "~:gnome-custom": { ...CUSTOM_RACE[RACES]["~:gnome-custom"], "~:name": "Deep Gnome Custom" } } };
  useCharacter.getState().updateWithCustom(renamed, () => ({}));
  await flushAutosave();
  const after = await summary(id);
  expect(after).toMatchObject({ race: "Deep Gnome Custom", customHash: customHash(renamed) });
  expect(after?.fingerprint).not.toBe(summaryFingerprint(withPack, hash));

  // A summary is current while the homebrew is as it was built with.
  await refreshSummaries(await listSummaries(), () => true);
  expect(await summary(id)).toEqual(after);

  // With other homebrew it is stale, and is rebuilt with its custom content.
  await removePack("warlock-test-content");
  await refreshSummaries(await listSummaries(), () => true);
  expect(await summary(id)).toMatchObject({
    race: "Deep Gnome Custom",
    customHash: customHash(renamed),
    fingerprint: summaryFingerprint("", customHash(renamed)),
  });
  await deleteCharacter(id);
});

test("checkStoredCharacter checks a stored character with its own custom content", async () => {
  const id = await addWithCustom(strictCharacter("warlock-10-drow"), CUSTOM_FEAT, selectFeat);
  const other = await addCharacter({ entity: selectFeat(strictCharacter("warlock-10-drow").entity) });
  expect((await checkStoredCharacter(id))?.map((u) => u.key)).not.toContain("skill-expert-custom");
  expect((await checkStoredCharacter(other))?.map((u) => u.key)).toContain("skill-expert-custom");
  await deleteCharacter(id);
  await deleteCharacter(other);
});
