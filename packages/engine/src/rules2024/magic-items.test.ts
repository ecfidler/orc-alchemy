// Magic items and attunement in the 2024 engine (ORC-258, SRD 5.2.1 p102 to
// p103, p204 to p254): hand-checked acceptance character, attunement gating
// and 3-item limit, attunement prerequisites, and all five passive sheet-value
// categories (AC, attack and damage, saves and checks, ability scores, speeds).

import { describe, expect, it } from "vitest";
import { availableSelections } from "../core/build.ts";
import type { StrictOption } from "../core/entity.ts";
import { template2024 } from "./built-in.ts";
import { type Entity2024, evaluate, select } from "./evaluate.ts";
import { type Choices, fighterCharacter, levelOptions, twoAndOne, weaponAttackOf } from "./testing.ts";

function attuned(key: string, inner: StrictOption["selections"] = []): StrictOption {
  return { key, selections: [{ key: "attuned", option: { key: "yes", ...(inner.length ? { selections: inner } : {}) } }] };
}

function withMagicItems(entity: Entity2024, items: StrictOption[], extra: Entity2024["selections"] = []): Entity2024 {
  return {
    ...entity,
    selections: [...entity.selections, ...extra, ...(items.length ? [{ key: "magic-items", options: items }] : [])],
  };
}

function withShield(entity: Entity2024): Entity2024 {
  return { ...entity, selections: [...entity.selections, { key: "shield", option: { key: "srd52:shield" } }] };
}

function wizardEntity(level: number, items: StrictOption[] = [], extra: Entity2024["selections"] = []): Entity2024 {
  const base: Entity2024 = {
    values: { name: "Elara" },
    selections: [
      { key: "ability-scores", option: { key: "standard-array", value: { str: 8, dex: 14, con: 13, int: 15, wis: 12, cha: 10 } } },
      {
        key: "class",
        options: [
          {
            key: "srd52:wizard",
            selections: [
              { key: "skill-proficiencies", options: [{ key: "arcana" }, { key: "history" }] },
              { key: "starting-equipment", option: { key: "b" } },
              { key: "levels", options: levelOptions(level) },
            ],
          },
        ],
      },
      { key: "species", option: { key: "srd52:human", selections: [{ key: "size", option: { key: "medium" } }] } },
      {
        key: "background",
        option: {
          key: "srd52:sage",
          selections: [
            { key: "ability-scores", option: twoAndOne("int", "con") },
            { key: "starting-equipment", option: { key: "b" } },
          ],
        },
      },
      { key: "languages", options: [{ key: "srd52:elvish" }, { key: "srd52:draconic" }] },
    ],
  };
  return withMagicItems(base, items, extra);
}

function fighter5(choices: Partial<Choices> = {}, items: StrictOption[] = []): Entity2024 {
  return withMagicItems(
    fighterCharacter({
      level: 5,
      armor: "srd52:plate-armor",
      masteries: ["srd52:longsword", "srd52:greatsword", "srd52:longbow", "srd52:dagger"],
      weapons: ["srd52:dagger"],
      ...choices,
    }),
    items,
  );
}

describe("acceptance check 1: hand-checked Fighter 5 with +1 Longsword, +1 Plate Armor, and Cloak of Protection", () => {
  const items: StrictOption[] = [
    { key: "srd52:weapon-1", selections: [{ key: "weapon", option: { key: "srd52:longsword" } }] },
    { key: "srd52:armor-1" },
    attuned("srd52:cloak-of-protection"),
  ];

  it("computes every sheet value and contribution with zero problems", () => {
    const { built, contributions, problems } = evaluate(fighter5({}, items), { rules: "2024" });

    expect(problems).toEqual([]);
    expect(built.magicItems).toEqual(["srd52:weapon-1", "srd52:armor-1", "srd52:cloak-of-protection"]);
    expect(built.attunedItems).toEqual(["srd52:cloak-of-protection"]);
    expect(contributions.attunedItems?.map((c) => c.name)).toEqual(["Cloak of Protection"]);

    // AC: Plate Armor 18 (p92) + Defense 1 (p88) + Armor +1 (p210) + Cloak of Protection 1 (p216) = 21.
    expect(built.baseArmorClass).toBe(18);
    expect(built.armorClass).toBe(21);
    expect(contributions.armorClass?.map((c) => c.name)).toEqual(expect.arrayContaining(["Defense", "Armor +1", "Cloak of Protection"]));

    // Abilities: Str 18 (+4), Dex 13 (+1), Con 16 (+3), Int 8 (-1), Wis 12 (+1), Cha 10 (+0). PB +3 at level 5 (p23).
    // Saves: Str/Con proficient (+3) + Cloak of Protection (+1) to all six saves.
    expect(built.saveBonuses).toEqual({ str: 8, dex: 2, con: 7, int: 0, wis: 2, cha: 1 });
    expect(contributions.saveBonuses?.map((c) => c.name)).toContain("Cloak of Protection");

    // +1 Longsword: Str (+4) + PB (+3) + 1 = +8 attack; 1d8+5 / 1d10+5 Slashing; inherits Sap mastery from Longsword.
    expect(weaponAttackOf(built, "srd52:weapon-1")).toEqual({
      weapon: "srd52:weapon-1",
      name: "Weapon +1 (Longsword)",
      attackBonus: 8,
      damage: "1d8+5",
      versatileDamage: "1d10+5",
      damageType: "srd52:slashing",
      properties: ["versatile"],
      mastery: "sap",
      disadvantage: false,
    });

    // Mundane Dagger carried alongside +1 Longsword does NOT get the +1 bonus: Str (+4) + PB (+3) = +7, 1d4+4.
    expect(weaponAttackOf(built, "srd52:dagger")).toMatchObject({
      attackBonus: 7,
      damage: "1d4+4",
      mastery: "nick",
    });
  });

  it("applies no attunement bonuses when Cloak of Protection is carried but not attuned", () => {
    const unattunedItems: StrictOption[] = [
      { key: "srd52:weapon-1", selections: [{ key: "weapon", option: { key: "srd52:longsword" } }] },
      { key: "srd52:armor-1" },
      { key: "srd52:cloak-of-protection" },
    ];
    const { built, problems } = evaluate(fighter5({}, unattunedItems), { rules: "2024" });

    expect(problems).toEqual([]);
    expect(built.magicItems).toContain("srd52:cloak-of-protection");
    expect(built.attunedItems).toEqual([]);
    // Plate 18 + Defense 1 + Armor +1 = 20 (no Cloak +1).
    expect(built.armorClass).toBe(20);
    expect(built.saveBonuses).toEqual({ str: 7, dex: 1, con: 6, int: -1, wis: 1, cha: 0 });
  });
});

describe("acceptance check 2: attunement limit of 3 and attunement prerequisites", () => {
  const threeAttuned: StrictOption[] = [
    attuned("srd52:cloak-of-protection"),
    attuned("srd52:ring-of-protection"),
    attuned("srd52:stone-of-good-luck-luckstone"),
  ];

  it("allows 3 attuned items, flags a 4th attuned item, and enforces the limit in selections", () => {
    const withThree = evaluate(fighter5({}, threeAttuned), { rules: "2024" });
    expect(withThree.problems).toEqual([]);
    expect(withThree.built.attunedItems).toHaveLength(3);

    // Adding a 4th item unattuned is fine, and its Attuned option prereq reports canChoose: false.
    const fourthUnattuned = select(fighter5({}, threeAttuned), ["magic-items"], "srd52:scarab-of-protection", { rules: "2024" });
    const offered = evaluate(fourthUnattuned, { rules: "2024" });
    expect(offered.problems).toEqual([]);
    const attuneSel = availableSelections(fourthUnattuned, offered.built, template2024).find(
      (s) => s.path.join(".") === "magic-items.srd52:scarab-of-protection.attuned",
    );
    expect(attuneSel?.options[0]?.prereqs.every((p) => p.canChoose(offered.built))).toBe(false);

    // select() refuses attuning a 4th item, and evaluating a character with 4 attuned items flags the 4th item.
    expect(() => select(fourthUnattuned, ["magic-items", "srd52:scarab-of-protection", "attuned"], "yes", { rules: "2024" })).toThrow(
      /at most 3 attuned magic items/,
    );

    const overLimit = evaluate(fighter5({}, [...threeAttuned, attuned("srd52:scarab-of-protection")]), { rules: "2024" });
    expect(overLimit.problems).toEqual([
      expect.objectContaining({
        kind: "prerequisite",
        path: ["magic-items", "srd52:scarab-of-protection", "attuned", "yes"],
        reason: expect.stringContaining("at most 3 attuned magic items"),
      }),
    ]);
  });

  it("checks class, spellcaster, and Dwarf / Belt of Dwarvenkind attunement prerequisites", () => {
    // Non-spellcaster Fighter cannot attune Wand of the War Mage +1 or Holy Avenger.
    const badWand = evaluate(fighter5({}, [attuned("srd52:wand-of-the-war-mage-1")]), { rules: "2024" });
    expect(badWand.problems).toEqual([expect.objectContaining({ kind: "prerequisite", reason: expect.stringContaining("Spellcaster") })]);

    const badAvenger = evaluate(fighter5({}, [attuned("srd52:holy-avenger", [{ key: "weapon", option: { key: "srd52:longsword" } }])]), {
      rules: "2024",
    });
    expect(badAvenger.problems).toEqual([expect.objectContaining({ kind: "prerequisite", reason: expect.stringContaining("Paladin") })]);

    // Wizard satisfies Spellcaster and Sorcerer/Warlock/Wizard prerequisites.
    const goodWizard = evaluate(wizardEntity(5, [attuned("srd52:wand-of-the-war-mage-1"), attuned("srd52:robe-of-the-archmagi")]), { rules: "2024" });
    expect(goodWizard.problems).toEqual([]);

    // Dwarf Fighter satisfies Dwarven Thrower; Human Wizard fails without Belt of Dwarvenkind and passes with it.
    const dwarfThrower = evaluate(fighter5({}, [attuned("srd52:dwarven-thrower")]), { rules: "2024" });
    expect(dwarfThrower.problems).toEqual([]);

    const humanFail = evaluate(wizardEntity(5, [attuned("srd52:dwarven-thrower")]), { rules: "2024" });
    expect(humanFail.problems).toEqual([
      expect.objectContaining({ kind: "prerequisite", reason: expect.stringContaining("Dwarf or attuned to a Belt of Dwarvenkind") }),
    ]);

    const humanWithBelt = evaluate(wizardEntity(5, [attuned("srd52:belt-of-dwarvenkind"), attuned("srd52:dwarven-thrower")]), { rules: "2024" });
    expect(humanWithBelt.problems).toEqual([]);
  });
});

describe("Armor Class and armor-property magic items", () => {
  it("applies Armor +1/+2/+3 and Shield +1 only when wearing armor or a trained shield", () => {
    expect(evaluate(fighter5({ armor: "srd52:plate-armor" }, [{ key: "srd52:armor-2" }]), { rules: "2024" }).built.armorClass).toBe(21);
    expect(evaluate(fighter5({ armor: "srd52:plate-armor" }, [{ key: "srd52:armor-3" }]), { rules: "2024" }).built.armorClass).toBe(22);
    // Unarmored Fighter (Dex 13 -> +1): base 11; Armor +3 does not apply without worn armor.
    expect(evaluate(fighter5({ armor: null }, [{ key: "srd52:armor-3" }]), { rules: "2024" }).built.armorClass).toBe(11);

    // Shield +1 adds +1 on top of Shield +2 when shield-trained (Plate 18 + Defense 1 + Shield 2 + Shield +1 = 22).
    const withMagicShield = withShield(fighter5({ armor: "srd52:plate-armor" }, [{ key: "srd52:shield-1" }]));
    expect(evaluate(withMagicShield, { rules: "2024" }).built.armorClass).toBe(22);

    // Wizard without shield training does not gain Shield +1 bonus even if Shield is selected.
    const wizardShield = withShield(wizardEntity(1, [{ key: "srd52:shield-1" }]));
    expect(evaluate(wizardShield, { rules: "2024" }).built.armorClass).toBe(12);
  });

  it("applies Bracers of Defense only when unarmored and without a Shield", () => {
    // Unarmored Wizard (Dex 14 -> +2): 10 + 2 + 2 (Bracers) = 14.
    expect(evaluate(wizardEntity(1, [attuned("srd52:bracers-of-defense")]), { rules: "2024" }).built.armorClass).toBe(14);
    // With a Shield: Bracers turn off (10 + 2 = 12, wizard lacks shield training).
    expect(evaluate(withShield(wizardEntity(1, [attuned("srd52:bracers-of-defense")])), { rules: "2024" }).built.armorClass).toBe(12);
    // With worn armor on Fighter: Bracers turn off (Plate 18 + Defense 1 = 19).
    expect(evaluate(fighter5({ armor: "srd52:plate-armor" }, [attuned("srd52:bracers-of-defense")]), { rules: "2024" }).built.armorClass).toBe(19);
  });

  it("applies Robe of the Archmagi, Elven Chain training, and Mithral Armor stealth clearance", () => {
    // Robe of the Archmagi on unarmored Wizard (Dex +2, Int 17 -> +3, PB +3 at L5): AC 15+2=17, DC 8+3+3+2=16, attack 3+3+2=8.
    const archmage = evaluate(wizardEntity(5, [attuned("srd52:robe-of-the-archmagi")]), { rules: "2024" }).built;
    expect(archmage.baseArmorClass).toBe(17);
    expect(archmage.armorClass).toBe(17);
    expect(archmage.spellcasting[0]).toMatchObject({ saveDc: 16, attackBonus: 8 });

    // Elven Chain on a Wizard wearing Chain Shirt (13 + Dex 2 + 1 = 16): trained, spellcasting not blocked (SRD p220).
    const elvenChain = evaluate(wizardEntity(5, [{ key: "srd52:elven-chain" }], [{ key: "armor", option: { key: "srd52:chain-shirt" } }]), {
      rules: "2024",
    }).built;
    expect(elvenChain.armorWithoutTraining).toBe(false);
    expect(elvenChain.spellcastingBlocked).toBe(false);
    expect(elvenChain.armorClass).toBe(16);

    // Mithral Armor removes stealthDisadvantage and Heavy Armor Str penalty on Plate, but NOT on Hide Armor (SRD p231).
    const lowStrPlate = fighter5({
      scores: { str: 8, dex: 15, con: 14, int: 10, wis: 12, cha: 13 },
      backgroundAbilities: twoAndOne("dex", "con"),
      armor: "srd52:plate-armor",
    });
    const plainPlate = evaluate(lowStrPlate, { rules: "2024" }).built;
    expect(plainPlate.stealthDisadvantage).toBe(true);
    expect(plainPlate.speed).toBe(20);
    const mithralPlate = evaluate(withMagicItems(lowStrPlate, [{ key: "srd52:mithral-armor" }]), { rules: "2024" }).built;
    expect(mithralPlate.stealthDisadvantage).toBe(false);
    expect(mithralPlate.speed).toBe(30);
    const mithralHide = evaluate(fighter5({ armor: "srd52:hide-armor" }, [{ key: "srd52:mithral-armor" }]), { rules: "2024" }).built;
    expect(mithralHide.ignoreArmorStrengthPenalty).toBe(false);
  });

  it("gates Elven Chain, Glamoured Studded Leather, Armor of Invulnerability, Dragon Scale Mail, and Demon Armor on armor", () => {
    // Elven Chain +1 AC applies on Chain Shirt / Chain Mail, not Plate Armor (Plate 18 + Defense 1 = 19).
    expect(evaluate(fighter5({ armor: "srd52:plate-armor" }, [{ key: "srd52:elven-chain" }]), { rules: "2024" }).built.armorClass).toBe(19);
    // Glamoured Studded Leather +1 AC applies on Studded Leather (12 + Dex 1 + Defense 1 + 1 = 15), not Plate (19).
    expect(evaluate(fighter5({ armor: "srd52:studded-leather-armor" }, [{ key: "srd52:glamoured-studded-leather" }]), { rules: "2024" }).built.armorClass).toBe(
      15,
    );
    expect(evaluate(fighter5({ armor: "srd52:plate-armor" }, [{ key: "srd52:glamoured-studded-leather" }]), { rules: "2024" }).built.armorClass).toBe(19);
    // Armor of Invulnerability resistances apply on Plate Armor, not Chain Mail.
    const invulnChain = evaluate(fighter5({ armor: "srd52:chain-mail" }, [attuned("srd52:armor-of-invulnerability")]), { rules: "2024" }).built;
    expect(invulnChain.resistances).not.toContain("srd52:bludgeoning");

    // Dragon Scale Mail (Red -> Fire): +1 AC (Scale 14 + Dex 1 + Defense 1 + 1 = 17) and Fire resistance only on Scale Mail.
    const dragonScale = evaluate(
      fighter5({ armor: "srd52:scale-mail" }, [attuned("srd52:dragon-scale-mail", [{ key: "dragon-kind", option: { key: "red" } }])]),
      { rules: "2024" },
    ).built;
    expect(dragonScale.armorClass).toBe(17);
    expect(dragonScale.resistances).toContain("srd52:fire");
    const dragonPlate = evaluate(
      fighter5({ armor: "srd52:plate-armor" }, [attuned("srd52:dragon-scale-mail", [{ key: "dragon-kind", option: { key: "red" } }])]),
      { rules: "2024" },
    ).built;
    expect(dragonPlate.armorClass).toBe(19);
    expect(dragonPlate.resistances).not.toContain("srd52:fire");

    // Demon Armor: 1d8 Slashing +1/+1 Unarmed Strike when wearing armor (Str +4, PB +3 -> +8, 1d8+5), none when unarmored.
    const demonArmored = evaluate(fighter5({ armor: "srd52:plate-armor" }, [attuned("srd52:demon-armor")]), { rules: "2024" }).built;
    expect(weaponAttackOf(demonArmored, "unarmed-strike")).toMatchObject({ attackBonus: 8, damage: "1d8+5", damageType: "srd52:slashing" });
    const demonUnarmored = evaluate(fighter5({ armor: null }, [attuned("srd52:demon-armor")]), { rules: "2024" }).built;
    expect(weaponAttackOf(demonUnarmored, "unarmed-strike")).toBeUndefined();
  });
});

describe("attack and damage magic items", () => {
  it("builds Weapon +2/+3, Sun Blade, Dwarven Thrower, Energy Bow, and spell attack bonuses", () => {
    const { built } = evaluate(
      fighter5({ scores: { str: 10, dex: 15, con: 14, int: 8, wis: 12, cha: 13 }, backgroundAbilities: twoAndOne("dex", "con") }, [
        { key: "srd52:weapon-2", selections: [{ key: "weapon", option: { key: "srd52:longsword" } }] },
        attuned("srd52:sun-blade"),
        attuned("srd52:dwarven-thrower"),
        attuned("srd52:energy-bow", [{ key: "weapon", option: { key: "srd52:longbow" } }]),
      ]),
      { rules: "2024" },
    );

    // Str 11 (+0), Dex 17 (+3), PB +3.
    // Sun Blade: Finesse uses Dex (+3) + PB (+3) + 2 = +8; 1d8+5 / 1d10+5 Radiant; inherits Sap mastery.
    expect(weaponAttackOf(built, "srd52:sun-blade")).toMatchObject({
      name: "Sun Blade",
      attackBonus: 8,
      damage: "1d8+5",
      versatileDamage: "1d10+5",
      damageType: "srd52:radiant",
      mastery: "sap",
    });
    expect(weaponAttackOf(built, "srd52:sun-blade")?.properties).toContain("finesse");

    // Dwarven Thrower: Warhammer (Str +0) + PB (+3) + 3 = +6; 1d8+3 / 1d10+3 Bludgeoning; Thrown 20/60.
    expect(weaponAttackOf(built, "srd52:dwarven-thrower")).toMatchObject({
      name: "Dwarven Thrower",
      attackBonus: 6,
      damage: "1d8+3",
      range: [20, 60],
    });
    expect(weaponAttackOf(built, "srd52:dwarven-thrower")?.properties).toContain("thrown");

    // Energy Bow (Longbow): Dex (+3) + PB (+3) + 1 = +7; 1d8+4 Force.
    expect(weaponAttackOf(built, "srd52:energy-bow")).toMatchObject({
      attackBonus: 7,
      damage: "1d8+4",
      damageType: "srd52:force",
    });

    // Weapon +2 (Longsword): Str (+0) + PB (+3) + 2 = +5; 1d8+2.
    expect(weaponAttackOf(built, "srd52:weapon-2")).toMatchObject({ attackBonus: 5, damage: "1d8+2" });

    // Wand of the War Mage +1 on Wizard L5 (Int +3, PB +3): spell attack 3+3+1 = 7, DC stays 14.
    const wandWiz = evaluate(wizardEntity(5, [attuned("srd52:wand-of-the-war-mage-1")]), { rules: "2024" }).built;
    expect(wandWiz.spellcasting[0]).toMatchObject({ saveDc: 14, attackBonus: 7 });
  });

  it("applies Bracers of Archery, Quarterstaff of the Acrobat Thrown 30/120, and Sun Blade Shortsword proficiency", () => {
    // Bracers of Archery (+2 damage on mundane Longbow and +1 Shortbow; Fighter Dex +1, PB +3).
    const archer = evaluate(
      fighter5({ weapons: ["srd52:longbow", "srd52:dagger"] }, [
        attuned("srd52:bracers-of-archery"),
        { key: "srd52:weapon-1", selections: [{ key: "weapon", option: { key: "srd52:shortbow" } }] },
        attuned("srd52:quarterstaff-of-the-acrobat"),
      ]),
      { rules: "2024" },
    ).built;
    expect(weaponAttackOf(archer, "srd52:longbow")?.damage).toBe("1d8+3");
    expect(weaponAttackOf(archer, "srd52:weapon-1")?.damage).toBe("1d6+4");
    expect(weaponAttackOf(archer, "srd52:quarterstaff-of-the-acrobat")).toMatchObject({ range: [30, 120] });
    expect(weaponAttackOf(archer, "srd52:quarterstaff-of-the-acrobat")?.properties).toContain("thrown");

    // Rogue L1 (proficient in Shortswords, NOT Longswords; Dex 16 -> +3, PB +2): gets PB on Sun Blade -> 3 + 2 + 2 = +7.
    const rogue: Entity2024 = {
      values: { name: "Vex" },
      selections: [
        { key: "ability-scores", option: { key: "manual", value: { str: 10, dex: 16, con: 12, int: 10, wis: 10, cha: 10 } } },
        {
          key: "class",
          options: [
            {
              key: "srd52:rogue",
              selections: [
                { key: "skill-proficiencies", options: [{ key: "stealth" }, { key: "acrobatics" }, { key: "perception" }, { key: "sleight-of-hand" }] },
                { key: "starting-equipment", option: { key: "b" } },
                { key: "levels", options: [{ key: "level-1" }] },
              ],
            },
          ],
        },
        { key: "magic-items", options: [attuned("srd52:sun-blade")] },
      ],
    };
    expect(weaponAttackOf(evaluate(rogue, { rules: "2024" }).built, "srd52:sun-blade")).toMatchObject({ attackBonus: 7, damage: "1d8+5" });
  });
});

describe("saving throw and ability check magic items", () => {
  it("applies Ring of Protection, Staff of Power, Stone of Good Luck, and Gloves of Thievery", () => {
    // Wizard L5: Dex 14 (+2), Con 14 (+2), Int 17 (+3), Wis 12 (+1), Cha 10 (+0), Str 8 (-1), PB +3 (Int/Wis saves).
    const staffAndStone = evaluate(wizardEntity(5, [attuned("srd52:staff-of-power"), attuned("srd52:stone-of-good-luck-luckstone")]), {
      rules: "2024",
    }).built;

    // AC: 10 + Dex 2 + Staff of Power 2 = 14.
    expect(staffAndStone.armorClass).toBe(14);
    // Saves: +2 (Staff of Power) + +1 (Luckstone) = +3 to all six saves.
    expect(staffAndStone.saveBonuses).toEqual({ str: 2, dex: 5, con: 5, int: 9, wis: 7, cha: 3 });
    // Skills: +1 (Luckstone) to every skill, e.g. Arcana (Int +3 + PB 3 + 1 = 7) and Stealth (Dex +2 + 1 = 3).
    expect(staffAndStone.skillBonuses.arcana).toBe(7);
    expect(staffAndStone.skillBonuses.stealth).toBe(3);
    // Initiative: Dex +2 + Luckstone 1 = 3.
    expect(staffAndStone.initiative).toBe(3);
    // Staff of Power: +2 spell attack (Int 3 + PB 3 + 2 = 8) and +2/+2 Quarterstaff (Str -1 + PB 3 + 2 = 4).
    expect(staffAndStone.spellcasting[0]).toMatchObject({ saveDc: 14, attackBonus: 8 });
    expect(weaponAttackOf(staffAndStone, "srd52:staff-of-power")).toMatchObject({ attackBonus: 4, damage: "1d6+1" });

    // Gloves of Thievery (+5 Sleight of Hand, no attunement): Dex +2 + 5 = 7.
    const gloves = evaluate(wizardEntity(1, [{ key: "srd52:gloves-of-thievery" }]), { rules: "2024" }).built;
    expect(gloves.skillBonuses["sleight-of-hand"]).toBe(7);
    expect(gloves.skillBonuses.stealth).toBe(2);
  });
});

describe("ability score magic items", () => {
  it("applies Gauntlets of Ogre Power, Amulet of Health (updating HP), Headband of Intellect, and Belt of Giant Strength", () => {
    // Wizard L5: Str 8, Con 14 (+2 -> HP 6 + 4*4 + 5*2 = 32), Int 17.
    const baseWiz = evaluate(wizardEntity(5), { rules: "2024" }).built;
    expect(baseWiz.maxHitPoints).toBe(32);

    const boosted = evaluate(
      wizardEntity(5, [attuned("srd52:gauntlets-of-ogre-power"), attuned("srd52:amulet-of-health"), attuned("srd52:headband-of-intellect")]),
      { rules: "2024" },
    ).built;
    expect(boosted.abilities).toMatchObject({ str: 19, con: 19, int: 19 });
    // Con 19 (+4): HP 6 + 4*4 + 5*4 = 42.
    expect(boosted.maxHitPoints).toBe(42);

    // Gauntlets do NOT lower a natural Strength of 20 (Manual of Gainful Exercise raises Fighter Str 18 -> 20).
    const strongFighter = evaluate(fighter5({}, [{ key: "srd52:manual-of-gainful-exercise" }, attuned("srd52:gauntlets-of-ogre-power")]), {
      rules: "2024",
    }).built;
    expect(strongFighter.abilities.str).toBe(20);

    // Belt of Giant Strength (Hill -> 21, Storm -> 29).
    const hill = evaluate(wizardEntity(1, [attuned("srd52:belt-of-giant-strength", [{ key: "giant-type", option: { key: "hill" } }])]), {
      rules: "2024",
    }).built;
    expect(hill.abilities.str).toBe(21);
    const storm = evaluate(wizardEntity(1, [attuned("srd52:belt-of-giant-strength", [{ key: "giant-type", option: { key: "storm" } }])]), {
      rules: "2024",
    }).built;
    expect(storm.abilities.str).toBe(29);
  });

  it("applies Belt of Dwarvenkind, Manual cap 30, and Ioun Stone Mastery/Protection", () => {
    // Human Wizard with Belt of Dwarvenkind: Con 14 -> 16, Darkvision 60, Poison resistance, Dwarvish.
    const humanBelt = evaluate(wizardEntity(1, [attuned("srd52:belt-of-dwarvenkind")]), { rules: "2024" }).built;
    expect(humanBelt.abilities.con).toBe(16);
    expect(humanBelt.darkvision).toBe(60);
    expect(humanBelt.resistances).toContain("srd52:poison");
    expect(humanBelt.languages).toContain("srd52:dwarvish");

    // Dwarf Fighter (Darkvision 120, Poison resistance) keeps 120 and gets no duplicate Poison resistance.
    const dwarfBelt = evaluate(fighter5({}, [attuned("srd52:belt-of-dwarvenkind")]), { rules: "2024" }).built;
    expect(dwarfBelt.darkvision).toBe(120);
    expect(dwarfBelt.resistances.filter((r) => r === "srd52:poison")).toHaveLength(1);

    // Hammer of Thunderbolts: +4 Str with Gauntlets (19 -> 23), capped at 30 with Storm Belt (29 -> 30), none alone.
    const hammer = (extra: StrictOption[]) =>
      evaluate(wizardEntity(1, [...extra, attuned("srd52:hammer-of-thunderbolts", [{ key: "weapon", option: { key: "srd52:maul" } }])]), {
        rules: "2024",
      }).built.abilities.str;
    expect(hammer([attuned("srd52:gauntlets-of-ogre-power")])).toBe(23);
    expect(hammer([attuned("srd52:belt-of-giant-strength", [{ key: "giant-type", option: { key: "storm" } }])])).toBe(30);
    expect(hammer([])).toBe(8);

    // Ioun Stone (Mastery): +1 Proficiency Bonus (L5 PB 3 -> 4).
    const mastery = evaluate(wizardEntity(5, [attuned("srd52:ioun-stone", [{ key: "stone-type", option: { key: "mastery" } }])]), {
      rules: "2024",
    }).built;
    expect(mastery.proficiencyBonus).toBe(4);
    expect(mastery.spellcasting[0].saveDc).toBe(15);
  });
});

describe("movement speed, sense, resistance, and immunity magic items", () => {
  it("applies walking speed floor, swim speeds, and climb speeds equal to walk speed", () => {
    // Low-Str Fighter wearing Plate Armor (Str 15 req) takes -10 ft speed penalty -> 20 ft.
    const slowFighter = fighter5({
      scores: { str: 8, dex: 15, con: 14, int: 10, wis: 12, cha: 13 },
      backgroundAbilities: twoAndOne("dex", "con"),
      armor: "srd52:plate-armor",
    });
    expect(evaluate(slowFighter, { rules: "2024" }).built.speed).toBe(20);
    // Boots of Striding and Springing restores speed to at least 30 ft, and a Str 8 Wood Elf (35 ft) in Plate keeps 35 ft.
    expect(evaluate(withMagicItems(slowFighter, [attuned("srd52:boots-of-striding-and-springing")]), { rules: "2024" }).built.speed).toBe(30);
    const woodElfPlate: Entity2024 = {
      ...slowFighter,
      selections: slowFighter.selections.map((s) =>
        s.key === "species" ? { key: "species", option: { key: "srd52:elf", selections: [{ key: "elven-lineage", option: { key: "wood-elf" } }] } } : s,
      ),
    };
    expect(evaluate(woodElfPlate, { rules: "2024" }).built.speed).toBe(25);
    expect(evaluate(withMagicItems(woodElfPlate, [attuned("srd52:boots-of-striding-and-springing")]), { rules: "2024" }).built.speed).toBe(35);

    // Ring of Swimming (40), Cloak of the Manta Ray (60 -> keeps higher 60), Slippers of Spider Climbing (climb = walk 30).
    const swimmers = evaluate(
      wizardEntity(1, [{ key: "srd52:ring-of-swimming" }, attuned("srd52:cloak-of-the-manta-ray"), attuned("srd52:slippers-of-spider-climbing")]),
      { rules: "2024" },
    ).built;
    expect(swimmers.speeds).toEqual({ swim: 60, climb: 30 });

    // Gloves of Swimming and Climbing sets both climb and swim equal to walking speed.
    const gloves = evaluate(wizardEntity(1, [attuned("srd52:gloves-of-swimming-and-climbing")]), { rules: "2024" }).built;
    expect(gloves.speeds).toEqual({ climb: 30, swim: 30 });
  });

  it("applies Goggles of Night, Robe of Eyes, Armor of Invulnerability, and Periapt of Proof against Poison", () => {
    // Goggles of Night: 0 -> 60 on Human, 120 -> 180 on Dwarf.
    expect(evaluate(wizardEntity(1, [{ key: "srd52:goggles-of-night" }]), { rules: "2024" }).built.darkvision).toBe(60);
    expect(evaluate(fighter5({}, [{ key: "srd52:goggles-of-night" }]), { rules: "2024" }).built.darkvision).toBe(180);

    // Robe of Eyes: Darkvision 120.
    expect(evaluate(wizardEntity(1, [attuned("srd52:robe-of-eyes")]), { rules: "2024" }).built.darkvision).toBe(120);

    // Armor of Invulnerability + Periapt of Proof against Poison.
    const tough = evaluate(fighter5({}, [attuned("srd52:armor-of-invulnerability"), attuned("srd52:periapt-of-proof-against-poison")]), {
      rules: "2024",
    }).built;
    expect(tough.resistances).toEqual(expect.arrayContaining(["srd52:bludgeoning", "srd52:piercing", "srd52:slashing"]));
    expect(tough.conditionImmunities).toContain("srd52:poisoned");
  });
});
