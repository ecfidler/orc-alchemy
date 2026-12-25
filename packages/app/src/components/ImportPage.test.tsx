import { renameKey } from "@orc-alchemy/engine/2014/orcbrew";
import "fake-indexeddb/auto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { pickOption } from "@orc-alchemy/ui/testing";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { IDBFactory } from "fake-indexeddb";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, expect, test, vi } from "vitest";
import { MI, magicItem } from "../compendium/test-magic-items.ts";
import { evaluationOf } from "../engine/character-2014.ts";
import { engine2014, loadEngine2014, type StoredMap, type StoredPlugin } from "../engine/engine-2014.ts";
import { unresolvedChoices } from "../engine/unresolved.ts";
import { useHomebrew } from "../state/homebrew.ts";
import { type CharacterRecord, listCharacters } from "../storage/characters.ts";
import type { PackRecord } from "../storage/packs.ts";
import { ImportPage } from "./ImportPage.tsx";

afterEach(async () => {
  cleanup();
  for (const { id } of useHomebrew.getState().packs) await useHomebrew.getState().remove(id);
  for (const { id } of useHomebrew.getState().magicItems) await useHomebrew.getState().removeMagicItem(id);
  useHomebrew.setState({ lastImport: null, pending: null });
});

const fixturesDir = join(import.meta.dirname, "../../../../fixtures");
const orcbrewDir = join(fixturesDir, "orcbrew");
const orcbrew = (file: string) => readFileSync(join(orcbrewDir, file), "utf8");

/** Renders the Import page, with a stand-in sheet page to open. */
function renderPage(Page = ImportPage) {
  const router = createMemoryRouter(
    [
      { path: "/import", element: <Page /> },
      { path: "/sheet/:id", element: <h1>Sheet page</h1> },
    ],
    { initialEntries: ["/import"] },
  );
  render(<RouterProvider router={router} />);
}

function choose(label: string, name: string, text: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { files: [new File([text], name)] } });
}

/** The titles of the log's sections, in order. */
const sectionTitles = (log: HTMLElement) => Array.from(log.querySelectorAll("summary"), (s) => s.textContent);

test("the page shows the three steps in order: homebrew, bundle, one character", () => {
  renderPage();
  expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
    "1. Homebrew",
    "2. All characters (dmv-export.json)",
    "3. One character",
  ]);
});

test("a chosen pack is listed with its import log, and the list points to My Content", async () => {
  renderPage();
  choose("Load homebrew file", "warlock-test-content.orcbrew", orcbrew("warlock-test-content.orcbrew"));

  await screen.findByRole("listitem", { name: "warlock-test-content" });
  const log = screen.getByRole("region", { name: "Import log" });
  expect(within(log).getByRole("heading").textContent).toBe("Import log: warlock-test-content.orcbrew");
  expect(within(log).getByRole("status").textContent).toMatch(/^✅ Import successful/);
  expect(within(log).getByText("No issues found. The import completed cleanly.")).toBeTruthy();
  expect(screen.getByRole("link", { name: "My Content" }).getAttribute("href")).toBe("/content");
});

// ORC-69: each drift fixture's automatic fixes are listed, in the old import log's sections.
test.each([
  ["drift-01-nil-nil-pairs", ["Text and key fixes (1)"]],
  ["drift-02-disabled-nil", ["Text and key fixes (1)"]],
  ["drift-03-empty-pack-names", ["Text and key fixes (1)", "Other automatic fixes (2)"]],
  ["drift-04-trailing-commas", ["Text and key fixes (1)"]],
  ["drift-05-unicode", ["Text and key fixes (1)"]],
  ["drift-06-missing-names", ["Field fixes (2 items)"]],
  ["drift-07-missing-fields", ["Field fixes (2 items)"]],
  ["drift-08-multi-plugin", []],
  ["drift-09-size-forms", []],
  ["drift-10-ability-key-forms", ["Text and key fixes (3)"]],
  ["drift-11-skill-options-without-choose", ["Text and key fixes (1)"]],
  ["drift-12-ability-key-places", ["Text and key fixes (8)"]],
])("%s imports and its log lists its automatic fixes", async (name, titles) => {
  renderPage();
  choose("Load homebrew file", `${name}.orcbrew`, orcbrew(`${name}.orcbrew`));

  const log = await screen.findByRole("region", { name: "Import log" });
  expect(within(log).getByRole("status").textContent).toMatch(/^✅ Import successful/);
  expect(sectionTitles(log)).toEqual(titles);
  const changes = useHomebrew.getState().lastImport!.log.changes;
  // Each change is one list item, and a field fix also lists each item it filled.
  const details = changes.reduce((n, c) => n + ((c as { details?: unknown[] }).details?.length ?? 0), 0);
  expect(log.querySelectorAll("li")).toHaveLength(changes.length + details);
  if (titles.length === 0) expect(within(log).getByText("No issues found. The import completed cleanly.")).toBeTruthy();
});

test("a field fix names each item and the fields it filled", async () => {
  renderPage();
  choose("Load homebrew file", "drift-07-missing-fields.orcbrew", orcbrew("drift-07-missing-fields.orcbrew"));

  const log = await screen.findByRole("region", { name: "Import log" });
  const items = Array.from(log.querySelectorAll("li li"), (li) => li.textContent);
  expect(items).toEqual(["unfinished-bolt (spells): filled name, level, school", "unnamed-class (classes): filled name"]);
});

test.each(["community-dandwiki-star-elf", "community-mezzoloth-race"])("the community pack %s imports with nothing to report", async (name) => {
  renderPage();
  choose("Load homebrew file", `${name}.orcbrew`, orcbrew(`${name}.orcbrew`));

  expect(await screen.findByRole("listitem", { name })).toBeTruthy();
  const log = screen.getByRole("region", { name: "Import log" });
  expect(within(log).getByText("No issues found. The import completed cleanly.")).toBeTruthy();
});

test("the log lists the content that a pack names and that is not loaded (ORC-543)", async () => {
  const name = "community-gmbinder-homebrew";
  renderPage();
  choose("Load homebrew file", `${name}.orcbrew`, orcbrew(`${name}.orcbrew`));

  expect(await screen.findByRole("listitem", { name })).toBeTruthy();
  const log = screen.getByRole("region", { name: "Import log" });
  expect(sectionTitles(log)).toEqual(["Missing content (2 items)"]);
  const items = within(log)
    .getAllByRole("listitem")
    .map((item) => item.textContent);
  expect(items).toContain(`Waves Domain in ${name}: shape-water, snilloc-s-snowball-swarm, wall-of-water, watery-sphere, maelstrom`);
  expect(within(log).queryByText("No issues found. The import completed cleanly.")).toBeNull();
});

test("a file that does not parse lists no pack, and its log gives the error", async () => {
  renderPage();
  choose("Load homebrew file", "broken.orcbrew", "{:orcpub.dnd.e5/spells {:fireball");

  const log = await screen.findByRole("region", { name: "Import log" });
  expect(within(log).getByRole("status").textContent).toMatch(/^⚠️ Could not read file/);
  expect(sectionTitles(log)).toEqual(["Errors (1)"]);
  expect(within(log).getByText("Unclosed '{', expected '}'")).toBeTruthy();
  expect(screen.queryByRole("list", { name: "Homebrew packs" })).toBeNull();
});

const withInvalidItem =
  '{:orcpub.dnd.e5/spells {:good {:name "Good" :level 1 :school "evocation" :option-pack "p"} :bad {:name "Bad" :level 1 :school "evocation" :option-pack 5}}}';

test("progressive by default: an invalid item is skipped and listed, and the rest loads", async () => {
  renderPage();
  choose("Load homebrew file", "p.orcbrew", withInvalidItem);

  const log = await screen.findByRole("region", { name: "Import log" });
  expect(sectionTitles(log)).toEqual(["Skipped items (1)"]);
  expect(within(log).getByText(/^bad/).closest("li")!.textContent).toMatch(/option-pack/);
  expect(await screen.findByRole("listitem", { name: "p" })).toBeTruthy();
});

test("strict: an invalid item stops the whole file, and its log gives the errors", async () => {
  renderPage();
  fireEvent.click(screen.getByRole("checkbox", { name: /^Import nothing from the file/ }));
  choose("Load homebrew file", "p.orcbrew", withInvalidItem);

  const log = await screen.findByRole("region", { name: "Import log" });
  expect(within(log).getByRole("status").textContent).toMatch(/^⚠️ Invalid orcbrew file/);
  expect(sectionTitles(log)).toEqual(["Errors (1)"]);
  expect(screen.queryByRole("list", { name: "Homebrew packs" })).toBeNull();
});

test("a stored pack that could not be read shows a warning, and the other packs are listed", async () => {
  vi.stubGlobal("indexedDB", new IDBFactory());
  vi.resetModules();
  try {
    const { savePacks } = await import("../storage/packs.ts");
    const { ImportPage } = await import("./ImportPage.tsx");
    const good: PackRecord = { id: "good", rules: "2014", enabled: true, disabledItems: [], plugin: {}, updatedAt: "" };
    await savePacks([good, { ...good, id: "bad", plugin: "not a map" as unknown as StoredPlugin }]);

    renderPage(ImportPage);
    const warning = await screen.findByRole("alert", { name: "Unreadable homebrew packs" });
    expect(warning.textContent).toBe(
      "The homebrew pack bad could not be read, so it is not used. It is kept in this browser as it is. The record is not a stored pack.",
    );
    expect(within(screen.getByRole("list", { name: "Homebrew packs" })).getByRole("listitem", { name: "good" })).toBeTruthy();
  } finally {
    vi.unstubAllGlobals();
  }
});

const fighter = () => readFileSync(join(fixturesDir, "characters/fighter-1.strict.json"), "utf8");

test("a pasted character opens its sheet", async () => {
  renderPage();
  const button = screen.getByRole<HTMLButtonElement>("button", { name: "Import pasted character" });
  expect(button.disabled).toBe(true);
  fireEvent.change(screen.getByLabelText("Paste the text of a character file"), { target: { value: fighter() } });
  fireEvent.click(button);

  expect(await screen.findByRole("heading", { name: "Sheet page" })).toBeTruthy();
});

test("pasted text that is not a character says why under step 3", async () => {
  renderPage();
  fireEvent.change(screen.getByLabelText("Paste the text of a character file"), { target: { value: "<html>Not found</html>" } });
  fireEvent.click(screen.getByRole("button", { name: "Import pasted character" }));

  const step = screen.getByRole("region", { name: "One character" });
  expect((await within(step).findByRole("alert")).textContent).toBe("This file is not JSON or EDN");
});

test("the bundle step refuses a single character, and points to step 3", async () => {
  renderPage();
  choose("Import dmv-export.json", "fighter.json", fighter());

  const step = screen.getByRole("region", { name: "All characters (dmv-export.json)" });
  expect((await within(step).findByRole("alert")).textContent).toBe("This is not a dmv-export.json file. To import one character, use step 3.");
});

test("the character step refuses a bundle, and points to step 2", async () => {
  renderPage();
  choose("Import character file", "dmv-export.json", JSON.stringify({ format: "dmv-export", version: 1, characters: [JSON.parse(fighter())] }));

  const step = screen.getByRole("region", { name: "One character" });
  expect((await within(step).findByRole("alert")).textContent).toBe("This is a dmv-export.json file. Import it in step 2.");
});

test("a file with no pack the engine can read shows its error in the log, in place of the earlier file's log", async () => {
  renderPage();
  choose("Load homebrew file", "warlock-test-content.orcbrew", orcbrew("warlock-test-content.orcbrew"));
  await screen.findByRole("heading", { name: "Import log: warlock-test-content.orcbrew" });

  choose("Load homebrew file", "bad.orcbrew", '{"bad" 5}');
  expect(await screen.findByRole("heading", { name: "Import log: bad.orcbrew" })).toBeTruthy();
  const log = screen.getByRole("region", { name: "Import log" });
  expect(within(log).getByRole("status").textContent).toMatch(/No pack in the file is a map/);
});

test("a bundle lists its characters, and its packs' log shows under step 1", async () => {
  await loadEngine2014();
  const { data } = engine2014().parseOrcbrew(orcbrew("warlock-test-content.orcbrew"), { name: "warlock-test-content" });
  const bundle = { format: "dmv-export", version: 1, characters: [JSON.parse(fighter())], homebrew: data };

  renderPage();
  choose("Import dmv-export.json", "dmv-export.json", JSON.stringify(bundle));

  const imported = await screen.findByRole("region", { name: "Imported characters" });
  expect(within(imported).getByRole("heading").textContent).toBe("Imported 1 character");
  expect(within(imported).getByText("Loaded 1 homebrew pack")).toBeTruthy();
  expect(within(screen.getByRole("region", { name: "Import log" })).getByRole("heading").textContent).toBe("Import log: dmv-export.json");
});

test("a bundle's magic items load before its characters, so their keys resolve; an invalid item is skipped and named", async () => {
  const edn = readFileSync(join(fixturesDir, "magic-items/custom-items.edn"), "utf8");
  const invalid = { "~:orcpub.dnd.e5.magic-items/name": "Broken Shield", "~:orcpub.dnd.e5.magic-items/type": 7 };
  const character = JSON.parse(readFileSync(join(fixturesDir, "characters/fighter-5-custom-magic-items.strict.json"), "utf8"));
  const bundle = { format: "dmv-export", version: 1, characters: [character], magicItems: [edn, invalid] };

  renderPage();
  choose("Import dmv-export.json", "dmv-export.json", JSON.stringify(bundle));

  const imported = await screen.findByRole("region", { name: "Imported characters" });
  expect(within(imported).getByRole("heading").textContent).toBe("Imported 1 character");
  expect(within(imported).getByText("Loaded 4 magic items")).toBeTruthy();
  expect(within(imported).queryByRole("list", { name: /^Missing choices/ })).toBeNull();
  expect(within(imported).getByRole("alert").textContent).toMatch(/^Magic item skipped: Broken Shield: .*type is invalid/);
  expect(useHomebrew.getState().magicItems.map((r) => r.id)).toEqual(["circlet-of-the-hawk", "emberbrand", "pearl-of-stillwater", "wardens-plate"]);
});

test("the import result has the line of the abilities to review, when a magic item of the file has a suggestion (ORC-569)", async () => {
  const horn = magicItem("Horn of Dawn", "wondrous-item", {
    [`${MI}rarity`]: "~:rare",
    [`${MI}description`]: "Once used, it can't be used again until the next dawn.",
  });
  const plain = magicItem("Plain Ring", "ring", { [`${MI}rarity`]: "~:common", [`${MI}description`]: "A plain ring." });
  const importItems = async (magicItems: StoredMap[], loaded: string) => {
    choose("Import dmv-export.json", "dmv-export.json", JSON.stringify({ format: "dmv-export", version: 1, characters: [], magicItems }));
    await screen.findByText(loaded);
  };
  const line = () => screen.queryByText(/may have active abilities/);

  renderPage();
  await importItems([horn, plain], "Loaded 2 magic items");
  expect(line()?.textContent).toBe("1 magic item may have active abilities to track during play. Review it");
  expect(screen.getByRole("link", { name: "Review it" }).getAttribute("href")).toBe("/content/review-abilities");
  // The stored horn still has a suggestion, but no item of this file has one.
  await importItems([plain], "Loaded 1 magic item");
  expect(line()).toBeNull();
});

// ORC-70: duplicate-external-b over -a has four key conflicts, custom-lineage among them.
async function loadAThenB() {
  renderPage();
  choose("Load homebrew file", "duplicate-external-a.orcbrew", orcbrew("duplicate-external-a.orcbrew"));
  await screen.findByRole("listitem", { name: "duplicate-external-a" });
  choose("Load homebrew file", "duplicate-external-b.orcbrew", orcbrew("duplicate-external-b.orcbrew"));
  return screen.findByRole("region", { name: "Resolve key conflicts" });
}

const apply = () => screen.getByRole<HTMLButtonElement>("button", { name: /^(Apply and import|Choose for each conflict)/ });

test("a file with key conflicts stores nothing until each conflict has a choice", async () => {
  const step = await loadAThenB();
  expect(within(step).getByRole("heading").textContent).toBe("Key conflicts in duplicate-external-b.orcbrew");
  const groups = within(step).getAllByRole("group");
  expect(groups).toEqual(
    ["classes: artificer", "classes: monster-hunter", "subclasses: artillerist", "races: custom-lineage"].map((name) =>
      within(step).getByRole("group", { name }),
    ),
  );
  expect(screen.queryByRole("listitem", { name: "duplicate-external-b" })).toBeNull();
  expect(apply().disabled).toBe(true);
  expect(apply().textContent).toBe("Choose for each conflict (0 of 4)");
  // The user must act, so a stuck note says so above the step.
  const note = () => screen.queryAllByRole("note").find((n) => n.textContent?.startsWith("Choose for each conflict"));
  expect(note()?.textContent).toBe("Choose for each conflict (0 of 4) before import.");

  const lineage = within(step).getByRole("group", { name: "races: custom-lineage" });
  expect(
    within(lineage).getByText("Imported: Custom Lineage (Variant) from duplicate-external-b. Already in the app: Custom Lineage from duplicate-external-a."),
  ).toBeTruthy();
  fireEvent.click(within(lineage).getByRole("radio", { name: "Replace the one from duplicate-external-a with the imported one" }));
  expect(apply().textContent).toBe("Choose for each conflict (1 of 4)");
  expect(note()?.textContent).toBe("Choose for each conflict (1 of 4) before import.");
  fireEvent.click(within(step).getByRole("button", { name: "Rename all" }));
  expect(note()).toBeUndefined();
});

test("Rename all, then Apply, imports the file with its keys renamed and lists the renames in the log", async () => {
  const step = await loadAThenB();
  fireEvent.click(within(step).getByRole("button", { name: "Rename all" }));
  const lineage = within(step).getByRole("group", { name: "races: custom-lineage" });
  expect(within(lineage).getByRole("radio", { name: "Rename the imported one to custom-lineage-duplicate-external-b" })).toBeChecked();
  fireEvent.click(apply());

  expect(await screen.findByRole("listitem", { name: "duplicate-external-b" })).toBeTruthy();
  expect(screen.queryByRole("region", { name: "Resolve key conflicts" })).toBeNull();
  const log = screen.getByRole("region", { name: "Import log" });
  expect(sectionTitles(log)).toEqual(["Key renames (4)", "Text and key fixes (1)"]);
  expect(Array.from(log.querySelectorAll("li"), (li) => li.textContent)).toContain(
    "Renamed key custom-lineage to custom-lineage-duplicate-external-b in duplicate-external-b",
  );
  expect(useHomebrew.getState().homebrew!["duplicate-external-b"]).toHaveProperty(["~:orcpub.dnd.e5/races", "~:custom-lineage-duplicate-external-b"]);
});

test("Skip all, then Apply, imports the file without its conflicting items", async () => {
  const step = await loadAThenB();
  fireEvent.click(within(step).getByRole("button", { name: "Skip all" }));
  fireEvent.click(apply());

  expect(await screen.findByRole("listitem", { name: "duplicate-external-b" })).toBeTruthy();
  const b = useHomebrew.getState().homebrew!["duplicate-external-b"] as Record<string, StoredMap>;
  expect(b["~:orcpub.dnd.e5/races"]?.["~:custom-lineage"]).toBeUndefined();
  expect(useHomebrew.getState().homebrew!["duplicate-external-a"]).toHaveProperty(["~:orcpub.dnd.e5/races", "~:custom-lineage"]);
});

test("choices made one key at a time apply each to its own conflict", async () => {
  const step = await loadAThenB();
  fireEvent.click(within(step).getByRole("button", { name: "Skip all" }));
  const pick = (group: string, radio: string) => fireEvent.click(within(within(step).getByRole("group", { name: group })).getByRole("radio", { name: radio }));
  pick("classes: artificer", "Rename the imported one to artificer-duplicate-external-b");
  pick("races: custom-lineage", "Replace the one from duplicate-external-a with the imported one");
  fireEvent.click(apply());

  expect(await screen.findByRole("listitem", { name: "duplicate-external-b" })).toBeTruthy();
  const { homebrew } = useHomebrew.getState();
  expect(homebrew!["duplicate-external-b"]).toHaveProperty(["~:orcpub.dnd.e5/classes", "~:artificer-duplicate-external-b"]);
  expect(homebrew!["duplicate-external-b"]).not.toHaveProperty(["~:orcpub.dnd.e5/classes", "~:monster-hunter"]);
  expect(homebrew!["duplicate-external-b"]).toHaveProperty(["~:orcpub.dnd.e5/races", "~:custom-lineage"]);
  expect(homebrew!["duplicate-external-a"]).not.toHaveProperty(["~:orcpub.dnd.e5/races", "~:custom-lineage"]);
  expect(homebrew!["duplicate-external-a"]).toHaveProperty(["~:orcpub.dnd.e5/classes", "~:monster-hunter"]);
});

test("an external conflict that a choice on the file's own duplicates settles asks for no choice", async () => {
  await loadEngine2014();
  const a = engine2014().parseOrcbrew(orcbrew("duplicate-external-a.orcbrew"), { name: "duplicate-external-a" });
  const pack = a.data!["duplicate-external-a"];
  renderPage();
  choose("Load homebrew file", "duplicate-external-a.orcbrew", orcbrew("duplicate-external-a.orcbrew"));
  await screen.findByRole("listitem", { name: "duplicate-external-a" });
  choose("Load homebrew file", "xy.orcbrew", engine2014().orcbrewToEdn({ x: pack, y: pack }));
  const step = await screen.findByRole("region", { name: "Resolve key conflicts" });

  const settled = within(step).getAllByText(/settles this one/);
  expect(settled.length).toBeGreaterThan(0);
  const groups = within(step).getAllByRole("group");
  expect(apply().textContent).toBe(`Choose for each conflict (0 of ${groups.length - settled.length})`);
  fireEvent.click(within(step).getByRole("button", { name: "Rename all" }));
  fireEvent.click(apply());

  expect(await screen.findByRole("listitem", { name: "x" })).toBeTruthy();
  expect(engine2014().parseOrcbrew(engine2014().orcbrewToEdn(useHomebrew.getState().homebrew!)).conflicts).toEqual([]);
});

// ORC-131: a copy with the old app's off flag does not keep the key, and the step says which copy is off.
test("an internal conflict marks the copy that is off, and names the on pack as the one that keeps the key", async () => {
  const pack = (name: string, flag = "") => `"${name}" {${flag}:orcpub.dnd.e5/feats {:keen {:key :keen :name "Keen" :option-pack "${name}"}}}`;
  renderPage();
  choose("Load homebrew file", "ab.orcbrew", `{${pack("A")} ${pack("B", ":disabled? true ")}}`);
  const step = await screen.findByRole("region", { name: "Resolve key conflicts" });

  expect(within(step).getByText("In more than one pack of the file: Keen in A; Keen in B (disabled).")).toBeTruthy();
  expect(within(step).getByRole("radio", { name: "Rename the one in B to keen-b" })).toBeTruthy();
  expect(within(step).getByRole("radio", { name: "Skip: keep only the one in A" })).toBeTruthy();
});

test("Cancel import stores nothing of the file", async () => {
  const step = await loadAThenB();
  fireEvent.click(within(step).getByRole("button", { name: "Cancel import" }));

  expect(screen.queryByRole("region", { name: "Resolve key conflicts" })).toBeNull();
  expect(screen.queryByRole("listitem", { name: "duplicate-external-b" })).toBeNull();
  expect(screen.getByRole("listitem", { name: "duplicate-external-a" })).toBeTruthy();
});

// ORC-71: missing content on character import.
const r8 = () => readFileSync(join(fixturesDir, "legacy/r8-unresolved-keys.strict.json"), "utf8");
const unresolvedKeys = (name = "Unit Seven") =>
  within(screen.getByRole("list", { name: `Missing choices for ${name}` }))
    .getAllByRole("listitem")
    // The text nodes of the row are "{label}: {key}"; the Remap controls are elements after them.
    .map((li) =>
      [...li.childNodes]
        .filter((n) => n.nodeType === Node.TEXT_NODE)
        .map((n) => n.textContent)
        .join(""),
    );

/** duplicate-external-b, parsed, with its races and subraces renamed as given. */
function dupB(renames: { contentType: "orcpub.dnd.e5/races" | "orcpub.dnd.e5/subraces"; from: string; to: string }[]) {
  const b = engine2014().parseOrcbrew(orcbrew("duplicate-external-b.orcbrew"), { name: "duplicate-external-b" }).data!;
  return renames.reduce((h, r) => renameKey(h, { pack: "duplicate-external-b", ...r }), b);
}

async function importR8() {
  choose("Import character file", "r8-unresolved-keys.json", r8());
  await screen.findByRole("list", { name: "Missing choices for Unit Seven" });
}

test("a character with unresolved keys lists them; after its pack loads, Check again clears the list", async () => {
  renderPage();
  await importR8();
  expect(unresolvedKeys()).toEqual(["Race: ironwrought", "Subrace: envoy", "Class: artificer", "Subclass: alchemist"]);
  expect(screen.queryByRole("combobox")).toBeNull(); // no packs loaded, so no suggestions

  choose("Load homebrew file", "duplicate-external-b.orcbrew", orcbrew("duplicate-external-b.orcbrew"));
  await screen.findByRole("listitem", { name: "duplicate-external-b" });
  fireEvent.click(screen.getByRole("button", { name: "Check again" }));

  await waitFor(() => expect(screen.queryByRole("list", { name: "Missing choices for Unit Seven" })).toBeNull());
  expect(screen.queryByRole("button", { name: "Check again" })).toBeNull();
});

test("Remap gives the option the chosen suggestion, saves the character, and lists what still does not resolve", async () => {
  await loadEngine2014();
  // duplicate-external-b with its race ironwrought renamed to ironwrought-v2, which the engine suggests for ironwrought.
  const renamed = dupB([{ contentType: "orcpub.dnd.e5/races", from: "ironwrought", to: "ironwrought-v2" }]);
  renderPage();
  choose("Load homebrew file", "b-v2.orcbrew", engine2014().orcbrewToEdn(renamed));
  await screen.findByRole("listitem", { name: "duplicate-external-b" });
  await importR8();
  expect(unresolvedKeys()).toEqual(["Race: ironwrought", "Subrace: envoy"]);

  const remap = screen.getByRole<HTMLButtonElement>("button", { name: "Remap ironwrought" });
  expect(remap.disabled).toBe(true);
  await pickOption(screen.getByRole("combobox", { name: "Replacement for ironwrought" }), /^Ironwrought.*\(ironwrought-v2/);
  fireEvent.click(remap);

  await waitFor(() => expect(screen.queryByRole("list", { name: "Missing choices for Unit Seven" })).toBeNull());
  const record = (await listCharacters()).sort((a, b) => a.updatedAt.localeCompare(b.updatedAt)).at(-1)!;
  expect(JSON.stringify(record.entity)).toContain('"ironwrought-v2"');
  expect(unresolvedChoices(evaluationOf((record as CharacterRecord).entity, { homebrew: useHomebrew.getState().homebrew }))).toEqual([]);
});

test("character-test-2 lists its content keys and its other options", async () => {
  renderPage();
  choose("Import character file", "character-test-2.json", readFileSync(join(fixturesDir, "legacy/character-test-2.strict.json"), "utf8"));
  await screen.findByRole("list", { name: "Missing choices for Unnamed character" });
  expect(unresolvedKeys("Unnamed character")).toEqual([
    "Background: noble",
    "Feat: ritual-caster",
    "Subclass: eldritch-knight",
    "Option: armor-of-resistance-half-plate",
    "Option: animal-handling",
    "Option: intimidation",
  ]);
});

test("a key under another unresolved key offers no remap until that one resolves", async () => {
  await loadEngine2014();
  // duplicate-external-b with its subrace envoy renamed, so envoy has a suggestion while its race ironwrought does not resolve.
  const renamed = dupB([
    { contentType: "orcpub.dnd.e5/races", from: "ironwrought", to: "steelborn" },
    { contentType: "orcpub.dnd.e5/subraces", from: "envoy", to: "envoy-v2" },
  ]);
  renderPage();
  choose("Load homebrew file", "b-renamed.orcbrew", engine2014().orcbrewToEdn(renamed));
  await screen.findByRole("listitem", { name: "duplicate-external-b" });
  await importR8();

  const envoy = within(screen.getByRole("list", { name: "Missing choices for Unit Seven" }))
    .getAllByRole("listitem")
    .find((li) => li.textContent!.startsWith("Subrace: envoy"))!;
  expect(within(envoy).queryByRole("button", { name: "Remap envoy" })).toBeNull();
  expect(envoy.textContent).toContain("To remap it, first remap its race or load the pack that has it.");
});

// ORC-130: the engine gets a background by the key of its name, so a stored key that differs is never used.
test("the import log warns of a background whose key is not the key of its name", async () => {
  renderPage();
  const pack = `{:orcpub.dnd.e5/backgrounds {:old-spy {:key :old-spy :name "Spy" :option-pack "Keys"} :thieves-friend {:key :thieves-friend :name "Thieves' Friend" :option-pack "Keys"}}}`;
  choose("Load homebrew file", "keys.orcbrew", pack);
  const log = await screen.findByRole("region", { name: "Import log" });
  const warnings = within(log).getByText("Background keys (1)").closest("details")!;
  // A warning needs nothing from the user: warning text, not a stuck note.
  expect(within(log).getByText("Background keys (1)").className).toContain("text-warning");
  expect(within(log).queryByRole("note")).toBeNull();
  expect(
    within(warnings)
      .getAllByRole("listitem")
      .map((li) => li.textContent),
  ).toEqual(["Spy in keys has the key old-spy. A character gets it by the key spy."]);

  // The same file again changes no pack, and the warning stays.
  choose("Load homebrew file", "keys.ORCBREW", pack);
  await waitFor(() => expect(useHomebrew.getState().lastImport?.fileName).toBe("keys.ORCBREW"));
  expect(useHomebrew.getState().packs.map((p) => p.id)).toEqual(["keys"]);
  expect(within(screen.getByRole("region", { name: "Import log" })).getByText("Background keys (1)")).toBeTruthy();
});
