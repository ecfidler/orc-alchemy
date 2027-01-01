import { beforeAll, describe, expect, test } from "vitest";
import type { StoredMap } from "../engine/engine-2014.ts";
import { type CompendiumIndex, type CompendiumItem, loadSrd, makeIndex, type SrdContent } from "./index.ts";
import {
  entryPath,
  type Families,
  FIRST_ORDER,
  matches,
  readAddress,
  searchNames,
  sortFamilies,
  sortItems,
  sortPart,
  sortValue,
  sourceName,
  sourceOptions,
  textPart,
  withParents,
  wordPart,
  writeAddress,
} from "./list.ts";
import {
  classOptions,
  componentsText,
  concentrationOf,
  levelText,
  moreCount,
  schoolText,
  spellFilter,
  spellParts,
  spellSortValue,
  timeRank,
  timeText,
} from "./spell-list.ts";

let srd: SrdContent;
beforeAll(async () => {
  srd = await loadSrd();
});

type Rec = StoredMap;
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
const label = (item: CompendiumItem) => `${item.name} ${sourceName(item.source)}`;
const pick = (q: string, source: string) =>
  index()
    .items("races")
    .filter((item) => matches(item, q, source))
    .map(label);

test("a homebrew magic item: its source, its address, and the source filter, which has no option of its own for it (ORC-567)", () => {
  const items = makeIndex(srd, undefined, {}, [{ "~:orcpub.dnd.e5.magic-items/name": "Wand of Embers" }]).items("magic-items");
  const wand = items.at(-1)!;
  expect(sourceName(wand.source)).toBe("Homebrew");
  expect(entryPath(wand)).toBe("/compendium/magic-items/homebrew/wand-of-embers");
  expect(sourceOptions(items)).toEqual([
    ["", "All sources"],
    ["srd", "SRD"],
    ["homebrew", "Homebrew"],
  ]);
  expect(items.filter((item) => matches(item, "", "homebrew"))).toEqual([wand]);
  expect(matches(wand, "", "srd")).toBe(false);
  expect(matches(wand, "", "pack:Reef")).toBe(false);
});

test("the name box finds the text anywhere in the name, in any case", () => {
  expect(pick("ELF", "")).toEqual(["Elf SRD", "Half-Elf SRD", "Elf Reef"]);
  expect(pick(" nol ", "")).toEqual(["Gnoll Tome"]);
  expect(pick("zz", "")).toEqual([]);
});

test("the search of the first page: the names of each type that have the text, the names that start with it first (ORC-411)", () => {
  const found = (q: string) => searchNames(index(), q).map(({ type, items }) => `${type.word}: ${items.map(label).join(", ")}`);
  expect(found("ELF")).toEqual([
    "spells: Alter Self SRD, Disguise Self SRD",
    "races: Elf SRD, Elf Reef, Half-Elf SRD",
    "subraces: High Elf SRD",
    "monsters: Elf, Drow SRD",
  ]);
  // A type with no list (the subraces) and the packs are in the search.
  expect(found(" gnoll ")).toEqual(["races: Gnoll Tome", "subraces: Ash Gnoll Tome", "monsters: Gnoll SRD"]);
  expect(found("fireb")).toEqual(["spells: Fireball SRD, Delayed Blast Fireball SRD", "magic-items: Necklace of Fireballs SRD, Wand of Fireballs SRD"]);
  expect(found("pact of the")).toEqual(["boons: Pact of the Blade SRD, Pact of the Chain SRD, Pact of the Tome SRD"]);
  expect(found("zzz")).toEqual([]);
  expect(found("  ")).toEqual([]);
});

test("the first orders of the weapons and the armor; a click on Name writes its own word (ORC-566)", () => {
  const first = sortPart(["name", "source"], FIRST_ORDER);
  const order = (type: "weapons" | "armor", sort = first.default) => sortItems(index().items(type), sort, sortValue(sort.column));
  const weapons = order("weapons");
  // The groups of the SRD table, and in each group the names A to Z.
  expect([...new Set(weapons.map((item) => item.subtype))]).toEqual(["Simple melee", "Simple ranged", "Martial melee", "Martial ranged"]);
  const simple = weapons.filter((item) => item.subtype === "Simple melee").map((item) => item.name);
  expect(simple).toEqual([...simple].sort());
  expect(weapons[0]?.name).toBe("Club");
  expect(order("armor").map((item) => item.key)).toEqual(
    "padded leather studded hide chain-shirt scale-mail breastplate half-plate ring-mail chain-mail splint plate shield".split(" "),
  );
  expect(order("armor", { column: "name", reverse: false })[0]?.key).toBe("breastplate");
  // The default is not in the address, and the name is.
  expect(writeAddress({ sort: first }, new URLSearchParams("sort=-name"), { sort: first.default }).toString()).toBe("");
  expect(writeAddress({ sort: first }, new URLSearchParams(), { sort: { column: "name", reverse: false } }).toString()).toBe("sort=name");
  expect(readAddress({ sort: first }, new URLSearchParams("sort=first"))).toEqual({ sort: first.default });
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
  // A pack with a display name shows by that name, and its filter value keeps the stored name (ORC-412).
  const named = makeIndex(
    srd,
    { Reef: plugin("races", [packItem("sylvar", "Sylvar")]), Tome: plugin("races", [packItem("gnoll", "Gnoll")]) },
    { Reef: "The Reef Book" },
  );
  expect(sourceOptions(named.items("races")).slice(3)).toEqual([
    ["pack:Reef", "The Reef Book"],
    ["pack:Tome", "Tome"],
  ]);
  expect(
    named
      .items("races")
      .slice(-2)
      .map((item) => sourceName(item.source)),
  ).toEqual(["The Reef Book", "Tome"]);
  expect(entryPath(named.item("races", { pack: "Reef" }, "sylvar")!)).toBe("/compendium/races/pack/Reef/sylvar");
  expect(sourceName("SRD")).toBe("SRD");
  expect(pick("", "")).toHaveLength(12);
  expect(pick("", "srd")).toHaveLength(9);
  expect(pick("", "homebrew")).toEqual(["Sylvar Reef", "Elf Reef", "Gnoll Tome"]);
  expect(pick("", "pack:Tome")).toEqual(["Gnoll Tome"]);
  expect(pick("elf", "pack:Reef")).toEqual(["Elf Reef"]);
  expect(pick("elf", "pack:Tome")).toEqual([]);
});

test("the sort: by name A to Z first, the reverse, and by source; equal values keep the order by name, the SRD item first", () => {
  const races = index().items("races");
  const sorted = (column: string, reverse = false) => sortItems(races, { column, reverse }, sortValue(column)).map(label);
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
});

test("the families: a subrace is under the race that a character gets, in each sort, and a subrace that agrees with the filters brings its race", () => {
  const all = index();
  const items = [...all.items("races"), ...all.items("subraces")];
  const families: Families = {
    isChild: (item) => item.type === "subraces",
    parentOf: (subrace) => (subrace.race === undefined ? undefined : all.itemFor("races", subrace.race)),
  };
  const sorted = (rows: CompendiumItem[], column: string, reverse = false) => sortFamilies(rows, { column, reverse }, sortValue(column), families).map(label);
  // Elf is the race of Reef, and a character gets it, so "High Elf" is under the Elf of Reef.
  expect(sorted(items, "name").slice(1, 9)).toEqual([
    "Dwarf SRD",
    "Hill Dwarf SRD",
    "Elf SRD",
    "Elf Reef",
    "High Elf SRD",
    "Gnoll Tome",
    "Ash Gnoll Tome",
    "Gnome SRD",
  ]);
  expect(sorted(items, "name", true).slice(0, 4)).toEqual(["Tiefling SRD", "Sylvar Reef", "Deep Sylvar Reef", "Human SRD"]);
  expect(sorted(items, "source").slice(0, 5)).toEqual(["Elf Reef", "High Elf SRD", "Sylvar Reef", "Deep Sylvar Reef", "Dragonborn SRD"]);
  const agreed = (q: string, source: string) =>
    withParents(
      items,
      items.filter((item) => matches(item, q, source)),
      families,
    );
  expect(sorted(agreed("hill", ""), "name")).toEqual(["Dwarf SRD", "Hill Dwarf SRD"]);
  // The race of "High Elf" is a pack item, and the filter SRD does not hide it.
  expect(sorted(agreed("elf", "srd"), "name")).toEqual(["Elf SRD", "Elf Reef", "High Elf SRD", "Half-Elf SRD"]);
  // A subrace whose race is not in the rows comes last.
  const noGnoll = items.filter((item) => item.name !== "Gnoll");
  expect(sorted(noGnoll, "name").slice(-2)).toEqual(["Tiefling SRD", "Ash Gnoll Tome"]);
});

test("the address: a part at its default is not in it, a value that the list does not know reads as the default, and other parts stay", () => {
  const parts = { q: textPart, source: wordPart(["", "srd", "homebrew", "pack:Reef"]), sort: sortPart(["name", "prerequisite", "source"]) };
  const read = (query: string) => readAddress(parts, new URLSearchParams(query));
  expect(read("")).toEqual({ q: "", source: "", sort: { column: "name", reverse: false } });
  expect(read("q=fire&source=pack%3AReef&sort=-prerequisite")).toEqual({ q: "fire", source: "pack:Reef", sort: { column: "prerequisite", reverse: true } });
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
  expect(entryPath({ type: "feats", source: { pack: "Tome of Tricks" }, key: "bookish" })).toBe("/compendium/feats/pack/Tome%20of%20Tricks/bookish");
});

describe("the spells table (ORC-393)", () => {
  /** The SRD spells, and the spells of a pack: one with all fields, one with the key of an SRD spell, and one with only a name. */
  const spells = () =>
    makeIndex(srd, {
      Reef: {
        ...plugin("spells", [
          packItem("tide", "Tide Call", {
            "~:level": 2,
            "~:school": "~:conjuration",
            "~:ritual": true,
            "~:casting-time": "1 bonus action",
            "~:duration": "Concentration, up to 1 minute",
            "~:components": { "~:verbal": true, "~:material": true },
            "~:spell-lists": { "~:druid": true },
          }),
          packItem("fireball", "Fireball", { "~:level": 3, "~:school": "~:evocation", "~:casting-time": "1 action" }),
          packItem("hush", "Hush"),
        ]),
        ...plugin("classes", [
          packItem("tidecaller", "Tidecaller", { "~:spellcasting": { "~:spell-list": { "~i1": { "~#set": ["~:hush"] } } } }),
          packItem("mimic", "Mimic", { "~:spellcasting": { "~:spell-list-kw": "~:wizard" } }),
        ]),
      },
    });
  const parts = (index: CompendiumIndex) => spellParts(classOptions(index).map(([key]) => key));
  /** The names of the spells that agree with the query string, in the order of the index. */
  const agreeing = (query: string) => {
    const index = spells();
    const address = readAddress(parts(index), new URLSearchParams(query));
    return index.items("spells").filter((item) => spellFilter(index)(item, address));
  };
  const names = (items: CompendiumItem[]) => items.map((item) => `${item.name} ${sourceName(item.source)}`);

  test("the class filter lists the SRD casters and each pack class with a list of its own", () => {
    expect(classOptions(spells())).toEqual([
      ["bard", "Bard"],
      ["cleric", "Cleric"],
      ["druid", "Druid"],
      ["paladin", "Paladin"],
      ["ranger", "Ranger"],
      ["sorcerer", "Sorcerer"],
      ["tidecaller", "Tidecaller"],
      ["warlock", "Warlock"],
      ["wizard", "Wizard"],
    ]);
  });

  test("each filter, and two filters together; in one filter one of the values is sufficient", () => {
    expect(agreeing("").length).toBe(322);
    expect(agreeing("level=0").length).toBe(srd.spells.filter(({ spell }) => spell?.level === 0).length);
    expect(agreeing("level=0,9").length).toBe(srd.spells.filter(({ spell }) => spell?.level === 0 || spell?.level === 9).length);
    expect(names(agreeing("class=tidecaller"))).toEqual(["Hush Reef"]);
    expect(names(agreeing("class=druid&level=2&school=conjuration"))).toEqual(["Flaming Sphere SRD", "Tide Call Reef"]);
    expect(agreeing("school=evocation").every((item) => item.spell?.school === "evocation")).toBe(true);
    expect(agreeing("ritual=yes").length).toBe(29 + 1);
    expect(agreeing("ritual=no").length).toBe(322 - 30);
    expect(agreeing("concentration=yes").length).toBe(126 + 1);
    // Components: a spell has each picked component (ORC-407).
    const material = agreeing("components=m");
    expect(material.length).toBeGreaterThan(0);
    expect(material.every((item) => item.spell?.components?.material)).toBe(true);
    const verbalMaterial = agreeing("components=v,m");
    expect(verbalMaterial.every((item) => item.spell?.components?.verbal && item.spell.components.material)).toBe(true);
    expect(verbalMaterial.length).toBeLessThan(material.length);
    expect(names(verbalMaterial)).toContain("Tide Call Reef");
    expect(names(agreeing("components=s")).includes("Tide Call Reef")).toBe(false);
    // Two filters together: a spell agrees with each.
    expect(names(agreeing("ritual=yes&concentration=yes"))).toEqual(["Detect Magic SRD", "Detect Poison and Disease SRD", "Silence SRD", "Tide Call Reef"]);
    expect(names(agreeing("level=3&school=evocation&class=wizard"))).toContain("Fireball SRD");
    // A spell with no level, school or flags agrees with no such filter that is set, and the pack spell with the key of an SRD spell is a row of its own.
    expect(names(agreeing("level=0")).includes("Hush Reef")).toBe(false);
    expect(names(agreeing("level=3&school=evocation")).filter((n) => n.startsWith("Fireball"))).toEqual(["Fireball SRD", "Fireball Reef"]);
  });

  test("the address: lists with commas in a fixed order, unknown words ignored, and the defaults out of it", () => {
    const index = spells();
    const p = parts(index);
    const address = readAddress(p, new URLSearchParams("level=9,0,x&class=wizard,nope&school=zzz&ritual=maybe&sort=-time"));
    expect(address).toEqual({
      sort: { column: "time", reverse: true },
      level: ["9", "0"],
      class: ["wizard"],
      school: [],
      components: [],
      concentration: "",
      ritual: "",
    });
    expect(writeAddress(p, new URLSearchParams(), { level: ["9", "0"], class: ["wizard", "bard"], ritual: "yes" }).toString()).toBe(
      "level=0%2C9&class=bard%2Cwizard&ritual=yes",
    );
    expect(writeAddress(p, new URLSearchParams("level=3&sort=name"), { level: [], sort: { column: "level", reverse: false } }).toString()).toBe("");
    expect(moreCount({ ...address, school: ["evocation", "illusion"], components: ["m"], ritual: "no" })).toBe(4);
  });

  test("the sort of each column; the first order is by level, then by name; the casting time in the order of the times", () => {
    const index = spells();
    const items = index.items("spells");
    const sorted = (column: string, reverse = false) => names(sortItems(items, { column, reverse }, spellSortValue(column)));
    const p = parts(index);
    expect(readAddress(p, new URLSearchParams()).sort).toEqual({ column: "level", reverse: false });
    expect(sorted("level").slice(0, 3)).toEqual(["Hush Reef", "Acid Splash SRD", "Chill Touch SRD"]);
    expect(sorted("level", true)[0]).toBe("Astral Projection SRD");
    expect(sorted("name").slice(0, 2)).toEqual(["Acid Arrow SRD", "Acid Splash SRD"]);
    expect(sorted("school").slice(0, 2)).toEqual(["Hush Reef", "Aid SRD"]);
    expect(sorted("source").slice(0, 4)).toEqual(["Fireball Reef", "Hush Reef", "Tide Call Reef", "Acid Arrow SRD"]);
    // The times: bonus action, reaction, action, then the longer times. A spell with no time first.
    const times = [...new Set(sortItems(items, { column: "time", reverse: false }, spellSortValue("time")).map(timeText))];
    expect(times).toEqual([
      "",
      "1 bonus action",
      "1 reaction",
      "1 action",
      "1 action or 8 hours",
      "1 minute",
      "10 minutes",
      "1 hour",
      "8 hours",
      "12 hours",
      "24 hours",
    ]);
    expect(timeRank(items.find((item) => item.key === "shield")!)).toBe(2);
    // A time that the order does not know comes after all the others.
    const special = makeIndex(srd, { Reef: plugin("spells", [packItem("odd", "Odd", { "~:casting-time": "Special" })]) }).item(
      "spells",
      { pack: "Reef" },
      "odd",
    )!;
    expect(timeRank(special)).toBeGreaterThan(timeRank(items.find((item) => item.key === "wish")!) ?? 0);
    expect(timeRank(index.item("spells", { pack: "Reef" }, "hush")!)).toBeUndefined();
  });

  test("the cells: the level, the school, the casting time without a trigger, and the components; empty for a field that the pack does not give", () => {
    const index = spells();
    const cells = (source: "SRD" | { pack: string }, key: string) => {
      const item = index.item("spells", source, key)!;
      return [levelText(item), schoolText(item), timeText(item), componentsText(item), concentrationOf(item)];
    };
    expect(cells("SRD", "fireball")).toEqual(["3rd", "Evocation", "1 action", "V, S, M", false]);
    expect(cells("SRD", "shield")).toEqual(["1st", "Abjuration", "1 reaction", "V, S", false]);
    expect(cells("SRD", "light")).toEqual(["Cantrip", "Evocation", "1 action", "V, M", false]);
    expect(cells({ pack: "Reef" }, "tide")).toEqual(["2nd", "Conjuration", "1 bonus action", "V, M", true]);
    expect(cells({ pack: "Reef" }, "hush")).toEqual(["", "", "", "", false]);
  });
});
