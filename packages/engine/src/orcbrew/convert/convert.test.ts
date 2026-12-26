// The conversion of stored packs: the records of each fixture, the packs and
// items that are off, the keys that two items share, and values that the
// converter cannot read.
// Spec: docs/design/2014-engine.md ("`.orcbrew` pipeline, conflict
// settlement, and static validation").

import { describe, expect, it } from "vitest";
import { emptyCharacter, evaluate, select } from "../../facade.ts";
import { type Pack2014, RECORD_SCHEMAS_2014, RECORD_TYPES_2014, type RecordType2014 } from "../../format/srd51-schema.ts";
import { getRecord2014, listRecords2014 } from "../../rules2014/evaluate.ts";
import { convertHomebrew } from "../index.ts";
import { type Homebrew, isStoredMap, type StoredMap, type StoredValue, tag } from "../stored.ts";
import { type ContentType, disabledInFile, itemsAt, optionKeyOf } from "../stored-helpers.ts";
import { FIXTURES, HAS_PRIVATE, PRIVATE } from "../testing.ts";
import { selectionChoices } from "./context.ts";
import { convert, load, packsOf } from "./testing.ts";

type Counts = Partial<Record<RecordType2014, number>>;

function countsOf(packs: readonly Pack2014[]): Counts {
  const counts = RECORD_TYPES_2014.map((type) => [type, packs.reduce((sum, pack) => sum + pack[type].length, 0)] as const);
  return Object.fromEntries(counts.filter(([, count]) => count > 0));
}

/** The records that do not fit their schema: the type and the fields only, because the packs of the private export stay private. */
const badRecords = (packs: readonly Pack2014[]): string[] =>
  packs.flatMap((pack) =>
    RECORD_TYPES_2014.flatMap((type) =>
      (pack[type] as readonly unknown[]).flatMap((record) => {
        const { error } = RECORD_SCHEMAS_2014[type].safeParse(record);
        return error ? [`${type}: ${error.issues.map(({ path }) => path.join(".")).join(", ")}`] : [];
      }),
    ),
  );

function freeze<T>(value: T): T {
  if (typeof value === "object" && value !== null) Object.values(Object.freeze(value)).forEach(freeze);
  return value;
}

const EXPECTED: Readonly<Record<string, Counts>> = {
  "community-dandwiki-star-elf": { subraces: 1 },
  "community-gmbinder-homebrew": { subclasses: 3, spells: 7 },
  "community-mezzoloth-race": { races: 1 },
  "drift-01-nil-nil-pairs": { races: 1, feats: 1 },
  "drift-02-disabled-nil": { races: 1, feats: 1 },
  "drift-03-empty-pack-names": { races: 1, backgrounds: 1 },
  "drift-04-trailing-commas": { races: 1, languages: 1 },
  "drift-05-unicode": { races: 1, feats: 1 },
  "drift-06-missing-names": { races: 1 },
  "drift-07-missing-fields": { classes: 1, spells: 2 },
  "drift-08-multi-plugin": { races: 1, subraces: 1, backgrounds: 1 },
  "drift-09-size-forms": { races: 2, subraces: 1 },
  "drift-10-ability-key-forms": { races: 2, feats: 2 },
  "drift-11-skill-options-without-choose": { subclasses: 2 },
  "drift-12-ability-key-places": { classes: 1, subclasses: 1, races: 1, feats: 1 },
  "duplicate-external-a": { classes: 2, subclasses: 2, races: 1 },
  "duplicate-external-b": { classes: 2, subclasses: 2, races: 2, subraces: 2 },
  "scaled-uses": { subclasses: 1, races: 1, feats: 2 },
  "warlock-test-content": { subraces: 1, backgrounds: 1, feats: 1 },
};

describe("the records of each fixture", () => {
  it.each(FIXTURES)("%s", (file) => {
    const homebrew = freeze(load(file));
    const { packs } = convert(homebrew);
    expect(countsOf(packs)).toEqual(EXPECTED[file.replace(/\.orcbrew$/, "")]);
    expect(packs.map(({ pack }) => pack.id)).toEqual(packs.map(({ pack }) => pack.name));
    expect(badRecords(packs)).toEqual([]);
  });
});

const RACES = "~:orcpub.dnd.e5/races";
const SUBRACES = "~:orcpub.dnd.e5/subraces";
const race = (name: string, more: StoredMap = {}): StoredMap => ({ "~:name": name, "~:speed": 30, ...more });

describe("the packs and their order", () => {
  it("gives one pack for each pack, without the packs and items that are off", () => {
    const homebrew: Homebrew = {
      B: { [RACES]: { "~:one": race("One"), "~:two": race("Two", { "~:disabled?": true }), "~:three": race("Three", { "~:disabled?": null }) } },
      Off: { "~:disabled?": true, [RACES]: { "~:four": race("Four") } },
      A: {},
    };
    const { packs, issues } = convert(homebrew);
    expect(packs.map(({ pack }) => pack)).toMatchObject([
      { id: "B", name: "B" },
      { id: "A", name: "A" },
    ]);
    expect(packs[0].races.map(({ key }) => key)).toEqual(["one", "three"]);
    expect(issues).toEqual([]);
  });

  it("converts the character content with the packs, in its own layer", () => {
    const [first] = packsOf({ Pack: { [RACES]: { "~:one": race("One") } } });
    const plugin = { [SUBRACES]: { "~:sub": { "~:name": "Sub", "~:race": "~:one" } } };
    const { packs, characterCustom, issues } = convertHomebrew([first], { characterCustom: { format: "orcbrew", name: "Mine", plugin } });
    expect([packs.length, characterCustom?.pack.id, characterCustom?.subraces.length, issues]).toEqual([1, "Mine", 1, []]);
  });

  it("does not take an id that the engine or another pack has", () => {
    const packs = ["", "srd51", "Same", "Same"].map((name) => ({ format: "orcbrew" as const, name, plugin: {} }));
    const ids = convertHomebrew(packs).packs.map(({ pack }) => pack.id);
    expect(new Set([...ids, "srd51", ""]).size).toBe(6);
  });

  it("gives the item of the last pack for a key that two packs have", () => {
    const { packs } = convert({
      A: { [RACES]: { "~:one": race("From A", { "~:key": "~:one" }) } },
      B: { [RACES]: { "~:one": race("From B", { "~:key": "~:one" }) } },
    });
    expect(getRecord2014("races", "one", { packs })?.name).toBe("From B");
    expect(listRecords2014("races", { packs }).filter(({ key }) => key === "one")).toHaveLength(1);
  });

  it("gives the last of two items of a pack with one option key, with an issue", () => {
    const sub = (name: string, parent: string) => ({ "~:name": name, "~:race": `~:${parent}` });
    const stored = { "~:a": sub("High One", "one"), "~:b": sub("high one", "one"), "~:c": sub("High One", "two") };
    const { packs, issues } = convert({ P: { [RACES]: { "~:one": race("One"), "~:two": race("Two") }, [SUBRACES]: stored } });
    expect(packs[0].subraces.map(({ raceKey, storedKey }) => [raceKey, storedKey])).toEqual([
      ["one", "b"],
      ["two", "c"],
    ]);
    expect(issues).toMatchObject([{ kind: "duplicate-key", key: "b", reference: "high-one" }]);
  });
});

describe("the traits", () => {
  const uses = (frequency: StoredValue, more: StoredMap = {}) => {
    const trait = { "~:name": "Trait", "~:frequency": frequency, ...more };
    const { packs, issues } = convert({ P: { [RACES]: { "~:one": race("One", { "~:traits": [trait] }) } } });
    expect(badRecords(packs)).toEqual([]);
    return { uses: packs[0].races[0].features?.[0].uses, issues };
  };
  const unit = (name: string) => `~:orcpub.dnd.e5.units/${name}`;

  it.each([
    ["long-rest", "long-rest"],
    ["short-rest", "short-rest"],
    ["rest", "short-rest"],
    ["day", "dawn"],
  ])("uses for each %s", (stored, recharge) => {
    expect(uses({ "~:units": unit(stored), "~:amount": 2 })).toEqual({ uses: { amount: { kind: "number", value: 2 }, recharge }, issues: [] });
  });

  it("takes the amount of the app before the amount of the frequency", () => {
    const amount = { "~:kind": "~:number", "~:value": 5 };
    expect(uses({ "~:units": unit("long-rest"), "~:amount": 2 }, { "~:orc-alchemy.content/amount": amount }).uses).toEqual({
      amount: { kind: "number", value: 5 },
      recharge: "long-rest",
    });
  });

  it("leaves out an amount that it cannot read, with an issue", () => {
    const { issues } = uses({ "~:units": unit("long-rest"), "~:amount": "many" });
    expect(issues).toMatchObject([{ kind: "unreadable", contentType: "orcpub.dnd.e5/races", key: "one" }]);
  });
});

describe("a value that the converter cannot read", () => {
  const VALUES: readonly StoredValue[] = ["text", "~:key", -3, 2.5, true, [], [null, 1, "a"], {}, { "~:x": null }, { "~#set": [1, null] }];
  const FIELDS = [
    ...["key", "name", "size", "speed", "darkvision", "abilities", "traits", "spells", "props", "profs", "languages", "race", "help", "description"],
    ...["ability-increases", "prereqs", "equipment", "equipment-choices", "treasure", "level", "school", "spell-lists", "components", "casting-time"],
    ...["hit-points", "armor-class", "challenge", "type", "alignment", "skills", "saving-throws", "legendary-actions", "options"],
    ...["class", "hit-die", "subclass-level", "subclass-title", "ability-increase-levels", "spellcasting", "level-modifiers", "level-selections"],
    ...["cleric-spells", "paladin-spells", "warlock-spells", "weapon-choices", "weapons", "armor"],
    ...["resources", "cost", "pick-costs", "amount", "ability-choice"].map((name) => `orc-alchemy.content/${name}`),
  ];
  const TYPES = [
    "races",
    "subraces",
    "backgrounds",
    "feats",
    "spells",
    "monsters",
    "invocations",
    "boons",
    "languages",
    "selections",
    "classes",
    "subclasses",
    "encounters",
  ];

  it.each(TYPES)("does not stop the pack: %s", (type) => {
    const items = VALUES.flatMap((value, i) =>
      FIELDS.map((field): [string, StoredMap] => [
        `~:item-${i}-${field}`,
        { "~:name": `Item ${i} ${field}`, "~:race": "~:elf", "~:class": "~:cleric", [`~:${field}`]: value },
      ]),
    );
    const plugin = { [`~:orcpub.dnd.e5/${type}`]: Object.fromEntries([...items, ["~:list", []], ["~:nothing", null]]) } as StoredMap;
    const { packs } = convertHomebrew([{ format: "orcbrew", name: "Bad", plugin: freeze(plugin) }]);
    expect([...new Set(badRecords(packs))]).toEqual([]);
  });

  it.each([
    ["spellcasting", ["level-factor", "ability", "known-mode", "cantrips-known", "spells-known", "spell-list", "spell-list-kw"]],
    ["profs", ["save", "armor", "weapon", "tool", "skill-options", "multiclass-skill-options", "tool-options", "language-options"]],
    ["level-modifiers", ["type", "level", "value"]],
    ["level-selections", ["type", "level", "num"]],
    ["orc-alchemy.content/resources", ["key", "name", "level", "unit", "amount", "rest", "die", "facts"]],
    ["orc-alchemy.content/pick-costs", ["selection", "resource", "amount", "picks"]],
  ])("does not stop a class or a subclass: %s", (field, parts) => {
    const good: StoredMap = { "~:level-factor": 1, "~:type": "~:spell", "~:key": "~:one", "~:level": 1, "~:amount": { "~:kind": "~:number", "~:value": 1 } };
    const isList = field.startsWith("level-") || field.startsWith("orc");
    const items = parts.flatMap((part) =>
      VALUES.map((value, i): [string, StoredMap] => {
        const map = { ...good, [`~:${part}`]: value };
        return [`~:item-${i}-${part}`, { "~:name": `Item ${i} ${part}`, "~:class": "~:cleric", [`~:${field}`]: isList ? [map] : map }];
      }),
    );
    const plugin = { "~:orcpub.dnd.e5/classes": Object.fromEntries(items), "~:orcpub.dnd.e5/subclasses": Object.fromEntries(items) };
    const { packs, issues } = convertHomebrew([{ format: "orcbrew", name: "Bad", plugin: freeze(plugin) }]);
    expect(packs[0].classes).toHaveLength(items.length);
    expect(packs[0].subclasses).toHaveLength(items.length);
    expect(issues.filter(({ message }) => message.includes("does not convert"))).toEqual([]);
    expect([...new Set(badRecords(packs))]).toEqual([]);
  });

  it("does not stop the packs when a pack or a type is not a map", () => {
    const { packs, issues } = convert({ A: [] as never, B: { [RACES]: [] }, C: { [RACES]: { "~:one": race("One") } } } as Homebrew);
    expect(packs.map(({ races }) => races.length)).toEqual([0, 0, 1]);
    expect(issues).toHaveLength(1);
  });
});

it("reads the options of a selection for the levels of the classes", () => {
  const data = { "~:name": "Paths", "~:options": [{ "~:name": "First Path" }, { "~:name": "Second Path" }] };
  const item = { pack: "P", packName: "P", type: "orcpub.dnd.e5/selections" as const, storedKey: "paths", key: "paths", name: "Paths", data, issues: [] };
  expect(selectionChoices(item)).toMatchObject({ name: "Paths", options: [{ key: "first-path" }, { key: "second-path" }] });
});

it("asks for no more weapons than the choice of a race has, and offers only the weapons that the engine knows (ORC-310)", () => {
  const choice = { "~:choose": 2, "~:options": { "~:longsword": true, "~:thunder-cannon": true } };
  const homebrew: Homebrew = { Forge: { [RACES]: { "~:gearwright": { ...race("Gearwright"), "~:profs": { "~:weapon-proficiency-options": choice } } } } };
  const options = { rules: "2014" as const, packs: packsOf(homebrew) };
  const { selections } = evaluate(select(emptyCharacter("2014"), ["race"], "gearwright", options), options);
  const [weapons, ...others] = selections.filter(({ key }) => key === "weapon-proficiency");
  expect(others).toEqual([]);
  expect(weapons).toMatchObject({ min: 1, max: 1 });
  expect(weapons.options.map(({ key }) => key)).toEqual(["longsword"]);
});

describe("the ability score choice of a race (ORC-623)", () => {
  const TWO_CON = { "~:orcpub.dnd.e5.character/con": 2 };
  const shaper = (choice: StoredValue, more: StoredMap = {}) => race("Shaper", { "~:orc-alchemy.content/ability-choice": choice, ...more });
  const optionsOf = (item: StoredMap, subraces: StoredMap = {}) => ({
    rules: "2014" as const,
    packs: packsOf({ P: { [RACES]: { "~:shaper": item }, [SUBRACES]: subraces } }),
  });
  /** A character of the race with the picks, and the total of each ability that the race increases. */
  const picked = (item: StoredMap, abilities: string[]) => {
    const options = optionsOf(item);
    const start = select(emptyCharacter("2014"), ["race"], "shaper", options);
    const entity = abilities.reduce((current, ability) => select(current, ["race", "shaper", "asi"], ability, options), start);
    const { built, selections } = evaluate(entity, options);
    const totals: Record<string, number> = {};
    for (const { ability, amount } of built.abilityIncreases) totals[ability] = (totals[ability] ?? 0) + amount;
    const choice = selections.find(({ key }) => key === "asi");
    return { totals, choice, open: choice?.options.filter(({ available }) => available).map(({ key }) => key) };
  };

  it("offers one +1 for each ability that the race does not increase", () => {
    const item = shaper({ "~:points": 1 }, { "~:abilities": TWO_CON });
    expect(picked(item, [])).toMatchObject({ choice: { min: 1, max: 1, remaining: 1 }, open: ["str", "dex", "int", "wis", "cha"] });
    expect(picked(item, ["dex"]).totals).toEqual({ con: 2, dex: 1 });
    expect(() => picked(item, ["dex", "str"])).toThrow("maximum of 1");
  });

  it("takes +2 and +1, or three +1, and not +3", () => {
    const item = shaper({ "~:points": 3, "~:each": 2 });
    expect(picked(item, ["str", "dex", "str"]).totals).toEqual({ str: 2, dex: 1 });
    expect(picked(item, ["str", "dex", "wis"]).totals).toEqual({ str: 1, dex: 1, wis: 1 });
    expect(picked(item, ["str", "str"]).open).toEqual(["dex", "con", "int", "wis", "cha"]);
    expect(() => picked(item, ["str", "str", "str"])).toThrow("Fewer than 2 increases of Strength");
  });

  it("asks for no more increases than its abilities can take", () => {
    const item = shaper({ "~:points": 9 }, { "~:abilities": { ...TWO_CON, "~:orcpub.dnd.e5.character/str": -2 } });
    expect(picked(item, [])).toMatchObject({ choice: { min: 5, max: 5 }, open: ["str", "dex", "int", "wis", "cha"] });
  });

  it("counts the limit of one ability in each choice of its own", () => {
    const choice = { "~:orc-alchemy.content/ability-choice": { "~:points": 3, "~:each": 2 } };
    const options = optionsOf(race("Shaper", choice), { "~:shaper": { "~:name": "Shaper", "~:race": "~:shaper", ...choice } });
    const ofRace = ["race", "shaper", "asi"];
    let entity = select(emptyCharacter("2014"), ["race"], "shaper", options);
    entity = select(select(entity, ofRace, "str", options), ofRace, "str", options);
    entity = select(entity, ["race", "shaper", "subrace"], "shaper", options);
    const choices = evaluate(entity, options).selections.filter(({ key }) => key === "asi");
    expect(choices.map(({ options }) => options.find(({ key }) => key === "str")?.available)).toEqual([false, true]);
  });

  it("offers the choice of a subrace below the subrace", () => {
    const sub = { "~:name": "Tall", "~:race": "~:shaper", "~:orc-alchemy.content/ability-choice": { "~:points": 1 } };
    const options = optionsOf(race("Shaper"), { "~:tall": sub });
    const entity = select(select(emptyCharacter("2014"), ["race"], "shaper", options), ["race", "shaper", "subrace"], "tall", options);
    const { selections } = evaluate(entity, options);
    expect(selections.find(({ key }) => key === "asi")?.actualPath).toEqual(["race", "shaper", "subrace", "tall", "asi"]);
  });

  it.each<StoredValue>([{ "~:points": "three" }, { "~:points": 0 }, { "~:points": null }, { "~:each": 2 }, { "~:points": 3, "~:each": "two" }, [1], 3])(
    "gives no choice, with an issue, for %j",
    (choice) => {
      const { packs, issues } = convert({ P: { [RACES]: { "~:shaper": shaper(choice) } } });
      expect(packs[0].races[0].choices).toBeUndefined();
      expect(issues).toHaveLength(1);
    },
  );

  it("does not offer an ability that an increase moved to with Custom Origin", () => {
    const options = optionsOf(shaper({ "~:points": 1 }, { "~:abilities": TWO_CON }));
    const start = select(emptyCharacter("2014"), ["race"], "shaper", options);
    const moved = select(start, ["race", "shaper", "custom-origin-ability-con"], "dex", options);
    const choice = evaluate(moved, options).selections.find(({ key }) => key === "asi");
    expect(choice?.options.find(({ key }) => key === "dex")?.available).toBe(false);
  });
});

const CONVERTED = ["spells", "monsters", "backgrounds", "races", "subraces", "invocations", "boons", "feats", "languages", "classes", "subclasses"] as const;

describe.skipIf(!HAS_PRIVATE)("the private export", () => {
  const homebrew = HAS_PRIVATE ? load(PRIVATE) : {};
  const started = performance.now();
  const { packs } = convert(homebrew);
  const time = performance.now() - started;

  it("converts in less than a second", () => expect(time).toBeLessThan(1000));

  it("gives a record for each enabled item", () => {
    const counts: Counts = {};
    for (const plugin of Object.values(homebrew).filter((plugin) => !disabledInFile(plugin))) {
      for (const type of CONVERTED) {
        const items = Object.entries(itemsAt(plugin, tag(`orcpub.dnd.e5/${type}`)) ?? {}).filter(([, item]) => isStoredMap(item) && !disabledInFile(item));
        const keys = items.map(([key, item]) => {
          const data = item as StoredMap;
          return `${data["~:race"] ?? data["~:class"]}/${optionKeyOf(`orcpub.dnd.e5/${type}` as ContentType, data, key)}`;
        });
        counts[type] = (counts[type] ?? 0) + new Set(keys).size;
      }
    }
    expect(countsOf(packs)).toEqual(Object.fromEntries(Object.entries(counts).filter(([, count]) => count > 0)));
    expect(badRecords(packs)).toEqual([]);
  });

  it("builds a character with each race, subrace, background and feat", () => {
    const parents = new Set(packs.flatMap(({ subraces }) => subraces.map(({ raceKey }) => raceKey)));
    const races = [
      ...packs.flatMap((pack) => pack.subraces.map(({ raceKey, key }) => [raceKey, key] as const)),
      ...packs.flatMap((pack) => pack.races.filter(({ key }) => !parents.has(key)).map(({ key }) => [key, null] as const)),
    ];
    const backgrounds = packs.flatMap((pack) => pack.backgrounds.map(({ key }) => key));
    const feats = packs.flatMap((pack) => pack.feats.map(({ key }) => key));
    expect(Math.max(backgrounds.length, feats.length)).toBeLessThanOrEqual(races.length);
    const failed = races.filter(([race, subrace], place) => {
      const background = backgrounds[place % backgrounds.length];
      const feat = feats[place % feats.length];
      const selections = [
        { key: "race", option: { key: race, ...(subrace ? { selections: [{ key: "subrace", option: { key: subrace } }] } : {}) } },
        { key: "background", option: { key: background } },
        { key: "feats", options: [{ key: feat }] },
      ];
      const { built } = evaluate({ selections }, { rules: "2014", packs });
      return built.race !== race || built.subrace !== subrace || built.background !== background || !built.features.some(({ source }) => source === feat);
    });
    // A count and no key: the packs of the export stay private.
    expect(failed.length).toBe(0);
  }, 120_000);
});
