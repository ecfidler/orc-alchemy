import "fake-indexeddb/auto";
import { optionNames, pickOption } from "@orc-alchemy/ui/testing";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterAll, afterEach, beforeAll, expect, test } from "vitest";
import { loadEngine2014, type StoredMap } from "../engine/engine-2014.ts";
import { routes } from "../routes/routes.tsx";
import { useHomebrew } from "../state/homebrew.ts";
import { MI, magicItem } from "./test-magic-items.ts";

type Rec = StoredMap;
const packItem = (key: string, name: string, more: Rec = {}): Rec => ({ "~:key": `~:${key}`, "~:name": name, "~:option-pack": "x", ...more });

beforeAll(async () => {
  await loadEngine2014();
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

test("the races list: the Back button, the heading row, the count line and the table of races and subraces, with a link to each entry", async () => {
  renderAt("/compendium/races");
  await count("11 races, 6 subraces");
  // The list has no row of types (ORC-404): the Back button opens the first page.
  expect(screen.queryByRole("navigation", { name: "Compendium types" })).toBeNull();
  expect(screen.getByRole("link", { name: "Back to Compendium" }).getAttribute("href")).toBe("/compendium");
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Races");
  expect(nameBox()).toBeTruthy();
  expect(await optionNames(sourceFilter())).toEqual(["All sources", "SRD", "Homebrew", "Reef", "Tome of Tricks"]);
  expect(screen.queryByRole("button", { name: "Clear filters" })).toBeNull();
  expect(
    within(table())
      .getAllByRole("columnheader")
      .map((h) => h.textContent),
  ).toEqual(["Name", "Ability scores", "Size", "Speed", "Source"]);
  // A subrace is the row under its race, with the label "Subrace", and shows only what it adds (ORC-404).
  expect(rows().slice(0, 6)).toEqual([
    "Dragonborn|Str +2, Cha +1|Medium|30 ft.|SRD",
    "Dwarf|Con +2|Medium|25 ft.|SRD",
    "Deep KinSubrace||||Reef",
    "Hill DwarfSubrace|Wis +1|||SRD",
    "Elf|Dex +2|Medium|30 ft.|SRD",
    "High ElfSubrace|Int +1|||SRD",
  ]);
  // A subrace whose race the Compendium does not have is the last row.
  expect(rows().at(-1)).toBe("Odd KinSubrace||||Reef");
  const indent = (name: string) => within(table()).getByRole("link", { name }).parentElement?.classList.contains("pl-6");
  expect([indent("Hill Dwarf"), indent("Odd Kin")]).toEqual([true, false]);
  expect(rows()).toContain("Gnoll||||Tome of Tricks");
  expect(rows()).toContain("Sylvar||Medium|35 ft.|Reef");
  const link = (name: string) => within(table()).getByRole("link", { name });
  expect([link("Dwarf"), link("Gnoll"), link("Hill Dwarf"), link("Deep Kin")].map((a) => a.getAttribute("href"))).toEqual([
    "/compendium/races/srd/dwarf",
    "/compendium/races/pack/Tome%20of%20Tricks/gnoll",
    "/compendium/subraces/srd/hill-dwarf",
    "/compendium/subraces/pack/Reef/deep-kin",
  ]);
  expect(within(table()).getAllByRole("link")).toHaveLength(17);
});

test("the search box of the first page: the results by type in the place of the cards, the text in the address, and a link to the list of a type with many names (ORC-411)", async () => {
  const router = renderAt("/compendium");
  await screen.findByText("319 SRD");
  const box = screen.getByRole("textbox", { name: "Search all names" });
  const group = (name: string) =>
    within(screen.getByRole("region", { name }))
      .getAllByRole("listitem")
      .map((row) => row.textContent);
  const link = (name: string) => screen.getByRole("link", { name }).getAttribute("href");

  fireEvent.change(box, { target: { value: "kin" } });
  await count("16 names");
  expect(address(router)).toBe("/compendium?q=kin");
  expect(screen.queryByRole("list", { name: "Types" })).toBeNull();
  // A subrace has no list, but it has an entry. The source is after the name.
  expect(screen.getAllByRole("region").map((region) => region.getAttribute("aria-label"))).toEqual(["Spells", "Subraces", "Gear", "Magic items"]);
  expect(group("Subraces")).toEqual(["Deep KinReef", "Odd KinReef"]);
  expect(group("Gear")).toEqual(["WaterskinSRD"]);
  expect(link("Deep Kin")).toBe("/compendium/subraces/pack/Reef/deep-kin");

  // More names than a group shows: the first eight, then the link to the list with the text in its name box.
  fireEvent.change(box, { target: { value: " fi " } });
  await waitFor(() => expect(group("Spells")).toHaveLength(8));
  expect(link("Show all in the Spells list")).toBe("/compendium/spells?q=fi");
  // A pact boon opens the Warlock entry that shows it.
  fireEvent.change(box, { target: { value: "pact of the chain" } });
  await count("1 name");
  expect(link("Pact of the Chain")).toBe("/compendium/classes/srd/warlock#pact-boon");

  fireEvent.change(box, { target: { value: "zzz" } });
  await count('No name has "zzz".');
  expect(screen.queryAllByRole("region")).toEqual([]);

  // An empty box shows the cards again, and the address has no text.
  fireEvent.change(box, { target: { value: "" } });
  expect(await screen.findByRole("list", { name: "Types" })).toBeTruthy();
  expect(address(router)).toBe("/compendium");
  // The count line stays on the page, empty, so a screen reader says its next text.
  await count("");
  cleanup();

  // The address opens the results.
  renderAt("/compendium?q=sylvar");
  await waitFor(() => expect(group("Races")).toEqual(["SylvarReef"]));
  expect((screen.getByRole("textbox", { name: "Search all names" }) as HTMLInputElement).value).toBe("sylvar");
});

test("the name box and the source filter filter the rows, write the address, and Clear filters clears them", async () => {
  const router = renderAt("/compendium/races");
  await count("11 races, 6 subraces");
  fireEvent.change(nameBox(), { target: { value: "GNO" } });
  await count("2 races, 1 subrace");
  expect(rows().map((row) => row.split("|")[0])).toEqual(["Gnoll", "Gnome", "Rock GnomeSubrace"]);
  expect(address(router)).toBe("/compendium/races?q=GNO");
  expect(screen.getByRole("button", { name: "Clear filters" })).toBeTruthy();
  await pickOption(sourceFilter(), "SRD");
  await count("1 race, 1 subrace");
  expect(address(router)).toBe("/compendium/races?q=GNO&source=srd");
  await pickOption(sourceFilter(), "Tome of Tricks");
  expect(address(router)).toBe("/compendium/races?q=GNO&source=pack%3ATome+of+Tricks");
  await count("1 race, 0 subraces");
  fireEvent.change(nameBox(), { target: { value: "zz" } });
  await count("0 races, 0 subraces");
  expect(screen.queryByRole("table")).toBeNull();
  expect(screen.getByText("No races match. Change the search or clear the filters.")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
  await count("11 races, 6 subraces");
  expect(address(router)).toBe("/compendium/races");
  expect((nameBox() as HTMLInputElement).value).toBe("");
  expect(sourceFilter().textContent).toBe("All sources");
  expect(screen.queryByRole("button", { name: "Clear filters" })).toBeNull();
  // Homebrew shows the items of each pack. A subrace that agrees brings its race, so "Dwarf" of the SRD shows.
  await pickOption(sourceFilter(), "Homebrew");
  await count("3 races, 2 subraces");
  expect(rows().map((row) => row.split("|")[0])).toEqual(["Dwarf", "Deep KinSubrace", "Gnoll", "Sylvar", "Odd KinSubrace"]);
  // A name that only a subrace has shows the subrace under its race.
  await pickOption(sourceFilter(), "All sources");
  fireEvent.change(nameBox(), { target: { value: "hill" } });
  await count("1 race, 1 subrace");
  expect(rows().map((row) => row.split("|")[0])).toEqual(["Dwarf", "Hill DwarfSubrace"]);
});

test("the address opens the list with its filters and sort, and a value that the list does not know is ignored", async () => {
  renderAt("/compendium/feats?q=HEART&sort=-source&source=homebrew&level=3");
  await count("1 feat");
  expect((nameBox() as HTMLInputElement).value).toBe("HEART");
  expect(sourceFilter().textContent).toBe("Homebrew");
  expect(
    within(table())
      .getAllByRole("columnheader")
      .map((h) => [h.textContent, h.getAttribute("aria-sort")]),
  ).toEqual([
    ["Name", null],
    ["Prerequisite", null],
    ["Source", "descending"],
  ]);
  cleanup();
  // The races list has no Race column to sort by (ORC-404).
  renderAt("/compendium/races?source=pack%3ANowhere&sort=race");
  await count("11 races, 6 subraces");
  expect(sourceFilter().textContent).toBe("All sources");
  expect(screen.queryByRole("button", { name: "Clear filters" })).toBeNull();
  expect(within(table()).getByRole("columnheader", { name: "Name" }).getAttribute("aria-sort")).toBe("ascending");
});

test("a click on a heading sorts the races by its column, a second click reverses, a subrace stays under its race, and the sort is no filter", async () => {
  const router = renderAt("/compendium/races");
  await count("11 races, 6 subraces");
  const sortBy = (name: string) => fireEvent.click(within(table()).getByRole("button", { name }));
  const names = () => rows().map((row) => row.split("|")[0]);
  sortBy("Name");
  await waitFor(() => expect(address(router)).toBe("/compendium/races?sort=-name"));
  expect(names().slice(0, 2)).toEqual(["Tiefling", "Sylvar"]);
  expect(names().slice(-5)).toEqual(["Dwarf", "Deep KinSubrace", "Hill DwarfSubrace", "Dragonborn", "Odd KinSubrace"]);
  sortBy("Source");
  await waitFor(() => expect(address(router)).toBe("/compendium/races?sort=source"));
  expect(names().slice(0, 4)).toEqual(["Sylvar", "Dragonborn", "Dwarf", "Deep KinSubrace"]);
  expect(screen.queryByRole("button", { name: "Clear filters" })).toBeNull();
  sortBy("Source");
  await waitFor(() => expect(address(router)).toBe("/compendium/races?sort=-source"));
  expect(names().slice(0, 2)).toEqual(["Gnoll", "Dragonborn"]);
});

test("a filter change replaces the history item, so Back leaves the list; the Back button opens the first page", async () => {
  const router = renderAt("/", "/compendium/races?q=elf");
  await count("2 races, 1 subrace");
  fireEvent.change(nameBox(), { target: { value: "dw" } });
  await count("1 race, 1 subrace");
  await pickOption(sourceFilter(), "SRD");
  await waitFor(() => expect(address(router)).toBe("/compendium/races?q=dw&source=srd"));
  fireEvent.click(screen.getByRole("link", { name: "Back to Compendium" }));
  expect(await screen.findByRole("heading", { level: 1, name: "Compendium" })).toBeTruthy();
  expect(address(router)).toBe("/compendium");
  await act(() => router.navigate(-1));
  expect(address(router)).toBe("/compendium/races?q=dw&source=srd");
  await count("1 race, 1 subrace");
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
  expect(await heads("/compendium/backgrounds", "1 background")).toEqual(["Name", "Skills", "Source"]);
  expect(rows()).toEqual(["Acolyte|Insight, Religion|SRD"]);
  expect(await heads("/compendium/feats", "2 feats")).toEqual(["Name", "Prerequisite", "Source"]);
  expect(rows()).toEqual(["Grappler|Strength 13 or higher|SRD", "Salt Heart|The ability to cast at least one spell, Sylvar race|Reef"]);
  expect(await heads("/compendium/invocations", "32 eldritch invocations")).toEqual(["Name", "Prerequisite", "Source"]);
  expect(rows()[0]).toBe("Agonizing Blast|eldritch blast cantrip|SRD");
  expect(rows()[1]).toBe("Armor of Shadows||SRD");
  // The columns that do not show at 390.
  const narrow = [...table().querySelectorAll("thead th")].map((h) => [h.textContent, h.hasAttribute("data-hide-narrow")]);
  expect(narrow).toEqual([
    ["Name", false],
    ["Prerequisite", true],
    ["Source", false],
  ]);
});

/** The columns of the table, each with whether it does not show at 390. */
const columns = () => [...table().querySelectorAll("thead th")].map((h) => `${h.textContent}${h.hasAttribute("data-hide-narrow") ? " -" : ""}`);

test("the weapons and the armor: the columns, the first order of the SRD table, a dash for no value, and a click on Name (ORC-566)", async () => {
  const router = renderAt("/compendium/weapons");
  await count("37 weapons");
  expect(columns()).toEqual(["Name", "Type -", "Damage", "Properties -", "Weight -", "Cost -", "Source -"]);
  expect(rows()[0]).toBe("Club|Simple melee|1d4 bludgeoning|Light|2 lb.|1 sp|SRD");
  expect(rows().find((row) => row.startsWith("Net|"))).toBe("Net|Martial ranged|—|Special, Thrown (range 5/15)|3 lb.|1 gp|SRD");
  // No heading shows the first order. Only Name and Source sort.
  expect(document.querySelectorAll("th[aria-sort]:not([aria-sort=none])")).toHaveLength(0);
  expect(
    within(table())
      .getAllByRole("columnheader")
      .flatMap((h) => within(h).queryAllByRole("button"))
      .map((b) => b.textContent),
  ).toEqual(["Name", "Source"]);
  fireEvent.click(within(table()).getByRole("button", { name: "Name" }));
  await waitFor(() => expect(address(router)).toBe("/compendium/weapons?sort=name"));
  expect(rows()[0]).toMatch(/^Battleaxe/);
  cleanup();

  renderAt("/compendium/armor");
  await count("13 armor items");
  expect(columns()).toEqual(["Name", "Type -", "Armor Class", "Strength -", "Stealth -", "Weight -", "Cost -", "Source -"]);
  expect(rows()[0]).toBe("Padded|Light|11 + Dex modifier|—|Disadvantage|8 lb.|5 gp|SRD");
  expect(rows().at(-1)).toBe("Shield|Shield|+2|—|—|6 lb.|10 gp|SRD");
  fireEvent.change(nameBox(), { target: { value: "zzz" } });
  expect(await screen.findByText("No armor items match. Change the search or clear the filters.")).toBeTruthy();
});

test("the gear: the columns, and the filter Category with its address and its count (ORC-566)", async () => {
  const router = renderAt("/compendium/gear");
  await count("156 gear items");
  expect(columns()).toEqual(["Name", "Category -", "Weight -", "Cost", "Source -"]);
  expect(rows()[0]).toBe("Abacus|Adventuring gear|2 lb.|2 gp|SRD");
  expect(rows().find((row) => row.startsWith("Water Vehicles|"))).toBe("Water Vehicles|Vehicle|—|—|SRD");
  const button = screen.getByRole("button", { name: "Category" });
  fireEvent.click(button);
  const items = await screen.findAllByRole("menuitemcheckbox");
  const names = items.map((item) => item.textContent);
  expect(names).toEqual([...names].sort());
  expect(names).toHaveLength(13);
  fireEvent.click(screen.getByRole("menuitemcheckbox", { name: "Tool" }));
  await count("6 gear items");
  expect(button.textContent).toBe("Category (1 set)");
  expect(address(router)).toBe("/compendium/gear?category=tool");
  fireEvent.click(screen.getByRole("menuitemcheckbox", { name: "Mount" }));
  await count("7 gear items");
  expect(address(router)).toBe("/compendium/gear?category=mount%2Ctool");
  fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
  fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
  await count("156 gear items");
  expect(address(router)).toBe("/compendium/gear");
  cleanup();
  // The address opens the filtered list, and a word that no category has is ignored.
  renderAt("/compendium/gear?category=mount,spaceship");
  await count("1 gear item");
  // Another list ignores the part.
  cleanup();
  renderAt("/compendium/armor?category=tool");
  await count("13 armor items");
});

test("the magic items: the columns, a homebrew item, and the filters Rarity, Type and Attunement with their address (ORC-567)", async () => {
  await useHomebrew.getState().loadMagicItems([magicItem("Aa Wand", "wand", { [`${MI}rarity`]: "~:artifact" }), magicItem("Ab Ring", "ring")]);
  const router = renderAt("/compendium/magic-items");
  await count("329 magic items");
  expect(columns()).toEqual(["Name", "Type -", "Rarity", "Attunement -", "Source -"]);
  // The first order is by name. A rarity that the homebrew item does not give is an empty cell.
  expect(rows().slice(0, 3)).toEqual(["Aa Wand|Wand|Artifact|No|Homebrew", "Ab Ring|Ring||No|Homebrew", "Adamantine Armor|Armor|Uncommon|No|SRD"]);
  expect(screen.getByRole("link", { name: "Aa Wand" }).getAttribute("href")).toBe("/compendium/magic-items/homebrew/aa-wand");
  expect(screen.getByRole("link", { name: "Weapon, +1" }).getAttribute("href")).toBe("/compendium/magic-items/srd/weapon-1");
  expect(await optionNames(sourceFilter())).toEqual(["All sources", "SRD", "Homebrew"]);
  const chips = within(screen.getByRole("group", { name: "Rarity" })).getAllByRole("button");
  expect(chips.map((chip) => chip.textContent)).toEqual(["Common", "Uncommon", "Rare", "Very rare", "Legendary", "Varies", "Artifact"]);

  fireEvent.click(screen.getByRole("button", { name: "Very rare" }));
  fireEvent.click(screen.getByRole("button", { name: "Rare" }));
  expect(address(router)).toBe("/compendium/magic-items?rarity=rare%2Cvery-rare");
  const type = screen.getByRole("button", { name: "Type" });
  fireEvent.click(type);
  const names = (await screen.findAllByRole("menuitemcheckbox")).map((item) => item.textContent);
  expect(names).toEqual(["Armor", "Potion", "Ring", "Rod", "Scroll", "Wand", "Weapon", "Wondrous item"]);
  fireEvent.click(screen.getByRole("menuitemcheckbox", { name: "Wand" }));
  fireEvent.click(screen.getByRole("menuitemcheckbox", { name: "Ring" }));
  expect(type.textContent).toBe("Type (2 set)");
  fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
  fireEvent.click(within(screen.getByRole("radiogroup", { name: "Attunement" })).getByRole("radio", { name: "Yes" }));
  expect(address(router)).toBe("/compendium/magic-items?rarity=rare%2Cvery-rare&type=ring%2Cwand&attunement=yes");
  await waitFor(() => expect(rows().length).toBeGreaterThan(5));
  for (const row of rows()) expect(row).toMatch(/\|(Ring|Wand)\|(Rare|Very rare)\|Yes\|SRD$/);
  fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
  await count("329 magic items");
  expect(address(router)).toBe("/compendium/magic-items");
  cleanup();

  // An address with the filters, with a word that the list does not know. Another list ignores the parts.
  renderAt("/compendium/magic-items?source=homebrew&rarity=artifact,shiny&attunement=no");
  await count("1 magic item");
  expect(screen.getByRole("button", { name: "Artifact" }).getAttribute("aria-pressed")).toBe("true");
  cleanup();
  renderAt("/compendium/armor?attunement=yes&type=wand&rarity=rare");
  await count("13 armor items");

  // An item that is off has no row.
  cleanup();
  await useHomebrew.getState().setMagicItemEnabled("aa-wand", false);
  renderAt("/compendium/magic-items");
  await count("328 magic items");
  for (const key of ["aa-wand", "ab-ring"]) await act(() => useHomebrew.getState().removeMagicItem(key));
});

test("the address of a homebrew magic item that is off or absent, and the address with another type (ORC-567)", async () => {
  await useHomebrew.getState().loadMagicItems([magicItem("Wand of Embers", "wand")]);
  await useHomebrew.getState().setMagicItemEnabled("wand-of-embers", false);
  for (const path of ["/compendium/magic-items/homebrew/wand-of-embers", "/compendium/magic-items/homebrew/nope", "/compendium/magic-items/srd/alchemy-jug"]) {
    cleanup();
    renderAt(path);
    expect(await screen.findByRole("heading", { level: 1, name: "This entry is not in the Compendium" }), path).toBeTruthy();
    expect(screen.getByRole("link", { name: "Back to magic items" }).getAttribute("href")).toBe("/compendium/magic-items");
  }
  for (const path of ["/compendium/spells/homebrew/fireball", "/compendium/nope/homebrew/x"]) {
    cleanup();
    renderAt(path);
    expect(await screen.findByRole("heading", { level: 1, name: "Page not found" }), path).toBeTruthy();
  }
  await useHomebrew.getState().removeMagicItem("wand-of-embers");
});

test("an item outside SRD 5.1 has no entry (ORC-566)", async () => {
  renderAt("/compendium/gear/srd/purse");
  expect(await screen.findByRole("heading", { level: 1, name: "This entry is not in the Compendium" })).toBeTruthy();
  expect(screen.getByRole("link", { name: "Back to gear items" }).getAttribute("href")).toBe("/compendium/gear");
});

test("the invocations list has no card: its Back button opens the entry of the Warlock that a character gets (ORC-404)", async () => {
  renderAt("/compendium/invocations");
  await count("32 eldritch invocations");
  expect(screen.getByRole("link", { name: "Back to Warlock" }).getAttribute("href")).toBe("/compendium/classes/srd/warlock");
  expect(screen.queryByRole("link", { name: "Back to Compendium" })).toBeNull();
  await act(() => useHomebrew.getState().saveItem("Reef", "~:orcpub.dnd.e5/classes", packItem("warlock", "Warlock")));
  await waitFor(() => expect(screen.getByRole("link", { name: "Back to Warlock" }).getAttribute("href")).toBe("/compendium/classes/pack/Reef/warlock"));
});

test("a pack address with no item says which is absent, the pack or the item (ORC-422)", async () => {
  await useHomebrew.getState().saveItem("Old Shelf", "~:orcpub.dnd.e5/feats", packItem("bookish", "Bookish"));
  const at = async (path: string) => {
    cleanup();
    renderAt(path);
    return (await screen.findByRole("heading", { level: 1 })).textContent;
  };
  const backToFeats = () => screen.getByRole("link", { name: "Back to feats" }).getAttribute("href");
  // An SRD address has the heading alone.
  expect(await at("/compendium/feats/srd/bookish")).toBe("This entry is not in the Compendium");
  expect(screen.queryByText(/homebrew content/)).toBeNull();
  // A pack that is on, with no item for the key.
  expect(await at("/compendium/feats/pack/Old%20Shelf/no-such-feat")).toBe('This feat is not in the pack "Old Shelf"');
  expect(screen.getByText(/it has no feat with this address/)).toBeTruthy();
  expect(backToFeats()).toBe("/compendium/feats");
  // A pack that is not stored, a pack that is off, and a pack that the user deleted: the page names the pack and
  // says that it is homebrew content, with links to the pages that bring it back.
  const packNotFound = async (path: string, pack: string) => {
    expect(await at(path)).toBe(`The pack "${pack}" is not in your Compendium`);
    expect(screen.getByText(/This link opens a feat from a pack named/).textContent).toContain(`"${pack}". A pack is homebrew content`);
    expect(screen.getByRole("link", { name: "Import page" }).getAttribute("href")).toBe("/import");
    expect(screen.getByRole("link", { name: "My Content" }).getAttribute("href")).toBe("/content");
    expect(backToFeats()).toBe("/compendium/feats");
  };
  await packNotFound("/compendium/feats/pack/Wreck/bookish", "Wreck");
  await useHomebrew.getState().setPackEnabled("Old Shelf", false);
  await packNotFound("/compendium/feats/pack/Old%20Shelf/bookish", "Old Shelf");
  await useHomebrew.getState().remove("Old Shelf");
  await packNotFound("/compendium/feats/pack/Old%20Shelf/bookish", "Old Shelf");
});

test("a subrace has its entry, and an entry that is not there links to the races list (ORC-404)", async () => {
  renderAt("/compendium/subraces/srd/hill-dwarf");
  expect((await screen.findByRole("heading", { level: 1 })).textContent).toBe("Hill Dwarf");
  cleanup();
  renderAt("/compendium/subraces/srd/no-such-kin");
  expect((await screen.findByRole("heading", { level: 1 })).textContent).toBe("This entry is not in the Compendium");
  expect(screen.getByRole("link", { name: "Back to races" }).getAttribute("href")).toBe("/compendium/races");
});

test("the subclasses and the subraces have no list, and the pact boons have no list and no entry (ORC-404)", async () => {
  for (const path of ["/compendium/subclasses", "/compendium/subraces", "/compendium/boons", "/compendium/boons/srd/pact-of-the-chain"]) {
    cleanup();
    renderAt(path);
    expect((await screen.findByRole("heading", { level: 1 })).textContent).toBe("Page not found");
    // The link stays in the Compendium (ORC-407).
    expect(screen.getByRole("link", { name: "Back to Compendium" }).getAttribute("href")).toBe("/compendium");
  }
});

test("the spells table: the columns, the marks, a pack spell with only a name and a level, and the order by level (ORC-393)", async () => {
  await useHomebrew.getState().saveItem("Reef", "~:orcpub.dnd.e5/spells", packItem("abyssal-hush", "Abyssal Hush", { "~:level": 0 }));
  renderAt("/compendium/spells?q=fireball&level=3");
  await count("1 spell");
  expect(screen.getByRole("link", { name: "Back to Compendium" }).getAttribute("href")).toBe("/compendium");
  expect(
    within(table())
      .getAllByRole("columnheader")
      .map((h) => [h.textContent, h.hasAttribute("data-hide-narrow"), h.querySelector("button") !== null]),
  ).toEqual([
    ["Name", false, true],
    ["Level", false, true],
    ["School", false, true],
    ["Casting time", true, true],
    ["Range", true, false],
    ["Duration", true, false],
    ["Components", true, false],
    ["Source", true, true],
  ]);
  expect(rows()).toEqual(["Fireball|3rd|Evocation|1 action|150 feet|Instantaneous|V, S, M|SRD"]);
  expect(screen.getByRole("link", { name: "Fireball" }).getAttribute("href")).toBe("/compendium/spells/srd/fireball");
  cleanup();
  renderAt("/compendium/spells?q=detect+magic");
  await count("1 spell");
  // The marks C and R have a text for a screen reader.
  expect(within(table()).getByRole("img", { name: "Concentration" }).textContent).toBe("C");
  expect(within(table()).getByRole("img", { name: "Ritual" }).textContent).toBe("R");
  // The name of a mark is its tooltip too (ORC-414).
  expect(within(table()).getByRole("img", { name: "Concentration" }).title).toBe("Concentration");
  // A field that the pack does not give is an empty cell.
  cleanup();
  renderAt("/compendium/spells?q=hush");
  await count("1 spell");
  expect(rows()).toEqual(["Abyssal Hush|Cantrip||||||Reef"]);
  cleanup();
  renderAt("/compendium/spells");
  await count("320 spells");
  expect(within(table()).getByRole("columnheader", { name: "Level" }).getAttribute("aria-sort")).toBe("ascending");
  expect(rows().slice(0, 2)).toEqual(["Abyssal Hush|Cantrip||||||Reef", "Acid Splash|Cantrip|Conjuration|1 action|60 feet|Instantaneous|V, S|SRD"]);
  await act(() => useHomebrew.getState().removeItem("Reef", "~:orcpub.dnd.e5/spells", "~:abyssal-hush"));
});

test("the level chips, the class menu and More filters set the address, the counts and the rows; Clear filters clears them (ORC-393)", async () => {
  const router = renderAt("/compendium/spells");
  await count("319 spells");
  const chip = screen.getByRole("button", { name: "Cantrip" });
  expect(chip.getAttribute("aria-pressed")).toBe("false");
  fireEvent.click(chip);
  fireEvent.click(screen.getByRole("button", { name: "9th" }));
  await count("39 spells");
  expect(chip.getAttribute("aria-pressed")).toBe("true");
  expect(address(router)).toBe("/compendium/spells?level=0%2C9");
  // The class menu: a checkbox for each class with a list, and the count of the picked classes on its button.
  const classButton = screen.getByRole("button", { name: "Class" });
  fireEvent.click(classButton);
  const items = await screen.findAllByRole("menuitemcheckbox");
  expect(items.map((item) => item.textContent)).toEqual(["Bard", "Cleric", "Druid", "Paladin", "Ranger", "Sorcerer", "Warlock", "Wizard"]);
  fireEvent.click(screen.getByRole("menuitemcheckbox", { name: "Warlock" }));
  await count("12 spells");
  expect(screen.getByRole("menuitemcheckbox", { name: "Warlock" }).getAttribute("aria-checked")).toBe("true");
  expect(classButton.textContent).toBe("Class (1 set)");
  fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
  // School and components: the school, the components, and the two filters of Any, Yes and No, with the count on its button.
  fireEvent.click(screen.getByRole("button", { name: "School and components" }));
  const popup = await screen.findByRole("dialog", { name: "School and components" });
  fireEvent.click(within(popup).getByRole("checkbox", { name: "Evocation" }));
  await count("1 spell");
  fireEvent.click(within(within(popup).getByRole("radiogroup", { name: "Concentration" })).getByRole("radio", { name: "No" }));
  await count("1 spell");
  fireEvent.click(within(within(popup).getByRole("group", { name: "Components" })).getByRole("checkbox", { name: "Verbal (V)" }));
  await count("1 spell");
  expect(rows()[0]).toMatch(/^Eldritch Blast\|Cantrip/);
  fireEvent.click(within(popup).getByRole("checkbox", { name: "Material (M)" }));
  await count("0 spells");
  fireEvent.click(within(popup).getByRole("checkbox", { name: "Material (M)" }));
  await count("1 spell");
  expect(screen.getByRole("button", { name: "School and components (3 set)" })).toBeTruthy();
  expect(address(router)).toBe("/compendium/spells?level=0%2C9&class=warlock&school=evocation&concentration=no&components=v");
  fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
  await count("319 spells");
  expect(address(router)).toBe("/compendium/spells");
  expect(chip.getAttribute("aria-pressed")).toBe("false");
});

test("the address opens the spells table with its filters and sort; a click on Casting time sorts by the order of the times (ORC-393)", async () => {
  const router = renderAt("/compendium/spells?level=1&school=abjuration&sort=-time&class=nope");
  await count("6 spells");
  expect(screen.getByRole("button", { name: "1st" }).getAttribute("aria-pressed")).toBe("true");
  expect(within(table()).getByRole("columnheader", { name: "Casting time" }).getAttribute("aria-sort")).toBe("descending");
  expect(
    rows()
      .slice(-2)
      .map((row) => row.split("|")[0]),
  ).toEqual(["Sanctuary", "Shield of FaithC"]);
  fireEvent.click(within(table()).getByRole("button", { name: "Casting time" }));
  expect(address(router)).toBe("/compendium/spells?level=1&school=abjuration&sort=time&class=nope");
  // Bonus action, reaction, then action.
  expect(rows().map((row) => row.split("|")[3])).toEqual(["1 bonus action", "1 bonus action", "1 reaction", "1 action", "1 action", "1 minute"]);
});
