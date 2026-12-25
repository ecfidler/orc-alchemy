// The converted packs against the old engine on the stored packs: the keys of
// the selections and options (Contract C3), and the characters that use them.
// Spec: docs/design/2014-engine.md ("`.orcbrew` pipeline, conflict
// settlement, and static validation").

import * as dmv from "@pubdoor/dmv";
import { describe, expect, it } from "vitest";
import { transitToEntity2014 } from "../../../scripts/diff-transit.ts";
import { emptyCharacter, evaluate, select } from "../../facade.ts";
import type { Pack2014, RecordType2014 } from "../../format/srd51-schema.ts";
import { pruneCharacterCustom2014 } from "../../rules2014/content.ts";
import { getRecord2014 } from "../../rules2014/evaluate.ts";
import { templateFor2014 } from "../../rules2014/options.ts";
import { knownSrd51 } from "../known-srd51.ts";
import { pruneStoredCustom } from "../prune.ts";
import { checkHomebrew } from "../references.ts";
import type { Homebrew, StoredMap } from "../stored.ts";
import { FIXTURES } from "../testing.ts";
import { characters, convert, load, newFacts, oldFacts, onBothEngines, packsOf, type Step, trees } from "./testing.ts";

const keysOf = (packs: readonly Pack2014[], type: RecordType2014) => packs.flatMap((pack) => pack[type].map(({ key }) => key));

function expectSameTrees(homebrew: Homebrew, packs: readonly Pack2014[], classes: readonly string[]) {
  const parents = packs.flatMap(({ subraces }) => subraces.map(({ raceKey }) => raceKey));
  const { old, here, missingFrom } = trees(homebrew, packs, {
    race: [...new Set([...keysOf(packs, "races"), ...parents])],
    background: keysOf(packs, "backgrounds"),
    feats: keysOf(packs, "feats"),
  });
  expect(here).toEqual(old);
  // The other missing options are of the subclasses.
  const own = new Set((["spells", "languages", "invocations", "boons"] as const).flatMap((type) => keysOf(packs, type)));
  for (const name of classes) expect(missingFrom(name).filter((line) => own.has(line.slice(line.lastIndexOf("/") + 1)))).toEqual([]);
}

/** The character on the two engines, which must have the same facts and refuse the same picks. */
function expectSameCharacter(homebrew: Homebrew, packs: readonly Pack2014[], steps: readonly Step[]) {
  const { built, oldBuilt, refused } = onBothEngines(homebrew, packs, steps);
  const facts = newFacts(built, packs);
  expect(facts).toEqual(oldFacts(oldBuilt));
  expect(refused.here).toEqual(refused.there);
  return facts;
}

const LOADED = FIXTURES.map((file) => ({ file, homebrew: load(file) })).map((fixture) => ({ ...fixture, packs: convert(fixture.homebrew).packs }));

describe("the selections and options of each fixture", () => {
  it.each(LOADED)("$file", ({ homebrew, packs }) => {
    expectSameTrees(homebrew, packs, packs.some(({ spells }) => spells.length > 0) ? ["bard", "cleric", "druid", "sorcerer", "warlock", "wizard"] : []);
  });
});

describe("a character with each race, subrace, background and feat of the fixtures", () => {
  const cases = LOADED.flatMap(({ file, homebrew, packs }) => characters(packs).map(([name, steps]) => ({ file, name, homebrew, packs, steps })));
  it("has the 35 characters", () => expect(cases).toHaveLength(35));
  it.each(cases)("$file: $name", ({ homebrew, packs, steps }) => void expectSameCharacter(homebrew, packs, steps));
});

const TEXT = "~:description";
/** One pack with a value in each field of an origin that a form of the old app gives. */
const FULL: Homebrew = {
  "Full Pack": {
    "~:orcpub.dnd.e5/languages": { "~:-old-tongue-": { "~:key": "~:-old-tongue-", "~:name": "(Old Tongue)", [TEXT]: "Old." } },
    "~:orcpub.dnd.e5/invocations": { "~:stored-gaze": { "~:key": "~:stored-gaze", "~:name": "Far Gaze", [TEXT]: "You see far." } },
    "~:orcpub.dnd.e5/boons": { "~:stored-boon": { "~:key": "~:stored-boon", "~:name": "Pact of the Lamp", [TEXT]: "You have a lamp." } },
    "~:orcpub.dnd.e5/races": {
      "~:lampkin": {
        "~:key": "~:lampkin",
        "~:name": "Lampkin",
        "~:size": "~:small",
        "~:speed": 25,
        "~:darkvision": 60,
        "~:abilities": { "~:orcpub.dnd.e5.character/con": 2, "~:orcpub.dnd.e5.character/cha": 1 },
        "~:languages": { "~#set": ["Common", "Deep Speech"] },
        "~:props": { "~:flying-speed": 20, "~:damage-resistance": { "~:fire": true } },
        "~:profs": {
          "~:skill-options": { "~:choose": 2, "~:options": { "~:arcana": true, "~:history": true, "~:nature": true } },
          "~:language-options": { "~:choose": 1, "~:options": { "~:elvish": true, "~:dwarvish": true } },
        },
        "~:traits": [
          { "~:name": "Glow", [TEXT]: "You glow." },
          { "~:name": "Flare", "~:type": "~:b-action", "~:frequency": { "~:units": "~:orcpub.dnd.e5.units/day", "~:amount": 3 } },
          { "~:name": "Dim", "~:type": "~:reaction", "~:frequency": { "~:units": "~:orcpub.dnd.e5.units/rest", "~:amount": 1 } },
        ],
        "~:spells": [
          { "~:value": { "~:key": "~:light", "~:level": 0, "~:ability": "~:orcpub.dnd.e5.character/cha" } },
          { "~:level": 3, "~:value": { "~:key": "~:faerie-fire", "~:level": 1, "~:ability": "~:orcpub.dnd.e5.character/cha" } },
          { "~:level": 5, "~:value": { "~:key": "~:daylight", "~:level": 3, "~:ability": "~:orcpub.dnd.e5.character/cha" } },
        ],
      },
    },
    "~:orcpub.dnd.e5/subraces": {
      "~:stored-key": {
        "~:key": "~:stored-key",
        "~:name": "Brass Lampkin",
        "~:race": "~:lampkin",
        "~:speed": 35,
        "~:abilities": { "~:orcpub.dnd.e5.character/wis": 1 },
        "~:traits": [{ "~:name": "Polish", "~:type": "~:action" }],
      },
    },
    "~:orcpub.dnd.e5/backgrounds": {
      "~:lamplighter": {
        "~:key": "~:lamplighter",
        "~:name": "Lamp Lighter",
        "~:profs": {
          "~:skill": { "~:arcana": true, "~:insight": true },
          "~:tool": { "~:thieves-tools": true },
          "~:language-options": { "~:choose": 2, "~:options": { "~:any": true } },
        },
        "~:traits": [{ "~:name": "Night Routes", [TEXT]: "You know the streets." }],
      },
    },
    "~:orcpub.dnd.e5/feats": {
      "~:wick-master": {
        "~:key": "~:wick-master",
        "~:name": "Wick Master",
        "~:ability-increases": { "~#set": ["~:orcpub.dnd.e5.character/dex", "~:orcpub.dnd.e5.character/int"] },
        "~:prereqs": { "~#set": ["~:orcpub.dnd.e5.character/dex"] },
        "~:props": { "~:initiative": 5, "~:language-choice": 1 },
      },
    },
  },
};

describe("a pack with each kind of field", () => {
  const { packs, issues } = convert(FULL);

  it("converts without an issue", () => expect(issues).toEqual([]));

  it("has the selections and options of the old engine", () => {
    expectSameTrees(FULL, packs, ["warlock"]);
    const languages = JSON.stringify(templateFor2014({ packs }).selections.find(({ key }) => key === "background"));
    expect(languages).toContain('"-old-tongue-"');
  });

  it("builds the characters of the old engine", () => {
    const [race, subrace, background, feat] = characters(packs).map(([, steps]) => expectSameCharacter(FULL, packs, steps));
    expect(race).toMatchObject({
      race: "Lampkin",
      subrace: "Brass Lampkin",
      fly: 20,
      darkvision: 60,
      resistances: ["fire"],
      languages: ["common", "deep-speech", "elvish"],
    });
    expect(race.features).toEqual(["bonus-action/Flare: 3 per dawn", "action/Polish", "reaction/Dim: 1 per short-rest", "trait/Glow"].sort());
    // The character has level 4, and the third spell comes at level 5.
    expect(race.spells).toEqual(["faerie-fire cha", "light cha"]);
    expect(subrace).toMatchObject({ subrace: "Brass Lampkin", speed: 35, abilities: { wis: 16, con: 17, cha: 16 } });
    expect(background).toMatchObject({ background: "Lamp Lighter", skills: ["arcana", "insight"], tools: ["thieves-tools"] });
    expect(feat).toMatchObject({ initiative: 8, abilities: { dex: 16 } });
  });

  it("finds an item that has its key from its name by its stored key too (ORC-402)", () => {
    const [pack] = packs;
    expect(pack.subraces).toMatchObject([{ key: "brass-lampkin", storedKey: "stored-key" }]);
    for (const [type, key, storedKey] of [
      ["subraces", "brass-lampkin", "stored-key"],
      ["backgrounds", "lamp-lighter", "lamplighter"],
      ["invocations", "far-gaze", "stored-gaze"],
      ["boons", "pact-of-the-lamp", "stored-boon"],
    ] as const) {
      expect(getRecord2014(type, key, { packs })).toBeDefined();
      expect(getRecord2014(type, storedKey, { packs })).toBe(getRecord2014(type, key, { packs }));
    }
    const entity = { selections: [{ key: "race", option: { key: "lampkin", selections: [{ key: "subrace", option: { key: "stored-key" } }] } }] };
    expect(pruneCharacterCustom2014(entity, { subraces: pack.subraces })).toEqual({ subraces: pack.subraces });
  });
});

describe("a background with a fixed skill and a skill choice", () => {
  const SKILLS = { "~:choose": 1, "~:options": { "~:arcana": true, "~:history": true, "~:nature": true } };
  const homebrew: Homebrew = {
    P: {
      "~:orcpub.dnd.e5/backgrounds": {
        "~:scribe": { "~:key": "~:scribe", "~:name": "Scribe", "~:profs": { "~:skill": { "~:insight": true }, "~:skill-options": SKILLS } },
      },
    },
  };
  const options = { rules: "2014" as const, packs: packsOf(homebrew) };
  const place = ["background", "scribe", "skill-proficiency"];

  it("keeps the pick on a later change of another choice", () => {
    expectSameTrees(homebrew, convert(homebrew).packs, []);
    const picked = select(select(emptyCharacter("2014"), ["background"], "scribe", options), place, "history", options);
    const changed = select(picked, ["race"], "human", options);
    expect(evaluate(changed, options).built.skillProficiencies).toEqual(["insight", "history"]);
  });

  it("keeps the pick of an imported character", () => {
    const old = [[["background"], "scribe"] as const, [place, "history"] as const].reduce(
      (entity, [path, key]) => dmv.select(entity, path as never, key, { homebrew } as never) as typeof entity,
      dmv.emptyCharacter(),
    );
    const changed = select(transitToEntity2014(old), ["race"], "human", options);
    expect(evaluate(changed, options).built.skillProficiencies).toEqual(["insight", "history"]);
  });
});

it("gives an item with no key of its own the key of its name", () => {
  const item = (name: string, more: StoredMap = {}) => ({ "~:x": { "~:name": name, ...more } });
  const homebrew: Homebrew = {
    P: {
      "~:orcpub.dnd.e5/races": item("Fox Folk", { "~:speed": 35 }),
      "~:orcpub.dnd.e5/feats": item("Quick Paw", { "~:props": { "~:initiative": 2 } }),
      "~:orcpub.dnd.e5/spells": item("Fox Fire", { "~:level": 1, "~:school": "evocation", "~:spell-lists": { "~:wizard": true } }),
      "~:orcpub.dnd.e5/languages": item("Fox Speech"),
    },
  };
  const { packs, issues } = convert(homebrew);
  expect(issues).toEqual([]);
  const keys = (["races", "feats", "spells", "languages"] as const).map((type) => keysOf(packs, type));
  expect(keys).toEqual([["fox-folk"], ["quick-paw"], ["fox-fire"], ["fox-speech"]]);
  expect(trees(homebrew, packs, { race: ["fox-folk"], background: [], feats: ["quick-paw"] })).toMatchObject({
    old: expect.arrayContaining(["race/fox-folk", "feats/quick-paw"]),
  });
  const steps: Step[] = [
    [["race"], "fox-folk"],
    [["feats"], "quick-paw"],
  ];
  expect(expectSameCharacter(homebrew, packs, steps)).toMatchObject({ race: "Fox Folk", speed: 35, initiative: 4 });
  const entity = { selections: [{ key: "race", option: { key: "fox-folk" } }] };
  expect(pruneStoredCustom(entity, homebrew.P)).toEqual({ "~:orcpub.dnd.e5/races": homebrew.P["~:orcpub.dnd.e5/races"] });
  expect(checkHomebrew({ Q: { "~:orcpub.dnd.e5/subraces": item("Red", { "~:race": "~:fox-folk" }) }, ...homebrew }, knownSrd51())).toEqual([]);
});

describe("the darkvision of a subrace", () => {
  const homebrew = (range: number): Homebrew => ({
    P: {
      "~:orcpub.dnd.e5/races": { "~:mole": { "~:key": "~:mole", "~:name": "Mole", "~:speed": 30, "~:darkvision": 120 } },
      "~:orcpub.dnd.e5/subraces": { "~:day": { "~:key": "~:day", "~:name": "Day", "~:race": "~:mole", "~:darkvision": range } },
    },
  });
  const steps: Step[] = [
    [["race"], "mole"],
    [["race", "mole", "subrace"], "day"],
  ];
  it.each([60, 120, 150])("replaces the 120 ft. of its race: %i", (range) => {
    const pack = homebrew(range);
    expect(expectSameCharacter(pack, convert(pack).packs, steps).darkvision).toBe(range);
  });

  it("does not stop an item that makes it longer", () => {
    const options = { rules: "2014" as const, packs: packsOf(homebrew(30)) };
    const goggles: Step = [["other-magic-items"], "goggles-of-night"];
    const without = steps.reduce((entity, [path, key]) => select(entity, path, key, options), emptyCharacter("2014"));
    expect(evaluate(without, options).built.darkvision).toBe(30);
    expect(evaluate(select(without, ...goggles, options), options).built.darkvision).toBe(90);
  });
});
