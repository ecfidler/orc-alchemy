// Each key of the "~:props" of a pack item, on a built character of this
// engine and of the old one.
// Spec: docs/design/2014-engine.md ("`.orcbrew` pipeline, conflict
// settlement, and static validation").

import { describe, expect, it } from "vitest";
import type { Built2014 } from "../../rules2014/built.ts";
import type { Homebrew, StoredMap, StoredValue } from "../stored.ts";
import { convert, firstPicks, newFacts, oldFacts, onBothEngines, type Step } from "./testing.ts";

type Facts = ReturnType<typeof newFacts>;

const on = (...keys: string[]): StoredMap => Object.fromEntries([...keys.map((key) => [`~:${key}`, true]), ["~:off", false]]);

/** What a race without props gives the wizard of the test. */
const PLAIN = { initiative: 3, speed: 30, passivePerception: 12, maxHitPoints: 26 };

const RACE_PROPS: readonly [prop: string, value: StoredValue, facts: Partial<Facts>][] = [
  ["initiative", 5, { initiative: 8 }],
  ["max-hp-bonus", 2, { maxHitPoints: 34 }],
  ["passive-perception-5", true, { passivePerception: 17 }],
  ["two-weapon-any-one-handed", true, { dualWield: ["battleaxe", "longsword"] }],
  ["medium-armor-max-dex-3", true, { armorClass: ["half-plate 18", "none 13"] }],
  ["speed", 10, { speed: 40 }],
  ["flying-speed", 50, { fly: 50 }],
  ["flying-speed-equals-walking-speed", true, { fly: 30 }],
  ["swimming-speed", 20, { swim: 20 }],
  ["lizardfolk-ac", true, { armorClass: ["half-plate 17", "none 16"] }],
  ["tortle-ac", true, { armorClass: ["half-plate 17", "none 17"] }],
  ["language", on("elvish"), { languages: ["elvish"] }],
  ["skill-prof", on("arcana"), { skills: ["arcana"], expertise: [] }],
  ["skill-prof-or-expertise", on("arcana"), { skills: ["arcana"], expertise: [] }],
  ["tool-prof-or-expertise", on("thieves-tools"), { tools: ["thieves-tools"] }],
  ["armor-prof", on("medium"), { armor: ["medium"] }],
  ["damage-resistance", on("fire"), { resistances: ["fire"] }],
  ["damage-immunity", on("poison"), { immunities: ["poison"] }],
];

const GEAR: readonly Step[] = [
  [["armor"], "half-plate"],
  [["weapons"], "battleaxe"],
  [["weapons"], "longsword"],
];

const race = (props: StoredMap): Homebrew => ({
  Pack: {
    "~:orcpub.dnd.e5/races": {
      "~:raceling": { "~:key": "~:raceling", "~:name": "Raceling", "~:speed": 30, "~:abilities": { "~:orcpub.dnd.e5.character/dex": 2 }, "~:props": props },
    },
  },
});

function wizard(homebrew: Homebrew, steps: readonly Step[]) {
  const { packs, issues } = convert(homebrew);
  const { built, oldBuilt, refused } = onBothEngines(homebrew, packs, steps, "wizard");
  const facts = newFacts(built, packs);
  expect(issues).toEqual([]);
  expect(refused.here).toEqual(refused.there);
  expect(facts).toEqual(oldFacts(oldBuilt));
  return { built, facts, refused: refused.here };
}

const raceling = (props: StoredMap = {}) => wizard(race(props), [[["race"], "raceling"], ...GEAR]);

const PLAIN_RACE = raceling();

describe("the props that change the sheet", () => {
  it("has the plain race as its base", () => expect(PLAIN_RACE.facts).toMatchObject(PLAIN));

  it.each(RACE_PROPS)("%s", (prop, value, facts) => {
    expect(raceling({ [`~:${prop}`]: value }).facts).toMatchObject({ ...PLAIN, ...facts });
  });

  it("weapon-prof", () => {
    const weapons = raceling({ "~:weapon-prof": on("longsword") }).facts.weapons;
    expect(weapons.filter((key) => !PLAIN_RACE.facts.weapons.includes(key))).toEqual(["longsword"]);
  });

  it("gives expertise for a proficiency that another source gives", () => {
    const { facts } = raceling({ "~:skill-prof": on("arcana"), "~:skill-prof-or-expertise": on("arcana") });
    expect(facts).toMatchObject({ skills: ["arcana"], expertise: ["arcana"] });
  });
});

// The result of the old engine does not have these values: it gives them to its views only.
const OWN: readonly [prop: string, value: StoredValue, read: (built: Built2014) => unknown, plain: unknown, given: unknown][] = [
  ["passive-investigation-5", true, (built) => built.passiveInvestigation, 12, 17],
  ["medium-armor-stealth", true, (built) => built.carriedArmors[0].stealthDisadvantage ?? false, true, false],
  ["saving-throw-advantage-traps", true, (built) => built.saveAdvantages.map(({ against }) => against), [], ["traps"]],
  ["saving-throw-advantage", on("poisoned", "magic"), (built) => built.saveAdvantages.map(({ against }) => against), [], ["being poisoned", "magic"]],
  // The text of the item gives these two rules (docs/design/inventory.md, "The engine release").
  ["two-weapon-ac-1", true, (built) => built.armorClass, PLAIN_RACE.built.armorClass, PLAIN_RACE.built.armorClass],
  ["improvised-weapons-prof", true, (built) => built.weaponProficiencies.includes("improvised"), false, false],
];

it.each(OWN)("%s, on this engine only", (prop, value, read, plain, given) => {
  expect(read(PLAIN_RACE.built)).toEqual(plain);
  expect(read(raceling({ [`~:${prop}`]: value }).built)).toEqual(given);
});

describe("the props of a feat that give a choice", () => {
  const CHOICES: readonly [prop: string, value: StoredValue, picks: number, refused: number][] = [
    ["weapon-prof-choice", 2, 2, 0],
    ["language-choice", 2, 2, 0],
    // The three choices give the same first skill, and it is free one time.
    ["skill-tool-choice", 3, 6, 2],
    ["ritual-casting", true, 3, 0],
    ["magic-novice", true, 4, 0],
    ["attack-spell", true, 2, 0],
  ];
  it.each(CHOICES)("%s", (prop, value, picks, refused) => {
    const homebrew: Homebrew = { Pack: { "~:orcpub.dnd.e5/feats": { "~:trick": { "~:name": "Trick", "~:props": { [`~:${prop}`]: value } } } } };
    const { packs } = convert(homebrew);
    const steps = firstPicks(packs, "feats", "trick", ["bard", "cleric", "druid"]);
    expect(steps).toHaveLength(picks + 1);
    expect(wizard(homebrew, [[["race"], "human"], ...steps]).refused).toHaveLength(refused);
  });

  it("is not a choice of a race, as in the old engine", () => {
    const { packs, issues } = convert(race({ "~:language-choice": 2 }));
    expect(packs[0].races[0].choices).toBeUndefined();
    expect(issues).toMatchObject([{ kind: "unreadable", key: "raceling" }]);
  });
});

it("leaves out a prop that it does not know, and a value that it cannot read, with an issue", () => {
  const { packs, issues } = convert(race({ "~:x-ray-vision": true, "~:speed": "fast", "~:swimming-speed": 20, "~:initiative": null, "~:flying-speed": false }));
  expect(packs[0].races[0]).toMatchObject({ speeds: { swim: 20 } });
  expect(packs[0].races[0]).not.toHaveProperty("speedBonus");
  expect(issues.map(({ path }) => path?.at(-1)).sort()).toEqual(["speed", "x-ray-vision"]);
});
