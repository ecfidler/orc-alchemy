// Regression tests for ORC-240 review fixes: repeatable starting-equipment picks,
// non-repeatable explicit-feature feats, unsorted stepAt2014, shared resource text,
// clean SRD features without synthetic stubs, Oath of Devotion Channel Divinity,
// Monk Empty Body, subclass choice IDs, and Cleric warhammer category proficiency.

import { describe, expect, it } from "vitest";
import { addClass, emptyCharacter, evaluate, getRecord, select, setClassLevel } from "../facade.ts";
import { CURRENT_VERSION, FORMAT } from "../format/schema.ts";
import { ClassLevelEffect2014Schema } from "../format/srd51-class-schema.ts";
import { type Pack2014, RECORD_TYPES_2014 } from "../format/srd51-schema.ts";
import type { AbilityScores2014, Entity2014 } from "./built.ts";
import { resolveFeaturesAndResources2014, stepAt2014 } from "./resources.ts";
import { setAbilityScores } from "./template.ts";

const OPTS = { rules: "2014" } as const;

function makeHero(scores: Partial<AbilityScores2014> = {}): Entity2014 {
  const base: AbilityScores2014 = { str: 14, dex: 14, con: 14, int: 14, wis: 14, cha: 14, ...scores };
  return setAbilityScores(emptyCharacter("2014"), base, "manual-entry");
}

/** The entity with each class at its level, in the order of the list. */
function leveled(entity: Entity2014, ...classes: [key: string, level: number][]): Entity2014 {
  return classes.reduce((next, [key, level]) => setClassLevel(addClass(next, key, OPTS), key, level, OPTS), entity);
}

function makePack(id: string, data: Partial<Pack2014>): Pack2014 {
  const emptyLists = Object.fromEntries(RECORD_TYPES_2014.map((type) => [type, []]));
  return {
    format: FORMAT,
    version: CURRENT_VERSION,
    rules: "2014",
    pack: { id, name: id, version: "1.0.0" },
    ...emptyLists,
    exhaustionLevels: [],
    deathSaveRules: [],
    ...data,
  } as Pack2014;
}

describe("ORC-240 review regression tests", () => {
  it("allows Ranger to pick two identical simple melee weapons in starting equipment", () => {
    let ranger = addClass(makeHero(), "ranger", OPTS);
    const weaponSel = ["class", "ranger", "starting-equipment-melee-weapon"];
    const subSel = [...weaponSel, "simple-melee-weapon", "starting-equipment-simple-melee-weapon"];
    ranger = select(ranger, weaponSel, "simple-melee-weapon", OPTS);
    ranger = select(ranger, subSel, "club", OPTS);
    ranger = select(ranger, subSel, "club", OPTS);
    const { built, problems } = evaluate(ranger, OPTS);
    expect(problems).toEqual([]);
    // One row for each identity, with the quantity of the last pick, as DMV keeps it (ORC-571).
    expect(built.inventory.filter((i) => i.key === "club")).toMatchObject([{ identity: "weapons/club", quantity: 1 }]);
  });

  it("flags duplicate picks of a non-repeatable feat that defines explicit features", () => {
    const featPack = makePack("explicit-feat-pack", {
      feats: [
        {
          key: "alert-custom",
          name: "Alert Custom",
          features: [{ id: "custom/alert", name: "Alert Custom", text: "+5 initiative", source: "alert-custom", section: "trait" }],
        },
      ],
    });
    const opts = { rules: "2014" as const, packs: [featPack] };
    const dupEntity: Entity2014 = {
      selections: [
        { key: "feats", options: [{ key: "alert-custom" }] },
        {
          key: "class",
          options: [
            {
              key: "fighter",
              selections: [
                {
                  key: "levels",
                  options: [
                    { key: "level-1" },
                    { key: "level-2" },
                    { key: "level-3" },
                    {
                      key: "level-4",
                      selections: [
                        {
                          key: "asi-or-feat",
                          option: { key: "feat", selections: [{ key: "feats", option: { key: "alert-custom" } }] },
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    };
    const { problems } = evaluate(dupEntity, opts);
    expect(problems.some((p) => p.kind === "prerequisite" && p.reason.includes("Alert Custom"))).toBe(true);
  });

  it("handles unsorted steps in stepAt2014 and omits undefined text on merged shared resources", () => {
    const unsorted = [
      { from: 17, value: 6 },
      { from: 1, value: 2 },
      { from: 12, value: 5 },
      { from: 6, value: 4 },
    ];
    expect(stepAt2014(unsorted, 1)).toBe(2);
    expect(stepAt2014(unsorted, 5)).toBe(2);
    expect(stepAt2014(unsorted, 6)).toBe(4);
    expect(stepAt2014(unsorted, 16)).toBe(5);
    expect(stepAt2014(unsorted, 17)).toBe(6);

    const { resources } = resolveFeaturesAndResources2014({
      existingFeatures: [],
      pendingFeatures: [],
      pendingResources: [
        {
          classKey: "cleric",
          source: "Cleric",
          spec: { key: "cd", name: "Channel Divinity", level: 2, shared: "cd", amount: { kind: "number", value: 1 }, rest: [{ rest: "short", amount: "all" }] },
        },
        {
          classKey: "paladin",
          source: "Paladin",
          spec: { key: "cd", name: "Channel Divinity", level: 3, shared: "cd", amount: { kind: "number", value: 1 }, rest: [{ rest: "short", amount: "all" }] },
        },
      ],
      slotCostTags: [],
      classLevels: { cleric: 2, paladin: 3 },
      totalLevel: 5,
      proficiencyBonus: 3,
      abilityModifiers: { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 },
    });
    expect(Object.hasOwn(resources[0], "text")).toBe(false);
  });

  it("omits synthetic scaling stubs, replaces Oath of Devotion Channel Divinity cleanly, and avoids duplicate Monk Empty Body", () => {
    const stubPattern = /\(\d+d\d+\)|\((?:3rd|5th|7th|9th|13th|17th) Level\)|Extra Attack \([23]\)|Martial Arts \(d\d+\)|Unarmored Movement \(\+/;
    for (const key of ["fighter", "monk", "rogue", "paladin"]) {
      const rec = getRecord("classes", key, OPTS);
      expect(rec?.features?.some((f) => stubPattern.test(f.name))).toBe(false);
    }
    for (const key of ["life-domain", "oath-of-devotion"]) {
      const rec = getRecord("subclasses", key, OPTS);
      expect(rec?.features?.some((f) => stubPattern.test(f.name))).toBe(false);
    }

    // Oath of Devotion Paladin 3 has a single Channel Divinity feature and it is in resource.replaces
    let pal = setClassLevel(addClass(makeHero(), "paladin", OPTS), "paladin", 3, OPTS);
    pal = select(pal, ["class", "paladin", "levels", "level-3", "sacred-oath"], "oath-of-devotion", OPTS);
    const palBuilt = evaluate(pal, OPTS).built;
    const cdFeatures = palBuilt.features.filter((f) => f.name === "Channel Divinity");
    expect(cdFeatures.map((f) => f.id)).toEqual(["subclass/paladin/oath-of-devotion/channel-divinity"]);
    expect(palBuilt.resources.find((r) => r.key === "channel-divinity")?.replaces).toEqual(["subclass/paladin/oath-of-devotion/channel-divinity"]);

    // Monk 18 has Empty Body: Invisibility and Astral Projection without a duplicate unlinked Empty Body
    const monk18 = evaluate(setClassLevel(addClass(makeHero(), "monk", OPTS), "monk", 18, OPTS), OPTS).built;
    expect(monk18.features.some((f) => f.name === "Empty Body")).toBe(false);
    expect(monk18.features.some((f) => f.name === "Empty Body: Invisibility" && f.resourceId === "resource/monk/ki")).toBe(true);
    expect(monk18.features.some((f) => f.name === "Empty Body: Astral Projection" && f.resourceId === "resource/monk/ki")).toBe(true);

    // Hunter subclass choice option uses subclass/<class>/<subclass>/<option> feature id
    let ranger = setClassLevel(addClass(makeHero(), "ranger", OPTS), "ranger", 3, OPTS);
    ranger = select(ranger, ["class", "ranger", "levels", "level-3", "ranger-archetype"], "hunter", OPTS);
    ranger = select(ranger, ["class", "ranger", "levels", "level-3", "ranger-archetype", "hunter", "hunters-prey"], "colossus-slayer", OPTS);
    expect(evaluate(ranger, OPTS).built.features.find((f) => f.name === "Colossus Slayer")?.id).toBe("subclass/ranger/hunter/colossus-slayer");
  });

  it("checks weapon-category proficiency for Cleric starting equipment warhammer", () => {
    const martialPack = makePack("martial-race-pack", {
      races: [{ key: "war-born", name: "War-Born", weaponProficiencies: ["martial"] }],
    });
    const opts = { rules: "2014" as const, packs: [martialPack] };

    const plainCleric = addClass(makeHero(), "cleric", opts);
    const plainWarhammer = evaluate(plainCleric, opts)
      .selections.find((s) => s.key === "starting-equipment-cleric-weapon")
      ?.options.find((o) => o.key === "warhammer");
    expect(plainWarhammer?.available).toBe(false);

    const martialCleric = select(plainCleric, ["race"], "war-born", opts);
    const martialWarhammer = evaluate(martialCleric, opts)
      .selections.find((s) => s.key === "starting-equipment-cleric-weapon")
      ?.options.find((o) => o.key === "warhammer");
    expect(martialWarhammer?.available).toBe(true);
  });
});

describe("the effects of a level (ORC-542)", () => {
  it("cannot be a slot recovery, which spends the use of a feature", () => {
    const parses = (effects: object) => ClassLevelEffect2014Schema.safeParse({ level: 1, effects }).success;
    expect([parses({ sneakAttackDice: 1 }), parses({ shortRestRecovery: { kind: "arcane-recovery" } })]).toEqual([true, false]);
  });
});

describe("ORC-543 values that the 2014 sheet compares with the SRD 5.1", () => {
  const at = (key: string, level: number) => leveled(makeHero(), [key, level]);

  it("the expertise of a rogue in one skill includes thieves' tools", () => {
    const path = ["class", "rogue", "expertise"];
    expect(evaluate(select(at("rogue", 1), path, "one-skill-thieves-tools", OPTS), OPTS).built.toolExpertise).toEqual(["thieves-tools"]);
    expect(evaluate(select(at("rogue", 1), path, "two-skills", OPTS), OPTS).built.toolExpertise).toEqual([]);
  });

  it("a Spell Mastery spell is at will when it is prepared: the feature does not prepare it", () => {
    let wizard = select(at("wizard", 18), ["class", "wizard", "wizard-spells-known"], "shield", OPTS);
    wizard = select(wizard, ["class", "wizard", "levels", "level-18", "spell-mastery-level-1-spell"], "shield", OPTS);
    const [caster] = evaluate(wizard, OPTS).built.spellcasting;
    expect(caster?.alwaysPrepared).not.toContain("shield");
    expect(caster?.specialSpells).toContainEqual(expect.objectContaining({ spell: "shield", atWill: true }));
  });

  it("the immunities to disease and to magical sleep", () => {
    const immunities = (hero: Entity2014) => evaluate(hero, OPTS).built.immunities;
    expect(immunities(at("paladin", 3))).toContain("disease");
    expect(immunities(at("paladin", 2))).not.toContain("disease");
    expect(immunities(at("monk", 10))).toEqual(expect.arrayContaining(["disease", "poison"]));
    for (const race of ["elf", "half-elf"]) expect(immunities(select(makeHero(), ["race"], race, OPTS))).toContain("magical-sleep");
    expect(immunities(select(makeHero(), ["race"], "human", OPTS))).toEqual([]);
  });

  it("the average hit points of a level are the average of the die, also with another number stored", () => {
    const path = ["class", "warlock", "levels", "level-2", "hit-points"];
    const maxWith = (option: string) => evaluate(select(at("warlock", 2), path, option, OPTS, 1), OPTS).built.maxHitPoints;
    // Constitution 14: 8 + 2, then 5 + 2, and 1 + 2 for a roll of 1.
    expect([maxWith("average"), maxWith("roll")]).toEqual([17, 13]);
  });
});

describe("faults of Pubdoor-clj, the old engine, that Pubdoor-ts does not have (ORC-627)", () => {
  it("Aura of Protection gives at least +1 on each saving throw, also with Charisma 8 (ORC-618)", () => {
    const saves = (level: number) => evaluate(leveled(makeHero({ cha: 8 }), ["paladin", level]), OPTS).built.saveBonuses;
    const before = saves(5);
    const gains = Object.entries(saves(6)).map(([ability, bonus]) => [ability, bonus - before[ability as keyof typeof before]]);
    expect(Object.fromEntries(gains)).toEqual({ str: 1, dex: 1, con: 1, int: 1, wis: 1, cha: 1 });
  });

  it.each<[string, [string, number][]]>([
    ["paladin 5", [["paladin", 5]]],
    [
      "paladin 5 / ranger 1",
      [
        ["paladin", 5],
        ["ranger", 1],
      ],
    ],
    [
      "paladin 5 / ranger 2",
      [
        ["paladin", 5],
        ["ranger", 2],
      ],
    ],
    [
      "ranger 5 / paladin 1",
      [
        ["ranger", 5],
        ["paladin", 1],
      ],
    ],
  ])("a %s has four 1st-level and two 2nd-level slots (ORC-618)", (_name, classes) => {
    expect(evaluate(leveled(makeHero(), ...classes), OPTS).built.spellSlots).toEqual([4, 2, 0, 0, 0, 0, 0, 0, 0]);
  });

  it("a fighter 10 Champion has one Fighting Style selection, which two picks fill (ORC-499)", () => {
    const champion = select(leveled(makeHero(), ["fighter", 10]), ["class", "fighter", "levels", "level-3", "martial-archetype"], "champion", OPTS);
    const path = ["class", "fighter", "fighting-style"];
    const styled = select(select(champion, path, "archery", OPTS), path, "defense", OPTS);
    const { selections } = evaluate(styled, OPTS);
    const styles = selections.filter((s) => s.key === "fighting-style");
    expect(styles.map(({ max, remaining }) => ({ max, remaining }))).toEqual([{ max: 2, remaining: 0 }]);
    expect(selections.filter((s) => s.remaining < 0)).toEqual([]);
  });
});
