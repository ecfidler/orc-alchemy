// The converted classes and subclasses against the old engine on the stored
// packs: the keys of the selections and options (Contract C3), and what the
// levels give.
// Spec: docs/design/2014-engine.md ("`.orcbrew` pipeline, conflict
// settlement, and static validation").

import * as dmv from "@pubdoor/dmv";
import { describe, expect, it } from "vitest";
import { addClass, emptyCharacter, evaluate, listRecords, select, setClassLevel } from "../../facade.ts";
import type { Built2014 } from "../../rules2014/built.ts";
import { templateFor2014 } from "../../rules2014/options.ts";
import type { Homebrew, StoredMap, StoredValue } from "../stored.ts";
import { classCharacter, classPack, classTrees, subclassPack, TRICKS } from "./class-testing.ts";
import { convert, load, type OldBuilt, packsOf, type Step } from "./testing.ts";

const ability = (name: string) => `~:orcpub.dnd.e5.character/${name}`;
const TESTER_SUBCLASS: Homebrew[string] = {
  "~:orcpub.dnd.e5/subclasses": {
    "~:stored": { "~:key": "~:stored", "~:name": "Own Sub", "~:class": "~:tester", "~:level-selections": [{ "~:type": "~:tricks", "~:level": 5 }] },
  },
};

/** A class with each field that the form of the old app gives. */
const FULL = classPack(
  {
    "~:ability-increase-levels": [4, 8],
    "~:props": { "~:flying-speed": 20 },
    "~:profs": {
      "~:save": { [ability("wis")]: true, [ability("con")]: true },
      "~:armor": { "~:light": true, "~:medium": false },
      "~:weapon": { "~:simple": true },
      "~:tool": { "~:thieves-tools": true },
      "~:tool-options": { "~:musical-instrument": 2 },
      "~:multiclass-tool-options": { "~:musical-instrument": 1, "~:thieves-tools": 1 },
      "~:skill-options": { "~:choose": 2, "~:options": { "~:arcana": true, "~:history": true, "~:nature": true } },
      "~:multiclass-skill-options": { "~:choose": 1, "~:options": { "~:arcana": true } },
      "~:skill-expertise-options": { "~:choose": 1, "~:options": { "~:arcana": true, "~:religion": true } },
    },
    "~:equipment": { "~:dungeoneers-pack": 1 },
    "~:weapons": { "~:dagger": 2 },
    "~:equipment-choices": [{ "~:name": "Pack", "~:options": { "~:explorers-pack": 1, "~:holy-symbol": 1, "~:arcane-focus": 1 } }],
    "~:weapon-choices": [{ "~:name": "Weapon", "~:options": { "~:simple": 1, "~:martial": 2, "~:dagger": 2 } }],
    "~:armor-choices": [{ "~:name": "Armor", "~:options": { "~:scale-mail": 1 } }],
    "~:spellcasting": {
      "~:level-factor": 1,
      "~:known-mode": "~:schedule",
      "~:ability": ability("wis"),
      "~:cantrips-known": { "~i1": 3, "~i4": 1 },
      "~:spells-known": { "~i1": 2, "~i3": 1 },
      "~:spell-list": {
        "~i0": { "~#set": ["~:light", "~:guidance", "~:mending", "~:message"] },
        "~i1": { "~#set": ["~:bless", "~:bane"] },
        "~i2": { "~#set": ["~:aid"] },
      },
    },
    "~:level-selections": [
      { "~:type": "~:tricks", "~:level": 1, "~:num": 2 },
      { "~:type": "~:tricks", "~:level": 3 },
    ],
    "~:traits": [{ "~:name": "First" }, { "~:name": "Third", "~:level": 3, "~:type": "~:action" }],
  },
  { ...TRICKS, ...TESTER_SUBCLASS },
);

describe("the selections, options and levels have the keys of the old engine", () => {
  const FILES = [
    ...["duplicate-external-a", "duplicate-external-b", "scaled-uses", "drift-07-missing-fields", "drift-12-ability-key-places"],
    ...["community-gmbinder-homebrew", "drift-11-skill-options-without-choose"],
  ];
  const THIRD_CASTERS: Homebrew = { ...subclassPack("fighter", { "~:spellcasting": { "~:level-factor": 3 } }) };
  const cases: [string, Homebrew][] = [
    ...FILES.map((name): [string, Homebrew] => [name, load(`${name}.orcbrew`)]),
    ["a class with each field", FULL],
    ["a fighter that casts spells", THIRD_CASTERS],
    ["a rogue that casts spells", subclassPack("rogue", { "~:spellcasting": { "~:level-factor": 3 } })],
    ["a class without a title for its subclasses", classPack({ "~:subclass-title": null }, { ...TRICKS, ...TESTER_SUBCLASS })],
  ];
  it.each(cases)("%s", (_name, homebrew) => {
    const { old, here } = classTrees(homebrew, templateFor2014({ packs: packsOf(homebrew) }).selections as never);
    expect(old.length).toBeGreaterThan(0);
    expect(here).toEqual(old);
  });
});

const bare = (value: unknown) => (Array.isArray(value) ? value : Object.keys(value ?? {})).map((entry) => (typeof entry === "string" ? entry : entry.value));
const spellKeys = ({ innateSpells }: Built2014) => innateSpells.map(({ spell }) => spell);
const oldSpellKeys = (old: OldBuilt) =>
  Object.values((old["spells-known"] ?? {}) as Record<string, { __entries: [unknown, { key: string }][] }>).flatMap(({ __entries: entries }) =>
    entries.map(([, { key }]) => key),
  );

describe("each type of level modifier", () => {
  type Row = [type: string, value: StoredValue, expected: unknown, here: (built: Built2014) => unknown, there?: (old: OldBuilt) => unknown];
  const ROWS: Row[] = [
    ["weapon-prof", "~:longsword", ["longsword"], (b) => b.weaponProficiencies, (o) => bare(o["weapon-profs"])],
    ["num-attacks", 2, 2, (b) => b.attacksPerAction, (o) => o["number-of-attacks"]],
    ["damage-resistance", "~:fire", ["fire"], (b) => b.resistances, (o) => bare(o.resistances)],
    ["damage-immunity", "~:cold", ["cold"], (b) => b.immunities, (o) => bare(o["damage-immunities"])],
    // The old engine has this in its template and not in its result.
    ["saving-throw-advantage", "~:poisoned", ["being poisoned"], (b) => b.saveAdvantages.map(({ against }) => against)],
    ["skill-prof", "~:arcana", ["arcana", "intimidation"], (b) => [...b.skillProficiencies].sort(), (o) => bare(o["skill-profs"]).sort()],
    ["armor-prof", "~:heavy", ["heavy"], (b) => b.armorProficiencies, (o) => bare(o["armor-profs"])],
    ["tool-prof", "~:thieves-tools", ["thieves-tools"], (b) => b.toolProficiencies, (o) => bare(o["tool-profs"])],
    ["flying-speed", 40, 40, (b) => b.speeds.fly, (o) => o["base-flying-speed"]],
    ["swimming-speed", 25, 25, (b) => b.speeds.swim, (o) => o["base-swimming-speed"]],
    ["flying-speed-equals-walking-speed", true, 30, (b) => b.speeds.fly, (o) => o["base-flying-speed"]],
    ["spell", { "~:key": "~:shield", "~:level": 1, "~:ability": ability("int") }, ["shield"], spellKeys, oldSpellKeys],
  ];

  it("has the 12 types", () => expect(new Set(ROWS.map(([type]) => type)).size).toBe(12));

  it.each(ROWS)("%s", (type, value, expected, here, there) => {
    const homebrew = classPack({ "~:level-modifiers": [{ "~:type": `~:${type}`, "~:level": 2, "~:value": value }] });
    const { built, oldBuilt } = classCharacter(homebrew, "tester", 2);
    expect(here(built)).toEqual(expected);
    if (there) expect(there(oldBuilt)).toEqual(expected);
    expect(here(classCharacter(homebrew, "tester", 1).built)).not.toEqual(expected);
  });

  it("gives an issue for a type and for a value that the engine does not know", () => {
    const modifiers: StoredMap[] = [
      { "~:type": "~:luck", "~:value": 1 },
      { "~:type": "~:num-attacks", "~:value": "many" },
      { "~:type": "~:flying-speed", "~:level": 40, "~:value": 30 },
      { "~:type": "~:armor-prof", "~:level": 1, "~:value": "~:heavy" },
    ];
    const { packs, issues } = convert(classPack({ "~:level-modifiers": modifiers }));
    expect(issues).toHaveLength(3);
    expect(packs[0].classes[0].levelMechanics).toEqual([{ level: 1, mechanics: { armorProficiencies: ["heavy"] } }]);
  });

  it("gives an issue for spellcasting without a level factor", () => {
    const { packs, issues } = convert(classPack({ "~:spellcasting": { "~:ability": ability("wis"), "~:spell-list-kw": "~:cleric" } }));
    expect(issues).toMatchObject([{ key: "tester", path: ["spellcasting"] }]);
    expect(packs[0].classes[0].spellcasting).toBeUndefined();
    expect(convert(classPack({ "~:spellcasting": {} })).issues).toEqual([]);
  });
});

it("gives an issue for the unknown weapon laser-rifle of a subclass, and the rest loads", () => {
  const weapon = (key: string) => ({ "~:type": "~:weapon-prof", "~:level": 3, "~:value": `~:${key}` });
  const homebrew = subclassPack("fighter", { "~:level-modifiers": [weapon("laser-rifle"), weapon("whip")], "~:traits": [{ "~:name": "Quick" }] });
  const { packs, issues } = convert(homebrew);
  expect(issues).toMatchObject([{ kind: "unknown-weapon", contentType: "orcpub.dnd.e5/subclasses", key: "example", reference: "laser-rifle" }]);
  expect(packs[0].subclasses).toMatchObject([
    { key: "example", levelMechanics: [{ level: 3, mechanics: { weaponProficiencies: ["whip"] } }], features: [{ name: "Quick" }] },
  ]);
});

/** The picks of the subclass of a pack. */
const PATHS: Readonly<Record<string, Step>> = {
  cleric: [["class", "cleric", "levels", "level-1", "divine-domain"], "example"],
  paladin: [["class", "paladin", "levels", "level-3", "sacred-oath"], "example"],
  warlock: [["class", "warlock", "levels", "level-1", "otherworldly-patron"], "example"],
  fighter: [["class", "fighter", "levels", "level-3", "martial-archetype"], "example"],
  rogue: [["class", "rogue", "levels", "level-3", "roguish-archetype"], "example"],
};
const SPELLS: StoredMap = { "~i1": { "~i0": "~:shield", "~i1": "~:sleep" }, "~i2": { "~i0": "~:web" }, "~i3": { "~i0": null } };

describe("the spells of a subclass", () => {
  it.each([
    ["cleric", 1, ["shield", "sleep"]],
    ["cleric", 3, ["shield", "sleep", "web"]],
    ["paladin", 3, ["shield", "sleep"]],
    ["paladin", 5, ["shield", "sleep", "web"]],
  ])("%s of level %i always has them prepared", (classKey, level, expected) => {
    const { built, oldBuilt } = classCharacter(subclassPack(classKey, { [`~:${classKey}-spells`]: SPELLS }), classKey, level, [PATHS[classKey]]);
    expect([...(built.spellcasting[0].alwaysPrepared ?? [])].sort()).toEqual(expected);
    expect(oldSpellKeys(oldBuilt)).toEqual(expect.arrayContaining(expected));
  });

  it("are on the list of a warlock, who can choose them", () => {
    const homebrew = subclassPack("warlock", { "~:warlock-spells": SPELLS });
    const known: Step = [["class", "warlock", "warlock-spells-known"], "web"];
    const { built, problems, differences } = classCharacter(homebrew, "warlock", 3, [PATHS.warlock, known]);
    expect(built.spellcasting[0].spells).toEqual(["web"]);
    expect(problems).toEqual([]);
    // The character has no hit points for its levels, and the two engines count them differently.
    expect(differences).toEqual(["maxHitPoints"]);
  });

  it("do not come from a map of another class", () => {
    const { built } = classCharacter(subclassPack("cleric", { "~:paladin-spells": SPELLS }), "cleric", 3, [PATHS.cleric]);
    expect(built.spellcasting[0].alwaysPrepared ?? []).toEqual([]);
  });
});

describe("a character on the two engines", () => {
  it.each(["fighter", "rogue"])("a %s that casts spells with a third of its levels", (classKey) => {
    const homebrew = subclassPack(classKey, { "~:spellcasting": { "~:level-factor": 3 } });
    const { built, problems, differences } = classCharacter(homebrew, classKey, 10, [PATHS[classKey]], 4);
    expect(built.spellSlots).toEqual([4, 3, 0, 0, 0, 0, 0, 0, 0]);
    expect(built.spellcasting).toMatchObject([{ classKey, ability: "int" }]);
    expect(built.spellcasting[0].spells).toHaveLength(7);
    expect(built.spellcasting[0].cantrips).toHaveLength(classKey === "fighter" ? 3 : 4);
    expect(problems.filter(({ kind }) => kind === "unknown-choice")).toEqual([]);
    // The old engine gives the Mage Hand of a rogue the source "Arcane Trickster".
    expect(differences.filter((field) => !field.startsWith("spell"))).toEqual([]);
    if (classKey === "fighter") expect(differences).toEqual([]);
  });

  it("a class with its own spells, skills, tools and tricks", () => {
    const { built, selections, problems, differences } = classCharacter(FULL, "tester", 5, [], 3);
    expect(problems).toEqual([]);
    expect(selections.filter(({ remaining, actualPath }) => remaining > 0 && !actualPath.includes("feats"))).toEqual([]);
    expect(built).toMatchObject({
      savingThrowProficiencies: expect.arrayContaining(["wis", "con"]),
      armorProficiencies: ["light", "medium"],
      speeds: { fly: 20 },
    });
    expect(built.spellcasting).toMatchObject([{ classKey: "tester", ability: "wis", saveDc: 8 + 3 + built.abilityModifiers.wis }]);
    expect([...built.spellcasting[0].cantrips].sort()).toEqual(["guidance", "light", "mending", "message"]);
    expect([...built.spellcasting[0].spells].sort()).toEqual(["aid", "bane", "bless"]);
    // The old engine puts the pack in the name of the class.
    expect(differences.filter((field) => !field.startsWith("spell"))).toEqual([]);
  });

  it("the picks of the level selections are features of their group", () => {
    const tricks = ["class", "tester", "levels", "level-1", "tricks"];
    const { built } = classCharacter(FULL, "tester", 3, [
      [tricks, "roll"],
      [tricks, "flip-big-"],
      [["class", "tester", "levels", "level-3", "tricks"], "hop"],
    ]);
    const picks = built.features.filter(({ pickGroup }) => pickGroup === "tricks");
    expect(picks.map(({ name, text }) => `${name}: ${text}`).sort()).toEqual([
      "Flip (Big): You do a Flip (Big).",
      "Hop: You do a Hop.",
      "Roll: You do a Roll.",
    ]);
    expect(built.features.filter(({ source }) => source === "tester").map(({ name, level }) => [name, level])).toEqual(
      expect.arrayContaining([
        ["First", 1],
        ["Third", 3],
      ]),
    );
  });

  it("a class with the spell list of another class has its cantrips and spells, which the old engine leaves out", () => {
    const spellcasting = (mode: string): StoredMap => ({
      "~:spellcasting": {
        ...{ "~:level-factor": 2, "~:known-mode": `~:${mode}`, "~:ability": ability("wis"), "~:spell-list-kw": "~:cleric" },
        ...{ "~:cantrips-known": { "~i2": 1 }, "~:spells-known": { "~i2": 2 } },
      },
    });
    const all = classCharacter(classPack(spellcasting("all")), "tester", 5).built.spellcasting[0];
    expect(all.spells).toEqual(expect.arrayContaining(["aid", "bless"]));
    const schedule = classCharacter(classPack(spellcasting("schedule")), "tester", 2).selections.filter(({ key }) => key.startsWith("tester-pack-"));
    expect(schedule.map(({ key, remaining }) => [key, remaining])).toEqual([
      ["tester-pack-cantrips-known", 1],
      ["tester-pack-spells-known", 2],
    ]);
  });
});

/** The options of the class selection of the old engine, by the key of the class. */
const oldClassKeys = (homebrew: Homebrew) => {
  const { shape } = dmv.buildTemplate(homebrew as never) as unknown as { shape: { key: string; options: { key: string }[] }[] };
  return shape.find(({ key }) => key === "class")?.options.map(({ key }) => key) ?? [];
};

describe("a class whose own key is not its key in the pack", () => {
  const CLASSES = "~:orcpub.dnd.e5/classes";
  const artificer = (more: StoredMap = {}): StoredMap => ({
    "~:key": "~:artificer",
    "~:name": "Artificer",
    "~:hit-die": 8,
    "~:subclass-title": "Craft",
    ...more,
  });
  const SUBCLASS = { "~:gunsmith": { "~:key": "~:gunsmith", "~:name": "Gunsmith", "~:class": "~:artificer-kt" } };
  const homebrew: Homebrew = { KT: { [CLASSES]: { "~:artificer-kt": artificer() }, "~:orcpub.dnd.e5/subclasses": SUBCLASS } };

  it("has the key of the pack, and its subclass and a saved character find it", () => {
    expect(oldClassKeys(homebrew)).toContain("artificer-kt");
    const { packs, issues } = convert(homebrew);
    expect(issues).toEqual([]);
    expect(packs[0].classes.map(({ key }) => key)).toEqual(["artificer-kt"]);
    const step: Step = [["class", "artificer-kt", "levels", "level-1", "craft"], "gunsmith"];
    const { built, problems, differences } = classCharacter(homebrew, "artificer-kt", 1, [step]);
    expect(problems).toEqual([]);
    expect(differences).toEqual([]);
    expect(built).toMatchObject({ classLevels: { "artificer-kt": 1 }, subclasses: { "artificer-kt": "gunsmith" } });
  });

  it("is a class next to the one of another pack that has the key", () => {
    const two = { A: { [CLASSES]: { "~:artificer": artificer() } }, B: { [CLASSES]: { "~:artificer-b": artificer({ "~:name": "Artificer B" }) } } };
    expect(oldClassKeys(two)).toEqual(expect.arrayContaining(["artificer", "artificer-b"]));
    const { packs } = convert(two);
    const classes = listRecords("classes", { rules: "2014", packs }).filter(({ key }) => key.startsWith("artificer"));
    expect(classes.map(({ key, record }) => [key, record.name])).toEqual([
      ["artificer", "Artificer"],
      ["artificer-b", "Artificer B"],
    ]);
  });

  it("is not found by its own key", () => {
    const wrong = { "~:gunsmith": { ...SUBCLASS["~:gunsmith"], "~:class": "~:artificer" } };
    const { issues } = convert({ KT: { ...homebrew.KT, "~:orcpub.dnd.e5/subclasses": wrong } });
    expect(issues).toMatchObject([{ kind: "unknown-class", key: "gunsmith", reference: "artificer" }]);
  });
});

it("a pick of a selection that a subclass gives at two levels has the lowest level", () => {
  const tricks = (level: number) => ({ "~:type": "~:tricks", "~:level": level });
  const homebrew = classPack(
    {},
    {
      ...TRICKS,
      "~:orcpub.dnd.e5/subclasses": { "~:own": { "~:key": "~:own", "~:name": "Own", "~:class": "~:tester", "~:level-selections": [tricks(2), tricks(5)] } },
    },
  );
  const place = ["class", "tester", "levels", "level-2", "test-path"];
  const options = { rules: "2014" as const, packs: packsOf(homebrew) };
  const levelsAt = (level: number, picks: readonly string[]) => {
    const start = select(setClassLevel(addClass(emptyCharacter("2014"), "tester", options), "tester", level, options), place, "own", options);
    const entity = picks.reduce((next, pick) => select(next, [...place, "own", "tricks"], pick, options), start);
    const { features } = evaluate(entity, options).built;
    return features.filter(({ pickGroup }) => pickGroup === "tricks").map(({ level: at }) => at);
  };
  expect(levelsAt(2, ["roll"])).toEqual([2]);
  expect(levelsAt(5, ["roll", "hop"])).toEqual([2, 2]);
});

describe("a monk subclass that casts spells", () => {
  const spellcasting = (more: StoredMap): StoredMap => ({
    "~:spellcasting": {
      ...{ "~:level-factor": 3, "~:known-mode": "~:schedule", "~:ability": ability("wis") },
      ...{ "~:cantrips-known": { "~i3": 1 }, "~:spells-known": { "~i3": 2, "~i4": 1 }, ...more },
    },
  });
  const PLACE = ["class", "monk", "levels", "level-3", "monastic-tradition"];

  it("has the spell choices of the old engine", () => {
    const homebrew = subclassPack("monk", spellcasting({ "~:spell-list-kw": "~:cleric" }));
    const { old, here } = classTrees(homebrew, templateFor2014({ packs: packsOf(homebrew) }).selections as never);
    // The keys and the counts. The options and the store are not the same: see convert/subclasses.ts.
    const choices = (lines: readonly string[]) => lines.filter((line) => line.includes("[")).map((line) => line.split(" ").slice(0, 2).join(" "));
    expect(choices(here)).toEqual(choices(old));
    const place = `${PLACE.join("/")}/example`;
    expect(choices(here)).toEqual([`${place}/example-cantrips-known [1-1]`, `${place}/example-spells-known [1-1]`, `${place}/example-spells-known [2-2]`]);
  });

  it.each<[string, StoredMap]>([
    ["the list of a class", { "~:spell-list-kw": "~:cleric" }],
    ["the list of a class at the other field", { "~:spell-list": "~:cleric" }],
    ["a list of its own", { "~:spell-list": { "~i0": { "~#set": ["~:light"] }, "~i1": { "~#set": ["~:bless", "~:bane", "~:shield"] } } }],
  ])("lets the character choose from %s", (_name, list) => {
    const options = { rules: "2014" as const, packs: packsOf(subclassPack("monk", spellcasting(list))) };
    const picks: Step[] = [
      [PLACE, "example"],
      [["class", "monk", "example-cantrips-known"], "light"],
      [["class", "monk", "example-spells-known"], "bless"],
      [["class", "monk", "example-spells-known"], "bane"],
    ];
    const start = setClassLevel(addClass(emptyCharacter("2014"), "monk", options), "monk", 3, options);
    const { built, selections } = evaluate(
      picks.reduce((entity, [path, key]) => select(entity, path, key, options), start),
      options,
    );
    expect(built.spellcasting).toMatchObject([{ classKey: "monk", ability: "wis", knownMode: "schedule", cantrips: ["light"], spells: ["bless", "bane"] }]);
    expect(built.spellSlots[0]).toBe(2);
    expect(selections.filter(({ key, remaining }) => key.startsWith("example-") && remaining > 0)).toEqual([]);
  });
});
