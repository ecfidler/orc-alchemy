import "fake-indexeddb/auto";
import { beforeAll, describe, expect, test } from "vitest";
import { optionsOf } from "../engine/character-2014.ts";
import { engine2014, type Homebrew, loadEngine2014, type StoredMap } from "../engine/engine-2014.ts";
import type { ItemWord } from "../items/compendium-items.ts";
import { useHomebrew } from "../state/homebrew.ts";
import { CARD_TYPES, type CompendiumItem, isPack, LIST_TYPES, loadSrd, makeIndex, type Source, type SrdContent, TYPES, type TypeWord } from "./index.ts";

let srd: SrdContent;
beforeAll(async () => {
  // The homebrew store checks a pack with the engine of loadEngine2014.
  [srd] = await Promise.all([loadSrd(), loadEngine2014()]);
});

type Rec = StoredMap;
/** A pack item as a stored pack has it, in Transit-JSON. */
const packItem = (key: string, name: string, more: Rec = {}): Rec => ({ "~:key": `~:${key}`, "~:name": name, "~:option-pack": "x", ...more });
/** A plugin with the items of each type. */
const plugin = (items: Partial<Record<TypeWord, Rec[]>>) =>
  Object.fromEntries(Object.entries(items).map(([type, list]) => [`~:orcpub.dnd.e5/${type}`, Object.fromEntries(list.map((item) => [item["~:key"], item]))]));
const sourceText = (item: CompendiumItem | undefined) => (item === undefined ? undefined : isPack(item.source) ? item.source.pack : item.source);

test("the types, in the order of the spec, with their words and content types", () => {
  expect(TYPES.map((t) => [t.word, t.name, t.one, t.many])).toEqual([
    ["classes", "Classes", "class", "classes"],
    ["subclasses", "Subclasses", "subclass", "subclasses"],
    ["spells", "Spells", "spell", "spells"],
    ["races", "Races", "race", "races"],
    ["subraces", "Subraces", "subrace", "subraces"],
    ["backgrounds", "Backgrounds", "background", "backgrounds"],
    ["feats", "Feats", "feat", "feats"],
    ["invocations", "Eldritch invocations", "eldritch invocation", "eldritch invocations"],
    ["boons", "Pact boons", "pact boon", "pact boons"],
    ["weapons", "Weapons", "weapon", "weapons"],
    ["armor", "Armor", "armor item", "armor items"],
    ["gear", "Gear", "gear item", "gear items"],
    ["magic-items", "Magic items", "magic item", "magic items"],
    ["monsters", "Monsters", "monster", "monsters"],
  ]);
  // No pack holds an item of an item type, so it has no content type.
  expect(TYPES.filter((t) => t.contentType === undefined).map((t) => t.word)).toEqual(["weapons", "armor", "gear", "magic-items"]);
  expect(TYPES.find((t) => t.word === "boons")?.contentType).toBe("orcpub.dnd.e5/boons");
  // The subclasses and the subraces have entries and no list, the eldritch invocations have a list and no card, and the pact boons are in the index and have no page (ORC-404).
  expect(TYPES.filter((t) => t.pages !== "all").map((t) => [t.word, t.pages])).toEqual([
    ["subclasses", "entries"],
    ["subraces", "entries"],
    ["invocations", "list"],
    ["boons", "none"],
  ]);
  expect(CARD_TYPES.map((t) => t.word)).toEqual(["classes", "spells", "races", "backgrounds", "feats", "weapons", "armor", "gear", "magic-items", "monsters"]);
  expect(LIST_TYPES.map((t) => t.word)).toEqual([
    "classes",
    "spells",
    "races",
    "backgrounds",
    "feats",
    "invocations",
    "weapons",
    "armor",
    "gear",
    "magic-items",
    "monsters",
  ]);
});

test("with no homebrew, each type has the SRD items of the spec and no homebrew items", () => {
  const index = makeIndex(srd, undefined);
  expect(Object.fromEntries(TYPES.map(({ word }) => [word, index.counts(word)]))).toEqual({
    classes: { srd: 12, homebrew: 0 },
    subclasses: { srd: 12, homebrew: 0 },
    spells: { srd: 319, homebrew: 0 },
    races: { srd: 9, homebrew: 0 },
    subraces: { srd: 4, homebrew: 0 },
    backgrounds: { srd: 1, homebrew: 0 },
    feats: { srd: 1, homebrew: 0 },
    invocations: { srd: 32, homebrew: 0 },
    boons: { srd: 3, homebrew: 0 },
    weapons: { srd: 37, homebrew: 0 },
    armor: { srd: 13, homebrew: 0 },
    gear: { srd: 156, homebrew: 0 },
    "magic-items": { srd: 327, homebrew: 0 },
    monsters: { srd: 317, homebrew: 0 },
  });
  expect(index.item("races", "SRD", "dwarf")).toEqual({
    type: "races",
    source: "SRD",
    key: "dwarf",
    name: "Dwarf",
    abilityScores: "Con +2",
    size: "Medium",
    speed: "25 ft.",
    darkvision: "60 ft.",
  });
  const fireball = srd.spells.find((spell) => spell.key === "fireball");
  expect(index.item("spells", "SRD", "fireball")).toEqual({ type: "spells", source: "SRD", ...fireball });
  expect(fireball).toMatchObject({ key: "fireball", name: "Fireball", spell: { level: 3, school: "evocation", classes: ["sorcerer", "wizard"] } });
  expect(index.itemFor("subraces", "hill-dwarf")?.race).toBe("dwarf");
  expect(index.item("spells", { pack: "Reef" }, "fireball")).toBeUndefined();
});

test("a pack that is off and an item that is turned off have no items, as the store's homebrew view leaves them out", async () => {
  const { saveItem, setPackEnabled, setItemEnabled } = useHomebrew.getState();
  await saveItem("Reef", "~:orcpub.dnd.e5/feats", packItem("tide-touched", "Tide-Touched"));
  await saveItem("Reef", "~:orcpub.dnd.e5/feats", packItem("salt-heart", "Salt Heart"));
  await saveItem("Tome", "~:orcpub.dnd.e5/feats", packItem("bookish", "Bookish"));
  const names = () =>
    makeIndex(srd, useHomebrew.getState().homebrew)
      .items("feats")
      .map((f) => `${f.name} ${sourceText(f)}`);
  expect(names()).toEqual(["Grappler SRD", "Tide-Touched Reef", "Salt Heart Reef", "Bookish Tome"]);
  await setPackEnabled("Tome", false);
  await setItemEnabled("Reef", "~:orcpub.dnd.e5/feats", "~:salt-heart", false);
  expect(names()).toEqual(["Grappler SRD", "Tide-Touched Reef"]);
  expect(makeIndex(srd, useHomebrew.getState().homebrew).counts("feats")).toEqual({ srd: 1, homebrew: 1 });
});

test("an item with the old app's off flag, in a pack or on a pack, has no item, as the engine leaves it out", () => {
  const off = { "~:disabled?": true };
  const index = makeIndex(srd, {
    Reef: plugin({ feats: [packItem("zap", "Zap", off), packItem("bolt", "Bolt")] }),
    Tome: { ...plugin({ feats: [packItem("tome", "Tome")] }), ...off },
  });
  expect(index.items("feats").map((f) => f.key)).toEqual(["grappler", "bolt"]);
});

describe("a pack item", () => {
  const RECORD = packItem("wizard", "Wizard", { "~:hit-die": 6 });
  const index = () =>
    makeIndex(srd, {
      Reef: plugin({
        classes: [RECORD, packItem("tidecaller", "")],
        subclasses: [packItem("deep-path", "Path of the Deep", { "~:class": "~:barbarian" })],
        races: [
          packItem("sylvar", "Sylvar", {
            "~:size": "~:medium",
            "~:speed": 35,
            "~:abilities": { "~:orcpub.dnd.e5.character/wis": 2, "~:orcpub.dnd.e5.character/dex": 1 },
          }),
          packItem("blob", "[Missing Name]"),
        ],
        subraces: [packItem("deep-sylvar", "Deep Sylvar", { "~:race": "~:sylvar", "~:abilities": { "~:orcpub.dnd.e5.character/int": -1 } })],
        backgrounds: [packItem("sage", "Sage (Custom)", { "~:profs": { "~:skill": { "~:arcana": true, "~:sleight-of-hand": true, "~:history": false } } })],
        feats: [packItem("grappler", "Grappler")],
      }),
    });

  test("keeps its own item beside the SRD item with its key, with its name, its key in the pack and its record", () => {
    expect(
      index()
        .items("classes")
        .filter((c) => c.key === "wizard"),
    ).toEqual([
      { type: "classes", source: "SRD", key: "wizard", name: "Wizard" },
      { type: "classes", source: { pack: "Reef" }, key: "wizard", name: "Wizard", packKey: "wizard", record: RECORD },
    ]);
    expect(index().counts("classes")).toEqual({ srd: 12, homebrew: 2 });
    expect(index().item("classes", { pack: "Reef" }, "tidecaller")?.name).toBe("tidecaller");
    expect(index().item("races", { pack: "Reef" }, "blob")?.name).toBe("[Missing Name]");
  });

  test("gives the list fields of its type that the pack gives, and no others", () => {
    const pick = (type: TypeWord, key: string) => {
      const { type: _t, source: _s, record: _r, packKey: _p, ...fields } = index().item(type, { pack: "Reef" }, key)!;
      return fields;
    };
    expect(pick("subclasses", "path-of-the-deep")).toEqual({ key: "path-of-the-deep", name: "Path of the Deep", class: "barbarian" });
    expect(pick("races", "sylvar")).toEqual({ key: "sylvar", name: "Sylvar", abilityScores: "Wis +2, Dex +1", size: "Medium", speed: "35 ft." });
    expect(pick("races", "blob")).toEqual({ key: "blob", name: "[Missing Name]" });
    expect(pick("subraces", "deep-sylvar")).toEqual({ key: "deep-sylvar", name: "Deep Sylvar", race: "sylvar", abilityScores: "Int -1" });
    expect(pick("backgrounds", "sage-custom-")).toEqual({ key: "sage-custom-", name: "Sage (Custom)", skills: "Arcana, Sleight of Hand" });
    expect(pick("feats", "grappler")).toEqual({ key: "grappler", name: "Grappler" });
  });

  test("a race with an ability score choice names it after its fixed increases (ORC-623)", () => {
    const scores = (fixed: Rec, choice: Rec) => {
      const item = packItem("shaper", "Shaper", { "~:abilities": fixed, "~:orc-alchemy.content/ability-choice": choice });
      return makeIndex(srd, { Reef: plugin({ races: [item] }) }).itemFor("races", "shaper")?.abilityScores;
    };
    const con = { "~:orcpub.dnd.e5.character/con": 2 };
    expect(scores(con, { "~:points": 1 })).toBe("Con +2, one other +1");
    expect(scores(con, { "~:points": 2 })).toBe("Con +2, two others +1");
    expect(scores({}, { "~:points": 3 })).toBe("three +1");
    expect(scores({}, { "~:points": 3, "~:each": 2 })).toBe("+2 and +1, or three +1");
    expect(scores({}, { "~:points": 2, "~:each": 2 })).toBe("+2, or two +1");
    expect(scores({}, { "~:points": 4, "~:each": 2 })).toBe("two +2, +2 and two +1, or four +1");
    expect(scores({}, { "~:points": 12, "~:each": 2 })).toBe("six +2");
    expect(scores({}, { "~:points": 5, "~:each": 3 })).toBe("5 points, up to +3 on one ability");
    expect(scores(con, { "~:points": 9 })).toBe("Con +2, five others +1");
    expect(scores({}, { "~:points": 1, "~:each": 2 })).toBe("one +1");
    expect(scores({}, { "~:points": 2.5 })).toBeUndefined();
  });

  test("a feat gives its prerequisite in the words of the feat form, with the name of the race that a character gets", () => {
    const feat = (prereqs: string[], races: Rec = {}) =>
      makeIndex(srd, {
        Reef: plugin({
          races: [packItem("sylvar", "Sylvar"), packItem("elf", "Sea Elf")],
          feats: [packItem("f", "F", { "~:prereqs": { "~#set": prereqs }, "~:path-prereqs": { "~:race": races } })],
        }),
      }).item("feats", { pack: "Reef" }, "f")?.prerequisite;
    expect(
      feat(["~:heavy", "~:orcpub.dnd.e5.character/dex", "~:spellcasting", "~:odd"], {
        "~:sylvar": true,
        "~:elf": true,
        "~:dwarf": true,
        "~:gnome": false,
        "~:hobbit": true,
      }),
    ).toBe(
      "The ability to cast at least one spell, Dexterity 13 or higher, Proficiency with heavy armor, odd, Sylvar race, Sea Elf race, Dwarf race, hobbit race",
    );
    expect(feat([])).toBeUndefined();
  });

  test("of a type that the engine keys by name has the key of its name, and keeps its key in the pack", () => {
    const item = index().item("subclasses", { pack: "Reef" }, "path-of-the-deep");
    expect(item?.packKey).toBe("deep-path");
    expect(index().item("subclasses", { pack: "Reef" }, "deep-path")).toBeUndefined();
  });
});

test("a pack by its stored name: its display name, else its stored name, and whether the index has it (ORC-422)", () => {
  const index = makeIndex(srd, { Tome: plugin({ spells: [] }), Reef: plugin({ spells: [] }) }, { Tome: "Tome of Tricks", Wreck: "The Wreck" });
  expect(index.pack("Tome")).toEqual({ name: "Tome of Tricks", on: true });
  expect(index.pack("Reef")).toEqual({ name: "Reef", on: true });
  // A pack that is off has its display name still, and a pack that is not stored has the name of the address.
  expect(index.pack("Wreck")).toEqual({ name: "The Wreck", on: false });
  expect(index.pack("Shoal")).toEqual({ name: "Shoal", on: false });
});

test("two packs with one key give two items, and a character gets the item of the last pack", () => {
  const zap = (pack: string) => packItem("zap", `Zap ${pack}`, { "~:level": 1 });
  const index = makeIndex(srd, { Tome: plugin({ spells: [zap("Tome")] }), Reef: plugin({ spells: [zap("Reef")] }) });
  expect(
    index
      .items("spells")
      .filter((s) => s.key === "zap")
      .map((s) => s.name),
  ).toEqual(["Zap Tome", "Zap Reef"]);
  expect(index.item("spells", { pack: "Tome" }, "zap")?.name).toBe("Zap Tome");
  expect(sourceText(index.itemFor("spells", "zap"))).toBe("Reef");
  expect(index.itemFor("spells", "tsunami")).toBeUndefined();
});

/**
 * The key and the name of an SRD item of each type, and of an item that the SRD does not have, with the fields that the
 * engine needs for a pack item of the type.
 */
const PROBES: Record<Exclude<TypeWord, ItemWord>, { srd: [key: string, name: string]; fresh: [key: string, name: string]; more?: Rec }> = {
  classes: { srd: ["wizard", "Wizard"], fresh: ["tidecaller", "Tidecaller"], more: { "~:hit-die": 8 } },
  subclasses: { srd: ["school-of-evocation", "School of Evocation"], fresh: ["school-of-tides", "School of Tides"], more: { "~:class": "~:wizard" } },
  spells: {
    srd: ["fireball", "Fireball"],
    fresh: ["zap", "Zap"],
    more: { "~:level": 3, "~:school": "evocation", "~:spell-lists": { "~:wizard": true } },
  },
  races: { srd: ["elf", "Elf"], fresh: ["sylvar", "Sylvar"], more: { "~:speed": 30, "~:size": "~:medium" } },
  subraces: { srd: ["high-elf", "High Elf"], fresh: ["sea-elf", "Sea Elf"], more: { "~:race": "~:elf" } },
  backgrounds: { srd: ["acolyte", "Acolyte"], fresh: ["sage", "Sage"] },
  feats: { srd: ["grappler", "Grappler"], fresh: ["tide-touched", "Tide-Touched"] },
  invocations: { srd: ["agonizing-blast", "Agonizing Blast"], fresh: ["tide-sight", "Tide Sight"] },
  boons: { srd: ["pact-of-the-tome", "Pact of the Tome"], fresh: ["pact-of-the-tide", "Pact of the Tide"] },
  monsters: { srd: ["wolf", "Wolf"], fresh: ["reef-wolf", "Reef Wolf"] },
};
/** The types that the engine keys by the name: the stored key of a pack item is not its key. */
const BY_NAME: readonly TypeWord[] = ["subclasses", "subraces", "backgrounds", "invocations", "boons"];

// No pack holds an item of an item type. The homebrew magic items are in item-types.test.ts.
test.each(Object.keys(PROBES) as (keyof typeof PROBES)[])("the item that a character gets agrees with the engine for %s", (type) => {
  const { srd: srdItem, fresh, more } = PROBES[type];
  const { contentFor2014, layerOf } = engine2014();
  const results: string[] = [];
  for (const packs of [
    ["Reef", "Tome"],
    ["Tome", "Reef"],
  ]) {
    // Each pack has an item with the SRD key and one with a key that only the packs have.
    const items = [srdItem, fresh].map(([key, name]) => packItem(BY_NAME.includes(type) ? `${key}-stored` : key, name, more));
    const homebrew = Object.fromEntries(packs.map((pack) => [pack, plugin({ [type]: items })]));
    const index = makeIndex(srd, homebrew);
    const content = contentFor2014(optionsOf({ homebrew: homebrew as Homebrew }));
    // The packs of the engine are in the order of the homebrew, after the SRD.
    const packIds = content.packs.slice(-packs.length).map(({ pack }) => pack.id);
    for (const [key] of [srdItem, fresh]) {
      const { layer, packId } = layerOf(content, key, type);
      const fromEngine = layer === "pack" ? packs[packIds.indexOf(packId!)] : "SRD";
      expect(sourceText(index.itemFor(type, key)), `${type} ${key} with ${packs}`).toBe(fromEngine);
      results.push(fromEngine);
    }
  }
  // The rule of the spec, "Two items with the same key": the item of the last pack.
  expect(results).toEqual(["Tome", "Tome", "Reef", "Reef"]);
});

describe("the list fields of the SRD items", () => {
  const index = () => makeIndex(srd, undefined);

  test("the races: the ability scores, the size, the speed and the darkvision", () => {
    expect(
      index()
        .items("races")
        .map((race) => [race.key, race.abilityScores, race.size, race.speed, race.darkvision]),
    ).toEqual([
      ["dragonborn", "Str +2, Cha +1", "Medium", "30 ft.", undefined],
      ["dwarf", "Con +2", "Medium", "25 ft.", "60 ft."],
      ["elf", "Dex +2", "Medium", "30 ft.", "60 ft."],
      ["gnome", "Int +2", "Small", "25 ft.", "60 ft."],
      ["half-elf", "Cha +2, two others +1", "Medium", "30 ft.", "60 ft."],
      ["half-orc", "Str +2, Con +1", "Medium", "30 ft.", "60 ft."],
      ["halfling", "Dex +2", "Small", "25 ft.", undefined],
      ["human", "All +1", "Medium", "30 ft.", undefined],
      ["tiefling", "Int +1, Cha +2", "Medium", "30 ft.", "60 ft."],
    ]);
  });

  test("the subraces, without the Human ethnic groups: the race and the ability scores", () => {
    expect(
      index()
        .items("subraces")
        .map((subrace) => [subrace.key, subrace.name, subrace.race, subrace.abilityScores]),
    ).toEqual([
      ["hill-dwarf", "Hill Dwarf", "dwarf", "Wis +1"],
      ["high-elf", "High Elf", "elf", "Int +1"],
      ["rock-gnome", "Rock Gnome", "gnome", "Con +1"],
      ["lightfoot", "Lightfoot", "halfling", "Cha +1"],
    ]);
  });

  test("the class of a subclass, the skills of a background, and the prerequisites as plain text", () => {
    expect(index().item("subclasses", "SRD", "champion")?.class).toBe("fighter");
    expect(index().item("backgrounds", "SRD", "acolyte")?.skills).toBe("Insight, Religion");
    expect(index().item("feats", "SRD", "grappler")?.prerequisite).toBe("Strength 13 or higher");
    expect(index().item("invocations", "SRD", "lifedrinker")?.prerequisite).toBe("12th level, Pact of the Blade feature");
    expect(index().item("invocations", "SRD", "devils-sight")?.prerequisite).toBeUndefined();
    const prerequisites = index()
      .items("invocations")
      .map((item) => item.prerequisite ?? "");
    expect(prerequisites.filter((text) => /[[_]/.test(text))).toEqual([]);
  });

  test("each SRD spell is on the list of a class", () => {
    expect(srd.spells.filter(({ spell }) => !spell?.classes?.length)).toEqual([]);
  });
});

test("the classes of a spell: the SRD record, the lists of a pack spell, and the lists of pack classes", () => {
  const spellList = (keys: string[]) => ({ "~i1": { "~#set": keys.map((k) => `~:${k}`) } });
  const index = makeIndex(srd, {
    Reef: plugin({
      spells: [packItem("zap", "Zap", { "~:spell-lists": { "~:wizard": true, "~:bard": false, "~:tidecaller": true } })],
      classes: [
        packItem("tidecaller", "Tidecaller", { "~:spellcasting": { "~:spell-list": spellList(["zap", "fireball"]) } }),
        packItem("mimic", "Mimic", { "~:spellcasting": { "~:spell-list-kw": "~:wizard", "~:spell-list": spellList(["fireball"]) } }),
      ],
    }),
  });
  const classesOf = (source: Source, key: string) => index.spellClasses(index.item("spells", source, key)!);
  expect(classesOf("SRD", "fireball")).toEqual(["sorcerer", "wizard", "tidecaller"]);
  expect(classesOf("SRD", "cure-wounds")).toEqual(["bard", "cleric", "druid", "paladin", "ranger"]);
  expect(classesOf({ pack: "Reef" }, "zap")).toEqual(["wizard", "tidecaller"]);
});
