import { beforeAll, expect, test } from "vitest";
import { type CompendiumItem, loadSrd, makeIndex, type SrdContent } from "./index.ts";
import { entryPath, matches, readAddress, sortItems, sortPart, sortValue, sourceOptions, textPart, wordPart, writeAddress } from "./list.ts";

let srd: SrdContent;
beforeAll(async () => {
  srd = await loadSrd();
});

type Rec = Record<string, unknown>;
const packItem = (key: string, name: string, more: Rec = {}): Rec => ({ "~:key": `~:${key}`, "~:name": name, "~:option-pack": "x", ...more });
const plugin = (type: string, items: Rec[]) => ({ [`~:orcpub.dnd.e5/${type}`]: Object.fromEntries(items.map((item) => [item["~:key"], item])) });
/** The SRD races, the races of Reef (one with the key of an SRD race) and of Tome, and a subrace in each source. */
const index = () =>
  makeIndex(srd, {
    Reef: {
      ...plugin("races", [packItem("sylvar", "Sylvar"), packItem("elf", "Elf")]),
      ...plugin("subraces", [packItem("deep", "Deep Sylvar", { "~:race": "~:sylvar" })]),
    },
    Tome: { ...plugin("races", [packItem("gnoll", "Gnoll")]), ...plugin("subraces", [packItem("ash", "Ash Gnoll", { "~:race": "~:gnoll" })]) },
  });
const label = (item: CompendiumItem) => `${item.name} ${item.source === "SRD" ? "SRD" : item.source.pack}`;
const pick = (q: string, source: string) =>
  index()
    .items("races")
    .filter((item) => matches(item, q, source))
    .map(label);

test("the name box finds the text anywhere in the name, in any case", () => {
  expect(pick("ELF", "")).toEqual(["Elf SRD", "Half-Elf SRD", "Elf Reef"]);
  expect(pick(" nol ", "")).toEqual(["Gnoll Tome"]);
  expect(pick("zz", "")).toEqual([]);
});

test("the source filter: all sources, the SRD, all packs, or one pack; its options are the packs that have an item of the type", () => {
  expect(sourceOptions(index().items("races"))).toEqual([
    ["", "All sources"],
    ["srd", "SRD"],
    ["homebrew", "Homebrew"],
    ["pack:Reef", "Reef"],
    ["pack:Tome", "Tome"],
  ]);
  expect(sourceOptions(index().items("feats")).map(([value]) => value)).toEqual(["", "srd", "homebrew"]);
  expect(pick("", "")).toHaveLength(12);
  expect(pick("", "srd")).toHaveLength(9);
  expect(pick("", "homebrew")).toEqual(["Sylvar Reef", "Elf Reef", "Gnoll Tome"]);
  expect(pick("", "pack:Tome")).toEqual(["Gnoll Tome"]);
  expect(pick("elf", "pack:Reef")).toEqual(["Elf Reef"]);
  expect(pick("elf", "pack:Tome")).toEqual([]);
});

test("the sort: by name A to Z first, the reverse, by source, and by what the Race cell shows; equal values keep the order by name, the SRD item first", () => {
  const races = index().items("races");
  const sorted = (column: string, reverse = false) => sortItems(races, { column, reverse }, sortValue(index(), column)).map(label);
  expect(sorted("name")).toEqual([
    "Dragonborn SRD",
    "Dwarf SRD",
    "Elf SRD",
    "Elf Reef",
    "Gnoll Tome",
    "Gnome SRD",
    // In the locale order a hyphen comes before a letter.
    "Half-Elf SRD",
    "Half-Orc SRD",
    "Halfling SRD",
    "Human SRD",
    "Sylvar Reef",
    "Tiefling SRD",
  ]);
  expect(sorted("name", true).slice(0, 3)).toEqual(["Tiefling SRD", "Sylvar Reef", "Human SRD"]);
  // The same name in reverse keeps the SRD item first.
  expect(sorted("name", true).slice(8)).toEqual(["Elf SRD", "Elf Reef", "Dwarf SRD", "Dragonborn SRD"]);
  expect(sorted("source")).toEqual([...sorted("name").filter((r) => r.endsWith("Reef")), ...sorted("name").filter((r) => r.endsWith("SRD")), "Gnoll Tome"]);
  expect(sorted("source", true).slice(0, 2)).toEqual(["Gnoll Tome", "Dragonborn SRD"]);
  // Elf is the race of Reef, and a character gets it, so "High Elf" sorts as "Elf"; "sylvar" is the race of "Deep Sylvar".
  const subraces = index().items("subraces");
  expect(sortItems(subraces, { column: "race", reverse: false }, sortValue(index(), "race")).map(label)).toEqual([
    "Hill Dwarf SRD",
    "High Elf SRD",
    "Ash Gnoll Tome",
    "Rock Gnome SRD",
    "Lightfoot SRD",
    "Deep Sylvar Reef",
  ]);
});

test("the address: a part at its default is not in it, a value that the list does not know reads as the default, and other parts stay", () => {
  const parts = { q: textPart, source: wordPart(["", "srd", "homebrew", "pack:Reef"]), sort: sortPart(["name", "race", "source"]) };
  const read = (query: string) => readAddress(parts, new URLSearchParams(query));
  expect(read("")).toEqual({ q: "", source: "", sort: { column: "name", reverse: false } });
  expect(read("q=fire&source=pack%3AReef&sort=-race")).toEqual({ q: "fire", source: "pack:Reef", sort: { column: "race", reverse: true } });
  expect(read("source=pack%3ATome&sort=level")).toEqual(read(""));
  const write = (query: string, change: Parameters<typeof writeAddress<typeof parts>>[2]) => writeAddress(parts, new URLSearchParams(query), change).toString();
  expect(write("level=3", { q: "elf", source: "srd", sort: { column: "name", reverse: true } })).toBe("level=3&q=elf&source=srd&sort=-name");
  expect(write("q=elf&source=srd&sort=-name", { q: "", source: "", sort: { column: "name", reverse: false } })).toBe("");
  expect(write("q=elf&sort=race", { source: "homebrew" })).toBe("q=elf&sort=race&source=homebrew");
});

test("the address of an entry: the SRD, or the encoded pack name", () => {
  const [srdElf, packElf] = index()
    .items("races")
    .filter((r) => r.key === "elf");
  expect([entryPath(srdElf), entryPath(packElf)]).toEqual(["/compendium/races/srd/elf", "/compendium/races/pack/Reef/elf"]);
  expect(entryPath({ type: "feats", source: { pack: "Tome of Tricks" }, key: "bookish", name: "Bookish" })).toBe(
    "/compendium/feats/pack/Tome%20of%20Tricks/bookish",
  );
});
