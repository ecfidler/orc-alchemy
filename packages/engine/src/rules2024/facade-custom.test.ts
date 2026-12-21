// Facade integration tests for character-scoped custom content, layered pack
// precedence in evaluate(), and ContentPack-aware pruneCharacterCustom.

import { describe, expect, it } from "vitest";
import type { StrictSelection } from "../core/entity.ts";
import { KEYED_BY_NAME_TYPES, layerOf, pruneCharacterCustom } from "./content.ts";
import { contentFor, type Entity2024, evaluate, getRecord, listRecords } from "./evaluate.ts";
import { levelOptions, makePack } from "./testing.ts";

const ref = (key: string) => `srd52:${key}`;

describe("character-scoped custom content layer and precedence", () => {
  it("exports KEYED_BY_NAME_TYPES for all 5 name-keyed record types", () => {
    expect([...KEYED_BY_NAME_TYPES]).toEqual(["backgrounds", "subraces", "subclasses", "invocations", "boons"]);
  });

  it("resolves characterCustom > later user pack > earlier user pack > built-in SRD in lookups and evaluate()", () => {
    const packA = makePack("pack-a", {
      species: [{ key: "dwarf", name: "Pack A Dwarf", creatureType: "humanoid", size: "medium", speed: 35 }],
      skills: [{ key: "athletics", name: "Pack A Athletics", ability: "str" }],
      damageTypes: [{ key: "aether", name: "Aether A" }],
    });
    const packB = makePack("pack-b", {
      species: [{ key: "dwarf", name: "Pack B Dwarf", creatureType: "humanoid", size: "medium", speed: 40 }],
      skills: [{ key: "athletics", name: "Pack B Athletics", ability: "str" }],
      damageTypes: [{ key: "aether", name: "Aether B" }],
    });
    const weaponPack = makePack(
      "weapon-pack",
      {
        equipment: [
          {
            key: "aether-blade",
            name: "Aether Blade",
            category: "weapon",
            weapon: { category: "martial", ranged: false, damage: { count: 1, die: 8, type: "aether" }, properties: [], mastery: "vex" },
          },
        ],
      },
      [packA],
    );
    const customPack = makePack("character-custom", {
      species: [{ key: "dwarf", name: "Custom Dwarf", creatureType: "humanoid", size: "medium", speed: 45 }],
      skills: [{ key: "athletics", name: "Custom Athletics", ability: "str" }],
      damageTypes: [{ key: "aether", name: "Aether Custom" }],
    });

    // Two enabled user packs: later enabled pack wins by bare key while explicit pack:key isolation holds.
    const twoPacks = { rules: "2024" as const, packs: [packA, packB, weaponPack] };
    expect(getRecord("species", "dwarf", twoPacks)?.speed).toBe(40);
    expect(getRecord("species", "pack-a:dwarf", twoPacks)?.speed).toBe(35);
    expect(getRecord("species", "pack-b:dwarf", twoPacks)?.speed).toBe(40);
    expect(getRecord("species", ref("dwarf"), twoPacks)?.speed).toBe(30);
    expect(layerOf(contentFor(twoPacks), "dwarf", "species")).toEqual({ layer: "pack", packId: "pack-b", recordKey: "dwarf" });

    // In evaluate(), two enabled user packs [packA, packB] produce sheet values from packB (later enabled pack).
    const fighter: Entity2024 = {
      selections: [
        { key: "class", options: [{ key: ref("fighter"), selections: [{ key: "levels", options: levelOptions(1) }] }] },
        { key: "weapons", options: [{ key: "weapon-pack:aether-blade" }] },
      ],
    };
    const evalAB = evaluate(fighter, twoPacks);
    expect(evalAB.problems).toEqual([]);
    expect(evalAB.built.weaponAttacks.find((w) => w.weapon === "weapon-pack:aether-blade")?.damageType).toBe("pack-b:aether");
    expect(evalAB.selections.find((s) => s.key === "skill-proficiencies")?.options.find((o) => o.key === "athletics")?.name).toBe("Pack B Athletics");

    // Reversing pack order [packB, packA] makes packA win in evaluate().
    const evalBA = evaluate(fighter, { rules: "2024", packs: [packB, packA, weaponPack] });
    expect(evalBA.built.weaponAttacks.find((w) => w.weapon === "weapon-pack:aether-blade")?.damageType).toBe("pack-a:aether");
    expect(evalBA.selections.find((s) => s.key === "skill-proficiencies")?.options.find((o) => o.key === "athletics")?.name).toBe("Pack A Athletics");

    // Adding characterCustom overrides both enabled user packs and built-in SRD in lookups and evaluate().
    const withCustom = { rules: "2024" as const, packs: [packA, packB, weaponPack], characterCustom: customPack };
    expect(getRecord("species", "dwarf", withCustom)?.speed).toBe(45);
    expect(getRecord("species", ref("dwarf"), withCustom)?.speed).toBe(45);
    expect(listRecords("species", withCustom).filter((r) => r.record.key === "dwarf")).toHaveLength(1);
    expect(layerOf(contentFor(withCustom), "character-custom:dwarf", "species")).toEqual({ layer: "characterCustom", recordKey: "dwarf" });

    const evalCustomFighter = evaluate(
      { ...fighter, selections: [...fighter.selections, { key: "species", option: { key: "character-custom:dwarf" } }] },
      withCustom,
    );
    expect(evalCustomFighter.problems).toEqual([]);
    expect(evalCustomFighter.built.speed).toBe(45);
    expect(evalCustomFighter.built.weaponAttacks.find((w) => w.weapon === "weapon-pack:aether-blade")?.damageType).toBe("character-custom:aether");
    expect(evalCustomFighter.selections.find((s) => s.key === "skill-proficiencies")?.options.find((o) => o.key === "athletics")?.name).toBe(
      "Custom Athletics",
    );
  });

  it("pruneCharacterCustom preserves ContentPack envelopes for evaluate() and returns undefined when empty", () => {
    const customPack = makePack("character-custom", {
      species: [
        { key: "sky-elf", name: "Sky Elf", creatureType: "humanoid", size: "medium", speed: 40 },
        { key: "deep-dwarf", name: "Deep Dwarf", creatureType: "humanoid", size: "medium", speed: 25 },
      ],
      backgrounds: [
        {
          key: "unused-scholar",
          name: "Unused Scholar",
          abilityScores: ["int", "wis", "cha"],
          feat: ref("alert"),
          skills: ["arcana", "history"],
          tool: ref("calligraphers-supplies"),
        },
      ],
    });

    const entity: Entity2024 = {
      selections: [{ key: "species", option: { key: "character-custom:sky-elf" } }],
    };

    const pruned = pruneCharacterCustom(entity, customPack);
    expect(pruned).toBeDefined();
    expect(pruned?.pack).toEqual(customPack.pack);
    expect(pruned?.rules).toBe("2024");
    expect(pruned?.species.map((s) => s.key)).toEqual(["sky-elf"]);
    expect(pruned?.backgrounds).toEqual([]);
    expect(pruned?.classes).toEqual([]);

    // Passing the pruned ContentPack straight into evaluate() succeeds cleanly.
    const evaluated = evaluate(entity, { rules: "2024", characterCustom: pruned });
    expect(evaluated.problems).toEqual([]);
    expect(evaluated.built.species).toBe("character-custom:sky-elf");
    expect(evaluated.built.speed).toBe(40);
    expect(evaluated.selections.find((s) => s.key === "species")?.options.some((o) => o.key === "character-custom:deep-dwarf")).toBe(false);

    // Pruning again drops nothing and returns the exact same reference.
    expect(pruneCharacterCustom(entity, pruned)).toBe(pruned);

    // When zero custom records are selected, pruning returns undefined.
    const emptyEntity: Entity2024 = { selections: [] };
    expect(pruneCharacterCustom(emptyEntity, customPack)).toBeUndefined();
  });

  it("pruneCharacterCustom keeps selected custom races and KEYED_BY_NAME backgrounds and drops unused ones", () => {
    const selections: StrictSelection[] = [
      { key: "species", option: { key: "character-custom:sky-elf" } },
      { key: "background", option: { key: "street-urchin" } },
    ];
    const entity: Entity2024 = { selections };

    const customStore = {
      races: [
        { key: "sky-elf", name: "Sky Elf" },
        { key: "deep-dwarf", name: "Deep Dwarf" },
      ],
      backgrounds: {
        bg_selected: { name: "Street Urchin" },
        bg_unused: { name: "Unused Scholar" },
      },
    };

    expect(pruneCharacterCustom(entity, customStore)).toEqual({
      races: [{ key: "sky-elf", name: "Sky Elf" }],
      backgrounds: { bg_selected: { name: "Street Urchin" } },
    });

    const withoutBg: Entity2024 = { selections: [{ key: "species", option: { key: "character-custom:sky-elf" } }] };
    expect(pruneCharacterCustom(withoutBg, customStore)).toEqual({
      races: [{ key: "sky-elf", name: "Sky Elf" }],
    });
  });
});
