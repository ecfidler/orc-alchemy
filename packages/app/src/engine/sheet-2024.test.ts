// The 2024 adapter (ORC-238) on the golden Fighter of the engine. The
// numbers come from the golden character, whose file has their arithmetic.

import { type Built2024, evaluate, select } from "@orc-alchemy/engine";
import { GOLDEN_CHARACTERS } from "@orc-alchemy/engine/golden/characters";
import { describe, expect, test } from "vitest";
import { editionOf, loadSheet } from "./edition.ts";
import { loadEngine2014 } from "./engine-2014.ts";
import type { Sheet } from "./sheet.ts";
import { toSheet2024 } from "./sheet-2024.ts";
import { recoveryTag } from "./sheet-features.ts";
import { strictCharacter } from "./test-characters.ts";

const fighter = GOLDEN_CHARACTERS.find((character) => character.name.startsWith("Fighter"))!;
const sheetAt = (level: number): Sheet => {
  const check = fighter.checks.find((c) => c.level === level);
  if (!check) throw new Error(`No check at level ${level}`);
  return toSheet2024(evaluate(check.entity, { rules: "2024" }).built);
};
const feature = (sheet: Sheet, name: string) => sheet.features.traits.find((f) => f.name === name);

describe("toSheet2024, the golden Fighter at level 20", () => {
  const sheet = sheetAt(20);

  test("names the class, the subclass, the species and the background from the records", () => {
    expect(sheet.name).toBe("Brunhild");
    expect(sheet.classes).toEqual([{ key: "srd52:fighter", name: "Fighter", level: 20, hitDie: 10, subclass: "Champion" }]);
    // A 2024 character has no play state: no die is spent.
    expect(sheet.hitDice).toEqual([{ die: 10, total: 20, left: 20 }]);
    expect(sheet.race).toBe("Dwarf");
    expect(sheet.background).toBe("Soldier");
    expect(sheet.totalLevel).toBe(20);
    // The style of the class is the same in both editions (ORC-646).
    expect(sheet.style).toEqual({ pattern: "stripes", color: "gray", icon: "helmet" });
  });

  test("has the numbers of the golden character", () => {
    expect(sheet.abilities.find((a) => a.ability === "str")).toEqual({ ability: "str", score: 21, modifier: 5, save: 11, saveProficient: true });
    expect(sheet.proficiencyBonus).toBe(6);
    expect(sheet.maxHitPoints).toBe(244);
    expect(sheet.armorClass).toBe(17);
    expect(sheet.armorClassOptions).toEqual([{ armor: { key: "srd52:chain-mail", name: "Chain Mail" }, shield: null, ac: 17, worn: true, shown: true }]);
    expect(sheet.passivePerception).toBe(18);
    expect(sheet.skills.find((s) => s.key === "athletics")).toMatchObject({ bonus: 11, proficient: true, expertise: false });
    expect(sheet.numberOfAttacks).toBe(4);
    expect(sheet.criticalHitMinimum).toBe(18);
    expect(sheet.speeds).toEqual([{ feet: 30, label: null }]);
    expect(sheet.darkvision).toBe(120);
    expect(sheet.resistances).toEqual(["Poison"]);
    expect(sheet.languages).toEqual(["Common", "Dwarvish", "Giant"]);
  });

  test("gives each attack its damage dice and its mastery property", () => {
    expect(sheet.weaponAttacks).toEqual([
      {
        key: "srd52:greatsword",
        name: "Greatsword",
        attackBonus: 11,
        damageModifier: 5,
        offHandDamageModifier: null,
        proficient: true,
        damage: { dice: "2d6+5", type: "Slashing" },
        mastery: "Graze",
      },
      {
        key: "srd52:longbow",
        name: "Longbow",
        attackBonus: 10,
        damageModifier: 2,
        offHandDamageModifier: null,
        proficient: true,
        damage: { dice: "1d8+2", type: "Piercing" },
        mastery: "Slow",
      },
    ]);
  });

  test("gives the uses of a feature with each rest that gives them back", () => {
    // Second Wind: 4 uses at level 10 and up; one back on a Short Rest, all on a Long Rest (p47, p48).
    const secondWind = feature(sheet, "Second Wind")?.uses;
    expect(secondWind).toEqual({
      amount: 4,
      recharge: null,
      units: null,
      name: "Second Wind",
      spent: 0,
      recover: [
        { rest: "Short rest", amount: 1 },
        { rest: "Long rest", amount: "all" },
      ],
    });
    expect(secondWind && recoveryTag(secondWind)).toBe("Short rest: +1, Long rest");
    // Action Surge: 2 uses at level 17; all back on a Short or Long Rest (p48).
    expect(recoveryTag(feature(sheet, "Action Surge")?.uses ?? { recharge: null })).toBe("Short rest, Long rest");
    // Indomitable: 3 uses at level 17; all back on a Long Rest (p48). One rule that gives back all is the plain recharge.
    expect(feature(sheet, "Indomitable")?.uses).toEqual({ amount: 3, recharge: "Long rest", units: null, name: "Indomitable", spent: 0 });
  });

  test("gives the category of the feat that gives a feature", () => {
    expect(feature(sheet, "Savage Attacker")?.category).toBe("Origin feat");
    expect(feature(sheet, "Archery")?.category).toBe("Fighting Style feat");
    expect(feature(sheet, "Punch and Grab")?.category).toBe("Grappler, General feat");
    expect(feature(sheet, "Second Wind")?.category).toBeUndefined();
    // The Ability Score Improvement feat, taken five times: its description, one feature each time.
    expect(sheet.features.traits.filter((f) => f.name === "Ability Score Improvement").map((f) => f.category)).toEqual([
      undefined,
      ...Array(5).fill("General feat"),
    ]);
  });

  test("lists the weapons, the armor and the gold", () => {
    expect(sheet.equipment.weapons.map((item) => item.name)).toEqual(["Greatsword", "Longbow"]);
    expect(sheet.equipment.armor).toEqual([{ key: "srd52:chain-mail", name: "Chain Mail", quantity: 1, equipped: true }]);
    // 155 GP from the Fighter and 50 GP from the Soldier (p47, p83).
    expect(sheet.equipment.treasure).toEqual([{ key: "gp", name: "Gp", quantity: 205, equipped: false }]);
    expect(sheet.spellcasting).toBeNull();
  });
});

describe("the edition of a character", () => {
  test("is 2014 without a rules tag, and the tag otherwise", () => {
    expect(editionOf({})).toBe("2014");
    expect(editionOf({ rules: "2014" })).toBe("2014");
    expect(editionOf({ rules: "2024" })).toBe("2024");
    expect(() => editionOf({ rules: "2030" })).toThrow("Unknown rules edition: 2030");
  });

  test("picks the 2024 engine for a 2024 character", async () => {
    const sheet = await loadSheet({ rules: "2024" }, { entity: fighter.checks[0].entity });
    expect(sheet.classes.map((c) => c.name)).toEqual(["Fighter"]);
    expect(sheet.maxHitPoints).toBe(13);
  });

  test("picks the 2014 engine without a tag", async () => {
    await loadEngine2014();
    const sheet = await loadSheet({}, strictCharacter("ranger-20-evasion"));
    expect(sheet.classes.map((c) => [c.name, c.level])).toEqual([["Ranger", 20]]);
    expect(sheet.features.traits.map((f) => f.id)).toContain("class/ranger/favored-enemy");
  });
});

describe("toSheet2024, the spell values (ORC-229)", () => {
  // The golden Fighter with the spell values of a level 5 Wizard and an Elf trait. Built2024 gives these values;
  // the engine tests have the rules that compute them.
  const fighterBuilt = evaluate(fighter.checks[0].entity, { rules: "2024" }).built;
  const marks = (spell: string, name: string, level: number, ritual = false, concentration = false) => ({
    spell: `srd52:${spell}`,
    name,
    level,
    ritual,
    concentration,
  });
  const built: Built2024 = {
    ...fighterBuilt,
    proficiencyBonus: 3,
    abilityModifiers: { ...fighterBuilt.abilityModifiers, int: 3, wis: 1 },
    spellcasting: [
      {
        class: "srd52:wizard",
        level: 5,
        ability: "int",
        progression: "full",
        saveDc: 14,
        attackBonus: 6,
        cantripCount: 4,
        preparedCount: 9,
        maxSpellLevel: 3,
        cantripChange: "long-rest-one",
        preparedChange: "long-rest-any",
        cantrips: [marks("fire-bolt", "Fire Bolt", 0)],
        prepared: [marks("fireball", "Fireball", 3), marks("detect-magic", "Detect Magic", 1, true, true)],
      },
    ],
    spellSlots: [4, 3, 2, 0, 0, 0, 0, 0, 0],
    pactSlots: { count: 2, level: 3 },
    // 8 + Wis 1 + PB 3.
    spells: [
      { ...marks("druidcraft", "Druidcraft", 0), source: "srd52:elf", ability: "wis", saveDc: 12, attackBonus: 4 },
      {
        ...marks("longstrider", "Longstrider", 1),
        source: "srd52:elf",
        ability: "wis",
        saveDc: 12,
        attackBonus: 4,
        uses: { amount: 1, recover: [{ on: "long-rest", amount: "all" }] },
      },
    ],
  };
  const spellcasting = toSheet2024(built).spellcasting;

  test("gives a caster for the class and for the trait, with the DC and the attack bonus", () => {
    expect(spellcasting?.casters).toEqual([
      { name: "Wizard", ability: "int", saveDc: 14, attackBonus: 6, prepares: true, canPrepare: 9 },
      { name: "Elf", ability: "wis", saveDc: 12, attackBonus: 4, prepares: false, canPrepare: null },
    ]);
  });

  test("gives the shared slots and the pact slots apart, with nothing spent", () => {
    expect(spellcasting?.slots).toEqual([
      { level: 1, count: 4, spent: 0 },
      { level: 2, count: 3, spent: 0 },
      { level: 3, count: 2, spent: 0 },
    ]);
    expect(spellcasting?.pact).toEqual({ slotLevel: 3, count: 2, spent: 0 });
  });

  test("lists the spells by level, the trait spells always prepared", () => {
    expect(spellcasting?.byLevel.map(({ level, spells }) => [level, spells.map((s) => s.key)])).toEqual([
      [0, ["srd52:druidcraft", "srd52:fire-bolt"]],
      [1, ["srd52:detect-magic", "srd52:longstrider"]],
      [3, ["srd52:fireball"]],
    ]);
    const level1 = spellcasting?.byLevel[1].spells;
    expect(level1?.[0]).toEqual({
      key: "srd52:detect-magic",
      name: "Detect Magic",
      source: "Wizard",
      ability: "int",
      prepareKind: "can-change",
      ways: [],
      prepared: true,
      castNote: null,
    });
    expect(level1?.[1]).toMatchObject({ source: "Elf", ability: "wis", prepareKind: "always", prepared: true, castNote: "1/Long rest" });
    expect(spellcasting?.byLevel[0].spells.map((s) => s.prepared)).toEqual([false, false]);
  });
});

describe("toSheet2024, the golden Monk at level 5 (ORC-251)", () => {
  const monk = GOLDEN_CHARACTERS.find((character) => character.name.startsWith("Monk"))!;
  const check = monk.checks.find((c) => c.level === 5)!;
  const sheet = toSheet2024(evaluate(check.entity, { rules: "2024" }).built);

  test("has proficiency with the Shortsword, which the class names by its key", () => {
    expect(sheet.weaponAttacks.find((a) => a.name === "Shortsword")).toMatchObject({
      proficient: true,
      attackBonus: 7,
      damage: { dice: "1d8+4", type: "Piercing" },
    });
  });

  test("shows the Unarmed Strike of Martial Arts", () => {
    expect(sheet.weaponAttacks.find((a) => a.name === "Unarmed Strike")).toMatchObject({
      proficient: true,
      attackBonus: 7,
      damage: { dice: "1d8+4", type: "Bludgeoning" },
    });
  });
});

describe("toSheet2024, the golden Druid at level 20 (ORC-253)", () => {
  const druid = GOLDEN_CHARACTERS.find((character) => character.name.startsWith("Druid"))!;
  const check = druid.checks.find((c) => c.level === 20)!;
  const sheet = toSheet2024(evaluate(check.entity, { rules: "2024" }).built);

  test("names the resistance and the condition immunity of Nature's Ward, and Druidic", () => {
    // Temperate land: Lightning; immune to the Poisoned condition (p46).
    expect(sheet.resistances).toEqual(["Lightning"]);
    expect(sheet.conditionImmunities).toEqual(["Poisoned"]);
    expect(sheet.languages).toContain("Druidic");
  });
});

describe("toSheet2024, the golden Wizard at level 20 (ORC-254)", () => {
  const wizard = GOLDEN_CHARACTERS.find((character) => character.name.startsWith("Wizard"))!;
  const check = wizard.checks.find((c) => c.level === 20)!;
  const sheet = toSheet2024(evaluate(check.entity, { rules: "2024" }).built);

  test("shows Spell Mastery as At will and Signature Spells as 1/Short rest, Long rest", () => {
    const spell = (level: number, key: string) => sheet.spellcasting?.byLevel.find((g) => g.level === level)?.spells.find((s) => s.key === key);
    expect(spell(1, "srd52:magic-missile")).toMatchObject({ prepareKind: "always", prepared: true, castNote: "At will" });
    expect(spell(2, "srd52:scorching-ray")).toMatchObject({ prepareKind: "always", prepared: true, castNote: "At will" });
    expect(spell(3, "srd52:fireball")).toMatchObject({ prepareKind: "always", prepared: true, castNote: "1/Short rest, Long rest" });
    expect(spell(3, "srd52:counterspell")).toMatchObject({ prepareKind: "always", prepared: true, castNote: "1/Short rest, Long rest" });
  });

  test("sets spellcasting.blocked only when wearing armor without training (ORC-438)", () => {
    expect(sheet.spellcasting?.blocked).toBeUndefined();

    const armored = toSheet2024(evaluate(select(check.entity, ["armor"], "srd52:chain-mail"), { rules: "2024" }).built);
    expect(armored.spellcasting?.blocked).toBe(true);
    expect(armored.spellcasting?.casters).toEqual(sheet.spellcasting?.casters);
    expect(armored.spellcasting?.slots).toEqual(sheet.spellcasting?.slots);
    expect(armored.spellcasting?.byLevel).toEqual(sheet.spellcasting?.byLevel);
  });
});

describe("toSheet2024, the id, the source and the level of each feature (ORC-466)", () => {
  // The 2024 preview characters: the golden characters with the built-in content only, at their highest checked level.
  const previews = GOLDEN_CHARACTERS.filter((character) => !character.packs?.length).map((character) => ({
    name: character.name,
    built: evaluate(character.checks[character.checks.length - 1]!.entity, { rules: "2024" }).built,
  }));

  test.each(previews.map((p) => [p.name, p] as const))("%s", (_, { built }) => {
    const sheet = toSheet2024(built);
    const features = [...sheet.features.traits, ...sheet.specialAttacks];
    expect(features.length).toBeGreaterThan(0);
    for (const f of features) {
      const key = "key" in f.source ? `${f.source.key}/` : "";
      expect(f.id.startsWith(`${f.source.kind}/${key}`), f.id).toBe(true);
      expect(f.type, f.name).toBe("none");
      expect([f.group, f.cost], f.name).toEqual([undefined, undefined]);
      // A class feature has its class level; a feature of another kind, and an Eldritch Invocation, have none.
      if (built.invocations.some((invocation) => invocation.name === f.name)) expect(f.level, f.name).toBeNull();
      else if (f.source.kind === "class") expect(f.level, f.name).toBeGreaterThan(0);
      else expect(f.level, f.name).toBeNull();
    }
    // Each class of the character gives a feature with its key; the species gives the kind Race.
    const classKeys = new Set(features.flatMap((f) => (f.source.kind === "class" ? [f.source.key] : [])));
    expect([...classKeys].sort()).toEqual(built.classes.map((c) => c.slice(c.indexOf(":") + 1)).sort());
    if (built.species) expect(features.some((f) => f.source.kind === "race")).toBe(true);
  });

  // Two features share an id only when the engine gives them the same key, as for each Ability Score Improvement feat.
  test.each(previews.map((p) => [p.name, p] as const))("%s: one id for each feature key", (_, { built }) => {
    const ids = new Set(toSheet2024(built).features.traits.map((f) => f.id));
    expect(ids.size).toBe(new Set(built.features.map((f) => f.key)).size);
  });

  test("the id comes from the feature key, not from the name", () => {
    const barbarian = GOLDEN_CHARACTERS.find((character) => character.name.startsWith("Barbarian"))!;
    const built = evaluate(barbarian.checks[barbarian.checks.length - 1]!.entity, { rules: "2024" }).built;
    const ids = toSheet2024(built)
      .features.traits.filter((f) => f.name === "Improved Brutal Strike")
      .map((f) => f.id);
    expect(ids.sort()).toEqual(["class/barbarian/improved-brutal-strike-13", "class/barbarian/improved-brutal-strike-17"]);
  });

  test.each(["Warlock", "Paladin and Warlock"])("%s: an Eldritch Invocation has the kind Class and the key warlock", (prefix) => {
    const warlock = GOLDEN_CHARACTERS.find((character) => character.name.startsWith(`${prefix} (`))!;
    const built = evaluate(warlock.checks[warlock.checks.length - 1]!.entity, { rules: "2024" }).built;
    const sheet = toSheet2024(built);
    expect(built.invocations.length).toBeGreaterThan(0);
    for (const invocation of built.invocations) {
      const f = sheet.features.traits.find((t) => t.name === invocation.name);
      expect(f?.source, invocation.name).toEqual({ kind: "class", key: "warlock" });
      expect(f?.id, invocation.name).toMatch(/^class\/warlock\//);
    }
    expect(sheet.features.traits.find((f) => f.name === "Agonizing Blast")?.id).toBe("class/warlock/agonizing-blast");
  });

  test("a subclass feature has the class key and the subclass key; a feat has its feat key", () => {
    const sheet = sheetAt(20);
    const subclassFeature = sheet.features.traits.find((f) => f.source.kind === "class" && f.source.subclass);
    expect(subclassFeature?.source).toMatchObject({ kind: "class", key: "fighter" });
    const feat = sheet.features.traits.find((f) => f.source.kind === "feat");
    expect(feat?.id).toMatch(/^feat\/[a-z-]+\//);
  });
});

describe("toSheet2024, magic items and special speeds (ORC-258)", () => {
  const baseCheck = fighter.checks.find((c) => c.level === 5)!;
  const entity = {
    ...baseCheck.entity,
    selections: [
      ...baseCheck.entity.selections,
      {
        key: "magic-items",
        options: [
          { key: "srd52:cloak-of-protection", selections: [{ key: "attuned", option: { key: "yes" } }] },
          { key: "srd52:ring-of-protection" },
          // Selected Swim before Climb to verify canonical SPEED_KINDS ordering.
          { key: "srd52:ring-of-swimming" },
          { key: "srd52:slippers-of-spider-climbing", selections: [{ key: "attuned", option: { key: "yes" } }] },
          { key: "srd52:weapon-1", selections: [{ key: "weapon", option: { key: "srd52:greatsword" } }] },
        ],
      },
    ],
  };
  const sheet = toSheet2024(evaluate(entity, { rules: "2024" }).built);

  test("lists magic items with attunement state, deduplicates magic weapons, and orders special speeds canonically", () => {
    expect(sheet.equipment.magicItems).toEqual([
      { key: "srd52:cloak-of-protection", name: "Cloak of Protection", quantity: 1, equipped: true },
      { key: "srd52:ring-of-protection", name: "Ring of Protection", quantity: 1, equipped: false },
      { key: "srd52:ring-of-swimming", name: "Ring of Swimming", quantity: 1, equipped: false },
      { key: "srd52:slippers-of-spider-climbing", name: "Slippers of Spider Climbing", quantity: 1, equipped: true },
      { key: "srd52:weapon-1", name: "Weapon +1 (Greatsword)", quantity: 1, equipped: false },
    ]);
    // Magic weapons appear only in magicItems; mundane weapons remain in equipment.weapons.
    expect(sheet.equipment.weapons.map((w) => w.key)).not.toContain("srd52:weapon-1");
    expect(sheet.equipment.weapons.map((w) => w.name)).toEqual(["Greatsword", "Longbow"]);
    expect(sheet.speeds).toEqual([
      { feet: 30, label: null },
      { feet: 30, label: "Climb" },
      { feet: 40, label: "Swim" },
    ]);
    expect(sheet.weaponAttacks.find((a) => a.key === "srd52:weapon-1")).toMatchObject({
      name: "Weapon +1 (Greatsword)",
      proficient: true,
      mastery: "Graze",
    });
  });
});
