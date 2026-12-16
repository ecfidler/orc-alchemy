// Homebrew content in the 2024 engine (ORC-235): loading a pack with every
// character-affecting record type, evaluating with the facade, pack:key
// isolation, validation guards, unknown hooks, and missing packs.

import { describe, expect, it } from "vitest";
import type { StrictSelection } from "../core/entity.ts";
import { SRD52 } from "./built-in.ts";
import {
  addLevel,
  autofill,
  buildCharacter,
  type ContentPack,
  contentFor,
  deselect,
  type Entity2024,
  evaluate,
  getRecord,
  listRecords,
  removeLevel,
  select,
} from "./evaluate.ts";
import homebrewExampleRaw from "./fixtures/homebrew-example.json" with { type: "json" };
import { loadContentPack } from "./packs.ts";
import { levelOptions, testPackEnvelope, testSpell, twoAndOne, weaponAttackOf } from "./testing.ts";

const loadedExample = loadContentPack(homebrewExampleRaw, { packs: [SRD52] });
if (!loadedExample.pack) throw new Error(`homebrew-example.json failed to load: ${loadedExample.issues.map((i) => i.message).join("; ")}`);
const EXAMPLE_PACK = loadedExample.pack;
const WITH_EXAMPLE = { rules: "2024" as const, packs: [EXAMPLE_PACK] };

const STANDARD_SCORES = { str: 15, dex: 13, con: 14, int: 8, wis: 12, cha: 10 };

/** Minimal single-class entity helper to keep test fixtures concise. */
function singleClass(
  classRef: string,
  level: number,
  {
    atLevel,
    classSelections = [],
    topSelections = [],
  }: { atLevel?: (n: number) => StrictSelection[]; classSelections?: StrictSelection[]; topSelections?: StrictSelection[] } = {},
): Entity2024 {
  return {
    selections: [
      ...topSelections,
      { key: "class", options: [{ key: classRef, selections: [{ key: "levels", options: levelOptions(level, atLevel) }, ...classSelections] }] },
    ],
  };
}

/**
 * Hand-checked homebrew Fighter: Starborn Wayfarer Fighter (Runeguard from level 3),
 * Iron Resolve at level 4 (+1 Con, +5 ft speed), wielding Starsteel Blade.
 */
function homebrewFighter(level: number): Entity2024 {
  const levels = levelOptions(level, (n) => {
    if (n === 1) return [{ key: "fighting-style", option: { key: "srd52:defense" } }];
    if (n === 3) return [{ key: "subclass", option: { key: "hb-example:runeguard" } }];
    if (n === 4) {
      return [
        {
          key: "ability-score-improvement",
          option: { key: "hb-example:iron-resolve", selections: [{ key: "ability", option: { key: "con" } }] },
        },
      ];
    }
    return [];
  });
  const masteries =
    level >= 4
      ? ["hb-example:starsteel-blade", "srd52:greatsword", "srd52:longbow", "srd52:dagger"]
      : ["hb-example:starsteel-blade", "srd52:greatsword", "srd52:longbow"];

  return {
    values: { name: "Vesper" },
    selections: [
      { key: "ability-scores", option: { key: "standard-array", value: STANDARD_SCORES } },
      {
        key: "class",
        options: [
          {
            key: "srd52:fighter",
            selections: [
              { key: "skill-proficiencies", options: [{ key: "athletics" }, { key: "perception" }] },
              // Fighter option C: 155 GP.
              { key: "starting-equipment", option: { key: "c" } },
              { key: "levels", options: levels },
            ],
          },
        ],
      },
      { key: "species", option: { key: "hb-example:starborn" } },
      {
        key: "background",
        option: {
          key: "hb-example:wayfarer",
          selections: [
            { key: "ability-scores", option: twoAndOne("str", "con") },
            // Wayfarer option A: cartographer's tools, bedroll, traveler's clothes, 2 rations, 15 GP.
            { key: "starting-equipment", option: { key: "a" } },
          ],
        },
      },
      { key: "languages", options: [{ key: "srd52:dwarvish" }, { key: "srd52:elvish" }] },
      { key: "weapon-mastery", options: masteries.map((key) => ({ key })) },
      { key: "armor", option: { key: "srd52:chain-mail" } },
      { key: "weapons", options: [{ key: "hb-example:starsteel-blade" }] },
    ],
  };
}

/** A homebrew Warden half-caster at `level`. Scores: Str 17 (+3), Wis 14 (+2). */
function wardenCharacter(level: number): Entity2024 {
  const levels = levelOptions(level, (n) => (n === 2 ? [{ key: "fighting-style", option: { key: "srd52:defense" } }] : []));
  return {
    values: { name: "Rowan" },
    selections: [
      { key: "ability-scores", option: { key: "standard-array", value: { str: 15, dex: 12, con: 14, int: 8, wis: 13, cha: 10 } } },
      {
        key: "class",
        options: [
          {
            key: "hb-example:warden",
            selections: [
              { key: "skill-proficiencies", options: [{ key: "nature" }, { key: "perception" }] },
              { key: "starting-equipment", option: { key: "b" } },
              { key: "levels", options: levels },
              { key: "prepared-spells", options: [{ key: "hb-example:starlight-bolt" }] },
            ],
          },
        ],
      },
      { key: "species", option: { key: "hb-example:starborn" } },
      {
        key: "background",
        option: {
          key: "hb-example:wayfarer",
          selections: [
            { key: "ability-scores", option: twoAndOne("str", "wis") },
            { key: "starting-equipment", option: { key: "b" } },
          ],
        },
      },
      { key: "languages", options: [{ key: "srd52:dwarvish" }, { key: "srd52:elvish" }] },
    ],
  };
}

describe("example homebrew pack", () => {
  it("loads against SRD52 with zero issues", () => {
    expect(loadedExample.issues).toEqual([]);
    expect(EXAMPLE_PACK.pack.id).toBe("hb-example");
  });

  it("builds a hand-checked level 4 character using homebrew species, background, subclass, feat, and weapon", () => {
    const { built, problems } = evaluate(homebrewFighter(4), WITH_EXAMPLE);

    expect(problems).toEqual([]);
    expect(built.name).toBe("Vesper");
    expect(built.species).toBe("hb-example:starborn");
    expect(built.creatureType).toBe("celestial");
    expect(built.background).toBe("hb-example:wayfarer");
    expect(built.subclasses).toEqual({ "srd52:fighter": "hb-example:runeguard" });

    // Abilities: Str 15+2=17 (+3), Dex 13 (+1), Con 14+1+1=16 (+3), Int 8 (-1), Wis 12 (+1), Cha 10 (+0).
    expect(built.abilities).toEqual({ str: 17, dex: 13, con: 16, int: 8, wis: 12, cha: 10 });
    expect(built.abilityModifiers).toEqual({ str: 3, dex: 1, con: 3, int: -1, wis: 1, cha: 0 });
    expect(built.proficiencyBonus).toBe(2);

    // HP: L1 d10 (10) + L2..L4 fixed (6*3 = 18) + Con (+3*4 = 12) = 40.
    expect(built.maxHitPoints).toBe(40);
    // Speed: 35 (Starborn) + 5 (Iron Resolve) = 40. Darkvision: 60 (Starborn).
    expect(built.speed).toBe(40);
    expect(built.darkvision).toBe(60);
    expect(built.resistances).toEqual(expect.arrayContaining(["srd52:force", "srd52:radiant"]));
    expect(built.resistances).toHaveLength(2);

    // AC: Chain Mail (16) + Defense (+1) = 17.
    expect(built.baseArmorClass).toBe(16);
    expect(built.armorClass).toBe(17);
    // Initiative: Dex (+1) + Alert (PB +2) + Rune Ward (+2) = 5.
    expect(built.initiative).toBe(5);

    // Saves: Str (+3+2=5), Dex (+1), Con (+3+2=5), Int (-1), Wis (+1), Cha (+0).
    expect(built.saveBonuses).toEqual({ str: 5, dex: 1, con: 5, int: -1, wis: 1, cha: 0 });

    // Skills: Athletics (+3+2=5), Insight (+1+2=3), Perception (+1+2=3), Survival (+1+2=3). Passive Perception: 10+3=13.
    expect(built.skillBonuses.athletics).toBe(5);
    expect(built.skillBonuses.insight).toBe(3);
    expect(built.skillBonuses.perception).toBe(3);
    expect(built.skillBonuses.survival).toBe(3);
    expect(built.passivePerception).toBe(13);

    // Feats: Defense (Fighter L1), Alert (Wayfarer), Iron Resolve (Fighter L4).
    expect(built.feats.map((f) => f.key)).toEqual(["srd52:defense", "hb-example:iron-resolve", "srd52:alert"]);

    // Features & uses: Starlight Flash and Rune Ward both have PB (2) uses on Long Rest.
    expect(built.features.find((f) => f.key === "hb-example:starborn/starlight-flash")?.uses).toEqual({
      amount: 2,
      recover: [{ on: "long-rest", amount: "all" }],
    });
    expect(built.features.find((f) => f.key === "hb-example:runeguard/rune-ward")?.uses).toEqual({
      amount: 2,
      recover: [{ on: "long-rest", amount: "all" }],
    });
    expect(built.features.find((f) => f.key === "hb-example:runeguard/steadfast-mind")).toBeUndefined();

    // Weapon attack: Starsteel Blade (finesse -> max(Str+3, Dex+1)=+3, martial proficient -> +PB 2 => +5 attack, 1d8+3 / 1d10+3 radiant, vex).
    expect(built.weaponMasteries).toContain("hb-example:starsteel-blade");
    expect(weaponAttackOf(built, "hb-example:starsteel-blade")).toEqual({
      weapon: "hb-example:starsteel-blade",
      name: "Starsteel Blade",
      attackBonus: 5,
      damage: "1d8+3",
      versatileDamage: "1d10+3",
      damageType: "srd52:radiant",
      properties: ["finesse", "versatile"],
      mastery: "vex",
      disadvantage: false,
    });

    // Inventory & gold: Fighter C (155 GP) + Wayfarer A (15 GP + 4 items) = 170 GP.
    expect(built.gold).toBe(170);
    expect(built.toolProficiencies).toEqual(["srd52:cartographer-tools"]);
    expect(built.inventory).toEqual([
      { item: "srd52:cartographer-tools", quantity: 1, source: "hb-example:wayfarer" },
      { item: "srd52:bedroll", quantity: 1, source: "hb-example:wayfarer" },
      { item: "srd52:clothes-travelers", quantity: 1, source: "hb-example:wayfarer" },
      { item: "srd52:rations", quantity: 2, source: "hb-example:wayfarer" },
    ]);

    // At level 7, Runeguard's Steadfast Mind activates (+1 Wisdom save -> +1 + 1 = +2).
    const level7 = evaluate(homebrewFighter(7), WITH_EXAMPLE).built;
    expect(level7.saveBonuses.wis).toBe(2);
    expect(level7.features.find((f) => f.key === "hb-example:runeguard/steadfast-mind")).toBeDefined();
  });

  it("gives the homebrew Warden half-caster slots, Wisdom spellcasting, prepared spells, and Extra Attack", () => {
    const l1 = evaluate(wardenCharacter(1), WITH_EXAMPLE).built;
    expect(l1.spellSlots).toEqual([2, 0, 0, 0, 0, 0, 0, 0, 0]);
    expect(l1.attacksPerAction).toBe(1);
    expect(l1.classColumns["hb-example:warden"]).toEqual({ "ward-die": "1d4" });
    // Wis 14 (+2) + PB 2 -> DC 12, attack +4.
    expect(l1.spellcasting).toMatchObject([
      {
        class: "hb-example:warden",
        ability: "wis",
        saveDc: 12,
        attackBonus: 4,
        preparedCount: 1,
        prepared: [{ spell: "hb-example:starlight-bolt", level: 1, ritual: false, concentration: false }],
      },
    ]);

    const l5 = evaluate(wardenCharacter(5), WITH_EXAMPLE).built;
    expect(l5.spellSlots).toEqual([4, 2, 0, 0, 0, 0, 0, 0, 0]);
    expect(l5.attacksPerAction).toBe(2);
    expect(l5.classColumns["hb-example:warden"]).toEqual({ "ward-die": "1d6" });
    // Wis +2 + PB 3 -> DC 13, attack +5.
    expect(l5.spellcasting[0]).toMatchObject({ saveDc: 13, attackBonus: 5, preparedCount: 2 });

    expect(evaluate(wardenCharacter(9), WITH_EXAMPLE).built.spellSlots).toEqual([4, 3, 2, 0, 0, 0, 0, 0, 0]);
    expect(evaluate(wardenCharacter(17), WITH_EXAMPLE).built.spellSlots).toEqual([4, 3, 3, 3, 1, 0, 0, 0, 0]);
  });

  it("applies homebrew spells, metamagic, and invocations on built-in classes", () => {
    // Spell: Wizard adds hb-example:starlight-bolt to spellbook and prepares it.
    const wizard = singleClass("srd52:wizard", 1, {
      topSelections: [{ key: "ability-scores", option: { key: "standard-array", value: { str: 8, dex: 14, con: 13, int: 15, wis: 12, cha: 10 } } }],
      classSelections: [
        { key: "spellbook", options: [{ key: "hb-example:starlight-bolt" }] },
        { key: "prepared-spells", options: [{ key: "hb-example:starlight-bolt" }] },
      ],
    });
    const wiz = evaluate(wizard, WITH_EXAMPLE).built;
    expect(wiz.spellcasting[0].spellbook?.spells.map((s) => s.spell)).toContain("hb-example:starlight-bolt");
    expect(wiz.spellcasting[0].prepared.map((s) => s.spell)).toContain("hb-example:starlight-bolt");

    // Metamagic: Level 2 Sorcerer selects hb-example:prismatic-spell.
    const sorcerer = singleClass("srd52:sorcerer", 2, {
      topSelections: [{ key: "metamagic", options: [{ key: "hb-example:prismatic-spell" }] }],
    });
    expect(evaluate(sorcerer, WITH_EXAMPLE).built.metamagic).toEqual(["hb-example:prismatic-spell"]);

    // Invocation: Level 2 Warlock selects hb-example:star-sight -> darkvision 120.
    const warlock = singleClass("srd52:warlock", 2, {
      atLevel: (n) => (n === 2 ? [{ key: "eldritch-invocation-1", option: { key: "hb-example:star-sight" } }] : []),
    });
    const lock = evaluate(warlock, WITH_EXAMPLE).built;
    expect(lock.invocations).toEqual([{ key: "hb-example:star-sight", name: "Star Sight" }]);
    expect(lock.darkvision).toBe(120);

    // Magic item: hb-example:starlight-signet adds +1 AC and +5 ft speed when attuned, and nothing when unattuned.
    const unattuned = evaluate(
      { ...homebrewFighter(4), selections: [...homebrewFighter(4).selections, { key: "magic-items", options: [{ key: "hb-example:starlight-signet" }] }] },
      WITH_EXAMPLE,
    );
    expect(unattuned.problems).toEqual([]);
    expect(unattuned.built.magicItems).toEqual(["hb-example:starlight-signet"]);
    expect(unattuned.built.attunedItems).toEqual([]);
    expect(unattuned.built.armorClass).toBe(17);
    expect(unattuned.built.speed).toBe(40);

    const attuned = evaluate(
      {
        ...homebrewFighter(4),
        selections: [
          ...homebrewFighter(4).selections,
          { key: "magic-items", options: [{ key: "hb-example:starlight-signet", selections: [{ key: "attuned", option: { key: "yes" } }] }] },
        ],
      },
      WITH_EXAMPLE,
    );
    expect(attuned.problems).toEqual([]);
    expect(attuned.built.attunedItems).toEqual(["hb-example:starlight-signet"]);
    expect(attuned.built.armorClass).toBe(18);
    expect(attuned.built.speed).toBe(45);
  });
});

describe("pack:key isolation", () => {
  const dupLoaded = loadContentPack(
    {
      ...testPackEnvelope("hb-dup"),
      species: [{ key: "dwarf", name: "Star Dwarf", creatureType: "celestial", size: "small", speed: 45 }],
      feats: [
        {
          key: "alert",
          name: "Homebrew Alert",
          category: "origin",
          repeatable: false,
          effects: [{ add: "initiative", value: 10, name: "Homebrew Alert" }],
        },
        {
          key: "mi-dual",
          name: "Dual Initiate",
          category: "origin",
          repeatable: true,
          effects: [{ hook: "magic-initiate", args: { lists: ["srd52:wizard", "hb-dup:wizard"], cantrips: 0, spells: 1 } }],
        },
      ],
      classes: [
        {
          key: "fighter",
          name: "Homebrew Fighter",
          hitDie: 8,
          savingThrows: ["dex", "wis"],
          skills: { choose: 2, from: ["acrobatics", "stealth", "perception"] },
        },
        {
          key: "wizard",
          name: "Homebrew Wizard",
          hitDie: 6,
          savingThrows: ["int", "wis"],
          skills: { choose: 2, from: ["arcana", "history", "insight"] },
        },
      ],
      spells: [testSpell("fireball", 1, ["srd52:wizard", "hb-dup:wizard"])],
      languages: [{ key: "common", name: "Star Common", rare: false }],
    },
    { packs: [SRD52] },
  );
  if (!dupLoaded.pack) throw new Error(`hb-dup failed to load: ${dupLoaded.issues.map((i) => i.message).join("; ")}`);
  const DUP_PACK = dupLoaded.pack;
  const WITH_DUP = { rules: "2024" as const, packs: [DUP_PACK] };

  it("keeps same-key records distinct across SRD and homebrew in content lists and evaluation", () => {
    expect(dupLoaded.issues).toEqual([]);
    expect(
      listRecords("species", WITH_DUP)
        .filter((r) => r.record.key === "dwarf")
        .map((r) => r.reference),
    ).toEqual(["srd52:dwarf", "hb-dup:dwarf"]);
    expect(getRecord("species", "srd52:dwarf", WITH_DUP)?.speed).toBe(30);
    expect(getRecord("species", "hb-dup:dwarf", WITH_DUP)?.speed).toBe(45);
    expect(getRecord("spells", "srd52:fireball", WITH_DUP)?.level).toBe(3);
    expect(getRecord("spells", "hb-dup:fireball", WITH_DUP)?.level).toBe(1);
    expect(getRecord("classes", "srd52:fighter", WITH_DUP)?.hitDie).toBe(10);
    expect(getRecord("classes", "hb-dup:fighter", WITH_DUP)?.hitDie).toBe(8);

    // A character can take hb-dup:dwarf, hb-dup:common (distinct from srd52:common), and both srd52:alert and hb-dup:alert.
    const dupEntity = singleClass("srd52:fighter", 4, {
      atLevel: (n) => (n === 4 ? [{ key: "ability-score-improvement", option: { key: "hb-dup:alert" } }] : []),
      topSelections: [
        { key: "ability-scores", option: { key: "manual", value: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 } } },
        { key: "species", option: { key: "hb-dup:dwarf" } },
        { key: "background", option: { key: "hb-example:wayfarer" } },
        { key: "languages", options: [{ key: "hb-dup:common" }, { key: "srd52:elvish" }] },
      ],
    });
    const { built, problems } = evaluate(dupEntity, { rules: "2024", packs: [EXAMPLE_PACK, DUP_PACK] });
    expect(problems).toEqual([]);
    expect(built.species).toBe("hb-dup:dwarf");
    expect(built.speed).toBe(45);
    expect(built.languages).toEqual(["srd52:common", "hb-dup:common", "srd52:elvish"]);
    // Both srd52:alert (PB +2) and hb-dup:alert (+10) apply without colliding!
    expect(built.feats.map((f) => f.key)).toEqual(["srd52:alert", "hb-dup:alert"]);
    expect(built.initiative).toBe(12);

    // magic-initiate keys its spellcastingAbilities slot by full class reference, so srd52:wizard and hb-dup:wizard stay distinct.
    const miChoice = (list: string, ability: string, spell: string) => ({
      key: "hb-dup:mi-dual",
      selections: [
        {
          key: "spell-list",
          option: {
            key: list,
            selections: [
              { key: "spellcasting-ability", option: { key: ability } },
              { key: "level-1-spell", option: { key: spell } },
            ],
          },
        },
      ],
    });
    const dualMi = singleClass("srd52:fighter", 6, {
      atLevel: (n) =>
        n === 4
          ? [{ key: "ability-score-improvement", option: miChoice("srd52:wizard", "int", "srd52:shield") }]
          : n === 6
            ? [{ key: "ability-score-improvement", option: miChoice("hb-dup:wizard", "wis", "hb-dup:fireball") }]
            : [],
    });
    const miBuilt = evaluate(dualMi, WITH_DUP).built;
    expect(miBuilt.spellcastingAbilities).toEqual({ "hb-dup:mi-dual/srd52:wizard": "int", "hb-dup:mi-dual/hb-dup:wizard": "wis" });
    expect(miBuilt.spells.map((s) => [s.spell, s.ability])).toEqual([
      ["srd52:shield", "int"],
      ["hb-dup:fireball", "wis"],
    ]);
  });
});

describe("facade functions with homebrew packs", () => {
  it("supports contentFor, listRecords, getRecord, buildCharacter, select, deselect, addLevel, removeLevel, and autofill", () => {
    expect(contentFor().packs).toEqual([SRD52]);
    expect(contentFor(WITH_EXAMPLE).packs).toEqual([SRD52, EXAMPLE_PACK]);
    expect(listRecords("classes", WITH_EXAMPLE).map((c) => c.reference)).toContain("hb-example:warden");
    expect(getRecord("classes", "hb-example:warden", WITH_EXAMPLE)?.name).toBe("Warden");
    expect(getRecord("classes", "hb-example:warden")?.name).toBeUndefined();
    expect(listRecords("magicItems", WITH_EXAMPLE).map((m) => m.reference)).toContain("hb-example:starlight-signet");
    expect(getRecord("magicItems", "hb-example:starlight-signet", WITH_EXAMPLE)?.name).toBe("Starlight Signet");

    // buildCharacter, select, deselect, addLevel, removeLevel with packs.
    let entity: Entity2024 = { selections: [] };
    entity = select(entity, ["species"], "hb-example:starborn", WITH_EXAMPLE);
    entity = select(entity, ["class"], "hb-example:warden", WITH_EXAMPLE);
    entity = select(entity, ["class", "hb-example:warden", "levels"], "level-1", WITH_EXAMPLE);
    expect(buildCharacter(entity, WITH_EXAMPLE).species).toBe("hb-example:starborn");
    expect(buildCharacter(entity, WITH_EXAMPLE).classLevels).toEqual({ "hb-example:warden": 1 });

    entity = addLevel(entity, "hb-example:warden", WITH_EXAMPLE);
    expect(buildCharacter(entity, WITH_EXAMPLE).classLevels).toEqual({ "hb-example:warden": 2 });
    entity = removeLevel(entity, "hb-example:warden", WITH_EXAMPLE);
    expect(buildCharacter(entity, WITH_EXAMPLE).classLevels).toEqual({ "hb-example:warden": 1 });

    entity = select(entity, ["weapons"], "hb-example:starsteel-blade", WITH_EXAMPLE);
    expect(buildCharacter(entity, WITH_EXAMPLE).weapons.map((w) => w.key)).toEqual(["hb-example:starsteel-blade"]);
    entity = deselect(entity, ["weapons"], "hb-example:starsteel-blade", WITH_EXAMPLE);
    expect(buildCharacter(entity, WITH_EXAMPLE).weapons).toEqual([]);

    // autofill is deterministic with seed + packs and completes a homebrew Warden + Starborn with 0 problems.
    const start: Entity2024 = {
      selections: [
        { key: "species", option: { key: "hb-example:starborn" } },
        { key: "class", options: [{ key: "hb-example:warden", selections: [{ key: "levels", options: [{ key: "level-1" }] }] }] },
      ],
    };
    const filled = autofill(start, { ...WITH_EXAMPLE, seed: 7 });
    expect(autofill(start, { ...WITH_EXAMPLE, seed: 7 })).toEqual(filled);
    const result = evaluate(filled, WITH_EXAMPLE);
    expect(result.problems).toEqual([]);
    expect(result.selections.filter((s) => s.remaining !== 0)).toEqual([]);
    expect(result.built.species).toBe("hb-example:starborn");
    expect(result.built.classes).toEqual(["hb-example:warden"]);
    expect(result.built.spellcasting[0].prepared.map((p) => p.spell)).toEqual(["hb-example:starlight-bolt"]);
  });

  it("refuses non-2024 packs, missing pack ids, reserved srd52 id, and duplicate pack ids", () => {
    const raw2014 = { ...testPackEnvelope("old"), rules: "2014" };
    const loaded2014 = loadContentPack(raw2014);
    expect(loaded2014.pack).toBeNull();
    expect(loaded2014.issues[0]).toMatchObject({ path: ["rules"], dropped: "pack" });

    const badRules = { ...EXAMPLE_PACK, rules: "2014" } as unknown as ContentPack;
    const noId = { ...EXAMPLE_PACK, pack: { ...EXAMPLE_PACK.pack, id: "" } } as ContentPack;
    const srdId = { ...EXAMPLE_PACK, pack: { ...EXAMPLE_PACK.pack, id: "srd52" } } as ContentPack;

    for (const call of [
      (packs: ContentPack[]) => contentFor({ rules: "2024", packs }),
      (packs: ContentPack[]) => listRecords("species", { rules: "2024", packs }),
      (packs: ContentPack[]) => getRecord("species", "srd52:dwarf", { rules: "2024", packs }),
      (packs: ContentPack[]) => evaluate({ selections: [] }, { rules: "2024", packs }),
      (packs: ContentPack[]) => select({ selections: [] }, ["species"], "srd52:dwarf", { rules: "2024", packs }),
      (packs: ContentPack[]) => autofill({ selections: [] }, { rules: "2024", packs, seed: 1 }),
    ]) {
      expect(() => call([badRules])).toThrow(/hb-example.*2014/);
      expect(() => call([noId])).toThrow(/pack\.id/);
      expect(() => call([srdId])).toThrow(/srd52/);
      expect(() => call([EXAMPLE_PACK, EXAMPLE_PACK])).toThrow(/Duplicate content pack id "hb-example"/);
    }
  });
});

describe("unknown hooks and missing packs", () => {
  it("loads the display layer of a homebrew record that calls an unknown hook without its effects", () => {
    const raw = {
      ...testPackEnvelope("hb-hook"),
      feats: [
        {
          key: "mystic-points",
          name: "Mystic Points",
          category: "origin",
          repeatable: false,
          traits: [{ key: "pool", name: "Point Pool", text: "You gain a pool of mystic points." }],
          effects: [{ hook: "spell-points", args: { per: "level" } }],
        },
      ],
    };
    const { pack, issues } = loadContentPack(raw, { packs: [SRD52] });
    expect(issues).toEqual([
      {
        path: ["feats", 0, "effects", 0, "hook"],
        message: 'The engine has no hook "spell-points", so the record loads without its effects',
        dropped: "effects",
      },
    ]);
    expect(pack?.feats[0].effects).toBeUndefined();
    expect(pack?.feats[0].traits).toHaveLength(1);
    if (!pack) throw new Error("Pack should still load");

    const entity = singleClass("srd52:fighter", 4, {
      atLevel: (n) => (n === 4 ? [{ key: "ability-score-improvement", option: { key: "hb-hook:mystic-points" } }] : []),
    });
    const { built, problems } = evaluate(entity, { rules: "2024", packs: [pack] });
    expect(problems).toEqual([]);
    expect(built.feats.map((f) => f.key)).toContain("hb-hook:mystic-points");
    expect(built.features.find((f) => f.key === "hb-hook:mystic-points/pool")?.name).toBe("Point Pool");
  });

  it("reports unknown-choice problems instead of throwing when a homebrew pack is missing", () => {
    // Evaluate the level 4 homebrew Fighter WITHOUT EXAMPLE_PACK.
    const { built, problems } = evaluate(homebrewFighter(4), { rules: "2024" });
    expect(problems.every((p) => p.kind === "unknown-choice")).toBe(true);
    const problemPaths = problems.map((p) => p.path.join("."));
    expect(problemPaths).toEqual(
      expect.arrayContaining([
        "species.hb-example:starborn",
        "background.hb-example:wayfarer",
        "class.srd52:fighter.levels.level-3.subclass.hb-example:runeguard",
        "class.srd52:fighter.levels.level-4.ability-score-improvement.hb-example:iron-resolve",
        "weapon-mastery.hb-example:starsteel-blade",
        "weapons.hb-example:starsteel-blade",
      ]),
    );
    // Remaining SRD values still build accurately: L4 Fighter, Con 14 (+2) -> HP 10+6+6+6+8 = 36, Chain Mail + Defense = 17.
    expect(built.classLevels).toEqual({ "srd52:fighter": 4 });
    expect(built.abilities).toEqual(STANDARD_SCORES);
    expect(built.maxHitPoints).toBe(36);
    expect(built.armorClass).toBe(17);
    expect(built.species).toBeNull();
    expect(built.background).toBeNull();

    // A character whose only class is homebrew also produces problems rather than throwing.
    const onlyHomebrew = evaluate(wardenCharacter(1), { rules: "2024" });
    expect(onlyHomebrew.problems.some((p) => p.kind === "unknown-choice" && p.path.includes("hb-example:warden"))).toBe(true);
    expect(onlyHomebrew.built.classes).toEqual([]);
    expect(onlyHomebrew.built.totalLevel).toBe(0);
  });
});
