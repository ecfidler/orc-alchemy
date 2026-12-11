// Multiclassing rules (ORC-234, SRD 5.2.1 p24 to p26): ability prerequisites,
// total level cap, first-class versus multiclass proficiencies, Hit Points and
// Hit Point Dice, shared spell slots beside Pact Magic, and non-stacking or
// combined class features.

import { describe, expect, it } from "vitest";
import { canChoose } from "../core/build.ts";
import type { StrictOption, StrictSelection } from "../core/entity.ts";
import type { AbilityScores } from "./built.ts";
import { MULTICLASS_MINIMUM, meetsPrimaryAbility, primaryAbilityLabel } from "./class-frame.ts";
import { type Entity2024, evaluate } from "./evaluate.ts";
import { multiclassCasterLevel } from "./spell-slots.ts";
import { template2024 } from "./template.ts";
import { levelOptions } from "./testing.ts";

const ref = (key: string) => `srd52:${key}`;
const pad = (slots: number[]) => [...slots, ...Array(9 - slots.length).fill(0)];

const ALL_14: AbilityScores = { str: 14, dex: 14, con: 14, int: 14, wis: 14, cha: 14 };
const ALL_10: AbilityScores = { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 };

interface ClassSpec {
  key: string;
  levels: number | StrictOption[];
  selections?: StrictSelection[];
}

function buildCharacter(classes: readonly ClassSpec[], scores: Partial<AbilityScores> = {}, extraSelections: StrictSelection[] = []): Entity2024 {
  return {
    selections: [
      { key: "ability-scores", option: { key: "manual", value: { ...ALL_14, ...scores } } },
      {
        key: "class",
        options: classes.map(({ key, levels, selections = [] }) => ({
          key: ref(key),
          selections: [{ key: "levels", options: typeof levels === "number" ? levelOptions(levels) : levels }, ...selections],
        })),
      },
      ...extraSelections,
    ],
  };
}

function eval2024(entity: Entity2024) {
  return evaluate(entity, { rules: "2024" });
}

function classOptionByKey(key: string) {
  const option = template2024.selections.find((s) => s.key === "class")?.options.find((o) => o.key === ref(key));
  if (!option) throw new Error(`Missing class option ${key}`);
  return option;
}

describe("multiclass ability prerequisites and total level cap", () => {
  it("evaluates primaryAbility requirements and formats readable labels", () => {
    expect(MULTICLASS_MINIMUM).toBe(13);
    expect(meetsPrimaryAbility(ALL_10, undefined)).toBe(true);
    expect(meetsPrimaryAbility({ ...ALL_10, str: 13 }, ["str"])).toBe(true);
    expect(meetsPrimaryAbility({ ...ALL_10, str: 12 }, ["str"])).toBe(false);
    expect(meetsPrimaryAbility({ ...ALL_10, str: 13, cha: 12 }, ["str", "cha"])).toBe(false);
    expect(meetsPrimaryAbility({ ...ALL_10, str: 13, cha: 13 }, ["str", "cha"])).toBe(true);
    expect(meetsPrimaryAbility({ ...ALL_10, dex: 13 }, { choose: 1, from: ["str", "dex"] })).toBe(true);
    expect(meetsPrimaryAbility({ ...ALL_10, str: 12, dex: 12 }, { choose: 1, from: ["str", "dex"] })).toBe(false);

    expect(primaryAbilityLabel(["int"])).toBe("Intelligence 13");
    expect(primaryAbilityLabel(["str", "cha"])).toBe("Strength 13 and Charisma 13");
    expect(primaryAbilityLabel({ choose: 1, from: ["str", "dex"] })).toBe("Strength 13 or Dexterity 13");
  });

  it("allows a single-class character below 13 in their primary ability", () => {
    const wizard = eval2024(buildCharacter([{ key: "wizard", levels: 1 }], { ...ALL_10, int: 10 }));
    const paladin = eval2024(buildCharacter([{ key: "paladin", levels: 1 }], { ...ALL_10, str: 10, cha: 10 }));
    expect(wizard.problems).toEqual([]);
    expect(paladin.problems).toEqual([]);
  });

  it("rejects a second class below 13 in its primary ability", () => {
    const fighter = eval2024(buildCharacter([{ key: "fighter", levels: 1 }], { ...ALL_10, str: 14, int: 12 }));
    expect(canChoose(classOptionByKey("wizard"), fighter.built)).toBe(false);

    const multi = eval2024(
      buildCharacter(
        [
          { key: "fighter", levels: 1 },
          { key: "wizard", levels: 1 },
        ],
        { ...ALL_10, str: 14, int: 12 },
      ),
    );
    expect(multi.problems).toEqual([{ kind: "prerequisite", path: ["class", ref("wizard")], reason: '"Wizard" needs: Intelligence 13' }]);
  });

  it("requires 13 in existing classes before adding a new class and flags only the failing class", () => {
    const weakFighter = eval2024(buildCharacter([{ key: "fighter", levels: 1 }], { ...ALL_10, str: 10, dex: 10, int: 16 }));
    expect(canChoose(classOptionByKey("wizard"), weakFighter.built)).toBe(false);

    const multi = eval2024(
      buildCharacter(
        [
          { key: "fighter", levels: 1 },
          { key: "wizard", levels: 1 },
        ],
        { ...ALL_10, str: 10, dex: 10, int: 16 },
      ),
    );
    // Only Fighter fails its own prerequisite; Wizard (Int 16) is not flagged again.
    expect(multi.problems).toEqual([{ kind: "prerequisite", path: ["class", ref("fighter")], reason: '"Fighter" needs: Strength 13 or Dexterity 13' }]);
  });

  it("handles choice primary ability (Fighter Str or Dex) and dual primary ability (Paladin Str and Cha)", () => {
    const dexOnly = eval2024(buildCharacter([{ key: "wizard", levels: 1 }], { ...ALL_10, int: 14, str: 8, dex: 13 }));
    expect(canChoose(classOptionByKey("fighter"), dexOnly.built)).toBe(true);
    const neither = eval2024(buildCharacter([{ key: "wizard", levels: 1 }], { ...ALL_10, int: 14, str: 12, dex: 12 }));
    expect(canChoose(classOptionByKey("fighter"), neither.built)).toBe(false);

    const strOnly = eval2024(buildCharacter([{ key: "fighter", levels: 1 }], { ...ALL_10, str: 14, cha: 12 }));
    expect(canChoose(classOptionByKey("paladin"), strOnly.built)).toBe(false);
    const both = eval2024(buildCharacter([{ key: "fighter", levels: 1 }], { ...ALL_10, str: 13, cha: 13 }));
    expect(canChoose(classOptionByKey("paladin"), both.built)).toBe(true);
  });

  it("caps total character level at 20 across all classes", () => {
    const level20 = eval2024(
      buildCharacter([
        { key: "fighter", levels: 10 },
        { key: "wizard", levels: 10 },
      ]),
    );
    expect(level20.built.totalLevel).toBe(20);
    expect(level20.problems).toEqual([]);
    const fighterLevel11 = classOptionByKey("fighter")
      .selections.find((s) => s.key === "levels")
      ?.options.find((o) => o.key === "level-11");
    expect(fighterLevel11 && canChoose(fighterLevel11, level20.built)).toBe(false);

    // A level-20 character also cannot add a new class, even when meeting its ability prerequisites.
    const fighter20 = eval2024(buildCharacter([{ key: "fighter", levels: 20 }], { ...ALL_14, str: 16, cha: 16 }));
    expect(fighter20.built.totalLevel).toBe(20);
    expect(fighter20.problems).toEqual([]);
    expect(canChoose(classOptionByKey("paladin"), fighter20.built)).toBe(false);

    const level21 = eval2024(
      buildCharacter([
        { key: "fighter", levels: 10 },
        { key: "wizard", levels: 11 },
      ]),
    );
    expect(level21.built.totalLevel).toBe(21);
    expect(level21.problems.length).toBeGreaterThan(0);
    expect(level21.problems.every((p) => p.reason.includes("Total character level 20 or less"))).toBe(true);
  });
});

describe("first-class versus multiclass proficiencies", () => {
  it("withholds saving throws, full proficiencies, and starting equipment from a second class", () => {
    const { built, selections } = eval2024(
      buildCharacter([
        { key: "wizard", levels: 1, selections: [{ key: "starting-equipment", option: { key: "b" } }] },
        { key: "fighter", levels: 1 },
      ]),
    );
    // Saves come from Wizard (first class) only, not Fighter.
    expect(built.savingThrowProficiencies).toEqual(["int", "wis"]);
    // Fighter multiclass grants martial weapons and light/medium/shield armor (no heavy armor).
    expect(built.weaponProficiencies).toEqual(["simple", "martial"]);
    expect(built.armorTraining).toEqual(["light", "medium", "shield"]);
    // Starting equipment and first-class skills are offered only on Wizard, not Fighter.
    const fighterPaths = selections.filter((s) => s.path[1] === ref("fighter")).map((s) => s.key);
    expect(fighterPaths).not.toContain("starting-equipment");
    expect(fighterPaths).not.toContain("skill-proficiencies");
    // Wizard option B gives 55 GP; Fighter gives no starting equipment.
    expect(built.gold).toBe(55);

    // Leaving a starting-equipment choice on the second class gives nothing and flags a problem.
    const stale = eval2024(
      buildCharacter([
        { key: "wizard", levels: 1, selections: [{ key: "starting-equipment", option: { key: "b" } }] },
        { key: "fighter", levels: 1, selections: [{ key: "starting-equipment", option: { key: "c" } }] },
      ]),
    );
    expect(stale.built.gold).toBe(55);
    expect(stale.problems.some((p) => p.path.join("/") === `class/${ref("fighter")}/starting-equipment/c`)).toBe(true);
  });

  it("offers multiclass skill and tool choices for Bard and Rogue, and none for Wizard", () => {
    const fighterBard = eval2024(
      buildCharacter([
        { key: "fighter", levels: 1 },
        {
          key: "bard",
          levels: 1,
          selections: [
            { key: "multiclass-skill-proficiencies", option: { key: "performance" } },
            { key: "multiclass-tool-proficiencies", option: { key: ref("lute") } },
          ],
        },
      ]),
    );
    expect(fighterBard.problems).toEqual([]);
    const bardSelections = fighterBard.selections.filter((s) => s.path[1] === ref("bard"));
    expect(bardSelections.find((s) => s.key === "multiclass-skill-proficiencies")).toMatchObject({ min: 1, max: 1 });
    expect(bardSelections.find((s) => s.key === "multiclass-tool-proficiencies")).toMatchObject({ min: 1, max: 1 });
    expect(bardSelections.find((s) => s.key === "skill-proficiencies")).toBeUndefined();
    expect(bardSelections.find((s) => s.key === "tool-proficiencies")).toBeUndefined();
    expect(fighterBard.built.skillProficiencies).toEqual(["performance"]);
    expect(fighterBard.built.toolProficiencies).toEqual([ref("lute")]);

    const fighterRogue = eval2024(
      buildCharacter([
        { key: "fighter", levels: 1 },
        { key: "rogue", levels: 1, selections: [{ key: "multiclass-skill-proficiencies", option: { key: "stealth" } }] },
      ]),
    );
    expect(fighterRogue.problems).toEqual([]);
    expect(fighterRogue.built.skillProficiencies).toEqual(["stealth"]);
    expect(fighterRogue.built.toolProficiencies).toEqual([ref("thieves-tools")]);

    const fighterWizard = eval2024(
      buildCharacter([
        { key: "fighter", levels: 1 },
        { key: "wizard", levels: 1 },
      ]),
    );
    const wizardKeys = fighterWizard.selections.filter((s) => s.path[1] === ref("wizard")).map((s) => s.key);
    expect(wizardKeys).not.toContain("skill-proficiencies");
    expect(wizardKeys).not.toContain("multiclass-skill-proficiencies");
    expect(wizardKeys).not.toContain("multiclass-tool-proficiencies");
  });

  it("deduplicates overlapping weaponProficiencies and armorTraining", () => {
    const paladinWarlock = eval2024(
      buildCharacter([
        { key: "paladin", levels: 1 },
        { key: "warlock", levels: 1 },
      ]),
    );
    expect(paladinWarlock.built.armorTraining).toEqual(["light", "medium", "heavy", "shield"]);

    const fighterPaladin = eval2024(
      buildCharacter([
        { key: "fighter", levels: 1 },
        { key: "paladin", levels: 1 },
      ]),
    );
    expect(fighterPaladin.built.weaponProficiencies).toEqual(["simple", "martial"]);
    expect(fighterPaladin.built.armorTraining).toEqual(["light", "medium", "heavy", "shield"]);
  });
});

describe("Hit Points and Hit Point Dice", () => {
  it("gives the full die only at level 1 of the first class, and fixed or rolled on subsequent classes", () => {
    // Con 10 (+0) isolates Hit Point Die rolls.
    const wizardThenFighter = eval2024(
      buildCharacter(
        [
          { key: "wizard", levels: 1 },
          { key: "fighter", levels: 1 },
        ],
        { ...ALL_14, con: 10 },
      ),
    );
    // Wizard L1 (full d6 = 6) + Fighter L1 multiclass (fixed d10 = 6) = 12.
    expect(wizardThenFighter.built.hitPointsPerLevel).toEqual([6, 6]);
    expect(wizardThenFighter.built.maxHitPoints).toBe(12);

    const fighterThenWizard = eval2024(
      buildCharacter(
        [
          { key: "fighter", levels: 1 },
          { key: "wizard", levels: 1 },
        ],
        { ...ALL_14, con: 10 },
      ),
    );
    // Fighter L1 (full d10 = 10) + Wizard L1 multiclass (fixed d6 = 4) = 14.
    expect(fighterThenWizard.built.hitPointsPerLevel).toEqual([10, 4]);
    expect(fighterThenWizard.built.maxHitPoints).toBe(14);

    // A rolled value on level 1 of a subsequent class overrides the fixed value.
    const rolledSecond = eval2024(
      buildCharacter(
        [
          { key: "wizard", levels: 1 },
          { key: "fighter", levels: [{ key: "level-1", value: 9 }] },
        ],
        { ...ALL_14, con: 10 },
      ),
    );
    expect(rolledSecond.built.hitPointsPerLevel).toEqual([6, 9]);
    expect(rolledSecond.built.maxHitPoints).toBe(15);
  });

  it("combines identical Hit Point Die sizes and separates different sizes", () => {
    const sameDie = eval2024(
      buildCharacter([
        { key: "fighter", levels: 2 },
        { key: "paladin", levels: 3 },
      ]),
    );
    expect(sameDie.built.hitPointDice).toEqual({ d10: 5 });

    const mixedDie = eval2024(
      buildCharacter([
        { key: "paladin", levels: 2 },
        { key: "sorcerer", levels: 3 },
      ]),
    );
    expect(mixedDie.built.hitPointDice).toEqual({ d10: 2, d6: 3 });
  });
});

describe("multiclass spell slots, Pact Magic, and per-class prepared caps", () => {
  it("computes multiclassCasterLevel with full casters, rounded-up half casters, and 0 for pact", () => {
    expect(multiclassCasterLevel([])).toBe(0);
    expect(multiclassCasterLevel([{ class: ref("warlock"), progression: "pact", level: 5 }])).toBe(0);
    expect(
      multiclassCasterLevel([
        { class: ref("paladin"), progression: "half", level: 3 },
        { class: ref("wizard"), progression: "full", level: 2 },
      ]),
    ).toBe(4);
    expect(
      multiclassCasterLevel([
        { class: ref("paladin"), progression: "half", level: 1 },
        { class: ref("sorcerer"), progression: "full", level: 1 },
      ]),
    ).toBe(2);
    expect(
      multiclassCasterLevel([
        { class: ref("paladin"), progression: "half", level: 1 },
        { class: ref("ranger"), progression: "half", level: 1 },
      ]),
    ).toBe(1);
    expect(
      multiclassCasterLevel([
        { class: ref("paladin"), progression: "half", level: 3 },
        { class: ref("ranger"), progression: "half", level: 2 },
      ]),
    ).toBe(3);
  });

  it("gives Paladin 3 + Wizard 2 level-2 shared slots while capping each class's prepared spells at level 1", () => {
    const wizardBook = ["alarm", "burning-hands", "detect-magic", "mage-armor", "magic-missile", "shield", "sleep", "feather-fall"].map(ref);
    const entity = buildCharacter([
      {
        key: "paladin",
        levels: 3,
        selections: [{ key: "prepared-spells", options: ["heroism", "searing-smite", "bless", "cure-wounds"].map((k) => ({ key: ref(k) })) }],
      },
      {
        key: "wizard",
        levels: 2,
        selections: [
          { key: "spellbook", options: wizardBook.map((key) => ({ key })) },
          { key: "prepared-spells", options: wizardBook.slice(0, 5).map((key) => ({ key })) },
        ],
      },
    ]);
    const { built, problems } = eval2024(entity);
    expect(problems).toEqual([]);
    expect(built.spellSlots).toEqual(pad([4, 3]));
    expect(built.pactSlots).toBeNull();
    expect(built.spellcasting[0]).toMatchObject({ class: ref("paladin"), level: 3, preparedCount: 4, maxSpellLevel: 1 });
    expect(built.spellcasting[1]).toMatchObject({ class: ref("wizard"), level: 2, preparedCount: 5, maxSpellLevel: 1 });

    // Preparing a level-2 spell fails for both Paladin and Wizard despite having 2nd-level shared slots.
    const illegalPaladin = eval2024(
      buildCharacter([
        { key: "paladin", levels: 3, selections: [{ key: "prepared-spells", options: [{ key: ref("lesser-restoration") }] }] },
        { key: "wizard", levels: 2 },
      ]),
    );
    expect(illegalPaladin.problems.map((p) => p.reason)).toEqual(['"Lesser Restoration" needs: A spell level for which the class has spell slots']);

    const illegalWizard = eval2024(
      buildCharacter([
        { key: "paladin", levels: 3 },
        {
          key: "wizard",
          levels: 2,
          selections: [
            { key: "spellbook", options: [{ key: ref("misty-step") }] },
            { key: "prepared-spells", options: [{ key: ref("misty-step") }] },
          ],
        },
      ]),
    );
    expect(illegalWizard.problems.map((p) => p.reason)).toEqual([
      '"Misty Step" needs: A spell level for which the class has spell slots',
      '"Misty Step" needs: A spell level for which the class has spell slots',
    ]);
  });

  it("keeps Pact Magic separate from shared Spellcasting slots and combines full/half combinations", () => {
    const warlockSorcerer = eval2024(
      buildCharacter([
        { key: "warlock", levels: 2 },
        { key: "sorcerer", levels: 3 },
      ]),
    );
    expect(warlockSorcerer.built.spellSlots).toEqual(pad([4, 2]));
    expect(warlockSorcerer.built.pactSlots).toEqual({ count: 2, level: 1 });

    const paladinSorcerer = eval2024(
      buildCharacter([
        { key: "paladin", levels: 1 },
        { key: "sorcerer", levels: 1 },
      ]),
    );
    expect(paladinSorcerer.built.spellSlots).toEqual(pad([3]));

    const paladinRanger1 = eval2024(
      buildCharacter([
        { key: "paladin", levels: 1 },
        { key: "ranger", levels: 1 },
      ]),
    );
    expect(paladinRanger1.built.spellSlots).toEqual(pad([2]));

    const paladinRanger5 = eval2024(
      buildCharacter([
        { key: "paladin", levels: 3 },
        { key: "ranger", levels: 2 },
      ]),
    );
    expect(paladinRanger5.built.spellSlots).toEqual(pad([4, 2]));

    const clericWizard = eval2024(
      buildCharacter([
        { key: "cleric", levels: 5 },
        { key: "wizard", levels: 5 },
      ]),
    );
    expect(clericWizard.built.spellSlots).toEqual(pad([4, 3, 3, 3, 2]));
  });
});

describe("non-stacking and combined multiclass features", () => {
  it("does not stack Extra Attack and keeps the highest attack count regardless of class order", () => {
    const barbPaladin = eval2024(
      buildCharacter([
        { key: "barbarian", levels: 5 },
        { key: "paladin", levels: 5 },
      ]),
    );
    expect(barbPaladin.built.attacksPerAction).toBe(2);

    const fighterFirst = eval2024(
      buildCharacter([
        { key: "fighter", levels: 11 },
        { key: "barbarian", levels: 5 },
      ]),
    );
    expect(fighterFirst.built.attacksPerAction).toBe(3);

    const barbarianFirst = eval2024(
      buildCharacter([
        { key: "barbarian", levels: 5 },
        { key: "fighter", levels: 11 },
      ]),
    );
    expect(barbarianFirst.built.attacksPerAction).toBe(3);
  });

  it("keeps both Unarmored Defense formulas without stacking and picks the highest applicable calculation", () => {
    // SRD 5.2.1 p25 & p177: choose one base AC calculation; Con and Wis do not stack.
    // Barbarian 1 / Monk 1 with Dex 14 (+2), Con 12 (+1), Wis 18 (+4): Monk's 10 + Dex 2 + Wis 4 = 16 wins over Barbarian's 13 (not 17).
    const barbThenMonk = eval2024(
      buildCharacter(
        [
          { key: "barbarian", levels: 1 },
          { key: "monk", levels: 1 },
        ],
        { str: 14, dex: 14, con: 12, wis: 18 },
      ),
    );
    expect(barbThenMonk.built.armorClassFormulas.map((f) => f.key)).toEqual(["srd52:barbarian/unarmored-defense", "srd52:monk/unarmored-defense"]);
    expect(barbThenMonk.built.features.filter((f) => f.key.endsWith("/unarmored-defense")).map((f) => f.key)).toEqual([
      "srd52:barbarian/unarmored-defense",
      "srd52:monk/unarmored-defense",
    ]);
    expect(barbThenMonk.built.armorClassFormula).toBe("srd52:monk/unarmored-defense");
    expect(barbThenMonk.built.armorClass).toBe(16);

    // Monk 1 / Barbarian 1 with Con 18 (+4) > Wis 14 (+2): Barbarian's 10 + Dex 2 + Con 4 = 16 wins over Monk's 14 regardless of class order.
    const monkThenBarb = eval2024(
      buildCharacter(
        [
          { key: "monk", levels: 1 },
          { key: "barbarian", levels: 1 },
        ],
        { str: 14, dex: 14, con: 18, wis: 14 },
      ),
    );
    expect(monkThenBarb.built.armorClassFormula).toBe("srd52:barbarian/unarmored-defense");
    expect(monkThenBarb.built.armorClass).toBe(16);

    // Monk 1 / Barbarian 1 with a Shield: Monk's formula forbids a Shield, so Barbarian's 10 + Dex 2 + Con 1 + Shield 2 = 15 applies even when Wis > Con.
    const monkBarbShield = eval2024(
      buildCharacter(
        [
          { key: "monk", levels: 1 },
          { key: "barbarian", levels: 1 },
        ],
        { str: 14, dex: 14, con: 12, wis: 18 },
        [{ key: "shield", option: { key: ref("shield") } }],
      ),
    );
    expect(monkBarbShield.built.armorClassFormula).toBe("srd52:barbarian/unarmored-defense");
    expect(monkBarbShield.built.armorClass).toBe(15);

    // Barbarian + Draconic Sorcerer 3: Draconic Resilience (10 + Dex 2 + Cha 4 = 16) also competes and wins when higher.
    const barbDraconic = eval2024(
      buildCharacter(
        [
          { key: "barbarian", levels: 1 },
          {
            key: "sorcerer",
            levels: levelOptions(3, (n) => (n === 3 ? [{ key: "subclass", option: { key: ref("draconic-sorcery") } }] : [])),
          },
        ],
        { str: 14, dex: 14, con: 12, cha: 18 },
      ),
    );
    expect(barbDraconic.built.armorClassFormulas.map((f) => f.key)).toEqual([
      "srd52:barbarian/unarmored-defense",
      "srd52:draconic-sorcery/draconic-resilience",
    ]);
    expect(barbDraconic.built.armorClassFormula).toBe("srd52:draconic-sorcery/draconic-resilience");
    expect(barbDraconic.built.armorClass).toBe(16);
  });

  it("keeps Cleric and Paladin Channel Divinity pools independent", () => {
    const clericPaladin = eval2024(
      buildCharacter([
        { key: "cleric", levels: 6 },
        { key: "paladin", levels: 3 },
      ]),
    );
    const clericCd = clericPaladin.built.features.find((f) => f.key === "srd52:cleric/channel-divinity");
    const paladinCd = clericPaladin.built.features.find((f) => f.key === "srd52:paladin/channel-divinity");
    // Cleric 6 has 3 uses (SRD 5.2.1 p36); Paladin 3 has 2 uses (p53).
    expect(clericCd?.uses?.amount).toBe(3);
    expect(paladinCd?.uses?.amount).toBe(2);
  });

  it("combines Weapon Mastery counts into one shared pool", () => {
    const fighterPaladin = eval2024(
      buildCharacter([
        { key: "fighter", levels: 1 },
        { key: "paladin", levels: 1 },
      ]),
    );
    const masteryPool = fighterPaladin.selections.find((s) => s.key === "weapon-mastery");
    // Fighter 1 (3) + Paladin 1 (2) = 5 combined weapon masteries.
    expect(masteryPool).toMatchObject({ min: 5, max: 5 });
  });

  it("allows two distinct Fighting Style feats across classes and flags a duplicate", () => {
    const withStyles = (fighterStyle: string, paladinStyle: string) =>
      eval2024(
        buildCharacter([
          {
            key: "fighter",
            levels: levelOptions(1, (n) => (n === 1 ? [{ key: "fighting-style", option: { key: ref(fighterStyle) } }] : [])),
          },
          {
            key: "paladin",
            levels: levelOptions(2, (n) =>
              n === 2
                ? [
                    {
                      key: "fighting-style",
                      option: { key: "fighting-style-feat", selections: [{ key: "fighting-style", option: { key: ref(paladinStyle) } }] },
                    },
                  ]
                : [],
            ),
          },
        ]),
      );

    const distinct = withStyles("defense", "great-weapon-fighting");
    expect(distinct.problems).toEqual([]);
    expect(distinct.built.feats.map((f) => f.key)).toEqual([ref("defense"), ref("great-weapon-fighting")]);

    const duplicate = withStyles("defense", "defense");
    expect(duplicate.problems.length).toBeGreaterThan(0);
    expect(duplicate.problems.every((p) => p.reason === '"Defense" needs: Not taken already')).toBe(true);
  });
});
