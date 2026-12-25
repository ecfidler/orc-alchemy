import { describe, expect, it } from "vitest";
import { MutationError } from "../core/mutations.ts";
import { CURRENT_VERSION, FORMAT } from "../format/schema.ts";
import { type MagicItemRecord2014, type Pack2014, RECORD_TYPES_2014 } from "../format/srd51-schema.ts";
import {
  addCoins,
  CARRY_SIZE_FACTORS,
  COIN_GP,
  type Entity2014,
  evaluate2014,
  select2014,
  setAbilityScores,
  setCoins,
  setOptionValue2014,
  setValue2014,
  subtractCoins,
} from "./index.ts";

function makeMagicPack(id: string, magicItems: MagicItemRecord2014[]): Pack2014 {
  const emptyLists = Object.fromEntries(RECORD_TYPES_2014.map((type) => [type, []]));
  return {
    format: FORMAT,
    version: CURRENT_VERSION,
    rules: "2014",
    pack: { id, name: `Pack ${id}`, version: "1.0.0" },
    ...emptyLists,
    magicItems,
    exhaustionLevels: [],
    deathSaveRules: [],
  } as unknown as Pack2014;
}

describe("rules2014 equipment weight, carrying capacity, encumbrance, and coinage", () => {
  it("sums 20 Arrows (1 lb.), 1 Shield (6 lb.), and 100 gp (2 lb.) to 9 lb. with carrying capacity 150", () => {
    let entity: Entity2014 = { selections: [] };
    entity = setAbilityScores(entity, { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }, "manual-entry");
    entity = select2014(entity, ["equipment"], "arrow");
    entity = setOptionValue2014(entity, ["equipment", "arrow"], 20);
    entity = select2014(entity, ["armor"], "shield");
    entity = setCoins(entity, { gp: 100 });

    const { built, problems } = evaluate2014(entity);
    expect(problems).toEqual([]);
    expect(built.totalWeight).toBe(9);
    expect(built.carryingCapacity).toBe(150);
    expect(built.totalGoldValue).toBe(100);
    expect(built.encumbranceStatus).toBe("normal");
  });

  it("marks base encumbrance normal at exactly 150 lb. and over-capacity at 150.05 lb.", () => {
    const baseEntity: Entity2014 = setAbilityScores({ selections: [] }, { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }, "manual-entry");

    const exact150: Entity2014 = setValue2014(baseEntity, "customItems", [{ name: "Iron Ingots", quantity: 1, weight: 150 }]);
    expect(evaluate2014(exact150).built.totalWeight).toBe(150);
    expect(evaluate2014(exact150).built.encumbranceStatus).toBe("normal");

    const over150: Entity2014 = setValue2014(baseEntity, "customItems", [{ name: "Iron Ingots", quantity: 1, weight: 150.05 }]);
    expect(evaluate2014(over150).built.totalWeight).toBe(150.05);
    expect(evaluate2014(over150).built.encumbranceStatus).toBe("over-capacity");
  });

  it("computes variant encumbrance thresholds (5x, 10x, 15x STR) without changing walking speed", () => {
    const withWeight = (weight: number): Entity2014 => ({
      selections: [{ key: "ability-scores", option: { key: "manual-entry", value: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 } } }],
      values: {
        variantEncumbrance: true,
        customItems: [{ name: "Pack Load", quantity: 1, weight }],
      },
    });

    expect(evaluate2014(withWeight(50)).built.encumbranceStatus).toBe("normal");
    expect(evaluate2014(withWeight(50.5)).built.encumbranceStatus).toBe("encumbered");
    expect(evaluate2014(withWeight(100)).built.encumbranceStatus).toBe("encumbered");

    const heavy = evaluate2014(withWeight(101)).built;
    expect(heavy.encumbranceStatus).toBe("heavily-encumbered");
    expect(heavy.speed).toBe(30);

    const over = evaluate2014(withWeight(150.05)).built;
    expect(over.encumbranceStatus).toBe("over-capacity");
    expect(over.speed).toBe(30);
  });

  it("applies carryingSizeOverride across size factors (Large + STR 14 => 420 lb.)", () => {
    let entity: Entity2014 = setAbilityScores({ selections: [] }, { str: 14, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }, "manual-entry");
    entity = setValue2014(entity, "carryingSizeOverride", "large");

    expect(evaluate2014(entity).built.carryingCapacity).toBe(420);
    expect(CARRY_SIZE_FACTORS).toEqual({ tiny: 0.5, small: 1, medium: 1, large: 2, huge: 4, gargantuan: 8 });

    const tiny = setValue2014(entity, "carryingSizeOverride", "tiny");
    expect(evaluate2014(tiny).built.carryingCapacity).toBe(105);
  });

  it("refuses subtractCoins below 0 with MutationError and never auto-converts across coin types", () => {
    let entity: Entity2014 = { selections: [] };
    entity = setCoins(entity, { cp: 10, sp: 100, ep: 2, gp: 5, pp: 10 });

    expect(() => subtractCoins(entity, { gp: 6 })).toThrow(MutationError);
    // Original entity and all coin types remain unchanged.
    expect(evaluate2014(entity).built.coins).toEqual({ cp: 10, sp: 100, ep: 2, gp: 5, pp: 10 });

    expect(() => setCoins(entity, { cp: -1 })).toThrow(MutationError);
    expect(() => addCoins(entity, { gp: -5 })).toThrow(MutationError);
    expect(() => addCoins(entity, { gp: 1.5 })).toThrow(MutationError);

    const added = addCoins(entity, { gp: 3, sp: 5 });
    const spent = subtractCoins(added, { gp: 8 });
    expect(evaluate2014(spent).built.coins).toEqual({ cp: 10, sp: 105, ep: 2, gp: 0, pp: 10 });

    // Gold value: 10*0.01 + 105*0.1 + 2*0.5 + 0*1 + 10*10 = 0.1 + 10.5 + 1 + 100 = 111.6 gp.
    expect(COIN_GP).toEqual({ cp: 0.01, sp: 0.1, ep: 0.5, gp: 1, pp: 10 });
    expect(evaluate2014(spent).built.totalGoldValue).toBe(111.6);
  });

  it("counts pack contents once, gems at 0 lb., weightless items at 0 lb., and inherits base item weight for homebrew magic items", () => {
    const homebrewPack = makeMagicPack("homebrew-weight", [
      {
        key: "frost-longsword",
        name: "Frost Longsword",
        list: "magic-weapons",
        type: "weapon",
        rarity: "rare",
        attunement: false,
        baseWeapon: "longsword",
        magicalAttackBonus: 1,
        magicalDamageBonus: 1,
      },
      {
        key: "mithral-plate-custom",
        name: "Mithral Plate Custom",
        list: "magic-armor",
        type: "armor",
        rarity: "rare",
        attunement: false,
        baseArmor: "plate",
      },
    ]);

    let entity: Entity2014 = { selections: [] };
    entity = select2014(entity, ["equipment"], "explorers-pack", { packs: [homebrewPack] });
    entity = select2014(entity, ["treasure"], "gem-100-gp", { packs: [homebrewPack] });
    entity = setOptionValue2014(entity, ["treasure", "gem-100-gp"], 5);
    entity = select2014(entity, ["magic-weapons"], "frost-longsword", { packs: [homebrewPack] });
    entity = select2014(entity, ["magic-armor"], "mithral-plate-custom", { packs: [homebrewPack] });
    entity = setValue2014(entity, "customItems", [
      { name: "Weightless Note", quantity: 3 },
      { name: "Lead Bar", quantity: 2, weight: 4.5 },
    ]);

    const { built } = evaluate2014(entity, { packs: [homebrewPack] });

    // Explorer's pack container row has isPackContainer: true and adds 0 weight; its contents are counted once.
    const container = built.inventory.find((i) => i.key === "explorers-pack");
    expect(container?.isPackContainer).toBe(true);
    expect(container?.weight).toBe(0);

    const packContentsWeight = built.inventory.filter((i) => i.source === "explorers-pack").reduce((sum, i) => sum + (i.weight ?? 0) * i.quantity, 0);
    expect(packContentsWeight).toBeGreaterThan(0);

    // Gems weigh 0.
    const gems = built.inventory.find((i) => i.key === "gem-100-gp");
    expect(gems?.weight).toBe(0);

    // Homebrew magic weapon/armor inherited base weights: longsword = 3 lb., plate = 65 lb.
    expect(built.inventory.find((i) => i.key === "frost-longsword")?.weight).toBe(3);
    expect(built.inventory.find((i) => i.key === "mithral-plate-custom")?.weight).toBe(65);

    // Total weight = packContents + 0 (gems) + 3 (frost-longsword) + 65 (mithral-plate) + 0 (note) + 9 (2 * 4.5 lead bar).
    expect(built.totalWeight).toBe(packContentsWeight + 3 + 65 + 9);
  });
});
