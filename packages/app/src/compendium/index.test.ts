import "fake-indexeddb/auto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, test } from "vitest";
import { buildTemplate, engine, loadEngine, type StrictEntity } from "../engine/engine.ts";
import { srdList } from "../engine/srd-lists.ts";
import { fighter20 } from "../engine/test-feats.ts";
import { wizard1 } from "../engine/test-races.ts";
import { useHomebrew } from "../state/homebrew.ts";
import { CARD_TYPES, type CompendiumItem, LIST_TYPES, loadSrd, makeIndex, type Source, type SrdContent, TYPES, type TypeWord } from "./index.ts";
import type { ItemTypeWord } from "./item-types.ts";
import { loadSrdText, MARKED_LINK } from "./srd-text.ts";

let srd: SrdContent;
beforeAll(async () => {
  [srd] = await Promise.all([loadSrd(), loadEngine()]);
});

const character = (name: string): StrictEntity =>
  JSON.parse(readFileSync(join(import.meta.dirname, `../../../../fixtures/characters/${name}.strict.json`), "utf8"));

type Rec = Record<string, unknown>;
/** A pack item as a stored pack has it, in Transit-JSON. */
const packItem = (key: string, name: string, more: Rec = {}): Rec => ({ "~:key": `~:${key}`, "~:name": name, "~:option-pack": "x", ...more });
/** A plugin with the items of each type. */
const plugin = (items: Partial<Record<TypeWord, Rec[]>>) =>
  Object.fromEntries(Object.entries(items).map(([type, list]) => [`~:orcpub.dnd.e5/${type}`, Object.fromEntries(list.map((item) => [item["~:key"], item]))]));
const sourceText = (item: CompendiumItem | undefined) => (item === undefined ? undefined : item.source === "SRD" ? "SRD" : item.source.pack);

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
  ]);
  // No pack holds an item of an item type, so it has no content type.
  expect(TYPES.filter((t) => t.contentType === undefined).map((t) => t.word)).toEqual(["weapons", "armor", "gear"]);
  expect(TYPES.find((t) => t.word === "boons")?.contentType).toBe("orcpub.dnd.e5/boons");
  // The subclasses and the subraces have entries and no list, the eldritch invocations have a list and no card, and the pact boons are in the index and have no page (ORC-404).
  expect(TYPES.filter((t) => t.pages !== "all").map((t) => [t.word, t.pages])).toEqual([
    ["subclasses", "entries"],
    ["subraces", "entries"],
    ["invocations", "list"],
    ["boons", "none"],
  ]);
  expect(CARD_TYPES.map((t) => t.word)).toEqual(["classes", "spells", "races", "backgrounds", "feats", "weapons", "armor", "gear"]);
  expect(LIST_TYPES.map((t) => t.word)).toEqual(["classes", "spells", "races", "backgrounds", "feats", "invocations", "weapons", "armor", "gear"]);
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
  expect(index.item("spells", "SRD", "fireball")).toEqual({ type: "spells", source: "SRD", key: "fireball", name: "Fireball", spell: fireball });
  expect(index.itemFor("subraces", "hill-dwarf")?.race).toBe("dwarf");
  expect(index.item("spells", { pack: "Reef" }, "fireball")).toBeUndefined();
});

test("the item types: the text of the columns, the engine record, and no item outside SRD 5.1 (ORC-566)", () => {
  const index = makeIndex(srd, undefined);
  const fields = (type: TypeWord, key: string) => {
    const { engineRecord, ...item } = index.item(type, "SRD", key)!;
    expect(engineRecord?.key).toBe(key);
    return item;
  };
  expect(fields("weapons", "longsword")).toEqual({
    type: "weapons",
    source: "SRD",
    key: "longsword",
    name: "Longsword",
    subtype: "Martial melee",
    damage: "1d8 slashing",
    properties: "Versatile (1d10)",
    weight: "3 lb.",
    cost: "15 gp",
    order: 2,
  });
  expect(fields("armor", "chain-mail")).toMatchObject({ subtype: "Heavy", armorClass: "16", strength: "Str 13", stealth: "Disadvantage", cost: "75 gp" });
  expect(fields("armor", "shield")).toMatchObject({ subtype: "Shield", armorClass: "+2" });
  // A bundle has the weight and the cost of the bundle. The two tool categories are one.
  expect(fields("gear", "sling-bullet")).toMatchObject({ category: "Ammunition", categoryWord: "ammunition", weight: "1.5 lb. for 20", cost: "4 cp for 20" });
  expect(fields("gear", "thieves-tools")).toMatchObject({ category: "Tool", categoryWord: "tool" });
  expect(index.item("gear", "SRD", "purse")).toBeUndefined();
  expect(index.itemFor("weapons", "firearm-hand")).toBeUndefined();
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
 * How to find which item of a type with a key the engine gives a character. Each pack item names its pack with "@"
 * in a place that the engine shows, so a build without "@" has the SRD item.
 */
interface Probe {
  /** The key and the name of an SRD item, and of an item that the SRD does not have. */
  srd: [key: string, name: string];
  fresh: [key: string, name: string];
  /** The pack item with the name, from the pack. */
  item: (key: string, name: string, pack: string) => Rec;
  /** The text of the build of a character with the option of the key that names the item. */
  read: (key: string, homebrew: Record<string, object>) => unknown;
}

const marked = (name: string, pack: string) => `${name} @${pack}`;
const trait = (pack: string, more: Rec = {}) => ({ "~:traits": [{ "~:name": marked("Mark", pack), "~:description": "x", ...more }] });
/** A pack item that the engine keys by its name: its stored key is not the key of its name. */
const byName = (key: string, name: string, more: Rec) => packItem(`${key}-stored`, name, more);
const traitNames = (built: { traits: { name: string; description?: string }[] }) => built.traits.map((t) => `${t.name} ${t.description ?? ""}`);

const PROBES: Record<Exclude<TypeWord, ItemTypeWord>, Probe> = {
  classes: {
    srd: ["wizard", "Wizard"],
    fresh: ["tidecaller", "Tidecaller"],
    item: (key, name, pack) => packItem(key, marked(name, pack), { "~:hit-die": 8 }),
    read: (key, homebrew) => {
      const e = engine();
      const entity = key === "wizard" ? wizard1() : e.setClass(wizard1(), 0, key, { homebrew });
      return e.evaluate(entity, { homebrew }).built.levels[key]?.["class-name"];
    },
  },
  subclasses: {
    srd: ["school-of-evocation", "School of Evocation"],
    fresh: ["school-of-tides", "School of Tides"],
    item: (key, name, pack) => byName(key, name, { "~:class": "~:wizard", "~:level-modifiers": [], ...trait(pack, { "~:level": 2 }) }),
    read: (key, homebrew) => {
      const e = engine();
      const entity = e.select(e.addLevel(wizard1(), "wizard", { homebrew }), ["class", "wizard", "levels", "level-2", "arcane-tradition"], key, { homebrew });
      return traitNames(e.evaluate(entity, { homebrew }).built);
    },
  },
  spells: {
    srd: ["fireball", "Fireball"],
    fresh: ["zap", "Zap"],
    item: (key, name, pack) => packItem(key, marked(name, pack), { "~:level": 3, "~:school": "evocation", "~:spell-lists": { "~:wizard": true } }),
    read: (key, homebrew) => {
      const levels = buildTemplate(homebrew)
        .shape.find((s) => s.key === "class")!
        .options.find((o) => o.key === "wizard")!
        .selections!.find((s) => s.key === "levels")!.options;
      const spells = levels.find((o) => o.key === "level-5")!.selections!.find((s) => s.key === "wizard-spells-known")!.options;
      return spells.filter((o) => o.key === key).map((o) => o.name);
    },
  },
  races: {
    srd: ["elf", "Elf"],
    fresh: ["sylvar", "Sylvar"],
    item: (key, name, pack) => packItem(key, marked(name, pack), { "~:speed": 30, "~:size": "~:medium" }),
    read: (key, homebrew) => engine().evaluate(engine().select(fighter20(), ["race"], key, { homebrew }), { homebrew }).built.race,
  },
  subraces: {
    srd: ["high-elf", "High Elf"],
    fresh: ["sea-elf", "Sea Elf"],
    item: (key, name, pack) => byName(key, name, { "~:race": "~:elf", ...trait(pack) }),
    read: (key, homebrew) => {
      const e = engine();
      const entity = key === "high-elf" ? wizard1() : e.select(wizard1(), ["race", "elf", "subrace"], key, { homebrew });
      return traitNames(e.evaluate(entity, { homebrew }).built);
    },
  },
  backgrounds: {
    srd: ["acolyte", "Acolyte"],
    fresh: ["sage", "Sage"],
    item: (key, name, pack) => byName(key, name, trait(pack)),
    read: (key, homebrew) => {
      const e = engine();
      const entity = key === "acolyte" ? wizard1() : e.select(wizard1(), ["background"], key, { homebrew });
      return traitNames(e.evaluate(entity, { homebrew }).built);
    },
  },
  feats: {
    srd: ["grappler", "Grappler"],
    fresh: ["tide-touched", "Tide-Touched"],
    item: (key, name, pack) => packItem(key, marked(name, pack), { "~:description": "x", "~:ability-increases": { "~#set": [] } }),
    read: (key, homebrew) => {
      const e = engine();
      const entity = key === "grappler" ? fighter20() : e.select(e.deselect(fighter20(), ["feats"], "grappler", { homebrew }), ["feats"], key, { homebrew });
      return traitNames(e.evaluate(entity, { homebrew }).built);
    },
  },
  invocations: {
    srd: ["agonizing-blast", "Agonizing Blast"],
    fresh: ["tide-sight", "Tide Sight"],
    item: (key, name, pack) => byName(key, name, { "~:description": marked("Mark", pack) }),
    read: (key, homebrew) => {
      const e = engine();
      const path = ["class", "warlock", "eldritch-invocations"];
      const warlock = character("warlock-10-drow");
      const entity = key === "agonizing-blast" ? warlock : e.select(e.deselect(warlock, path, "beast-speech", { homebrew }), path, key, { homebrew });
      return traitNames(e.evaluate(entity, { homebrew }).built);
    },
  },
  boons: {
    srd: ["pact-of-the-tome", "Pact of the Tome"],
    fresh: ["pact-of-the-tide", "Pact of the Tide"],
    item: (key, name, pack) => byName(key, name, { "~:description": marked("Mark", pack) }),
    read: (key, homebrew) => {
      const e = engine();
      const warlock = character("warlock-10-drow");
      const entity = key === "pact-of-the-tome" ? warlock : e.select(warlock, ["class", "warlock", "levels", "level-3", "pact-boon"], key, { homebrew });
      return traitNames(e.evaluate(entity, { homebrew }).built);
    },
  },
};

// No pack holds an item of an item type, so only the SRD item can be there.
test.each(Object.keys(PROBES) as (keyof typeof PROBES)[])("the item that a character gets agrees with the engine for %s", (type) => {
  const probe = PROBES[type];
  const results: string[] = [];
  for (const packs of [
    ["Reef", "Tome"],
    ["Tome", "Reef"],
  ]) {
    // Each pack has an item with the SRD key and one with a key that only the packs have.
    const homebrew = Object.fromEntries(packs.map((pack) => [pack, plugin({ [type]: [probe.srd, probe.fresh].map(([k, n]) => probe.item(k, n, pack)) })]));
    const index = makeIndex(srd, homebrew);
    for (const [key] of [probe.srd, probe.fresh]) {
      const fromEngine = /@(\w+)/.exec(JSON.stringify(probe.read(key, homebrew)))?.[1] ?? "SRD";
      expect(sourceText(index.itemFor(type, key)), `${type} ${key} with ${packs}`).toBe(fromEngine);
      results.push(fromEngine);
    }
  }
  // The rule of the spec, "Two items with the same key": the SRD item first for feats, invocations and boons.
  const srdFirst = ["feats", "invocations", "boons"].includes(type);
  expect(results).toEqual([srdFirst ? "SRD" : "Tome", "Tome", srdFirst ? "SRD" : "Reef", "Reef"]);
});

describe("the SRD files agree with the engine", () => {
  type Option = { key: string; name: string; selections?: { key: string; tags?: string[]; options: Option[] }[] };
  const shape = () => buildTemplate().shape as unknown as { key: string; options: Option[] }[];
  const top = (key: string) =>
    shape()
      .find((s) => s.key === key)!
      .options.filter((o) => o.key !== "custom");
  const inner = (option: Option, key: string) => option.selections?.find((s) => s.key === key)?.options ?? [];
  const levels = (cls: string) => inner(top("class").find((c) => c.key === cls)!, "levels");
  const index = () => makeIndex(srd, undefined);
  const keyName = (items: readonly { key: string; name: string }[]) => items.map(({ key, name }) => [key, name]).sort();
  const SHORT = (abilities: unknown) =>
    Object.entries((abilities ?? {}) as Record<string, number>)
      .map(([k, v]) => `${k.charAt(k.indexOf("/") + 1).toUpperCase()}${k.slice(k.indexOf("/") + 2)} +${v}`)
      .join(", ");

  test("the classes, the races and the backgrounds, with the engine lists and the template", async () => {
    const [classes, races, backgrounds] = await Promise.all([srdList("classes"), srdList("races"), srdList("backgrounds")]);
    for (const [type, list, selection] of [
      ["classes", classes, "class"],
      ["races", races, "race"],
      ["backgrounds", backgrounds, "background"],
    ] as const) {
      expect(keyName(index().items(type)), type).toEqual(keyName(list));
      expect(keyName(index().items(type)), type).toEqual(keyName(top(selection)));
    }
    // The engine has no ability increases for these two: the SRD text gives them.
    const FROM_TEXT: Record<string, string> = { human: "All +1", "half-elf": "Cha +2, two others +1" };
    for (const race of races) {
      expect(index().item("races", "SRD", race.key)).toMatchObject({
        abilityScores: FROM_TEXT[race.key] ?? SHORT(race.abilities),
        size: `${String(race.size).charAt(0).toUpperCase()}${String(race.size).slice(1)}`,
        speed: `${race.speed} ft.`,
      });
      // The engine list has the darkvision of a race in feet, or nothing (ORC-405).
      expect(index().item("races", "SRD", race.key)?.darkvision, race.key).toBe(race.darkvision ? `${race.darkvision} ft.` : undefined);
    }
    const profs = backgrounds[0].profs as { skill: Record<string, boolean> };
    expect(index().item("backgrounds", "SRD", "acolyte")?.skills?.toLowerCase().split(", ")).toEqual(Object.keys(profs.skill));
  });

  test("the subraces, without the Human ethnic groups, with the template and the engine list", async () => {
    const races = await srdList("races");
    const fromTemplate = top("race")
      .filter((r) => r.key !== "human")
      .flatMap((r) =>
        inner(r, "subrace")
          .filter((o) => o.key !== "custom")
          .map((o) => [o.key, o.name, r.key]),
      );
    expect(
      index()
        .items("subraces")
        .map((s) => [s.key, s.name, s.race]),
    ).toEqual(fromTemplate);
    for (const subrace of index().items("subraces")) {
      const record = (races.find((r) => r.key === subrace.race)!.subraces as { name: string; abilities: unknown }[]).find((s) => s.name === subrace.name);
      expect(subrace.abilityScores).toBe(SHORT(record?.abilities));
    }
  });

  test("the subclasses, the feats, the invocations and the boons, with the options of the template", () => {
    const subclasses = top("class").flatMap((c) =>
      levels(c.key).flatMap((level) =>
        (level.selections ?? [])
          .filter((s) => s.tags?.includes("subclass"))
          .flatMap((s) => s.options.filter((o) => o.key !== "custom").map((o) => [o.key, o.name, c.key])),
      ),
    );
    expect(
      index()
        .items("subclasses")
        .map((s) => [s.key, s.name, s.class]),
    ).toEqual(subclasses);
    expect(keyName(index().items("feats"))).toEqual(keyName(top("feats")));
    const warlock = (level: string, key: string) => inner(levels("warlock").find((o) => o.key === level)!, key);
    expect(keyName(index().items("invocations"))).toEqual(keyName(warlock("level-2", "eldritch-invocations")));
    expect(keyName(index().items("boons"))).toEqual(keyName(warlock("level-3", "pact-boon")));
  });

  test("spell-classes.json has each SRD spell, and the spells of the five classes that learn spells", () => {
    expect(Object.keys(srd.spellClasses).sort()).toEqual(srd.spells.map((s) => s.key).sort());
    // Each SRD spell is on the list of a class.
    expect(Object.entries(srd.spellClasses).filter(([, classes]) => classes.length === 0)).toEqual([]);
    for (const cls of ["bard", "ranger", "sorcerer", "warlock", "wizard"]) {
      // The class's own spell selections and the warlock's Mystic Arcanum; not the bard's Magical Secrets, which offers all spells.
      const own = new RegExp(`^(${cls}-(cantrips|spells)-known|mystic-arcanum-spell-level-\\d)$`);
      const fromTemplate = new Set(
        levels(cls).flatMap((level) => (level.selections ?? []).filter((s) => own.test(s.key)).flatMap((s) => s.options.map((o) => o.key))),
      );
      const fromFile = Object.keys(srd.spellClasses).filter((key) => srd.spellClasses[key].includes(cls));
      expect([...fromTemplate].sort(), cls).toEqual(fromFile.sort());
    }
  });
});

describe("the SRD text files agree with the engine and the index", () => {
  type Option = { key: string; name: string; selections?: { key: string; options: Option[] }[] };
  const options = (key: string) =>
    (buildTemplate().shape as unknown as { key: string; options: Option[] }[]).find((s) => s.key === key)!.options.filter((o) => o.key !== "custom");
  const keyName = (items: readonly { key: string; name: string }[]) => items.map(({ key, name }) => [key, name]).sort();
  /** The names of the traits of a build, with the SRD apostrophe in the engine's form. */
  const traitNames = (entity: unknown) =>
    (engine().evaluate(entity as StrictEntity).built as unknown as { traits: { name: string }[] }).traits.map((t) => t.name);
  const plain = (name: string) => name.replace("’", "'");

  /**
   * The known differences of the traits. The engine has no trait for Age and Alignment, which have no rules, and it
   * gives the other traits here as data (a proficiency, an attack, a resistance, a spell choice), not as a trait.
   */
  const NOT_ENGINE_TRAITS = new Set(["Age", "Alignment"]);
  const AS_DATA: Record<string, string[]> = {
    dwarf: ["Dwarven Combat Training", "Tool Proficiency"],
    "hill-dwarf": ["Dwarven Toughness"],
    elf: ["Keen Senses"],
    "high-elf": ["Elf Weapon Training", "Cantrip", "Extra Language"],
    dragonborn: ["Draconic Ancestry", "Breath Weapon", "Damage Resistance"],
    "half-elf": ["Skill Versatility"],
    "half-orc": ["Menacing"],
  };
  /** The engine names the feature of the Acolyte "Shelter the Faithful", and the SRD "Shelter of the Faithful". */
  const ENGINE_NAMES: Record<string, string> = { "Shelter of the Faithful": "Shelter the Faithful" };
  /** The names of the traits of an item that the engine has as traits, in the order of the names: the order of the SRD and the engine differ. */
  const fileTraits = (key: string, traits: { name: string }[]) =>
    traits
      .map((t) => plain(t.name))
      .filter((name) => !NOT_ENGINE_TRAITS.has(name) && !AS_DATA[key]?.includes(name))
      .sort();

  test("the races and the subraces, without the Human ethnic groups, with their traits", async () => {
    const races = await loadSrdText("races");
    const template = options("race");
    expect(keyName(races)).toEqual(keyName(template));
    const subraces = races.flatMap((race) => race.subraces);
    expect(subraces.map((s) => [s.key, s.name, s.race]).sort()).toEqual(
      template
        .filter((r) => r.key !== "human")
        .flatMap((r) => (r.selections?.find((s) => s.key === "subrace")?.options ?? []).filter((o) => o.key !== "custom").map((o) => [o.key, o.name, r.key]))
        .sort(),
    );
    const e = engine();
    for (const race of races) {
      const withRace = e.select(e.emptyCharacter(), ["race"], race.key);
      expect(fileTraits(race.key, race.traits), race.key).toEqual(traitNames(withRace).sort());
      for (const subrace of race.subraces) {
        const withSubrace = e.select(withRace, ["race", race.key, "subrace"], subrace.key);
        const own = traitNames(withSubrace).filter((name) => !traitNames(withRace).includes(name));
        expect(fileTraits(subrace.key, subrace.traits), subrace.key).toEqual(own.sort());
      }
    }
  });

  test("the backgrounds with their feature, and the feats with their prerequisite", async () => {
    const [backgrounds, feats] = await Promise.all([loadSrdText("backgrounds"), loadSrdText("feats")]);
    expect(keyName(backgrounds)).toEqual(keyName(options("background")));
    const e = engine();
    for (const background of backgrounds) {
      const name = background.feature.name;
      expect(traitNames(e.select(e.emptyCharacter(), ["background"], background.key))).toEqual([ENGINE_NAMES[name] ?? name]);
    }
    expect(keyName(feats)).toEqual(keyName(options("feats")));
    for (const feat of feats) expect(feat.prerequisite).toBe(makeIndex(srd, undefined).item("feats", "SRD", feat.key)?.prerequisite);
  });

  test("the invocations, with the prerequisite of the list as the text of the file without its marks", async () => {
    const invocations = await loadSrdText("invocations");
    const index = makeIndex(srd, undefined);
    // The index has the invocations of the template: see "the subclasses, the feats, the invocations and the boons".
    expect(keyName(invocations)).toEqual(keyName(index.items("invocations")));
    const unmarked = (text?: string) => text?.replace(MARKED_LINK, "$3").replace(/_(.+?)_/g, "$1");
    for (const { key, prerequisite } of invocations) expect(unmarked(prerequisite), key).toBe(index.item("invocations", "SRD", key)?.prerequisite);
    expect(index.item("invocations", "SRD", "lifedrinker")?.prerequisite).toBe("12th level, Pact of the Blade feature");
    expect(index.item("invocations", "SRD", "devils-sight")?.prerequisite).toBeUndefined();
  });

  test("each marked link has a type word and a key that is in the index, and not the key of its own item", async () => {
    const index = makeIndex(srd, undefined);
    const [races, backgrounds, feats, invocations] = await Promise.all([
      loadSrdText("races"),
      loadSrdText("backgrounds"),
      loadSrdText("feats"),
      loadSrdText("invocations"),
    ]);
    // Each item on its own, so that a subrace is not in the text of its race.
    const items: { key: string }[] = [...races.flatMap((race) => [{ ...race, subraces: [] }, ...race.subraces]), ...backgrounds, ...feats, ...invocations];
    const marks = items.flatMap((item) => [...JSON.stringify(item).matchAll(MARKED_LINK)].map(([, word, key]) => ({ word, key, own: item.key })));
    expect(marks.length).toBeGreaterThan(0);
    for (const { word, key, own } of marks) {
      expect(
        TYPES.map((t) => t.word),
        `${word}:${key}`,
      ).toContain(word);
      expect(index.item(word as TypeWord, "SRD", key), `${word}:${key}`).toBeDefined();
      expect(key, `${word}:${key}`).not.toBe(own);
    }
  });
});

test("the classes of a spell: the SRD file, the lists of a pack spell, and the lists of pack classes", () => {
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
