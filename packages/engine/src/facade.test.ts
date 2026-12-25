// Unified edition-dispatching facade tests (ORC-539,
// docs/design/2014-engine.md § The facade and Built2014).
// Imports directly from `./index.ts` (the main `@orc-alchemy/engine` entry
// point) so the first test proves importing the package root loads neither
// `srd51.json` nor `srd52.json` until an edition is requested.

import { describe, expect, it } from "vitest";
import { CURRENT_VERSION, FORMAT, type Pack } from "./format/schema.ts";
import { type Pack2014, RECORD_TYPES_2014 } from "./format/srd51-schema.ts";
import {
  addClass,
  addCoins,
  buildCharacter,
  contentFor,
  deselect,
  type Entity2014,
  type Entity2024,
  emptyCharacter,
  evaluate,
  getRecord,
  isMonstersLoaded,
  isSrd51Loaded,
  isSrd52Loaded,
  listRecords,
  loadContentPack,
  loadMonsters,
  loadPack2014,
  loadSrd51,
  loadSrd52,
  needsMonsters,
  previewChange,
  removeClass,
  replaceClass,
  select,
  setAbilityScores,
  setClassLevel,
  setCoins,
  setHitPointsMethod,
  setLevelHitPoints,
  setOptionValue,
  setValue,
  srd51Catalogs,
  subtractCoins,
} from "./index.ts";
import { resetMonsters2014ForTest, resetSrd51ForTest } from "./rules2014/built-in.ts";
import { resetMonstersForTest as resetMonsters2024ForTest } from "./rules2024/monsters.ts";
import { resetSrd52ForTest } from "./rules2024/srd52-loader.ts";

const OPTS_2014 = { rules: "2014" as const };
const OPTS_2024 = { rules: "2024" as const };

function makePack2014(id: string, extra: Record<string, unknown> = {}): Pack2014 {
  const lists = Object.fromEntries(RECORD_TYPES_2014.map((type) => [type, []]));
  const raw = {
    format: FORMAT,
    version: CURRENT_VERSION,
    rules: "2014",
    pack: { id, name: id },
    ...lists,
    ...extra,
  };
  const loaded = loadPack2014(raw);
  if (!loaded.pack || loaded.issues.length > 0) {
    throw new Error(`Invalid test 2014 pack ${id}: ${JSON.stringify(loaded.issues)}`);
  }
  return loaded.pack;
}

function makePack2024(id: string): Pack {
  const loaded = loadContentPack({
    format: FORMAT,
    version: CURRENT_VERSION,
    rules: "2024",
    pack: { id, name: id },
  });
  if (!loaded.pack || loaded.issues.length > 0) {
    throw new Error(`Invalid test 2024 pack ${id}: ${JSON.stringify(loaded.issues)}`);
  }
  return loaded.pack;
}

const TEST_CLASSES_2014 = makePack2014("test-classes-2014", {
  classes: [
    { key: "fighter", name: "Fighter", hitDie: 10, weaponProficiencies: ["simple", "martial"] },
    { key: "paladin", name: "Paladin", hitDie: 10, weaponProficiencies: ["simple", "martial"] },
    { key: "rogue", name: "Rogue", hitDie: 8, weaponProficiencies: ["simple"] },
  ],
});

const SAMPLE_2024_FIGHTER: Entity2024 = {
  values: { name: "Alden" },
  selections: [
    {
      key: "ability-scores",
      option: { key: "standard-array", value: { str: 15, dex: 13, con: 14, int: 8, wis: 12, cha: 10 } },
    },
    {
      key: "class",
      options: [{ key: "srd52:fighter", selections: [{ key: "levels", options: [{ key: "level-1" }] }] }],
    },
    { key: "species", option: { key: "srd52:dwarf" } },
    { key: "background", option: { key: "srd52:soldier" } },
  ],
};

describe("edition chunk isolation", () => {
  it("loads neither srd51 nor srd52 when only importing the unified facade", () => {
    expect(isSrd51Loaded()).toBe(false);
    expect(isSrd52Loaded()).toBe(false);
  });

  it("loads only srd51 when querying rules: '2014' and never loads srd52", () => {
    resetSrd51ForTest();
    resetSrd52ForTest();

    expect(listRecords("classes", OPTS_2014).length).toBe(12);
    expect(listRecords("subclasses", OPTS_2014).length).toBe(12);
    expect(listRecords("equipment", OPTS_2014).length).toBe(162);

    expect(isSrd51Loaded()).toBe(true);
    expect(isSrd52Loaded()).toBe(false);
  });

  it("loads only srd52 when querying rules: '2024' and never loads srd51", () => {
    resetSrd51ForTest();
    resetSrd52ForTest();

    expect(listRecords("classes", OPTS_2024).length).toBeGreaterThan(0);

    expect(isSrd52Loaded()).toBe(true);
    expect(isSrd51Loaded()).toBe(false);
  });

  it("supports explicit async loadSrd51 and loadSrd52 independently", async () => {
    resetSrd51ForTest();
    resetSrd52ForTest();

    const p51 = await loadSrd51();
    expect(p51.rules).toBe("2014");
    expect(isSrd51Loaded()).toBe(true);
    expect(isSrd52Loaded()).toBe(false);

    const p52 = await loadSrd52();
    expect(p52.rules).toBe("2024");
    expect(isSrd52Loaded()).toBe(true);
  });
});

describe("unified evaluate and buildCharacter", () => {
  it("evaluates a plain typed JSON Entity2014 and returns Built2014 shape", () => {
    const entity: Entity2014 = {
      values: {
        name: "Bram",
      },
      selections: [
        { key: "ability-scores", option: { key: "standard-scores", value: { str: 15, dex: 14, con: 13, int: 12, wis: 10, cha: 8 } } },
        { key: "armor", options: [{ key: "chain-mail" }, { key: "shield" }] },
        { key: "weapons", options: [{ key: "longsword" }] },
        {
          key: "treasure",
          options: [
            { key: "gp", value: 15 },
            { key: "sp", value: 4 },
          ],
        },
      ],
    };

    const result = evaluate(entity, OPTS_2014);
    expect(result.problems).toEqual([]);
    expect(result.built.name).toBe("Bram");
    expect(result.built.abilities.str).toBe(15);
    expect(result.built.armorClass).toBe(18);
    expect(result.built.coins).toEqual({ cp: 0, sp: 4, ep: 0, gp: 15, pp: 0 });
    expect(result.built.totalGoldValue).toBe(15.4);
    expect(result.selections.some((s) => s.key === "weapons")).toBe(true);
    expect(result.contributions).toBeDefined();

    const sheet = buildCharacter(entity, OPTS_2014);
    expect(sheet.armorClass).toBe(18);
    expect(needsMonsters(entity, OPTS_2014)).toBe(false);
  });

  it("evaluates a 2024 character and returns Built2024 shape", () => {
    const result = evaluate(SAMPLE_2024_FIGHTER, OPTS_2024);
    expect(result.built.name).toBe("Alden");
    expect(result.built.totalLevel).toBe(1);
    expect(result.built.species).toBe("srd52:dwarf");
    expect(result.selections.length).toBeGreaterThan(0);
    expect(result.contributions).toBeDefined();

    const builtDefault = buildCharacter(SAMPLE_2024_FIGHTER);
    expect(builtDefault.name).toBe("Alden");
  });

  it("throws a clear error for an unknown rules edition across facade functions", () => {
    const bad = { rules: "3.5e" } as never;
    const entity = emptyCharacter("2014");

    expect(() => evaluate(entity, bad)).toThrow("Unsupported rules edition: 3.5e");
    expect(() => buildCharacter(entity, bad)).toThrow("Unsupported rules edition: 3.5e");
    expect(() => contentFor(bad)).toThrow("Unsupported rules edition: 3.5e");
    expect(() => listRecords("classes", bad)).toThrow("Unsupported rules edition: 3.5e");
    expect(() => getRecord("spells", "fireball", bad)).toThrow("Unsupported rules edition: 3.5e");
    expect(() => needsMonsters(entity, bad)).toThrow("Unsupported rules edition: 3.5e");
    expect(() => loadMonsters("3.5e" as never)).toThrow("Unsupported rules edition: 3.5e");
    expect(() => isMonstersLoaded("3.5e" as never)).toThrow("Unsupported rules edition: 3.5e");
    expect(() => emptyCharacter("3.5e" as never)).toThrow("Unsupported rules edition: 3.5e");
    expect(() => select(entity, ["armor"], "leather", bad)).toThrow("Unsupported rules edition: 3.5e");
    expect(() => deselect(entity, ["armor"], "leather", bad)).toThrow("Unsupported rules edition: 3.5e");
    expect(() => addClass(entity, "fighter", bad)).toThrow("Unsupported rules edition: 3.5e");
    expect(() => setClassLevel(entity, "fighter", 2, bad)).toThrow("Unsupported rules edition: 3.5e");
    expect(() => replaceClass(entity, "fighter", "rogue", bad)).toThrow("Unsupported rules edition: 3.5e");
    expect(() => removeClass(entity, "fighter", bad)).toThrow("Unsupported rules edition: 3.5e");
    expect(() => previewChange(entity, { type: "addClass", classKey: "fighter" }, bad)).toThrow("Unsupported rules edition: 3.5e");
  });
});

describe("Contract C3 bare keys vs 2024 qualified references and SRD 5.1 catalogs", () => {
  it("preserves bare DMV keys for 2014 records and srd52 references for 2024 records", () => {
    const arrow = getRecord("equipment", "arrow", OPTS_2014);
    expect(arrow?.key).toBe("arrow");
    expect(arrow?.name).toBe("Arrow");

    const longsword = getRecord("weapons", "longsword", OPTS_2014);
    expect(longsword?.key).toBe("longsword");
    expect(longsword?.name).toBe("Longsword");

    const fireball2024 = getRecord("spells", "srd52:fireball", OPTS_2024);
    expect(fireball2024?.key).toBe("fireball");
    expect(fireball2024?.name).toBe("Fireball");
    const fireballEntry = listRecords("spells", OPTS_2024).find((e) => e.reference === "srd52:fireball");
    expect(fireballEntry?.reference).toBe("srd52:fireball");
    expect(fireballEntry?.record.key).toBe("fireball");
  });

  it("lists all SRD 5.1 equipment, item, and reference catalogs via rules: '2014'", () => {
    expect(listRecords("equipment", OPTS_2014)).toHaveLength(162);
    expect(listRecords("weapons", OPTS_2014)).toHaveLength(40);
    expect(listRecords("armor", OPTS_2014)).toHaveLength(14);
    expect(listRecords("magicItems", OPTS_2014)).toHaveLength(799);

    expect(listRecords("abilities", OPTS_2014)).toHaveLength(6);
    expect(listRecords("skills", OPTS_2014)).toHaveLength(18);
    expect(listRecords("damageTypes", OPTS_2014)).toHaveLength(13);
    expect(listRecords("conditions", OPTS_2014)).toHaveLength(14);
    expect(listRecords("languages", OPTS_2014)).toHaveLength(16);
    expect(listRecords("tools", OPTS_2014)).toHaveLength(39);
    expect(listRecords("weaponProperties", OPTS_2014)).toHaveLength(11);
    expect(listRecords("sizes", OPTS_2014)).toHaveLength(6);
    expect(listRecords("creatureTypes", OPTS_2014)).toHaveLength(15);
    expect(listRecords("alignments", OPTS_2014)).toHaveLength(16);
    expect(listRecords("challengeRatings", OPTS_2014)).toHaveLength(34);
    expect(listRecords("magicItemTypes", OPTS_2014)).toHaveLength(9);
    expect(listRecords("magicItemRarities", OPTS_2014)).toHaveLength(7);
    expect(listRecords("featPrerequisites", OPTS_2014)).toHaveLength(10);

    const catalogs = srd51Catalogs(contentFor(OPTS_2014));
    expect(catalogs.exhaustionLevels).toHaveLength(6);
    expect(catalogs.deathSaveRules).toHaveLength(5);
    expect(catalogs.skills).toHaveLength(18);
  });
});

describe("on-demand monsters and edition mismatch rejection", () => {
  it("loads 2014 monsters without loading 2024 monsters", async () => {
    resetMonsters2014ForTest();
    resetMonsters2024ForTest();

    expect(isMonstersLoaded("2014")).toBe(false);
    expect(isMonstersLoaded("2024")).toBe(false);

    await loadMonsters("2014");
    expect(isMonstersLoaded("2014")).toBe(true);
    expect(isMonstersLoaded("2024")).toBe(false);
    expect(Array.isArray(listRecords("monsters", OPTS_2014))).toBe(true);

    await loadMonsters("2024");
    expect(isMonstersLoaded("2024")).toBe(true);
    expect(listRecords("monsters", OPTS_2024).length).toBeGreaterThan(0);
  });

  it("rejects mismatched pack editions cleanly", () => {
    const pack2024 = makePack2024("hb-2024");
    const pack2014 = makePack2014("hb-2014");

    expect(() => evaluate(emptyCharacter("2014"), { rules: "2014", packs: [pack2024 as unknown as Pack2014] })).toThrow(/unsupported rules edition/i);
    expect(() => evaluate(SAMPLE_2024_FIGHTER, { rules: "2024", packs: [pack2014 as unknown as Pack] })).toThrow(/unsupported rules edition/i);
  });
});

describe("unified mutations under rules: '2014'", () => {
  it("dispatches select, deselect, class lifecycle, previewChange, abilities, and coins", () => {
    const opts = { rules: "2014" as const, packs: [TEST_CLASSES_2014] };
    let entity = emptyCharacter("2014");

    entity = setAbilityScores(entity, { str: 15, dex: 14, con: 13, int: 12, wis: 10, cha: 8 }, "standard-scores");
    entity = setCoins(entity, { gp: 10, sp: 5 });
    entity = addCoins(entity, { gp: 5 });
    entity = subtractCoins(entity, { sp: 3 });

    entity = select(entity, ["armor"], "chain-mail", opts);
    entity = select(entity, ["weapons"], "longsword", opts);
    entity = addClass(entity, "fighter", opts);
    entity = setClassLevel(entity, "fighter", 3, opts);
    entity = addClass(entity, "rogue", opts);
    entity = setClassLevel(entity, "rogue", 2, opts);

    const preview = previewChange(entity, { type: "replaceClass", fromClassKey: "fighter", toClassKey: "paladin" }, opts);
    expect(preview.nextEntity.selections.find((s) => s.key === "class")?.options?.map((o) => o.key)).toEqual(["paladin", "rogue"]);

    entity = replaceClass(entity, "fighter", "paladin", opts);
    entity = removeClass(entity, "rogue", opts);
    entity = deselect(entity, ["armor"], "chain-mail", opts);

    const { built, problems } = evaluate(entity, opts);
    expect(problems).toEqual([]);
    expect(built.classes).toEqual(["paladin"]);
    expect(built.totalLevel).toBe(3);
    expect(built.wornArmor).toBeNull();
    expect(built.weapons.map((w) => w.key)).toEqual(["longsword"]);
    expect(built.coins).toEqual({ cp: 0, sp: 2, ep: 0, gp: 15, pp: 0 });
  });

  it("supports generalized setValue, setOptionValue, setHitPointsMethod, and setLevelHitPoints across both editions", () => {
    const opts = { rules: "2014" as const, packs: [TEST_CLASSES_2014] };
    let e2014 = emptyCharacter("2014");
    e2014 = setValue(e2014, "name", "Sera");
    e2014 = addClass(e2014, "fighter", opts);
    e2014 = setClassLevel(e2014, "fighter", 2, opts);
    e2014 = setHitPointsMethod(e2014, "rolled");
    e2014 = setLevelHitPoints(e2014, "fighter", 2, 9);
    e2014 = select(e2014, ["equipment"], "arrow", opts);
    e2014 = setOptionValue(e2014, ["equipment", "arrow"], 12);
    const built2014 = evaluate(e2014, opts).built;
    expect(built2014.name).toBe("Sera");
    expect(built2014.maxHitPoints).toBe(19);
    expect(built2014.inventory.find((i) => i.key === "arrow")?.quantity).toBe(12);

    let e2024 = setValue(SAMPLE_2024_FIGHTER, "name", "Alden II");
    e2024 = setClassLevel(e2024, "srd52:fighter", 2, OPTS_2024);
    e2024 = setHitPointsMethod(e2024, "rolled");
    e2024 = setLevelHitPoints(e2024, "srd52:fighter", 2, 8);
    const built2024 = evaluate(e2024, OPTS_2024).built;
    expect(built2024.name).toBe("Alden II");
    // Fighter d10 + 2 CON + 1 Dwarven Toughness: L1 (13) + L2 rolled 8 (11) = 24.
    expect(built2024.maxHitPoints).toBe(24);
  });
});
