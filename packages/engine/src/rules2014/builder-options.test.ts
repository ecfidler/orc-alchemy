// The options that a builder shows as not available: a language, a tool or a
// spell that the character has already, and a spell that is not in the spellbook.

import { describe, expect, it } from "vitest";
import { optionsAt } from "../core/entity.ts";
import { MutationError, setChosenOption } from "../core/mutations.ts";
import { addClass2014, type Entity2014, emptyCharacter2014, evaluate2014, removeClass2014, select2014, setAbilityScores, setClassLevel2014 } from "./index.ts";

const OPTS = { rules: "2014" } as const;
const ofClass = (key: string, level: number): Entity2014 => setClassLevel2014(addClass2014(emptyCharacter2014(), key, OPTS), key, level, OPTS);

/** The character with a second class. The scores let it take each one. */
const alsoOf = (entity: Entity2014, key: string) => addClass2014(setAbilityScores(entity, { str: 13, dex: 13, con: 13, int: 13, wis: 13, cha: 13 }), key, OPTS);

const selectionAt = (entity: Entity2014, path: string) => evaluate2014(entity, OPTS).selections.find(({ actualPath }) => actualPath.join("/") === path);
const optionAt = (entity: Entity2014, path: string, key: string) => selectionAt(entity, path)?.options.find((option) => option.key === key);

describe("a value that the character has already", () => {
  it("is not available among the languages", () => {
    const elf = select2014(select2014(ofClass("fighter", 1), ["race"], "half-elf", OPTS), ["background"], "acolyte", OPTS);
    expect(optionAt(elf, "languages", "elvish")).toMatchObject({ available: false, unmetPrereqs: [{ code: "already-known" }] });
    expect(optionAt(elf, "languages", "draconic")).toMatchObject({ available: true, conditional: true });
  });

  it("is not available among the spells of another class, and stays available where it is chosen", () => {
    const known = ["class", "bard", "bard-spells-known"];
    const bard = select2014(alsoOf(ofClass("bard", 1), "sorcerer"), known, "charm-person", OPTS);
    expect(optionAt(bard, known.join("/"), "charm-person")?.available).toBe(true);
    const [charm, sleep] = ["charm-person", "sleep"].map((key) => optionAt(bard, "class/sorcerer/sorcerer-spells-known", key));
    expect(charm).toMatchObject({ available: false, unmetPrereqs: [{ code: "already-known", required: "charm-person" }] });
    expect(sleep?.available).toBe(true);
  });

  it("counts only the cantrips of a class that prepares from its whole list", () => {
    const cleric = select2014(alsoOf(ofClass("cleric", 1), "sorcerer"), ["class", "cleric", "cleric-cantrips-known"], "light", OPTS);
    expect(optionAt(cleric, "class/sorcerer/sorcerer-cantrips-known", "light")?.available).toBe(false);
    const both = select2014(alsoOf(ofClass("cleric", 1), "bard"), ["class", "cleric", "cleric-cantrips-known"], "light", OPTS);
    expect(evaluate2014(both, OPTS).built.spellcasting[0].spells).toContain("cure-wounds");
    expect(optionAt(both, "class/bard/bard-spells-known", "cure-wounds")?.available).toBe(true);
  });
});

describe("a second class", () => {
  it("names the current class whose ability requirement the character does not meet", () => {
    const fighter = setAbilityScores(ofClass("fighter", 1), { str: 8, dex: 8, con: 13, int: 13, wis: 13, cha: 13 });
    expect(optionAt(fighter, "class", "bard")).toMatchObject({
      available: false,
      unmetPrereqs: [{ code: "ability-minimum", label: "Fighter needs Strength 13 or Dexterity 13", classes: ["fighter"], required: ["str", "dex"] }],
    });
  });
});

describe("the hit points pick of a level", () => {
  it("does not count at level 1 of a class that is the first one after a removal", () => {
    const both = alsoOf(ofClass("fighter", 1), "wizard");
    const typed = setChosenOption(both, ["class", "wizard", "levels", "level-1", "hit-points"], { key: "manual-entry", value: 1 });
    const baseOf = (entity: Entity2014) => evaluate2014(entity, OPTS).built.hitPointsPerLevel.find(({ classKey }) => classKey === "wizard")?.base;
    expect(baseOf(typed)).toBe(1);
    expect(baseOf(removeClass2014(typed, "fighter", OPTS))).toBe(6);
  });
});

describe("a spell of the spellbook", () => {
  it("is the only one that Spell Mastery takes", () => {
    const wizard = ofClass("wizard", 18);
    const book = select2014(wizard, ["class", "wizard", "wizard-spells-known"], "shield", OPTS);
    const mastery = evaluate2014(book, OPTS).selections.find(({ options, key }) => /mastery/.test(key) && options.some((option) => option.key === "shield"));
    expect(mastery?.options.find(({ key }) => key === "shield")?.available).toBe(true);
    expect(mastery?.options.find(({ key }) => key === "sleep")).toMatchObject({ available: false, unmetPrereqs: [{ code: "spellbook", required: "sleep" }] });
  });
});

describe("setChosenOption", () => {
  it("replaces the choice of a single-select, adds to a multiselect, and refuses a path that is not chosen", () => {
    const entity = ofClass("fighter", 1);
    const one = setChosenOption(setChosenOption(entity, ["race"], { key: "elf" }), ["race"], { key: "dwarf" });
    expect(optionsAt(one, ["race"])).toEqual([{ key: "dwarf" }]);
    const two = setChosenOption(setChosenOption(entity, ["feats"], { key: "a" }, true), ["feats"], { key: "b" }, true);
    expect(optionsAt(two, ["feats"]).map(({ key }) => key)).toEqual(["a", "b"]);
    expect(() => setChosenOption(entity, ["race", "elf", "subrace"], { key: "high-elf" })).toThrow(MutationError);
  });
});
