// Direct unit tests for the magic-item hooks (ORC-258): `ability-score-minimum`,
// `magic-weapon`, `speed`, and optional-skills `skill-bonus`.

import { describe, expect, it } from "vitest";
import { buildWithContributions } from "../../core/build.ts";
import { SRD52 } from "../built-in.ts";
import type { Entity2024 } from "../evaluate.ts";
import { loadContentPack } from "../packs.ts";
import { createTemplate } from "../template.ts";
import { testPackEnvelope } from "../testing.ts";
import { HOOKS } from "./index.ts";

function loadItemPack(magicItems: unknown[]) {
  return loadContentPack({ ...testPackEnvelope("hb-hooks"), magicItems }, { packs: [SRD52] });
}

function buildWithItem(magicItems: unknown[], entity: Entity2024) {
  const loaded = loadItemPack(magicItems);
  expect(loaded.issues).toEqual([]);
  if (!loaded.pack) throw new Error("test magic item pack did not load");
  const template = createTemplate({ packs: [SRD52, loaded.pack] });
  return buildWithContributions(entity, template);
}

describe("ability-score-minimum hook", () => {
  it("is registered and rejects invalid arguments", () => {
    expect(HOOKS.has("ability-score-minimum")).toBe(true);
    const badRange = loadItemPack([
      {
        key: "bad-min",
        name: "Bad Min",
        category: "wondrous-item",
        rarity: "rare",
        attunement: false,
        effects: [{ hook: "ability-score-minimum", args: { ability: "str", minimum: 31 } }],
      },
    ]);
    expect(badRange.issues).toEqual([expect.objectContaining({ dropped: "effects" })]);
  });

  it("raises a lower score to the minimum and leaves a higher score unchanged", () => {
    const item = {
      key: "ogre-band",
      name: "Ogre Band",
      category: "wondrous-item",
      rarity: "uncommon",
      attunement: false,
      effects: [{ hook: "ability-score-minimum", args: { ability: "str", minimum: 19 } }],
    };

    const low = buildWithItem([item], {
      selections: [
        { key: "ability-scores", option: { key: "manual", value: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 } } },
        { key: "magic-items", options: [{ key: "hb-hooks:ogre-band" }] },
      ],
    });
    expect(low.built.abilities.str).toBe(19);
    expect(low.built.abilityModifiers.str).toBe(4);

    const high = buildWithItem([item], {
      selections: [
        { key: "ability-scores", option: { key: "manual", value: { str: 20, dex: 10, con: 10, int: 10, wis: 10, cha: 10 } } },
        { key: "magic-items", options: [{ key: "hb-hooks:ogre-band" }] },
      ],
    });
    expect(high.built.abilities.str).toBe(20);
  });
});

describe("magic-weapon hook", () => {
  it("is registered and rejects conflicting weapon/weapons, missing weapon, or missing damageType", () => {
    expect(HOOKS.has("magic-weapon")).toBe(true);

    const both = loadItemPack([
      {
        key: "both",
        name: "Both",
        category: "weapon",
        rarity: "rare",
        attunement: false,
        effects: [{ hook: "magic-weapon", args: { weapon: "srd52:longsword", weapons: ["srd52:dagger"] } }],
      },
    ]);
    expect(both.issues).toEqual([expect.objectContaining({ dropped: "effects" })]);

    const missingWeapon = loadItemPack([
      {
        key: "missing-weapon",
        name: "Missing Weapon",
        category: "weapon",
        rarity: "rare",
        attunement: false,
        effects: [{ hook: "magic-weapon", args: { weapon: "srd52:not-a-weapon" } }],
      },
    ]);
    expect(missingWeapon.issues).toEqual([expect.objectContaining({ dropped: "effects", message: expect.stringContaining("no weapon") })]);

    const missingDamage = loadItemPack([
      {
        key: "missing-damage",
        name: "Missing Damage",
        category: "weapon",
        rarity: "rare",
        attunement: false,
        effects: [{ hook: "magic-weapon", args: { weapon: "srd52:longsword", damageType: "srd52:cosmic" } }],
      },
    ]);
    expect(missingDamage.issues).toEqual([expect.objectContaining({ dropped: "effects", message: expect.stringContaining("no damage type") })]);
  });

  it("supports fixed weapon overrides and restricted weapon choices", () => {
    const items = [
      {
        key: "frost-blade",
        name: "Frost Blade",
        category: "weapon",
        rarity: "rare",
        attunement: false,
        effects: [
          {
            hook: "magic-weapon",
            args: { weapon: "srd52:longsword", attackBonus: 2, damageBonus: 2, damageType: "srd52:cold", addProperties: ["finesse"], range: [20, 60] },
          },
        ],
      },
      {
        key: "duelist-edge",
        name: "Duelist Edge",
        category: "weapon",
        rarity: "uncommon",
        attunement: false,
        effects: [{ hook: "magic-weapon", args: { weapons: ["srd52:rapier", "srd52:scimitar"], attackBonus: 1, damageBonus: 1 } }],
      },
    ];

    const { built } = buildWithItem(items, {
      selections: [
        { key: "ability-scores", option: { key: "manual", value: { str: 10, dex: 16, con: 10, int: 10, wis: 10, cha: 10 } } },
        {
          key: "magic-items",
          options: [{ key: "hb-hooks:frost-blade" }, { key: "hb-hooks:duelist-edge", selections: [{ key: "weapon", option: { key: "srd52:rapier" } }] }],
        },
      ],
    });

    // Dex +3, no proficiency: Frost Blade attack = 3 + 2 = 5, damage 1d8+5 Cold, properties include finesse, range [20, 60].
    expect(built.weaponAttacks.find((a) => a.weapon === "hb-hooks:frost-blade")).toMatchObject({
      name: "Frost Blade",
      attackBonus: 5,
      damage: "1d8+5",
      damageType: "srd52:cold",
      range: [20, 60],
    });
    expect(built.weaponAttacks.find((a) => a.weapon === "hb-hooks:frost-blade")?.properties).toContain("finesse");

    // Duelist Edge (Rapier): Dex +3 + 1 = 4, damage 1d8+4.
    expect(built.weaponAttacks.find((a) => a.weapon === "hb-hooks:duelist-edge")).toMatchObject({
      name: "Duelist Edge (Rapier)",
      attackBonus: 4,
      damage: "1d8+4",
    });
  });
});

describe("speed hook", () => {
  it("is registered and rejects invalid combinations of kind, feet, equalToWalk, and minimum", () => {
    expect(HOOKS.has("speed")).toBe(true);
    for (const args of [
      { kind: "swim" }, // neither feet nor equalToWalk
      { kind: "swim", feet: 30, equalToWalk: true }, // both set
      { kind: "walk", equalToWalk: true }, // equalToWalk on walk
      { kind: "swim", feet: 30, minimum: true }, // minimum on non-walk
    ]) {
      const res = loadItemPack([
        { key: "bad-speed", name: "Bad Speed", category: "wondrous-item", rarity: "common", attunement: false, effects: [{ hook: "speed", args }] },
      ]);
      expect(res.issues).toEqual([expect.objectContaining({ dropped: "effects" })]);
    }
  });

  it("keeps the highest special speed and respects walk minimum vs explicit set", () => {
    const items = [
      {
        key: "swim-30",
        name: "Swim 30",
        category: "ring",
        rarity: "uncommon",
        attunement: false,
        effects: [{ hook: "speed", args: { kind: "swim", feet: 30 } }],
      },
      {
        key: "swim-50",
        name: "Swim 50",
        category: "ring",
        rarity: "rare",
        attunement: false,
        effects: [{ hook: "speed", args: { kind: "swim", feet: 50 } }],
      },
      {
        key: "climb-walk",
        name: "Climb Walk",
        category: "wondrous-item",
        rarity: "uncommon",
        attunement: false,
        effects: [{ hook: "speed", args: { kind: "climb", equalToWalk: true } }],
      },
      {
        key: "walk-floor",
        name: "Walk Floor",
        category: "wondrous-item",
        rarity: "uncommon",
        attunement: false,
        effects: [{ hook: "speed", args: { kind: "walk", feet: 35, minimum: true } }],
      },
    ];

    const { built } = buildWithItem(items, {
      selections: [
        {
          key: "magic-items",
          options: [{ key: "hb-hooks:swim-50" }, { key: "hb-hooks:swim-30" }, { key: "hb-hooks:climb-walk" }, { key: "hb-hooks:walk-floor" }],
        },
      ],
    });
    expect(built.speed).toBe(35);
    expect(built.speeds).toEqual({ swim: 50, climb: 35 });
  });
});

describe("skill-bonus hook with optional skills", () => {
  it("applies to all 18 skills when skills is omitted, and to selected skills only when specified", () => {
    const items = [
      {
        key: "all-skills",
        name: "All Skills",
        category: "wondrous-item",
        rarity: "uncommon",
        attunement: false,
        effects: [{ hook: "skill-bonus", args: { name: "All Skills", bonus: 2 } }],
      },
      {
        key: "stealth-only",
        name: "Stealth Only",
        category: "wondrous-item",
        rarity: "uncommon",
        attunement: false,
        effects: [{ hook: "skill-bonus", args: { name: "Stealth Only", skills: ["stealth"], bonus: 3 } }],
      },
    ];

    const { built } = buildWithItem(items, {
      selections: [
        { key: "ability-scores", option: { key: "manual", value: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 } } },
        { key: "magic-items", options: [{ key: "hb-hooks:all-skills" }, { key: "hb-hooks:stealth-only" }] },
      ],
    });
    expect(Object.values(built.skillBonuses)).toHaveLength(18);
    expect(built.skillBonuses.arcana).toBe(2);
    expect(built.skillBonuses.perception).toBe(2);
    expect(built.skillBonuses.stealth).toBe(5);
  });
});
