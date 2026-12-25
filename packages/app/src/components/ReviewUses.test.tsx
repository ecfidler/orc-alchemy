// The Review interactivity page (ORC-207, ORC-547; docs/design/homebrew-forms.md, "Review uses page"): the count and the
// link in the import log and on My Content, the rows and their checkboxes, Save, which writes the checked rows as the
// form does, and the skipped rows, which stay in this browser only.
import "fake-indexeddb/auto";
import { answerConfirmDialog, confirmDialogOpen, optionNames, warnsBeforeUnload } from "@orc-alchemy/ui/testing";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeAll, beforeEach, expect, test } from "vitest";
import { itemAt } from "../engine/content.ts";
import { engine, loadEngine } from "../engine/engine.ts";
import { exportOrcbrew } from "../engine/orcbrew-export.ts";
import { sheetOf } from "../engine/sheet.ts";
import { buildCharacter } from "../engine/test-characters.ts";
import { toEdn } from "../engine/test-edn.ts";
import { orcbrewHomebrew, useHomebrew } from "../state/homebrew.ts";
import { reloadSkipped, SKIPPED_USES_KEY, setSkipped, useSkippedUses } from "../state/skipped-uses.ts";
import { listPacks } from "../storage/packs.ts";
import { usesRows } from "./builders/review-uses.ts";
import { choose, press, shown } from "./builders/test-picks.ts";
import {
  bigPlugin,
  RESOURCE_REVIEW_PACK,
  REVIEW_PACK,
  REVIEW_PACK_FILE,
  REVIEW_ROWS,
  resourceReviewPlugin,
  reviewOrcbrew,
  reviewPlugin,
} from "./builders/test-review-pack.ts";
import { SUGGESTION_PACK } from "./builders/test-suggestion-pack.ts";
import { suggestedFrequency } from "./builders/uses.ts";
import { CharacterSheet } from "./CharacterSheet.tsx";
import { HomebrewBuilder } from "./HomebrewBuilder.tsx";
import { ImportLog } from "./ImportLog.tsx";
import { MyContent } from "./MyContent.tsx";
import { PackPage } from "./PackPage.tsx";
import { ReviewUses } from "./ReviewUses.tsx";

beforeAll(() => loadEngine());
beforeEach(() => {
  localStorage.clear();
  reloadSkipped();
});
afterEach(async () => {
  cleanup();
  for (const { id } of useHomebrew.getState().packs) await useHomebrew.getState().remove(id);
  useHomebrew.setState({ lastImport: null, pending: null });
  localStorage.clear();
  reloadSkipped();
});

const RACES = "~:orcpub.dnd.e5/races";
const FEATS = "~:orcpub.dnd.e5/feats";
const LONG = "~:orcpub.dnd.e5.units/long-rest";
const PAGE = `/content/review-interactivity/${encodeURIComponent(REVIEW_PACK)}`;
const SUGGESTIONS = REVIEW_ROWS.filter(([, kind]) => kind === "suggestion").map(([name]) => name);
const HINTS = REVIEW_ROWS.filter(([, kind]) => kind === "hint").map(([name]) => name);
const countLine = (n: number) => `${n} features may have interactivity to set up. Review them`;

const importPack = () => useHomebrew.getState().load(REVIEW_PACK_FILE, reviewOrcbrew());
const stored = () => useHomebrew.getState().packs.find((p) => p.id === REVIEW_PACK)!;
type Plugin = Record<string, Record<string, Record<string, unknown>>>;
type Traits = Record<string, unknown>[];

function renderAt(path: string) {
  const router = createMemoryRouter(
    [
      { path: "/content", element: <MyContent /> },
      { path: "/content/pack/:pack", element: <PackPage /> },
      { path: "/import", element: <ImportLogPage /> },
      { path: "/content/review-interactivity/:pack", element: <ReviewUses /> },
      { path: "/content/edit/:type/:pack/:key", element: <HomebrewBuilder /> },
    ],
    { initialEntries: [path] },
  );
  render(<RouterProvider router={router} />);
  return router;
}
function ImportLogPage() {
  const lastImport = useHomebrew((state) => state.lastImport);
  return lastImport && <ImportLog result={lastImport} />;
}

/** The Save button of the page, which counts the rows that it writes: "Save 6 rows". */
const SAVE = /^Save \d+ rows?$/;
const box = (name: string) => screen.getByRole("checkbox", { name });
const rowsShown = () =>
  screen
    .queryAllByRole("checkbox")
    .filter((c) => !["All rows", "Show skipped"].includes(c.getAttribute("aria-label") ?? c.closest("label")?.textContent ?? ""));
const rowNames = () => REVIEW_ROWS.map(([name]) => name).filter((name) => screen.queryByRole("checkbox", { name }) !== null);
async function openPage() {
  const router = renderAt(PAGE);
  await screen.findByRole("checkbox", { name: "All rows" });
  return router;
}
/** Skips the row Sea Hag Tidal Surge, as an earlier Save would. */
const skipSeaHag = () => setSkipped(REVIEW_PACK, [usesRows(stored().plugin).find((r) => r.name === "Sea Hag Tidal Surge")!.id], []);
async function save() {
  fireEvent.click(screen.getByRole("button", { name: SAVE }));
  // The save reads the whole pack again. On a busy machine that takes more than the default 1 s.
  await screen.findByText(/^Saved \d+ rows?\./, {}, { timeout: 10_000 });
}

test("the import log says how many features may have uses, with a Review uses link to the pack's page", async () => {
  await importPack();
  expect(useHomebrew.getState().lastImport?.packs).toEqual([REVIEW_PACK]);
  const router = renderAt("/import");
  const list = await screen.findByRole("list", { name: "Suggested interactivity" });
  expect(list.textContent).toBe(countLine(REVIEW_ROWS.length));
  fireEvent.click(within(list).getByRole("link", { name: "Review them" }));
  await screen.findByRole("checkbox", { name: "All rows" });
  expect(router.state.location.pathname).toBe(PAGE);
});

test("a file with no such features shows no count; a file of two packs names each pack that has some", async () => {
  await useHomebrew.getState().load(
    "plain.orcbrew",
    toEdn({
      [RACES]: {
        "~:plain": {
          "~:key": "~:plain",
          "~:name": "Plain",
          "~:option-pack": "plain",
          "~:speed": 30,
          "~:size": "~:small",
          "~:traits": [{ "~:name": "Dark", "~:description": "You see in the dark." }],
        },
      },
    }),
  );
  renderAt("/import");
  await screen.findByRole("region", { name: "Import log" });
  expect(screen.queryByRole("list", { name: "Suggested interactivity" })).toBeNull();
  cleanup();

  await useHomebrew.getState().load("two.orcbrew", toEdn({ "Pack A": reviewPlugin("Pack A"), "Pack B": { [RACES]: {} } }));
  expect(useHomebrew.getState().lastImport?.packs).toEqual(["Pack A", "Pack B"]);
  renderAt("/import");
  const list = await screen.findByRole("list", { name: "Suggested interactivity" });
  expect(list.textContent).toBe(`Pack A: ${countLine(REVIEW_ROWS.length)}`);
  expect(within(list).getByRole("link", { name: "Review them in Pack A" }).getAttribute("href")).toBe("/content/review-interactivity/Pack%20A");
});

test("the import log offers the suggested uses: Add writes what Save on the Review uses page writes, and the hints stay (ORC-424)", async () => {
  await importPack();
  renderAt("/import");
  const offer = await screen.findByRole("region", { name: "Add the suggested interactivity" });
  expect(within(offer).getByRole("heading").textContent).toBe(`${SUGGESTIONS.length} features have suggested interactivity`);
  expect(offer.textContent).toContain(`Set ${HINTS.length} other features by hand on the Review page.`);
  expect(within(offer).getByRole("link", { name: "Review each one first" }).getAttribute("href")).toBe(PAGE);
  fireEvent.click(within(offer).getByRole("button", { name: `Add interactivity to the ${SUGGESTIONS.length} features` }));
  expect(await screen.findByText(`Added interactivity to ${SUGGESTIONS.length} features.`, {}, { timeout: 10_000 })).toBeTruthy();
  // The offer goes, and the line counts the features that stay: the hints.
  expect(screen.queryByRole("region", { name: "Add the suggested interactivity" })).toBeNull();
  expect(screen.getByRole("list", { name: "Suggested interactivity" }).textContent).toBe(countLine(HINTS.length));
  const fromOffer = stored().plugin;
  expect(usesRows(fromOffer).map((row) => row.name)).toEqual(HINTS);
  expect(localStorage.getItem(SKIPPED_USES_KEY)).toBeNull();
  cleanup();

  // The same file, saved on the Review uses page with its rows as they start.
  await useHomebrew.getState().remove(REVIEW_PACK);
  await importPack();
  await openPage();
  await save();
  expect(fromOffer).toEqual(stored().plugin);
});

test("the offer leaves out a skipped row, Not now hides it and stores nothing, and a file of two packs adds to each pack (ORC-424)", async () => {
  await importPack();
  skipSeaHag();
  const before = stored().plugin;
  renderAt("/import");
  const offer = await screen.findByRole("region", { name: "Add the suggested interactivity" });
  expect(within(offer).getByRole("heading").textContent).toBe(`${SUGGESTIONS.length - 1} features have suggested interactivity`);
  fireEvent.click(within(offer).getByRole("button", { name: "Not now" }));
  expect(screen.queryByRole("region", { name: "Add the suggested interactivity" })).toBeNull();
  expect(screen.getByRole("list", { name: "Suggested interactivity" }).textContent).toBe(countLine(REVIEW_ROWS.length - 1));
  expect(stored().plugin).toBe(before);
  cleanup();

  // A second pack with one race of its own, which has the features of the Tidecaller.
  await useHomebrew.getState().remove(REVIEW_PACK);
  const tidecaller = (reviewPlugin("Pack B") as Plugin)[RACES]["~:tidecaller"];
  const packB = { [RACES]: { "~:reefborn": { ...tidecaller, "~:key": "~:reefborn", "~:name": "Reefborn" } } };
  await useHomebrew.getState().load("two.orcbrew", toEdn({ "Pack A": reviewPlugin("Pack A"), "Pack B": packB }));
  expect(useHomebrew.getState().lastImport?.packs).toEqual(["Pack A", "Pack B"]);
  const suggested = (id: string) => usesRows(useHomebrew.getState().packs.find((p) => p.id === id)!.plugin).filter((row) => row.uses.kind === "suggestion");
  const count = suggested("Pack A").length + suggested("Pack B").length;
  expect(suggested("Pack B").length).toBeGreaterThan(0);
  renderAt("/import");
  const both = await screen.findByRole("region", { name: "Add the suggested interactivity" });
  // With two packs, the lines below the offer are the links to review each pack.
  expect(within(both).queryByRole("link", { name: "Review each one first" })).toBeNull();
  fireEvent.click(within(both).getByRole("button", { name: `Add interactivity to the ${count} features` }));
  await screen.findByText(`Added interactivity to ${count} features.`, {}, { timeout: 10_000 });
  expect([...suggested("Pack A"), ...suggested("Pack B")]).toEqual([]);
});

test("My Content and the page of the pack show the count and the link for a pack that has such features", async () => {
  await importPack();
  await useHomebrew.getState().saveItem("Other", RACES, { "~:key": "~:plain", "~:name": "Plain", "~:option-pack": "Other" });
  renderAt("/content");
  // The packs table has the count in the link of the row of the pack.
  const link = await screen.findByRole("link", { name: `Review ${REVIEW_ROWS.length} features in ${REVIEW_PACK}` });
  expect(link.textContent).toBe(`Review ${REVIEW_ROWS.length} features`);
  expect(link.getAttribute("href")).toBe(PAGE);
  expect(screen.queryByRole("link", { name: /^Review .* in Other$/ })).toBeNull();
  // The page of the pack has the line of the import log.
  cleanup();
  renderAt(`/content/pack/${encodeURIComponent(REVIEW_PACK)}`);
  expect(await screen.findByText(`${REVIEW_ROWS.length} features may have interactivity to set up.`, { exact: false })).toBeTruthy();
  expect(screen.getByRole("link", { name: "Review them" }).getAttribute("href")).toBe(PAGE);
});

test("the page lists the rows by item; a suggestion row starts checked, a hint row unchecked with No suggestion; opening it stores nothing", async () => {
  await importPack();
  const before = await listPacks();
  await openPage();
  expect(rowNames()).toEqual(REVIEW_ROWS.map(([name]) => name));
  expect(rowsShown()).toHaveLength(REVIEW_ROWS.length);
  for (const name of SUGGESTIONS) expect(box(name), name).toBeChecked();
  for (const name of HINTS) expect(box(name), name).not.toBeChecked();
  // Each row is in the section of its item, under the item's name.
  const race = screen.getByRole("region", { name: "Tidecaller (race)" });
  expect(within(race).getByRole("heading", { level: 2 }).textContent).toBe("Tidecaller race");
  // The matched sentence, with the phrase marked; the suggestion is in the uses control.
  const song = box("Tidecaller Song of Courage").closest(".grid")! as HTMLElement;
  expect([...song.querySelectorAll("mark")].map((m) => m.textContent)).toEqual(["As a bonus action", SUGGESTION_PACK[3].phrase]);
  expect(within(song).getByRole("button", { name: "Scaled" })).toHaveAttribute("aria-pressed", "true");
  expect(shown("Tidecaller Song of Courage equal to")).toBe("Charisma modifier");
  expect(shown("Tidecaller Song of Courage minimum")).toBe("1");
  expect(shown("Tidecaller Song of Courage type")).toBe("Bonus Action");
  // A hint row says so, and its control is None.
  const charm = box("Tidecaller Old Charm").closest(".grid")! as HTMLElement;
  expect(within(charm).getByText("No suggestion")).toBeTruthy();
  expect(within(charm).getByRole("button", { name: "None" })).toHaveAttribute("aria-pressed", "true");
  // No preview, and nothing stored.
  expect(screen.queryByRole("group", { name: /preview$/ })).toBeNull();
  // ORC-491: the count is beside Save in the bar at the foot of the window, and the box of all the rows is mixed.
  const bar = within(document.querySelector<HTMLElement>("[data-form-bar]")!);
  expect(bar.getByText(`${SUGGESTIONS.length} of ${REVIEW_ROWS.length} checked`)).toBeTruthy();
  expect(screen.getByRole("checkbox", { name: "All rows" })).toHaveAttribute("aria-checked", "mixed");
  expect(await listPacks()).toEqual(before);
});

test("All rows checks every row, and unchecks every row; a hint row becomes checked when the user fills its control", async () => {
  await importPack();
  await openPage();
  const all = screen.getByRole("checkbox", { name: "All rows" });
  expect(all).not.toBeChecked();
  fireEvent.click(all);
  for (const [name] of REVIEW_ROWS) expect(box(name)).toBeChecked();
  expect(all).toBeChecked();
  fireEvent.click(all);
  for (const [name] of REVIEW_ROWS) expect(box(name)).not.toBeChecked();

  press("Tidecaller Old Charm Interactivity", "Fixed");
  expect(box("Tidecaller Old Charm")).toBeChecked();
  expect(box("Tidecaller Wind Song")).not.toBeChecked();
});

test("Save writes :frequency and :type for the checked rows only; every other item and key stays", async () => {
  await importPack();
  const before = stored();
  await openPage();
  fireEvent.click(screen.getByRole("checkbox", { name: "All rows" }));
  fireEvent.click(screen.getByRole("checkbox", { name: "All rows" }));
  fireEvent.click(box("Tidecaller Tidal Surge"));
  fireEvent.click(box("Tide-Touched Feat"));
  // The user changes a suggestion, and fills a hint row.
  fireEvent.click(box("Sea Hag Song of Courage"));
  await choose("Sea Hag Song of Courage minimum", "None");
  press("Tidecaller Old Charm Interactivity", "Fixed");
  await choose("Tidecaller Old Charm amount", "3");
  await save();

  const plugin = reviewPlugin() as Plugin;
  const race = plugin[RACES]["~:tidecaller"];
  const traits = race["~:traits"] as Traits;
  traits[0] = { ...traits[0], "~:frequency": { "~:units": LONG, "~:amount": 1 }, "~:type": "~:action" };
  const charm = SUGGESTION_PACK.findIndex((f) => f.name === "Old Charm");
  traits[charm] = { ...traits[charm], "~:frequency": { "~:units": LONG, "~:amount": 3 } };
  plugin[FEATS]["~:tide-touched"] = { ...plugin[FEATS]["~:tide-touched"], "~:frequency": { "~:units": LONG, "~:amount": 1 }, "~:type": "~:action" };
  const hag = plugin["~:orcpub.dnd.e5/monsters"]["~:sea-hag"]["~:traits"] as Traits;
  hag[1] = { ...hag[1], "~:frequency": { "~:units": LONG, "~:amount": { "~:ability": "~:cha" } } };

  const after = stored();
  expect(after.plugin).toEqual(plugin);
  expect({ ...after, plugin: undefined, updatedAt: undefined }).toEqual({ ...before, plugin: undefined, updatedAt: undefined });
  expect((await listPacks()).find((p) => (p as { id: string }).id === REVIEW_PACK)).toEqual(after);
  // The saved rows go; the unchecked suggestion rows are skipped, and the hint rows stay.
  expect(rowNames()).toEqual(HINTS.filter((name) => name !== "Tidecaller Old Charm"));
});

test("a checked row with no uses stores nothing and counts as unchecked; None unchecks a row", async () => {
  await importPack();
  const before = stored();
  await openPage();
  // A hint row filled and then emptied is unchecked again.
  press("Tidecaller Old Charm Interactivity", "Fixed");
  expect(box("Tidecaller Old Charm")).toBeChecked();
  press("Tidecaller Old Charm Interactivity", "None");
  expect(box("Tidecaller Old Charm")).not.toBeChecked();
  // All rows checks the hint rows too, with no uses.
  fireEvent.click(screen.getByRole("checkbox", { name: "All rows" }));
  for (const name of HINTS) expect(box(name)).toBeChecked();
  // A suggestion row set to None is unchecked, and writes no type.
  press("Tidecaller Tidal Surge Interactivity", "None");
  expect(box("Tidecaller Tidal Surge")).not.toBeChecked();
  // Checked again by hand, it still has no uses.
  fireEvent.click(box("Tidecaller Tidal Surge"));
  expect(box("Tidecaller Tidal Surge")).toBeChecked();
  await save();
  expect(document.querySelector("[data-toast-status]")?.textContent).toBe(`Saved ${SUGGESTIONS.length - 1} rows. Skipped 1.`);

  const traits = (itemAt(stored().plugin, RACES, "~:tidecaller") as Record<string, Traits>)["~:traits"];
  const original = (reviewPlugin() as Plugin)[RACES]["~:tidecaller"]["~:traits"] as Traits;
  expect(traits[0]).toEqual(original[0]);
  for (const [i, f] of SUGGESTION_PACK.entries()) if (f.uses === "hint") expect(traits[i], f.name).toEqual(original[i]);
  expect(itemAt(stored().plugin, "~:orcpub.dnd.e5/backgrounds", "~:pearl-diver")).toEqual(
    itemAt(before.plugin, "~:orcpub.dnd.e5/backgrounds", "~:pearl-diver"),
  );
  // The suggestion row is skipped; the hint rows stay.
  expect(JSON.parse(localStorage.getItem(SKIPPED_USES_KEY)!)[REVIEW_PACK]).toEqual([expect.stringContaining("Tidal Surge")]);
  expect(rowNames()).toEqual(HINTS);
});

test("Show skipped keeps the user's changes to the rows", async () => {
  await importPack();
  skipSeaHag();
  await openPage();
  await choose("Tidecaller Song of Courage minimum", "None");
  fireEvent.click(box("Tidecaller Tidal Surge"));
  press("Tidecaller Old Charm Interactivity", "Fixed");
  fireEvent.click(screen.getByRole("checkbox", { name: "Show skipped" }));
  expect(box("Sea Hag Tidal Surge")).toBeVisible();
  fireEvent.click(screen.getByRole("checkbox", { name: "Show skipped" }));
  expect(shown("Tidecaller Song of Courage minimum")).toBe("None");
  expect(box("Tidecaller Tidal Surge")).not.toBeChecked();
  expect(box("Tidecaller Old Charm")).toBeChecked();
});

test("a failed save stores nothing, keeps the skipped rows as they were, and shows why", async () => {
  await importPack();
  skipSeaHag();
  await openPage();
  const before = stored();
  const records = await listPacks();
  const skipped = localStorage.getItem(SKIPPED_USES_KEY);
  // The store's own failure for a pack that is not stored.
  const saveItems = useHomebrew.getState().saveItems;
  useHomebrew.setState({ saveItems: (_pack, changes) => saveItems("Not Stored", changes) });
  try {
    fireEvent.click(box("Tidecaller Song of Courage"));
    fireEvent.click(screen.getByRole("button", { name: SAVE }));
    expect((await screen.findByRole("alert")).textContent).toBe("No pack named Not Stored");
  } finally {
    useHomebrew.setState({ saveItems });
  }
  expect(stored()).toEqual(before);
  expect(await listPacks()).toEqual(records);
  expect(localStorage.getItem(SKIPPED_USES_KEY)).toBe(skipped);
  // The rows are as the user left them.
  expect(box("Tidecaller Song of Courage")).not.toBeChecked();
  expect(screen.getByRole("button", { name: SAVE })).toBeEnabled();
});

test("a subclass feature's level is named by the class, as in the subclass form", async () => {
  const plugin = reviewPlugin() as Plugin;
  plugin["~:orcpub.dnd.e5/classes"]["~:wavecaller"]["~:name"] = "Caller of Waves";
  plugin["~:orcpub.dnd.e5/subclasses"]["~:deep-path"]["~:class"] = "~:wavecaller";
  await useHomebrew.getState().load(REVIEW_PACK_FILE, toEdn(plugin));
  await openPage();
  press("Deep Path Warding Hand Interactivity", "Scaled");
  const page = await optionNames(screen.getByRole("combobox", { name: "Deep Path Warding Hand equal to" }));
  expect(page).toContain(`Caller of Waves (${REVIEW_PACK}) level × n`);
  cleanup();
  renderAt(`/content/edit/subclass/${encodeURIComponent(REVIEW_PACK)}/deep-path`);
  await screen.findByRole("group", { name: "Feature 1 Interactivity" });
  press("Feature 1 Interactivity", "Scaled");
  expect(await optionNames(screen.getByRole("combobox", { name: "Feature 1 equal to" }))).toEqual(page);
});

test("what Save stores for a row equals what the form stores for the same choice", async () => {
  await importPack();
  await openPage();
  fireEvent.click(screen.getByRole("checkbox", { name: "All rows" }));
  fireEvent.click(screen.getByRole("checkbox", { name: "All rows" }));
  fireEvent.click(box("Tidecaller Song of Courage"));
  await save();
  const fromPage = itemAt(stored().plugin, RACES, "~:tidecaller");
  cleanup();

  // The same race in another pack, through the form: "Use this" on the uses and the type of feature 4.
  const pack = "Form Pack";
  await useHomebrew.getState().saveItem(pack, RACES, (reviewPlugin(pack) as Plugin)[RACES]["~:tidecaller"]);
  const router = renderAt(`/content/edit/race/${encodeURIComponent(pack)}/tidecaller`);
  fireEvent.click(await screen.findByRole("button", { name: "Feature 4 interactivity: Use this" }));
  fireEvent.click(screen.getByRole("button", { name: "Feature 4 type: Use this" }));
  const formSave = screen.getByRole<HTMLButtonElement>("button", { name: "Save" });
  await waitFor(() => expect(formSave.disabled).toBe(false));
  fireEvent.click(formSave);
  await waitFor(() => expect(router.state.location.pathname).toBe("/content"), { timeout: 10_000 });
  const fromForm = itemAt(useHomebrew.getState().packs.find((p) => p.id === pack)!.plugin, RACES, "~:tidecaller");
  expect(fromForm).toEqual({ ...fromPage, "~:option-pack": pack });
});

test("after Save, the sheet shows the bubble of a saved feature, and an .orcbrew export has the uses and nothing about skipped rows", async () => {
  await importPack();
  await openPage();
  fireEvent.click(box("Tidecaller Mist Walk"));
  await save();

  // Every suggestion of the race is stored as the form's "Use this" writes it, but the skipped one.
  const traits = (itemAt(stored().plugin, RACES, "~:tidecaller") as Record<string, Traits>)["~:traits"];
  for (const [i, f] of SUGGESTION_PACK.entries()) {
    const expected = typeof f.uses === "object" && f.uses !== null && f.name !== "Mist Walk" ? suggestedFrequency(f.uses) : undefined;
    expect(traits[i]["~:frequency"], f.name).toEqual(expected);
  }

  // The engine evaluates a character of the race: Tidal Surge is an action with 1 use for each long rest.
  const homebrew = useHomebrew.getState().homebrew!;
  const character = buildCharacter([], [[["race"], "tidecaller"]], undefined, { homebrew });
  const sheet = sheetOf(character, { homebrew });
  expect(sheet.features.actions.find((f) => f.name === "Tidal Surge")?.uses).toEqual({
    amount: 1,
    recharge: "Long rest",
    units: "long-rest",
    name: "Tidal Surge",
    spent: 0,
  });
  expect(sheet.features.traits.find((f) => f.name === "Mist Walk")?.uses).toBeUndefined();
  cleanup();
  render(<CharacterSheet sheet={sheet} />);
  const bubble = screen.getByRole("group", { name: "Tidal Surge" });
  expect(within(bubble).getByRole("img", { name: "Tidal Surge uses spent: 0 of 1" }).querySelectorAll(".ui-slot-circle")).toHaveLength(1);
  expect(within(bubble).getByText("Long rest")).toBeTruthy();

  // The export has the uses, reads back equal, and says nothing of the skipped row.
  expect(localStorage.getItem(SKIPPED_USES_KEY)).toContain("Mist Walk");
  const exported = exportOrcbrew(orcbrewHomebrew(), { pack: REVIEW_PACK });
  if (!("text" in exported)) throw new Error("The pack did not export");
  expect(exported.text).toContain(":frequency");
  expect(exported.text).not.toMatch(/skip/i);
  expect(engine().parseOrcbrew(exported.text, { name: REVIEW_PACK }).data![REVIEW_PACK]).toEqual(stored().plugin);
  expect(JSON.stringify(stored())).not.toMatch(/skip/i);
});

test("a skipped row does not come back after a reload, comes back with Show skipped, and the count leaves it out", async () => {
  await importPack();
  await openPage();
  fireEvent.click(box("Tidecaller Mist Walk"));
  fireEvent.click(box("Reefborn Second Breath"));
  await save();
  expect(screen.queryByRole("checkbox", { name: "Tidecaller Mist Walk" })).toBeNull();
  cleanup();

  // A reload: the skipped rows are read again from this browser.
  useSkippedUses.setState({}, true);
  reloadSkipped();
  await openPage();
  expect(rowNames()).toEqual(HINTS);
  expect(screen.getByRole("checkbox", { name: "Show skipped" })).not.toBeChecked();
  fireEvent.click(screen.getByRole("checkbox", { name: "Show skipped" }));
  expect(rowNames()).toEqual(
    REVIEW_ROWS.map(([name]) => name).filter((name) => HINTS.includes(name) || ["Tidecaller Mist Walk", "Reefborn Second Breath"].includes(name)),
  );
  // A skipped row shows as skipped, and starts unchecked.
  expect(box("Tidecaller Mist Walk")).not.toBeChecked();
  expect(within(box("Tidecaller Mist Walk").closest(".grid")! as HTMLElement).getByText("Skipped")).toBeTruthy();

  // Checking a skipped row and saving stores it, and it is skipped no more.
  fireEvent.click(box("Tidecaller Mist Walk"));
  await save();
  expect(localStorage.getItem(SKIPPED_USES_KEY)).not.toContain("Mist Walk");
  expect(localStorage.getItem(SKIPPED_USES_KEY)).toContain("Second Breath");
  cleanup();

  // My Content counts the rows that stay: the hints. The skipped row is not counted.
  renderAt("/content");
  expect((await screen.findByRole("link", { name: `Review ${HINTS.length} features in ${REVIEW_PACK}` })).textContent).toBe(`Review ${HINTS.length} features`);
});

test("an unchecked hint row is not skipped after Save; deleting the pack forgets its skipped rows", async () => {
  await importPack();
  await openPage();
  fireEvent.click(box("Sea Hag Tidal Surge"));
  await save();
  expect(rowNames()).toEqual(HINTS);
  expect(JSON.parse(localStorage.getItem(SKIPPED_USES_KEY)!)).toEqual({ [REVIEW_PACK]: [expect.stringContaining("Tidal Surge")] });
  await useHomebrew.getState().remove(REVIEW_PACK);
  expect(localStorage.getItem(SKIPPED_USES_KEY)).toBeNull();
});

test("a pack with no rows says so with a link back; a pack that is not stored says so", async () => {
  await useHomebrew.getState().saveItem("Plain", RACES, { "~:key": "~:plain", "~:name": "Plain", "~:option-pack": "Plain" });
  renderAt("/content/review-interactivity/Plain");
  expect(await screen.findByText("No feature in this pack has interactivity to be reviewed.")).toBeTruthy();
  expect(screen.getByRole("link", { name: "Back to My Content" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: /^Save/ })).toBeNull();
  cleanup();
  renderAt("/content/review-interactivity/Nope");
  expect(await screen.findByRole("heading", { name: "There is no pack Nope" })).toBeTruthy();
  expect(screen.getByText("The pack was possibly deleted from this browser.")).toBeTruthy();
  expect(screen.getByRole("link", { name: "Back to My Content" })).toBeTruthy();
});

const LEAVE = "The interactivity on this page has changes that are not saved. Leave anyway?";
const back = () => fireEvent.click(screen.getByRole("link", { name: "Back to My Content" }));

test("a changed row asks before the user leaves; Stay keeps it, and a row set back as it started is not a change", async () => {
  await importPack();
  const router = await openPage();
  expect(warnsBeforeUnload()).toBe(false);
  fireEvent.click(box("Sea Hag Tidal Surge"));
  expect(warnsBeforeUnload()).toBe(true);
  back();
  expect(await answerConfirmDialog("Stay")).toBe(LEAVE);
  expect(router.state.location.pathname).toBe(PAGE);
  expect(box("Sea Hag Tidal Surge")).not.toBeChecked();
  fireEvent.click(box("Sea Hag Tidal Surge"));
  expect(warnsBeforeUnload()).toBe(false);
  back();
  expect(await confirmDialogOpen()).toBe(false);
  await waitFor(() => expect(router.state.location.pathname).toBe("/content"));
});

test("Leave goes on; after Save and after Show skipped the page leaves without a dialog", async () => {
  await importPack();
  let router = await openPage();
  fireEvent.click(box("Sea Hag Tidal Surge"));
  back();
  expect(await answerConfirmDialog("Leave")).toBe(LEAVE);
  await waitFor(() => expect(router.state.location.pathname).toBe("/content"));
  cleanup();
  router = await openPage();
  fireEvent.click(box("Sea Hag Tidal Surge"));
  await save();
  expect(warnsBeforeUnload()).toBe(false);
  fireEvent.click(screen.getByRole("checkbox", { name: "Show skipped" }));
  expect(warnsBeforeUnload()).toBe(false);
  back();
  expect(await confirmDialogOpen()).toBe(false);
  await waitFor(() => expect(router.state.location.pathname).toBe("/content"));
});

test("a pack of 1,104 features shows its 224 rows", { timeout: 60_000 }, async () => {
  await useHomebrew.getState().load("Big Pack.orcbrew", toEdn(bigPlugin()));
  renderAt("/content/review-interactivity/Big%20Pack");
  await screen.findByRole("checkbox", { name: "All rows" });
  expect(rowsShown()).toHaveLength(224);
  fireEvent.click(box("Race 1 Tidal Surge"));
  expect(box("Race 1 Tidal Surge")).not.toBeChecked();
  expect(screen.getByText("111 of 224 checked")).toBeTruthy();
});

test("a pack stored before gets the rows of a resource and its options; Change edits the resource; Save writes them, and a skipped row stays skipped (ORC-480)", async () => {
  // The pack as an app before ORC-480 stored it: each item written as it is, with no import.
  for (const [type, of] of Object.entries(resourceReviewPlugin() as Plugin).reverse())
    for (const item of Object.values(of)) await useHomebrew.getState().saveItem(RESOURCE_REVIEW_PACK, type, item);
  renderAt(`/content/review-interactivity/${encodeURIComponent(RESOURCE_REVIEW_PACK)}`);
  await screen.findByRole("checkbox", { name: "All rows" });
  const row = (name: string) => box(name).closest(".grid") as HTMLElement;
  expect(
    within(row("Tinker Steam Engine")).getByText(/^A resource: 2 steam points \(4 at level 5, 6 at level 11\), short rest\. It has 10 options\.$/),
  ).toBeTruthy();
  expect(row("Tinker Gear Box").querySelector("s")?.textContent).toBe("1 use, long rest");
  expect(screen.getByRole("button", { name: "Save 16 rows" })).toBeTruthy();

  // An option waits for the row of its new resource.
  fireEvent.click(box("Tinker Steam Engine"));
  expect(box("Tinker Vent")).toHaveAttribute("aria-disabled", "true");
  expect(within(row("Tinker Vent")).getByText("This row needs the resource of the row “Steam Engine”. Check that row first.")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Save 9 rows" })).toBeTruthy();
  fireEvent.click(box("Tinker Steam Engine"));
  expect(box("Tinker Vent")).not.toHaveAttribute("aria-disabled", "true");

  // Change opens the fields of the resource card; a change asks before the user leaves.
  fireEvent.click(screen.getByRole("button", { name: "Tinker Focus Reserve: Change" }));
  fireEvent.change(screen.getByRole("textbox", { name: "Tinker Focus Reserve resource name" }), { target: { value: "Focus Well" } });
  expect(warnsBeforeUnload()).toBe(true);
  fireEvent.click(box("Clockwork Path Cog Reserve"));
  // Overdrive comes after Steam Engine and Focus Reserve, whose features Save takes out of :traits.
  fireEvent.click(box("Tinker Overdrive"));
  await save();
  const plugin = useHomebrew.getState().packs.find((p) => p.id === RESOURCE_REVIEW_PACK)!.plugin as Plugin;
  const tinker = plugin["~:orcpub.dnd.e5/classes"]["~:tinker"];
  expect((tinker["~:orc-alchemy.content/resources"] as Traits).map((r) => r["~:name"])).toEqual(["Steam Engine", "Focus Well", "Gear Box"]);
  expect((tinker["~:traits"] as Traits).find((t) => t["~:name"] === "Vent")?.["~:orc-alchemy.content/cost"]).toBeDefined();
  expect(plugin["~:orcpub.dnd.e5/subclasses"]["~:clockwork-path"]["~:orc-alchemy.content/resources"]).toBeUndefined();
  cleanup();

  // The saved rows are gone; the skipped rows stay skipped after a reload, also Overdrive, whose feature moved.
  reloadSkipped();
  renderAt(`/content/review-interactivity/${encodeURIComponent(RESOURCE_REVIEW_PACK)}`);
  expect(await screen.findByText("Show skipped (2)")).toBeTruthy();
  for (const name of ["Clockwork Path Cog Reserve", "Tinker Overdrive"]) expect(screen.queryByRole("checkbox", { name })).toBeNull();
});
