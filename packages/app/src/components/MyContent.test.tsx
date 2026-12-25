import { validateForExport } from "@orc-alchemy/engine/2014/orcbrew";
import "fake-indexeddb/auto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { answerConfirmDialog, pickOption } from "@orc-alchemy/ui/testing";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { IDBFactory } from "fake-indexeddb";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeAll, expect, test, vi } from "vitest";
import { evaluationOf, optionsOf } from "../engine/character-2014.ts";
import { allPackItems, packContents } from "../engine/content.ts";
import { engine2014, loadEngine2014, type StoredMap, type StoredPlugin } from "../engine/engine-2014.ts";
import { strictCharacter } from "../engine/test-characters.ts";
import { flash, useFlash } from "../state/flash.ts";
import { useHomebrew } from "../state/homebrew.ts";
import { listPacks, type PackRecord } from "../storage/packs.ts";
import { MyContent } from "./MyContent.tsx";
import { PackPage } from "./PackPage.tsx";

const downloads = vi.hoisted(() => [] as { name: string; text: string }[]);
vi.mock("./Export.tsx", () => ({ downloadText: (name: string, text: string) => downloads.push({ name, text }) }));

beforeAll(() => loadEngine2014());

afterEach(async () => {
  cleanup();
  vi.unstubAllGlobals();
  downloads.length = 0;
  for (const { id } of useHomebrew.getState().packs) await useHomebrew.getState().remove(id);
  for (const { id } of useHomebrew.getState().magicItems) await useHomebrew.getState().removeMagicItem(id);
  useHomebrew.setState({ lastImport: null, pending: null });
});

const fixturesDir = join(import.meta.dirname, "../../../../fixtures");
const orcbrewDir = join(fixturesDir, "orcbrew");
const orcbrewFiles = readdirSync(orcbrewDir).filter((f) => f.endsWith(".orcbrew"));
const orcbrew = (file: string) => readFileSync(join(orcbrewDir, file), "utf8");
const load = (file: string) => useHomebrew.getState().load(file, orcbrew(file));

/** The address of the page of a pack. */
const packPage = (id: string) => `/content/pack/${encodeURIComponent(id)}`;

/** Shows My Content, or the page at the path, in a router with the routes of My Content and of the page of a pack. */
function renderPage(path = "/content", Page = MyContent, Pack = PackPage) {
  const router = createMemoryRouter(
    [
      { path: "/content", element: <Page /> },
      { path: "/content/pack/:pack", element: <Pack /> },
      { path: "*", element: null },
    ],
    { initialEntries: [path] },
  );
  render(<RouterProvider router={router} />);
  return router;
}

/** The row of a pack in the packs table, by the name that it shows. */
const packRow = async (name: string) => (await screen.findByRole("link", { name })).closest("tr")!;
/** The items table of the page of a pack. */
const itemsTable = async (id: string) => within(await screen.findByRole("table", { name: `Entries of ${id}` }));
/** The text of each cell of a row. */
const cells = (row: HTMLElement) => [...row.querySelectorAll("th, td")].map((cell) => cell.textContent);

test.each(orcbrewFiles)("%s: the packs table shows each pack with only the types that it holds, and its page shows every item (ORC-423)", async (file) => {
  await load(file);
  const { packs } = useHomebrew.getState();
  expect(packs.length).toBeGreaterThan(0);
  renderPage();
  for (const { id, plugin } of packs) {
    const items = allPackItems(id, plugin);
    const [name, content, count] = cells(await packRow(id));
    expect([name, content, count]).toEqual([id, packContents(id, plugin), String(items.length)]);
    // No type with a count of 0.
    expect(content).not.toMatch(/(^|, )0 /);
  }
  cleanup();
  for (const { id, plugin } of packs) {
    const items = allPackItems(id, plugin);
    renderPage(packPage(id));
    if (items.length === 0) expect(await screen.findByText("This pack is empty.")).toBeTruthy();
    else expect((await itemsTable(id)).getAllByRole("rowheader").map((th) => th.textContent)).toEqual(items.map((item) => item.name));
    cleanup();
  }
});

test("My Content and the page of a pack show the text of the save that opened them, one time (ORC-489)", async () => {
  const toast = () => document.querySelector("[data-toast-status]")?.textContent;
  flash("Saved Fire Pop in My Spells.");
  renderPage();
  await waitFor(() => expect(toast()).toContain("Saved Fire Pop in My Spells."));
  // The page took the text, so the next page does not show it again.
  expect(useFlash.getState().text).toBe("");
  cleanup();
  renderPage();
  await screen.findByRole("heading", { name: "My Content" });
  expect(toast()).toBe("");
  cleanup();
  await load(orcbrewFiles[0]);
  const { id } = useHomebrew.getState().packs[0];
  flash(`Saved Fire Pop in ${id}.`);
  renderPage(packPage(id));
  await waitFor(() => expect(toast()).toContain(`Saved Fire Pop in ${id}.`));
});

test("the content of a pack names each type that it holds once, in the order of the types, and a pack with no item reads No items", () => {
  const item = (name: string) => ({ "~:name": name });
  const plugin = {
    "~:orcpub.dnd.e5/feats": { "~:a": item("A") },
    "~:orcpub.dnd.e5/spells": { "~:b": item("B"), "~:c": item("C") },
    "~:orcpub.dnd.e5/monsters": {},
  };
  expect(packContents("P", plugin)).toBe("2 spells, 1 feat");
  expect(packContents("P", {})).toBe("No items");
  expect(allPackItems("P", plugin).map(({ name, one }) => `${name} ${one}`)).toEqual(["B spell", "C spell", "A feat"]);
});

test("the name of a pack opens its page, and Back to My Content returns; an unknown pack has a not-found page", async () => {
  await load("warlock-test-content.orcbrew");
  const router = renderPage();
  fireEvent.click(await screen.findByRole("link", { name: "warlock-test-content" }));
  expect((await screen.findByRole("heading", { level: 1 })).textContent).toBe("warlock-test-content");
  expect(screen.getByText("1 background, 1 subrace, 1 feat")).toBeTruthy();
  expect((await itemsTable("warlock-test-content")).getAllByRole("row").slice(1).map(cells)).toEqual([
    ["Spy", "Background", "", "Edit", "Delete"],
    ["Dark Elf (Drow)", "Subrace", "", "Edit", "Delete"],
    ["Keen Mind", "Feat", "", "Edit", "Delete"],
  ]);
  fireEvent.click(screen.getByRole("link", { name: "Back to My Content" }));
  await waitFor(() => expect(router.state.location.pathname).toBe("/content"));

  cleanup();
  renderPage(packPage("Nope"));
  expect((await screen.findByRole("heading", { level: 1 })).textContent).toBe("There is no pack Nope");
  expect(screen.getByRole("link", { name: "Back to My Content" }).getAttribute("href")).toBe("/content");
});

test("the Type filter shows the items of one type, and the box in the On heading turns only the shown items on or off (ORC-427)", async () => {
  await load("warlock-test-content.orcbrew");
  renderPage(packPage("warlock-test-content"));
  const table = await itemsTable("warlock-test-content");
  const names = () => table.getAllByRole("rowheader").map((th) => th.textContent);
  const isOn = (name: string) => useHomebrew.getState().packs[0].disabledItems.every(([, key]) => key !== `~:${name}`);
  const type = screen.getByRole("combobox", { name: "Type" });
  expect(type.textContent).toBe("All types (3)");
  expect(table.getByRole("checkbox", { name: "All entries in characters" }).getAttribute("aria-checked")).toBe("true");

  await pickOption(type, "Feats (1)");
  expect(names()).toEqual(["Keen Mind"]);
  fireEvent.click(table.getByRole("checkbox", { name: "All feats in characters" }));
  await waitFor(() => expect(table.getByRole("checkbox", { name: "Keen Mind" }).getAttribute("aria-checked")).toBe("false"));
  expect(table.getByRole("checkbox", { name: "All feats in characters" }).getAttribute("aria-checked")).toBe("false");
  expect([isOn("keen-mind"), isOn("spy")]).toEqual([false, true]);
  expect((await listPacks())[0]).toMatchObject({ disabledItems: [["~:orcpub.dnd.e5/feats", "~:keen-mind"]] });

  await pickOption(type, "All types (3)");
  expect(names()).toEqual(["Spy", "Dark Elf (Drow)", "Keen Mind"]);
  const all = table.getByRole("checkbox", { name: "All entries in characters" });
  expect(all.getAttribute("aria-checked")).toBe("mixed");
  fireEvent.click(all);
  await waitFor(() => expect(all.getAttribute("aria-checked")).toBe("true"));
  expect(useHomebrew.getState().packs[0].disabledItems).toEqual([]);
  fireEvent.click(all);
  await waitFor(() => expect(useHomebrew.getState().packs[0].disabledItems).toHaveLength(3));
});

test("the box in the On heading turns on an item with the old app's off flag, and the filter shows all types when its type has no item left (ORC-427)", async () => {
  const text = orcbrew("warlock-test-content.orcbrew").replace("{:keen-mind\n  {:key :keen-mind", "{:keen-mind\n  {:disabled? true :key :keen-mind");
  await useHomebrew.getState().load("warlock-test-content.orcbrew", text);
  renderPage(packPage("warlock-test-content"));
  const table = await itemsTable("warlock-test-content");
  const type = screen.getByRole("combobox", { name: "Type" });
  await pickOption(type, "Feats (1)");
  const all = table.getByRole("checkbox", { name: "All feats in characters" });
  expect(all.getAttribute("aria-checked")).toBe("false");
  fireEvent.click(all);
  await waitFor(() => expect(table.getByRole("checkbox", { name: "Keen Mind" })).toBeChecked());
  const [stored] = (await listPacks()) as PackRecord[];
  expect(JSON.stringify(stored.plugin)).not.toContain("disabled?");

  fireEvent.click(table.getByRole("button", { name: "Delete Keen Mind" }));
  await answerConfirmDialog("Delete");
  await waitFor(() => expect(table.getAllByRole("rowheader").map((th) => th.textContent)).toEqual(["Spy", "Dark Elf (Drow)"]));
  expect(screen.getByRole("combobox", { name: "Type" }).textContent).toBe("All types (2)");
});

test("a pack of one type has no Type filter", async () => {
  await load("community-mezzoloth-race.orcbrew");
  renderPage(packPage("community-mezzoloth-race"));
  const table = await itemsTable("community-mezzoloth-race");
  expect(screen.queryByRole("combobox", { name: "Type" })).toBeNull();
  expect(table.getByRole("checkbox", { name: "All entries in characters" })).toBeTruthy();
});

test("a class shows its pack after its name", async () => {
  await load("duplicate-external-b.orcbrew");
  renderPage(packPage("duplicate-external-b"));
  const rows = (await itemsTable("duplicate-external-b")).getAllByRole("row").slice(1).map(cells);
  const classes = rows.filter(([, type]) => type === "Class");
  expect(classes.length).toBeGreaterThan(0);
  for (const [name] of classes) expect(name).toMatch(/ \(duplicate-external-b\)$/);
});

test("turning an item off leaves it out of the next evaluate; turning it on brings it back", async () => {
  await load("duplicate-external-b.orcbrew");
  renderPage(packPage("duplicate-external-b"));
  const r8 = strictCharacter("r8-unresolved-keys", useHomebrew.getState().content);
  const build = () => evaluationOf(r8.entity, useHomebrew.getState().content);
  const classes = () => build().built.classes;
  expect(classes()).toEqual(["artificer"]);

  const artificer = await screen.findByRole<HTMLInputElement>("checkbox", { name: "Artificer (Alternate) (duplicate-external-b)" });
  fireEvent.click(artificer);
  await waitFor(() => expect(artificer).not.toBeChecked());
  expect(classes()).toEqual([]);
  expect(build().unresolved.map(({ path }) => path.at(-1))).toContain("artificer");

  fireEvent.click(artificer);
  await waitFor(() => expect(artificer).toBeChecked());
  expect(classes()).toEqual(["artificer"]);
});

test("the old app's off flag in a file shows as off, and turning the item or pack on removes it", async () => {
  // As the old app writes it: :disabled? true on an item, and on the pack.
  const text = orcbrew("warlock-test-content.orcbrew")
    .replace("{:keen-mind\n  {:key :keen-mind", "{:keen-mind\n  {:disabled? true :key :keen-mind")
    .replace(/^\{/, "{:disabled? true\n ");
  await useHomebrew.getState().load("warlock-test-content.orcbrew", text);
  renderPage(packPage("warlock-test-content"));
  const pack = await screen.findByRole("checkbox", { name: "warlock-test-content in characters" });
  const keenMind = screen.getByRole("checkbox", { name: "Keen Mind" });
  expect(pack).not.toBeChecked();
  expect(keenMind).not.toBeChecked();
  const { contentFor2014, recordsOf } = engine2014();
  const feats = () => recordsOf(contentFor2014(optionsOf(useHomebrew.getState().content)), "feats").map(({ key }) => key);
  expect(feats()).not.toContain("keen-mind");

  fireEvent.click(pack);
  await waitFor(() => expect(pack).toBeChecked());
  expect(feats()).not.toContain("keen-mind");
  fireEvent.click(keenMind);
  await waitFor(() => expect(keenMind).toBeChecked());
  expect(feats()).toContain("keen-mind");
  const [stored] = (await listPacks()) as PackRecord[];
  expect(JSON.stringify(stored.plugin)).not.toContain("disabled?");
});

test("the Display name field gives a pack its display name on Enter or on blur; the heading and the packs table show it, with the stored name (ORC-412)", async () => {
  await load("warlock-test-content.orcbrew");
  renderPage(packPage("warlock-test-content"));
  const field = await screen.findByRole("textbox", { name: "Display name of warlock-test-content" });
  expect(screen.queryByText(/Imported as/)).toBeNull();
  fireEvent.change(field, { target: { value: "Warlock things" } });
  // The name is not written while the user types.
  expect(useHomebrew.getState().packs[0].displayName).toBeUndefined();
  fireEvent.blur(field);
  await waitFor(() => expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Warlock things"));
  expect(screen.getByText("Imported as: warlock-test-content")).toBeTruthy();
  expect(((await listPacks()) as PackRecord[])[0]).toMatchObject({ id: "warlock-test-content", displayName: "Warlock things" });

  fireEvent.click(screen.getByRole("button", { name: "Delete the pack" }));
  expect(await answerConfirmDialog("Cancel")).toBe("Delete the pack Warlock things from this browser?");

  // The packs table shows the display name, with the stored name under it.
  cleanup();
  renderPage();
  expect(cells(await packRow("Warlock things"))[0]).toBe("Warlock thingsImported as: warlock-test-content");
  expect(screen.getByRole("checkbox", { name: "Warlock things in characters" })).toBeChecked();

  // An empty field gives the stored name back.
  cleanup();
  renderPage(packPage("warlock-test-content"));
  fireEvent.change(await screen.findByRole("textbox"), { target: { value: " " } });
  fireEvent.blur(screen.getByRole("textbox"));
  await waitFor(() => expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("warlock-test-content"));
  expect(useHomebrew.getState().packs[0].displayName).toBeUndefined();
});

test("the On box of a pack turns it off, in the packs table and on its page; Delete the pack removes it after a confirmation, and opens My Content", async () => {
  await load("warlock-test-content.orcbrew");
  renderPage();
  fireEvent.click(await screen.findByRole("checkbox", { name: "warlock-test-content in characters" }));
  await waitFor(() => expect(useHomebrew.getState().homebrew).toBeUndefined());

  cleanup();
  const router = renderPage(packPage("warlock-test-content"));
  const on = await screen.findByRole("checkbox", { name: "warlock-test-content in characters" });
  expect(on).not.toBeChecked();
  fireEvent.click(on);
  await waitFor(() => expect(useHomebrew.getState().homebrew).toBeDefined());

  fireEvent.click(screen.getByRole("button", { name: "Delete the pack" }));
  expect(await answerConfirmDialog("Cancel")).toBe("Delete the pack warlock-test-content from this browser?");
  expect(useHomebrew.getState().packs).toHaveLength(1);
  fireEvent.click(screen.getByRole("button", { name: "Delete the pack" }));
  await answerConfirmDialog("Delete");
  await waitFor(() => expect(router.state.location.pathname).toBe("/content"));
  expect(await screen.findByText(/There is no homebrew in this browser/)).toBeTruthy();
  expect(await listPacks()).toEqual([]);
});

test("Delete on an item removes it from the pack and from storage", async () => {
  await load("duplicate-external-b.orcbrew");
  renderPage(packPage("duplicate-external-b"));
  fireEvent.click(await screen.findByRole("button", { name: "Delete Artificer (Alternate) (duplicate-external-b)" }));
  await answerConfirmDialog("Delete");
  await waitFor(() => expect(screen.queryByRole("checkbox", { name: "Artificer (Alternate) (duplicate-external-b)" })).toBeNull());
  const [stored] = (await listPacks()) as PackRecord[];
  expect(stored.plugin).not.toHaveProperty(["~:orcpub.dnd.e5/classes", "~:artificer"]);
});

test("Export downloads <pack>.orcbrew, and Export all downloads all-content.orcbrew, pretty-printed unless turned off", async () => {
  await load("warlock-test-content.orcbrew");
  renderPage(packPage("warlock-test-content"));
  fireEvent.click(await screen.findByRole("button", { name: "Export" }));
  await waitFor(() => expect(downloads.map((d) => d.name)).toEqual(["warlock-test-content.orcbrew"]));
  expect(engine2014().parseOrcbrew(downloads[0].text, { name: "warlock-test-content" }).data).toEqual(
    Object.fromEntries(useHomebrew.getState().packs.map((p) => [p.id, p.plugin])),
  );

  // The two pages share the choice.
  const pretty = screen.getByRole("checkbox", { name: "Readable layout in exported files" });
  fireEvent.click(pretty);
  cleanup();
  renderPage();
  expect(await screen.findByRole("checkbox", { name: "Readable layout in exported files" })).not.toBeChecked();
  fireEvent.click(screen.getByRole("button", { name: "Export all" }));
  await waitFor(() => expect(downloads.map((d) => d.name)).toEqual(["warlock-test-content.orcbrew", "all-content.orcbrew"]));
  expect(downloads[1].text.split("\n").length).toBeLessThan(downloads[0].text.split("\n").length);
  fireEvent.click(screen.getByRole("checkbox", { name: "Readable layout in exported files" }));
});

test("Export marks a disabled pack and a disabled item with the old app's off flag", async () => {
  await load("warlock-test-content.orcbrew");
  renderPage(packPage("warlock-test-content"));
  fireEvent.click(await screen.findByRole("checkbox", { name: "Keen Mind" }));
  fireEvent.click(screen.getByRole("checkbox", { name: "warlock-test-content in characters" }));
  await waitFor(() => expect(useHomebrew.getState().packs[0].enabled).toBe(false));
  fireEvent.click(screen.getByRole("button", { name: "Export" }));
  await waitFor(() => expect(downloads).toHaveLength(1));
  const plugin = engine2014().parseOrcbrew(downloads[0].text, { name: "warlock-test-content" }).data!["warlock-test-content"] as StoredMap;
  expect(plugin["~:disabled?"]).toBe(true);
  expect(plugin["~:orcpub.dnd.e5/feats"]).toMatchObject({ "~:keen-mind": { "~:disabled?": true } });
});

test("a pack the old app would refuse lists its problems, and Export anyway downloads it filled", async () => {
  await load("duplicate-external-b.orcbrew");
  // Blank one class's option-pack, as a stored pack from elsewhere might have it.
  const [pack] = useHomebrew.getState().packs;
  const plugin = pack.plugin as Record<string, Record<string, StoredMap>>;
  const classes = plugin["~:orcpub.dnd.e5/classes"];
  useHomebrew.setState({
    packs: [{ ...pack, plugin: { ...plugin, "~:orcpub.dnd.e5/classes": { ...classes, "~:artificer": { ...classes["~:artificer"], "~:option-pack": "" } } } }],
  });
  renderPage(packPage("duplicate-external-b"));

  fireEvent.click(await screen.findByRole("button", { name: "Export" }));
  const problems = await screen.findByRole("alert", { name: "Export problems in duplicate-external-b" });
  expect(
    within(problems)
      .getAllByRole("listitem")
      .map((li) => li.textContent),
  ).toContain("duplicate-external-b: Class artificer: its pack name (option-pack) is blank");
  expect(downloads).toEqual([]);

  fireEvent.click(within(problems).getByRole("button", { name: "Export anyway" }));
  await waitFor(() => expect(downloads.map((d) => d.name)).toEqual(["duplicate-external-b.orcbrew"]));
  const reread = engine2014().parseOrcbrew(downloads[0].text, { name: "duplicate-external-b" }).data!;
  expect(validateForExport(reread).valid).toBe(true);
});

test("a stored pack that could not be read is listed with its warning, and Delete removes it", async () => {
  vi.stubGlobal("indexedDB", new IDBFactory());
  vi.resetModules();
  const { savePacks, listPacks: list } = await import("../storage/packs.ts");
  const { MyContent: Page } = await import("./MyContent.tsx");
  const { PackPage: Pack } = await import("./PackPage.tsx");
  const good: PackRecord = { id: "good", rules: "2014", enabled: true, disabledItems: [], plugin: {}, updatedAt: "" };
  await savePacks([good, { ...good, id: "bad", plugin: "not a map" as unknown as StoredPlugin }]);

  renderPage("/content", Page, Pack);
  const warning = await screen.findByRole("region", { name: "Unreadable homebrew packs" });
  expect(warning.textContent).toContain("The stored pack bad could not be read, so it is not used.");
  fireEvent.click(within(warning).getByRole("button", { name: "Delete bad" }));
  await answerConfirmDialog("Delete");
  await waitFor(() => expect(screen.queryByRole("region", { name: "Unreadable homebrew packs" })).toBeNull());
  expect(((await list()) as PackRecord[]).map((p) => p.id)).toEqual(["good"]);
});

test("the stored magic items are listed by name; each can be turned off and deleted", async () => {
  await useHomebrew.getState().loadMagicItems(engine2014().readServerEdn(readFileSync(join(fixturesDir, "magic-items", "custom-items.edn"), "utf8")));
  renderPage();
  const section = within(await screen.findByRole("region", { name: "Magic items" }));
  expect(section.getAllByRole("rowheader").map((th) => th.textContent)).toEqual(["Circlet of the Hawk", "Emberbrand", "Pearl of Stillwater", "Warden's Plate"]);

  const pearl = section.getByRole("checkbox", { name: "Pearl of Stillwater" });
  expect(pearl).toBeChecked();
  fireEvent.click(pearl);
  await waitFor(() => expect(pearl).not.toBeChecked());
  expect(useHomebrew.getState().magicItemsOn).toHaveLength(3);

  fireEvent.click(section.getByRole("button", { name: "Delete Warden's Plate" }));
  await answerConfirmDialog("Delete");
  await waitFor(() => expect(section.queryByRole("checkbox", { name: "Warden's Plate" })).toBeNull());
  expect(useHomebrew.getState().magicItems.map((r) => r.id)).toEqual(["circlet-of-the-hawk", "emberbrand", "pearl-of-stillwater"]);
  expect(screen.queryByText(/There is no homebrew in this browser/)).toBeNull();
});

test("the name of a magic item that is on links to its entry; the name of an item that is off is text (ORC-567)", async () => {
  await useHomebrew.getState().loadMagicItems(engine2014().readServerEdn(readFileSync(join(fixturesDir, "magic-items", "custom-items.edn"), "utf8")));
  renderPage();
  const section = within(await screen.findByRole("region", { name: "Magic items" }));
  const link = (name: string) => section.queryByRole("link", { name })?.getAttribute("href");
  expect(link("Warden's Plate")).toBe("/compendium/magic-items/homebrew/wardens-plate");
  expect(link("Emberbrand")).toBe("/compendium/magic-items/homebrew/emberbrand");
  fireEvent.click(section.getByRole("checkbox", { name: "Emberbrand" }));
  await waitFor(() => expect(link("Emberbrand")).toBeUndefined());
  expect(section.getByRole("rowheader", { name: "Emberbrand" })).toBeTruthy();
  expect(link("Warden's Plate")).toBeTruthy();
});

test("the New content menu opens the form of a type, and only the items of a type with a form have an Edit link", async () => {
  await load("warlock-test-content.orcbrew");
  const { item } = engine2014().validate.spell({
    "~:name": "Fire Pop",
    "~:level": 1,
    "~:school": "evocation",
    "~:option-pack": "My Spells",
    "~:spell-lists": { "~:wizard": true },
  });
  await useHomebrew.getState().saveItem("My Spells", "~:orcpub.dnd.e5/spells", item);
  // Encounters have no form.
  await useHomebrew.getState().saveItem("My Spells", "~:orcpub.dnd.e5/encounters", { "~:key": "~:ambush", "~:name": "Ambush", "~:option-pack": "My Spells" });
  const router = renderPage();
  fireEvent.click(await screen.findByRole("button", { name: "New content" }));
  expect((await screen.findAllByRole("menuitem")).map((item) => item.textContent)).toEqual(
    expect.arrayContaining(["Spell", "Magic item", "Eldritch invocation"]),
  );
  fireEvent.click(screen.getByRole("menuitem", { name: "Spell" }));
  await waitFor(() => expect(router.state.location.pathname).toBe("/content/new/spell"));
  expect(screen.queryByRole("link", { name: "Import a file" })).toBeNull();

  cleanup();
  renderPage(packPage("My Spells"));
  const spells = await itemsTable("My Spells");
  expect(spells.getByRole("link", { name: "Edit Fire Pop" }).getAttribute("href")).toBe("/content/edit/spell/My%20Spells/fire-pop");
  expect(spells.queryByRole("link", { name: "Edit Ambush" })).toBeNull();
  expect(spells.getByRole("button", { name: "Delete Ambush" })).toBeTruthy();
  cleanup();
  renderPage(packPage("warlock-test-content"));
  expect((await itemsTable("warlock-test-content")).getAllByRole("link", { name: /^Edit / })).toHaveLength(3);
});

test("the name of an item of each of the nine types links to its entry, a boon to the Warlock; not for an item or a pack that is off (ORC-400)", async () => {
  // A form refuses a subclass without a class, a subrace without a race, and a spell without a level.
  const needed: Record<string, StoredMap> = { subclasses: { "~:class": "~:fighter" }, subraces: { "~:race": "~:elf" }, spells: { "~:level": 1 } };
  const item = (key: string, name: string) => ({ "~:key": `~:${key}`, "~:name": name, "~:option-pack": "Reef" });
  // [type, key, name, entry]. A subclass, a subrace, a background, an invocation and a boon have the key of their name.
  const nine = [
    ["classes", "tinker", "Tinker", "/compendium/classes/pack/Reef/tinker"],
    ["subclasses", "deep", "Deep Path", "/compendium/subclasses/pack/Reef/deep-path"],
    ["spells", "hush", "Hush", "/compendium/spells/pack/Reef/hush"],
    ["races", "sylvar", "Sylvar", "/compendium/races/pack/Reef/sylvar"],
    ["subraces", "deep", "Deep Kin", "/compendium/subraces/pack/Reef/deep-kin"],
    ["backgrounds", "diver", "Pearl Diver", "/compendium/backgrounds/pack/Reef/pearl-diver"],
    ["feats", "salt", "Salt Heart", "/compendium/feats/pack/Reef/salt"],
    ["invocations", "glow", "Glow Sight", "/compendium/invocations/pack/Reef/glow-sight"],
    ["boons", "tide", "Pact of the Tide", "/compendium/classes/srd/warlock#pact-boon"],
  ];
  for (const [type, key, name] of nine) await useHomebrew.getState().saveItem("Reef", `~:orcpub.dnd.e5/${type}`, { ...item(key, name), ...needed[type] });
  // Encounters are not in the Compendium.
  await useHomebrew.getState().saveItem("Reef", "~:orcpub.dnd.e5/encounters", item("ambush", "Ambush"));
  renderPage(packPage("Reef"));
  const reef = await itemsTable("Reef");
  const shown = (type: string, name: string) => (type === "classes" ? `${name} (Reef)` : name);
  for (const [type, , name, entry] of nine) {
    expect(reef.getByRole("link", { name: shown(type, name) }).getAttribute("href"), type).toBe(entry);
    // The checkbox, Edit and Delete of the row stay.
    expect(reef.getByRole("checkbox", { name: shown(type, name) })).toBeChecked();
    expect(reef.getByRole("button", { name: `Delete ${shown(type, name)}` })).toBeTruthy();
  }
  expect(reef.queryByRole("link", { name: "Ambush" })).toBeNull();

  // A pack Warlock: a pack boon opens the Warlock that a character gets.
  await act(() => useHomebrew.getState().saveItem("Forge", "~:orcpub.dnd.e5/classes", { ...item("warlock", "Warlock"), "~:option-pack": "Forge" }));
  await waitFor(() =>
    expect(reef.getByRole("link", { name: "Pact of the Tide" }).getAttribute("href")).toBe("/compendium/classes/pack/Forge/warlock#pact-boon"),
  );

  // An item that is off has no link, and its checkbox keeps its name.
  fireEvent.click(reef.getByRole("checkbox", { name: "Hush" }));
  await waitFor(() => expect(reef.queryByRole("link", { name: "Hush" })).toBeNull());
  expect(reef.getByRole("checkbox", { name: "Hush" })).not.toBeChecked();
  expect(reef.getByRole("link", { name: "Salt Heart" })).toBeTruthy();

  // A pack that is off has no links.
  fireEvent.click(screen.getByRole("checkbox", { name: "Reef in characters" }));
  await waitFor(() => expect(reef.queryByRole("link", { name: "Salt Heart" })).toBeNull());
  for (const [type, , name] of nine) expect(reef.queryByRole("link", { name: shown(type, name) })).toBeNull();
});
