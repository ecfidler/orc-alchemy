import "fake-indexeddb/auto";
import { optionNames, pickOption } from "@orc-alchemy/ui/testing";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterAll, afterEach, beforeAll, expect, test } from "vitest";
import { loadEngine } from "../engine/engine.ts";
import { routes } from "../routes/routes.tsx";
import { useHomebrew } from "../state/homebrew.ts";

type Rec = Record<string, unknown>;
const packItem = (key: string, name: string, more: Rec = {}): Rec => ({ "~:key": `~:${key}`, "~:name": name, "~:option-pack": "x", ...more });

beforeAll(async () => {
  await loadEngine();
  const { saveItem } = useHomebrew.getState();
  await saveItem("Reef", "~:orcpub.dnd.e5/races", packItem("sylvar", "Sylvar", { "~:size": "~:medium", "~:speed": 35 }));
  await saveItem("Tome of Tricks", "~:orcpub.dnd.e5/races", packItem("gnoll", "Gnoll"));
  await saveItem("Reef", "~:orcpub.dnd.e5/subraces", packItem("deep", "Deep Kin", { "~:race": "~:dwarf" }));
  await saveItem("Reef", "~:orcpub.dnd.e5/subraces", packItem("odd", "Odd Kin", { "~:race": "~:tinker" }));
  await saveItem(
    "Reef",
    "~:orcpub.dnd.e5/feats",
    packItem("salt", "Salt Heart", { "~:prereqs": { "~#set": ["~:spellcasting"] }, "~:path-prereqs": { "~:race": { "~:sylvar": true } } }),
  );
});

afterEach(cleanup);

afterAll(async () => {
  await useHomebrew.getState().remove("Reef");
  await useHomebrew.getState().remove("Tome of Tricks");
});

function renderAt(...paths: string[]) {
  const router = createMemoryRouter(routes, { initialEntries: paths });
  render(<RouterProvider router={router} />);
  return router;
}
const address = (router: ReturnType<typeof renderAt>) => router.state.location.pathname + router.state.location.search;
const table = () => screen.getByRole("table");
/** The rows of the table as text, one string for each row with the cells split by "|". */
const rows = () =>
  within(table())
    .getAllByRole("row")
    .slice(1)
    .map((row) => [...row.querySelectorAll("th, td")].map((cell) => cell.textContent).join("|"));
const count = async (text: string) => {
  await waitFor(() => expect(document.querySelector("span[aria-live=polite]")?.textContent).toBe(text));
};
const nameBox = () => screen.getByRole("textbox", { name: "Name" });
const sourceFilter = () => screen.getByRole("combobox", { name: "Source" });

test("the races list: the Back button, the heading row, the count line and the table, with a link to each entry", async () => {
  renderAt("/compendium/races");
  await count("11 races");
  // The list has no row of types (ORC-404): the Back button opens the first page.
  expect(screen.queryByRole("navigation", { name: "Compendium types" })).toBeNull();
  expect(screen.getByRole("link", { name: "Back to Compendium" }).getAttribute("href")).toBe("/compendium");
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Races");
  expect(nameBox()).toBeTruthy();
  expect(await optionNames(sourceFilter())).toEqual(["All sources", "SRD", "Homebrew", "Reef", "Tome of Tricks"]);
  expect(screen.queryByRole("button", { name: "Clear the filters" })).toBeNull();
  expect(
    within(table())
      .getAllByRole("columnheader")
      .map((h) => h.textContent),
  ).toEqual(["Name", "Ability scores", "Size", "Speed", "Source"]);
  expect(rows().slice(0, 3)).toEqual(["Dragonborn|Str +2, Cha +1|Medium|30 ft.|SRD", "Dwarf|Con +2|Medium|25 ft.|SRD", "Elf|Dex +2|Medium|30 ft.|SRD"]);
  expect(rows()).toContain("Gnoll||||Tome of Tricks");
  expect(rows()).toContain("Sylvar||Medium|35 ft.|Reef");
  const link = (name: string) => within(table()).getByRole("link", { name });
  expect([link("Dwarf"), link("Gnoll")].map((a) => a.getAttribute("href"))).toEqual([
    "/compendium/races/srd/dwarf",
    "/compendium/races/pack/Tome%20of%20Tricks/gnoll",
  ]);
  expect(within(table()).getAllByRole("link")).toHaveLength(11);
});

test("the name box and the source filter filter the rows, write the address, and Clear the filters clears them", async () => {
  const router = renderAt("/compendium/races");
  await count("11 races");
  fireEvent.change(nameBox(), { target: { value: "GNO" } });
  await count("2 races");
  expect(rows().map((row) => row.split("|")[0])).toEqual(["Gnoll", "Gnome"]);
  expect(address(router)).toBe("/compendium/races?q=GNO");
  expect(screen.getByRole("button", { name: "Clear the filters" })).toBeTruthy();
  await pickOption(sourceFilter(), "SRD");
  await count("1 race");
  expect(address(router)).toBe("/compendium/races?q=GNO&source=srd");
  await pickOption(sourceFilter(), "Tome of Tricks");
  expect(address(router)).toBe("/compendium/races?q=GNO&source=pack%3ATome+of+Tricks");
  await count("1 race");
  fireEvent.change(nameBox(), { target: { value: "zz" } });
  await count("0 races");
  expect(screen.queryByRole("table")).toBeNull();
  expect(screen.getByText("No races agree with the filters.")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Clear the filters" }));
  await count("11 races");
  expect(address(router)).toBe("/compendium/races");
  expect((nameBox() as HTMLInputElement).value).toBe("");
  expect(sourceFilter().textContent).toBe("All sources");
  expect(screen.queryByRole("button", { name: "Clear the filters" })).toBeNull();
  // Homebrew shows the items of each pack.
  await pickOption(sourceFilter(), "Homebrew");
  await count("2 races");
  expect(rows().map((row) => row.split("|")[0])).toEqual(["Gnoll", "Sylvar"]);
});

test("the address opens the list with its filters and sort, and a value that the list does not know is ignored", async () => {
  renderAt("/compendium/subraces?q=KIN&sort=-race&source=homebrew&level=3");
  await count("2 subraces");
  expect((nameBox() as HTMLInputElement).value).toBe("KIN");
  expect(sourceFilter().textContent).toBe("Homebrew");
  expect(
    within(table())
      .getAllByRole("columnheader")
      .map((h) => [h.textContent, h.getAttribute("aria-sort")]),
  ).toEqual([
    ["Name", null],
    ["Race", "descending"],
    ["Ability scores", null],
    ["Source", null],
  ]);
  // The Race cell is the name of the race that a character gets, or the key when the Compendium has none.
  expect(rows()).toEqual(["Odd Kin|tinker||Reef", "Deep Kin|Dwarf||Reef"]);
  cleanup();
  renderAt("/compendium/subraces?source=pack%3ANowhere&sort=level");
  await count("6 subraces");
  expect(sourceFilter().textContent).toBe("All sources");
  expect(screen.queryByRole("button", { name: "Clear the filters" })).toBeNull();
  expect(within(table()).getByRole("columnheader", { name: "Name" }).getAttribute("aria-sort")).toBe("ascending");
});

test("a click on a heading sorts by its column, a second click reverses, and the sort is no filter", async () => {
  const router = renderAt("/compendium/subraces");
  await count("6 subraces");
  const sortBy = (name: string) => fireEvent.click(within(table()).getByRole("button", { name }));
  const first = () => rows()[0];
  expect(first()).toBe("Deep Kin|Dwarf||Reef");
  sortBy("Name");
  await waitFor(() => expect(address(router)).toBe("/compendium/subraces?sort=-name"));
  expect(first()).toBe("Rock Gnome|Gnome|Con +1|SRD");
  sortBy("Race");
  await waitFor(() => expect(address(router)).toBe("/compendium/subraces?sort=race"));
  expect(rows().slice(0, 3)).toEqual(["Deep Kin|Dwarf||Reef", "Hill Dwarf|Dwarf|Wis +1|SRD", "High Elf|Elf|Int +1|SRD"]);
  sortBy("Source");
  await waitFor(() => expect(address(router)).toBe("/compendium/subraces?sort=source"));
  expect(rows().slice(0, 2)).toEqual(["Deep Kin|Dwarf||Reef", "Odd Kin|tinker||Reef"]);
  expect(screen.queryByRole("button", { name: "Clear the filters" })).toBeNull();
  sortBy("Source");
  await waitFor(() => expect(address(router)).toBe("/compendium/subraces?sort=-source"));
  expect(rows().at(-1)).toBe("Odd Kin|tinker||Reef");
});

test("a filter change replaces the history item, so Back leaves the list; the Back button opens the first page", async () => {
  const router = renderAt("/", "/compendium/races?q=elf");
  await count("2 races");
  fireEvent.change(nameBox(), { target: { value: "dw" } });
  await count("1 race");
  await pickOption(sourceFilter(), "SRD");
  await waitFor(() => expect(address(router)).toBe("/compendium/races?q=dw&source=srd"));
  fireEvent.click(screen.getByRole("link", { name: "Back to Compendium" }));
  expect(await screen.findByRole("heading", { level: 1, name: "Compendium" })).toBeTruthy();
  expect(address(router)).toBe("/compendium");
  await act(() => router.navigate(-1));
  expect(address(router)).toBe("/compendium/races?q=dw&source=srd");
  await count("1 race");
  expect((nameBox() as HTMLInputElement).value).toBe("dw");
  await act(() => router.navigate(-1));
  expect(address(router)).toBe("/");
});

test("the columns of the other tables, with the prerequisite of a pack feat", async () => {
  const heads = async (path: string, total: string) => {
    cleanup();
    renderAt(path);
    await count(total);
    return within(table())
      .getAllByRole("columnheader")
      .map((h) => h.textContent);
  };
  expect(await heads("/compendium/subraces", "6 subraces")).toEqual(["Name", "Race", "Ability scores", "Source"]);
  expect(rows()[1]).toBe("High Elf|Elf|Int +1|SRD");
  expect(await heads("/compendium/backgrounds", "1 background")).toEqual(["Name", "Skills", "Source"]);
  expect(rows()).toEqual(["Acolyte|Insight, Religion|SRD"]);
  expect(await heads("/compendium/feats", "2 feats")).toEqual(["Name", "Prerequisite", "Source"]);
  expect(rows()).toEqual(["Grappler|Strength 13 or higher|SRD", "Salt Heart|The ability to cast at least one spell, Sylvar race|Reef"]);
  expect(await heads("/compendium/invocations", "32 eldritch invocations")).toEqual(["Name", "Prerequisite", "Source"]);
  expect(rows()[0]).toBe("Agonizing Blast||SRD");
  // The columns that do not show at 390.
  const narrow = [...table().querySelectorAll("thead th")].map((h) => [h.textContent, h.hasAttribute("data-hide-narrow")]);
  expect(narrow).toEqual([
    ["Name", false],
    ["Prerequisite", true],
    ["Source", false],
  ]);
});

test("the invocations list has no card: its Back button opens the entry of the Warlock that a character gets (ORC-404)", async () => {
  renderAt("/compendium/invocations");
  await count("32 eldritch invocations");
  expect(screen.getByRole("link", { name: "Back to Warlock" }).getAttribute("href")).toBe("/compendium/classes/srd/warlock");
  expect(screen.queryByRole("link", { name: "Back to Compendium" })).toBeNull();
  await act(() => useHomebrew.getState().saveItem("Reef", "~:orcpub.dnd.e5/classes", packItem("warlock", "Warlock")));
  await waitFor(() => expect(screen.getByRole("link", { name: "Back to Warlock" }).getAttribute("href")).toBe("/compendium/classes/pack/Reef/warlock"));
});

test("the subclasses have no list, and the pact boons have no list and no entry (ORC-404)", async () => {
  for (const path of ["/compendium/subclasses", "/compendium/boons", "/compendium/boons/srd/pact-of-the-chain"]) {
    cleanup();
    renderAt(path);
    expect((await screen.findByRole("heading", { level: 1 })).textContent).toBe("Page not found");
  }
});

test("the classes list and the spells list show the Back button and the heading only, until their tickets", async () => {
  for (const [path, name] of [
    ["/compendium/classes", "Classes"],
    ["/compendium/spells", "Spells"],
  ]) {
    cleanup();
    renderAt(path);
    expect((await screen.findByRole("heading", { level: 1 })).textContent).toBe(name);
    expect(screen.getByRole("link", { name: "Back to Compendium" }).getAttribute("href")).toBe("/compendium");
    expect(screen.queryByRole("textbox", { name: "Name" })).toBeNull();
    expect(screen.queryByRole("table")).toBeNull();
  }
});
