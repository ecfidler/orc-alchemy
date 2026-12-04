import "fake-indexeddb/auto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { answerConfirmDialog } from "@orc-alchemy/ui/testing";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { IDBFactory } from "fake-indexeddb";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeAll, expect, test, vi } from "vitest";
import { CONTENT_TYPES } from "../engine/content.ts";
import { buildTemplate, engine, loadEngine } from "../engine/engine.ts";
import { missingContent } from "../engine/reconcile.ts";
import { useHomebrew } from "../state/homebrew.ts";
import { listPacks, type PackRecord } from "../storage/packs.ts";
import { MyContent } from "./MyContent.tsx";

const downloads = vi.hoisted(() => [] as { name: string; text: string }[]);
vi.mock("./Export.tsx", () => ({ downloadText: (name: string, text: string) => downloads.push({ name, text }) }));

beforeAll(() => loadEngine());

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

function renderPage(Page = MyContent) {
  const router = createMemoryRouter([{ path: "/content", element: <Page /> }], { initialEntries: ["/content"] });
  render(<RouterProvider router={router} />);
}

test.each(orcbrewFiles)("%s: every pack shows the 13 lists, each with every item of its type", async (file) => {
  await load(file);
  renderPage();
  const { packs } = useHomebrew.getState();
  expect(packs.length).toBeGreaterThan(0);
  for (const { id, plugin } of packs) {
    const section = await screen.findByRole("region", { name: id });
    expect(section.querySelectorAll("summary")).toHaveLength(13);
    for (const { type, many } of CONTENT_TYPES) {
      const stored = Object.keys((plugin as Record<string, object | undefined>)[`~:${type}`] ?? {}).length;
      expect(
        within(section)
          .getByRole("list", { name: `${id} ${many}` })
          .querySelectorAll("li"),
        `${id} ${many}`,
      ).toHaveLength(stored);
    }
  }
});

test("a class shows its pack after its name", async () => {
  await load("duplicate-external-b.orcbrew");
  renderPage();
  const classes = within(await screen.findByRole("region", { name: "duplicate-external-b" })).getByRole("list", { name: "duplicate-external-b classes" });
  for (const li of within(classes).getAllByRole("listitem")) expect(li.textContent).toMatch(/ \(duplicate-external-b\)EditDelete$/);
});

test("turning an item off leaves it out of the next evaluate; turning it on brings it back", async () => {
  await load("duplicate-external-b.orcbrew");
  renderPage();
  const r8 = engine().importCharacter(readFileSync(join(fixturesDir, "legacy/r8-unresolved-keys.strict.json"), "utf8")).entity;
  const classes = () => engine().evaluate(r8, { homebrew: useHomebrew.getState().homebrew }).built.classes;
  expect(classes()).toEqual(["artificer"]);

  const artificer = await screen.findByRole<HTMLInputElement>("checkbox", { name: "Artificer (Alternate) (duplicate-external-b)" });
  fireEvent.click(artificer);
  await waitFor(() => expect(artificer).not.toBeChecked());
  expect(classes()).toEqual([]);
  expect(missingContent(r8, useHomebrew.getState().content).map((u) => u.key)).toContain("artificer");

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
  renderPage();
  const section = await screen.findByRole("region", { name: "warlock-test-content" });
  const pack = within(section).getByRole("checkbox", { name: "Enabled" });
  const keenMind = within(section).getByRole("checkbox", { name: "Keen Mind" });
  expect(pack).not.toBeChecked();
  expect(keenMind).not.toBeChecked();
  const feats = () => buildTemplate(useHomebrew.getState().homebrew).content.feats;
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

test("the Display name field gives a pack its display name on Enter or on blur; the heading shows it, with the stored name next to the field (ORC-412)", async () => {
  await load("warlock-test-content.orcbrew");
  renderPage();
  const stored = await screen.findByRole("region", { name: "warlock-test-content" });
  expect(within(stored).queryByText(/Stored name/)).toBeNull();
  const field = within(stored).getByRole("textbox", { name: "Display name of warlock-test-content" });
  fireEvent.change(field, { target: { value: "Warlock things" } });
  // The name is not written while the user types.
  expect(useHomebrew.getState().packs[0].displayName).toBeUndefined();
  fireEvent.blur(field);
  const section = await screen.findByRole("region", { name: "Warlock things" });
  expect(within(section).getByRole("heading", { level: 2 }).textContent).toBe("Warlock things");
  expect(within(section).getByText("Stored name: warlock-test-content")).toBeTruthy();
  expect(((await listPacks()) as PackRecord[])[0]).toMatchObject({ id: "warlock-test-content", displayName: "Warlock things" });

  fireEvent.click(within(section).getByRole("button", { name: "Delete" }));
  expect(await answerConfirmDialog("Cancel")).toBe("Delete the pack Warlock things from this browser?");

  // An empty field gives the stored name back.
  fireEvent.change(within(section).getByRole("textbox"), { target: { value: " " } });
  fireEvent.blur(within(section).getByRole("textbox"));
  expect(await screen.findByRole("region", { name: "warlock-test-content" })).toBeTruthy();
  expect(useHomebrew.getState().packs[0].displayName).toBeUndefined();
});

test("a pack's checkbox turns it off, and Delete removes it from storage after a confirmation", async () => {
  await load("warlock-test-content.orcbrew");
  renderPage();
  const section = await screen.findByRole("region", { name: "warlock-test-content" });
  fireEvent.click(within(section).getByRole("checkbox", { name: "Enabled" }));
  await waitFor(() => expect(useHomebrew.getState().homebrew).toBeUndefined());

  fireEvent.click(within(section).getByRole("button", { name: "Delete" }));
  expect(await answerConfirmDialog("Cancel")).toBe("Delete the pack warlock-test-content from this browser?");
  expect(useHomebrew.getState().packs).toHaveLength(1);
  fireEvent.click(within(section).getByRole("button", { name: "Delete" }));
  await answerConfirmDialog("Delete");
  await waitFor(() => expect(screen.queryByRole("region", { name: "warlock-test-content" })).toBeNull());
  expect(await listPacks()).toEqual([]);
});

test("Delete on an item removes it from the pack and from storage", async () => {
  await load("duplicate-external-b.orcbrew");
  renderPage();
  fireEvent.click(await screen.findByRole("button", { name: "Delete Artificer (Alternate) (duplicate-external-b)" }));
  await answerConfirmDialog("Delete");
  await waitFor(() => expect(screen.queryByRole("checkbox", { name: "Artificer (Alternate) (duplicate-external-b)" })).toBeNull());
  const [stored] = (await listPacks()) as PackRecord[];
  expect(stored.plugin).not.toHaveProperty(["~:orcpub.dnd.e5/classes", "~:artificer"]);
});

test("Export downloads <pack>.orcbrew, and Export all downloads all-content.orcbrew, pretty-printed unless turned off", async () => {
  await load("warlock-test-content.orcbrew");
  renderPage();
  const section = await screen.findByRole("region", { name: "warlock-test-content" });
  fireEvent.click(within(section).getByRole("button", { name: "Export" }));
  await waitFor(() => expect(downloads.map((d) => d.name)).toEqual(["warlock-test-content.orcbrew"]));
  expect(engine().parseOrcbrew(downloads[0].text, { name: "warlock-test-content" }).data).toEqual(
    Object.fromEntries(useHomebrew.getState().packs.map((p) => [p.id, p.plugin])),
  );

  fireEvent.click(screen.getByRole("checkbox", { name: "Pretty-print exported files" }));
  fireEvent.click(screen.getByRole("button", { name: "Export all" }));
  await waitFor(() => expect(downloads.map((d) => d.name)).toEqual(["warlock-test-content.orcbrew", "all-content.orcbrew"]));
  expect(downloads[1].text.split("\n").length).toBeLessThan(downloads[0].text.split("\n").length);
});

test("Export marks a disabled pack and a disabled item with the old app's off flag", async () => {
  await load("warlock-test-content.orcbrew");
  renderPage();
  const section = await screen.findByRole("region", { name: "warlock-test-content" });
  fireEvent.click(within(section).getByRole("checkbox", { name: "Keen Mind" }));
  fireEvent.click(within(section).getByRole("checkbox", { name: "Enabled" }));
  await waitFor(() => expect(useHomebrew.getState().packs[0].enabled).toBe(false));
  fireEvent.click(within(section).getByRole("button", { name: "Export" }));
  await waitFor(() => expect(downloads).toHaveLength(1));
  const plugin = engine().parseOrcbrew(downloads[0].text, { name: "warlock-test-content" }).data!["warlock-test-content"] as Record<string, unknown>;
  expect(plugin["~:disabled?"]).toBe(true);
  expect(plugin["~:orcpub.dnd.e5/feats"]).toMatchObject({ "~:keen-mind": { "~:disabled?": true } });
});

test("a pack the old app would refuse lists its problems, and Export anyway downloads it filled", async () => {
  await load("duplicate-external-b.orcbrew");
  // Blank one class's option-pack, as a stored pack from elsewhere might have it.
  const [pack] = useHomebrew.getState().packs;
  const plugin = pack.plugin as Record<string, Record<string, Record<string, unknown>>>;
  const classes = plugin["~:orcpub.dnd.e5/classes"];
  useHomebrew.setState({
    packs: [{ ...pack, plugin: { ...plugin, "~:orcpub.dnd.e5/classes": { ...classes, "~:artificer": { ...classes["~:artificer"], "~:option-pack": "" } } } }],
  });
  renderPage();

  fireEvent.click(within(await screen.findByRole("region", { name: "duplicate-external-b" })).getByRole("button", { name: "Export" }));
  const problems = await screen.findByRole("alert", { name: "Export problems in duplicate-external-b" });
  expect(
    within(problems)
      .getAllByRole("listitem")
      .map((li) => li.textContent),
  ).toContain("duplicate-external-b: Class artificer: its pack name (option-pack) is blank");
  expect(downloads).toEqual([]);

  fireEvent.click(within(problems).getByRole("button", { name: "Export anyway" }));
  await waitFor(() => expect(downloads.map((d) => d.name)).toEqual(["duplicate-external-b.orcbrew"]));
  const reread = engine().parseOrcbrew(downloads[0].text, { name: "duplicate-external-b" }).data!;
  expect(engine().validateForExport(reread).valid).toBe(true);
});

test("a stored pack that could not be read is listed with its warning, and Delete removes it", async () => {
  vi.stubGlobal("indexedDB", new IDBFactory());
  vi.resetModules();
  const { savePacks, listPacks: list } = await import("../storage/packs.ts");
  const { MyContent: Page } = await import("./MyContent.tsx");
  const good: PackRecord = { id: "good", rules: "2014", enabled: true, disabledItems: [], plugin: {}, updatedAt: "" };
  await savePacks([good, { ...good, id: "bad", plugin: "not a map" as unknown as object }]);

  renderPage(Page);
  const warning = await screen.findByRole("region", { name: "Unreadable homebrew packs" });
  expect(warning.textContent).toContain("The stored pack bad could not be read, so it is not used.");
  fireEvent.click(within(warning).getByRole("button", { name: "Delete bad" }));
  await answerConfirmDialog("Delete");
  await waitFor(() => expect(screen.queryByRole("region", { name: "Unreadable homebrew packs" })).toBeNull());
  expect(((await list()) as PackRecord[]).map((p) => p.id)).toEqual(["good"]);
});

test("the stored magic items are listed by name; each can be turned off and deleted", async () => {
  await useHomebrew.getState().loadMagicItems(engine().readServerEdn(readFileSync(join(fixturesDir, "magic-items", "custom-items.edn"), "utf8")));
  renderPage();
  const section = within(await screen.findByRole("region", { name: "Magic items" }));
  expect(section.getAllByRole("checkbox").map((c) => c.parentElement!.textContent!.trim())).toEqual([
    "Circlet of the Hawk",
    "Emberbrand",
    "Pearl of Stillwater",
    "Warden's Plate",
  ]);

  const pearl = section.getByRole("checkbox", { name: "Pearl of Stillwater" });
  expect(pearl).toBeChecked();
  fireEvent.click(pearl);
  await waitFor(() => expect(pearl).not.toBeChecked());
  expect(useHomebrew.getState().magicItemsOn).toHaveLength(3);

  fireEvent.click(section.getByRole("button", { name: "Delete Warden's Plate" }));
  await answerConfirmDialog("Delete");
  await waitFor(() => expect(section.queryByRole("checkbox", { name: "Warden's Plate" })).toBeNull());
  expect(useHomebrew.getState().magicItems.map((r) => r.id)).toEqual(["circlet-of-the-hawk", "emberbrand", "pearl-of-stillwater"]);
  expect(screen.queryByText("There is no homebrew in this browser.")).toBeNull();
});

test("New spell links to the spell form, and only the items of a type with a form have an Edit link", async () => {
  await load("warlock-test-content.orcbrew");
  const { item } = engine().validate.spell({
    "~:name": "Fire Pop",
    "~:level": 1,
    "~:school": "evocation",
    "~:option-pack": "My Spells",
    "~:spell-lists": { "~:wizard": true },
  });
  await useHomebrew.getState().saveItem("My Spells", "~:orcpub.dnd.e5/spells", item);
  // Encounters have no form.
  await useHomebrew.getState().saveItem("My Spells", "~:orcpub.dnd.e5/encounters", { "~:key": "~:ambush", "~:name": "Ambush", "~:option-pack": "My Spells" });
  renderPage();
  expect((await screen.findByRole("link", { name: "New spell" })).getAttribute("href")).toBe("/content/new/spell");
  const spells = within(await screen.findByRole("region", { name: "My Spells" })).getByRole("list", { name: "My Spells spells" });
  expect(within(spells).getByRole("link", { name: "Edit Fire Pop" }).getAttribute("href")).toBe("/content/edit/spell/My%20Spells/fire-pop");
  const pack = within(screen.getByRole("region", { name: "warlock-test-content" }));
  expect(within(pack.getByRole("list", { name: "warlock-test-content subraces" })).getAllByRole("link", { name: /^Edit / })).toHaveLength(1);
  expect(within(pack.getByRole("list", { name: "warlock-test-content backgrounds" })).getAllByRole("link", { name: /^Edit / })).toHaveLength(1);
  expect(within(pack.getByRole("list", { name: "warlock-test-content feats" })).getAllByRole("link", { name: /^Edit / })).toHaveLength(1);
  expect(within(screen.getByRole("list", { name: "My Spells encounters" })).queryAllByRole("link", { name: /^Edit / })).toHaveLength(0);
});

test("the name of an item of each of the nine types links to its entry, a boon to the Warlock; not for an item or a pack that is off (ORC-400)", async () => {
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
  for (const [type, key, name] of nine) await useHomebrew.getState().saveItem("Reef", `~:orcpub.dnd.e5/${type}`, item(key, name));
  // Encounters are not in the Compendium.
  await useHomebrew.getState().saveItem("Reef", "~:orcpub.dnd.e5/encounters", item("ambush", "Ambush"));
  renderPage();
  const reef = within(await screen.findByRole("region", { name: "Reef" }));
  const list = (type: string) => reef.getByRole("list", { name: `Reef ${CONTENT_TYPES.find((t) => t.type === `orcpub.dnd.e5/${type}`)!.many}` });
  const shown = (type: string, name: string) => (type === "classes" ? `${name} (Reef)` : name);
  for (const [type, , name, entry] of nine) {
    expect(
      within(list(type))
        .getByRole("link", { name: shown(type, name) })
        .getAttribute("href"),
      type,
    ).toBe(entry);
    // The checkbox, Edit and Delete of the row stay.
    expect(within(list(type)).getByRole("checkbox", { name: shown(type, name) })).toBeChecked();
    expect(within(list(type)).getByRole("button", { name: `Delete ${shown(type, name)}` })).toBeTruthy();
  }
  expect(within(list("encounters")).queryByRole("link", { name: "Ambush" })).toBeNull();

  // A pack Warlock: a pack boon opens the Warlock that a character gets.
  await act(() => useHomebrew.getState().saveItem("Forge", "~:orcpub.dnd.e5/classes", { ...item("warlock", "Warlock"), "~:option-pack": "Forge" }));
  await waitFor(() =>
    expect(within(list("boons")).getByRole("link", { name: "Pact of the Tide" }).getAttribute("href")).toBe("/compendium/classes/pack/Forge/warlock#pact-boon"),
  );

  // An item that is off has no link, and its checkbox keeps its name.
  fireEvent.click(within(list("spells")).getByRole("checkbox", { name: "Hush" }));
  await waitFor(() => expect(within(list("spells")).queryByRole("link", { name: "Hush" })).toBeNull());
  expect(within(list("spells")).getByRole("checkbox", { name: "Hush" })).not.toBeChecked();
  expect(within(list("feats")).getByRole("link", { name: "Salt Heart" })).toBeTruthy();

  // A pack that is off has no links.
  fireEvent.click(reef.getByRole("checkbox", { name: "Enabled" }));
  await waitFor(() => expect(within(list("feats")).queryByRole("link", { name: "Salt Heart" })).toBeNull());
  for (const [type, , name] of nine) expect(within(list(type)).queryByRole("link", { name: shown(type, name) })).toBeNull();
});
