// Direct unit tests for the magic-item hooks (ORC-258): `ability-score-minimum`,
// `ability-minimum-boost`, `magic-weapon`, `weapon-damage-bonus`,
// `unarmed-strike`, `speed`, and optional-skills `skill-bonus`.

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

  it("supports proficientWith on magic-weapon and rejects unknown proficientWith weapons", () => {
    const missingProf = loadItemPack([
      {
        key: "bad-prof",
        name: "Bad Prof",
        category: "weapon",
        rarity: "rare",
        attunement: false,
        effects: [{ hook: "magic-weapon", args: { weapon: "srd52:longsword", proficientWith: ["srd52:not-a-weapon"] } }],
      },
    ]);
    expect(missingProf.issues).toEqual([expect.objectContaining({ dropped: "effects", message: expect.stringContaining("no weapon") })]);

    const items = [
      {
        key: "moon-blade",
        name: "Moon Blade",
        category: "weapon",
        rarity: "rare",
        attunement: false,
        effects: [{ hook: "magic-weapon", args: { weapon: "srd52:longsword", proficientWith: ["srd52:shortsword"], addProperties: ["finesse"] } }],
      },
      {
        key: "shortsword-badge",
        name: "Shortsword Badge",
        category: "wondrous-item",
        rarity: "common",
        attunement: false,
        effects: [{ push: "weaponProficiencies", value: "shortsword" }],
      },
    ];
    const { built } = buildWithItem(items, {
      selections: [
        { key: "ability-scores", option: { key: "manual", value: { str: 10, dex: 14, con: 10, int: 10, wis: 10, cha: 10 } } },
        { key: "magic-items", options: [{ key: "hb-hooks:moon-blade" }, { key: "hb-hooks:shortsword-badge" }] },
      ],
    });
    // Dex +2 + PB +2 (from shortsword proficiency via proficientWith) = +4.
    expect(built.weaponAttacks.find((a) => a.weapon === "hb-hooks:moon-blade")?.attackBonus).toBe(4);
  });
});

describe("weapon-damage-bonus hook", () => {
  it("is registered, rejects missing weapons, and adds bonus to mundane and magic base weapons", () => {
    expect(HOOKS.has("weapon-damage-bonus")).toBe(true);
    const missing = loadItemPack([
      {
        key: "bad-bonus",
        name: "Bad Bonus",
        category: "wondrous-item",
        rarity: "uncommon",
        attunement: false,
        effects: [{ hook: "weapon-damage-bonus", args: { name: "Bad Bonus", weapons: ["srd52:not-a-weapon"], bonus: 2 } }],
      },
    ]);
    expect(missing.issues).toEqual([expect.objectContaining({ dropped: "effects", message: expect.stringContaining("no weapon") })]);

    const item = {
      key: "bow-gloves",
      name: "Bow Gloves",
      category: "wondrous-item",
      rarity: "uncommon",
      attunement: false,
      effects: [{ hook: "weapon-damage-bonus", args: { name: "Bow Gloves", weapons: ["srd52:longbow", "srd52:shortbow"], bonus: 2 } }],
    };
    const { built } = buildWithItem([item], {
      selections: [
        { key: "ability-scores", option: { key: "manual", value: { str: 10, dex: 14, con: 10, int: 10, wis: 10, cha: 10 } } },
        { key: "weapons", options: [{ key: "srd52:longbow" }, { key: "srd52:dagger" }] },
        {
          key: "magic-items",
          options: [{ key: "hb-hooks:bow-gloves" }, { key: "srd52:weapon-1", selections: [{ key: "weapon", option: { key: "srd52:shortbow" } }] }],
        },
      ],
    });
    // Dex +2 + 2 (Bow Gloves) = +4 on Longbow; Dex +2 + 1 (+1) + 2 (Bow Gloves) = +5 on +1 Shortbow; Dagger stays +2.
    expect(built.weaponAttacks.find((a) => a.weapon === "srd52:longbow")?.damage).toBe("1d8+4");
    expect(built.weaponAttacks.find((a) => a.weapon === "srd52:weapon-1")?.damage).toBe("1d6+5");
    expect(built.weaponAttacks.find((a) => a.weapon === "srd52:dagger")?.damage).toBe("1d4+2");
  });
});

describe("ability-minimum-boost hook", () => {
  it("is registered, boosts matching ability minimums up to max, and ignores unmatched sources", () => {
    expect(HOOKS.has("ability-minimum-boost")).toBe(true);
    const items = [
      {
        key: "floor-19",
        name: "Floor 19",
        category: "wondrous-item",
        rarity: "uncommon",
        attunement: false,
        effects: [{ hook: "ability-score-minimum", args: { ability: "str", minimum: 19 } }],
      },
      {
        key: "floor-29",
        name: "Floor 29",
        category: "wondrous-item",
        rarity: "legendary",
        attunement: false,
        effects: [{ hook: "ability-score-minimum", args: { ability: "str", minimum: 29 } }],
      },
      {
        key: "other-floor",
        name: "Other Floor",
        category: "wondrous-item",
        rarity: "uncommon",
        attunement: false,
        effects: [{ hook: "ability-score-minimum", args: { ability: "str", minimum: 19 } }],
      },
      {
        key: "boost-4",
        name: "Boost 4",
        category: "weapon",
        rarity: "legendary",
        attunement: false,
        effects: [{ hook: "ability-minimum-boost", args: { ability: "str", amount: 4, max: 30, sources: ["hb-hooks:floor-19", "hb-hooks:floor-29"] } }],
      },
    ];
    const scoreSel = { key: "ability-scores", option: { key: "manual", value: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 } } };

    // 19 + 4 = 23.
    expect(
      buildWithItem(items, { selections: [scoreSel, { key: "magic-items", options: [{ key: "hb-hooks:floor-19" }, { key: "hb-hooks:boost-4" }] }] }).built
        .abilities.str,
    ).toBe(23);
    // 29 + 4 capped at 30.
    expect(
      buildWithItem(items, { selections: [scoreSel, { key: "magic-items", options: [{ key: "hb-hooks:floor-29" }, { key: "hb-hooks:boost-4" }] }] }).built
        .abilities.str,
    ).toBe(30);
    // Unmatched source stays 19.
    expect(
      buildWithItem(items, { selections: [scoreSel, { key: "magic-items", options: [{ key: "hb-hooks:other-floor" }, { key: "hb-hooks:boost-4" }] }] }).built
        .abilities.str,
    ).toBe(19);
    // Boost alone without any minimum does not change Str 10.
    expect(buildWithItem(items, { selections: [scoreSel, { key: "magic-items", options: [{ key: "hb-hooks:boost-4" }] }] }).built.abilities.str).toBe(10);
  });
});

describe("unarmed-strike hook", () => {
  it("is registered, rejects missing damageType, and modifies Unarmed Strike with optional condition", () => {
    expect(HOOKS.has("unarmed-strike")).toBe(true);
    const badDamage = loadItemPack([
      {
        key: "bad-claws",
        name: "Bad Claws",
        category: "armor",
        rarity: "rare",
        attunement: false,
        effects: [{ hook: "unarmed-strike", args: { die: 8, damageType: "srd52:cosmic" } }],
      },
    ]);
    expect(badDamage.issues).toEqual([expect.objectContaining({ dropped: "effects", message: expect.stringContaining("no damage type") })]);

    const item = {
      key: "claw-mail",
      name: "Claw Mail",
      category: "armor",
      rarity: "rare",
      attunement: false,
      effects: [{ hook: "unarmed-strike", args: { die: 8, damageType: "srd52:slashing", attackBonus: 1, damageBonus: 1, when: { has: "wornArmor" } } }],
    };
    const scores = { key: "ability-scores", option: { key: "manual", value: { str: 12, dex: 16, con: 10, int: 10, wis: 10, cha: 10 } } };

    // Without worn armor, gated modifier does not emit Unarmed Strike.
    const unarmored = buildWithItem([item], { selections: [scores, { key: "magic-items", options: [{ key: "hb-hooks:claw-mail" }] }] }).built;
    expect(unarmored.weaponAttacks.find((a) => a.weapon === "unarmed-strike")).toBeUndefined();

    // With worn armor, uses Strength (+1, NOT Dex +3) + PB (+2) + 1 = +4; 1d8+2 Slashing.
    const armored = buildWithItem([item], {
      selections: [scores, { key: "armor", option: { key: "srd52:plate-armor" } }, { key: "magic-items", options: [{ key: "hb-hooks:claw-mail" }] }],
    }).built;
    expect(armored.weaponAttacks.find((a) => a.weapon === "unarmed-strike")).toMatchObject({
      attackBonus: 4,
      damage: "1d8+2",
      damageType: "srd52:slashing",
    });
  });
});

describe("speed hook", () => {
  it("is registered and rejects invalid combinations of kind, feet, and equalToWalk", () => {
    expect(HOOKS.has("speed")).toBe(true);
    for (const args of [
      { kind: "swim" }, // neither feet nor equalToWalk
      { kind: "swim", feet: 30, equalToWalk: true }, // both set
      { kind: "walk", equalToWalk: true }, // equalToWalk on walk
      { kind: "walk", feet: 30, minimum: true }, // unknown key rejected by strictObject
    ]) {
      const res = loadItemPack([
        { key: "bad-speed", name: "Bad Speed", category: "wondrous-item", rarity: "common", attunement: false, effects: [{ hook: "speed", args }] },
      ]);
      expect(res.issues).toEqual([expect.objectContaining({ dropped: "effects" })]);
    }
  });

  it("keeps the highest special speed and sets a walk speed floor", () => {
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
        effects: [{ hook: "speed", args: { kind: "walk", feet: 35 } }],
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

  it("drops only effects and preserves display layer on invalid hook when/bonus sheet values", () => {
    const res = loadItemPack([
      {
        key: "bad-unarmed-when",
        name: "Bad Unarmed When",
        category: "armor",
        rarity: "rare",
        attunement: false,
        description: "Display prose stays.",
        effects: [{ hook: "unarmed-strike", args: { die: 8, when: { has: "notASheetValue" } } }],
      },
      {
        key: "bad-weapon-bonus",
        name: "Bad Weapon Bonus",
        category: "wondrous-item",
        rarity: "uncommon",
        attunement: false,
        description: "Display prose stays too.",
        effects: [{ hook: "weapon-damage-bonus", args: { name: "Bad", weapons: ["srd52:longbow"], bonus: { read: "notASheetValue" } } }],
      },
    ]);
    expect(res.issues).toEqual([
      expect.objectContaining({ path: ["magicItems", 0, "effects", "args", "when", "has"], dropped: "effects" }),
      expect.objectContaining({ path: ["magicItems", 1, "effects", "args", "bonus", "read"], dropped: "effects" }),
    ]);
    expect(res.pack?.magicItems).toHaveLength(2);
    expect(res.pack?.magicItems[0]).toMatchObject({ key: "bad-unarmed-when", description: "Display prose stays." });
    expect(res.pack?.magicItems[0].effects).toBeUndefined();
    expect(res.pack?.magicItems[1]).toMatchObject({ key: "bad-weapon-bonus", description: "Display prose stays too." });
    expect(res.pack?.magicItems[1].effects).toBeUndefined();
  });
});
