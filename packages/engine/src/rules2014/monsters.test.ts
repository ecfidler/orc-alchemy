// Lazy on-demand loading, `needsMonsters`, Contract C3 bare keys, DMV typo
// normalization, and edition isolation for `srd51-monsters.json` (ORC-541).

import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  addClass,
  emptyCharacter,
  evaluate,
  getRecord,
  isMonstersLoaded,
  isSrd52Loaded,
  listRecords,
  loadMonsters,
  needsMonsters,
  select,
  setClassLevel,
  setPreparedSpells,
} from "../facade.ts";
import { loadPack2014 } from "../format/srd51-load.ts";
import { SRD51_MONSTERS_PACK } from "../format/srd51-schema.ts";
import { resetMonstersForTest } from "../rules2024/monsters.ts";
import { resetSrd52ForTest } from "../rules2024/srd52-loader.ts";
import { resetMonsters2014ForTest } from "./built-in.ts";

const HERE = dirname(fileURLToPath(import.meta.url));
const ENGINE_DIR = resolve(HERE, "../..");
const REPO_ROOT = resolve(ENGINE_DIR, "../..");
const OPTS = { rules: "2014" } as const;

function resetAllMonsterAnd2024Caches(): void {
  resetMonsters2014ForTest();
  resetMonstersForTest();
  resetSrd52ForTest();
}

beforeEach(resetAllMonsterAnd2024Caches);
afterEach(resetAllMonsterAnd2024Caches);

describe("On-demand loading and needsMonsters for srd51-monsters.json (2014)", () => {
  it("returns true for Druid 2 without loading srd51-monsters.json (2014-engine.md spec scenario)", () => {
    expect(isMonstersLoaded("2014")).toBe(false);

    const druid1 = addClass(emptyCharacter("2014"), "druid", OPTS);
    expect(needsMonsters(druid1, OPTS)).toBe(false);
    expect(evaluate(druid1, OPTS).built.classLevels.druid).toBe(1);
    expect(isMonstersLoaded("2014")).toBe(false);

    const fighter1 = addClass(emptyCharacter("2014"), "fighter", OPTS);
    expect(needsMonsters(fighter1, OPTS)).toBe(false);
    expect(evaluate(fighter1, OPTS).built.classLevels.fighter).toBe(1);
    expect(isMonstersLoaded("2014")).toBe(false);

    const druid2 = setClassLevel(druid1, "druid", 2, OPTS);
    expect(needsMonsters(druid2, OPTS)).toBe(true);
    expect(isMonstersLoaded("2014")).toBe(false);
    expect(isSrd52Loaded()).toBe(false);
    expect(isMonstersLoaded("2024")).toBe(false);
  });

  it("detects Pact of the Chain, selected find-familiar, and prepared find-familiar without loading monsters", () => {
    let warlock3 = setClassLevel(addClass(emptyCharacter("2014"), "warlock", OPTS), "warlock", 3, OPTS);
    expect(needsMonsters(warlock3, OPTS)).toBe(false);
    warlock3 = select(warlock3, ["class", "warlock", "levels", "level-3", "pact-boon"], "pact-of-the-chain", OPTS);
    expect(needsMonsters(warlock3, OPTS)).toBe(true);
    expect(isMonstersLoaded("2014")).toBe(false);

    let wiz = addClass(emptyCharacter("2014"), "wizard", OPTS);
    expect(needsMonsters(wiz, OPTS)).toBe(false);
    const wizSelected = select(wiz, ["class", "wizard", "wizard-spells-known"], "find-familiar", OPTS);
    expect(needsMonsters(wizSelected, OPTS)).toBe(true);
    expect(isMonstersLoaded("2014")).toBe(false);

    wiz = setPreparedSpells(wiz, "wizard", ["find-familiar"]);
    expect(needsMonsters(wiz, OPTS)).toBe(true);
    expect(isMonstersLoaded("2014")).toBe(false);
  });

  it("loads and caches srd51-monsters.json on loadMonsters('2014') without touching 2024 packs", async () => {
    expect(listRecords("races", OPTS)).toHaveLength(9);
    expect(isMonstersLoaded("2014")).toBe(false);

    const loaded = await loadMonsters("2014");
    expect(isMonstersLoaded("2014")).toBe(true);
    expect(loaded.pack.id).toBe(SRD51_MONSTERS_PACK);
    expect(loaded.monsters).toHaveLength(317);
    expect(await loadMonsters("2014")).toBe(loaded);

    expect(isSrd52Loaded()).toBe(false);
    expect(isMonstersLoaded("2024")).toBe(false);
  });
});

describe("SRD 5.1 monsters catalog (317 monsters, bare DMV keys, and typo normalization)", () => {
  it("validates srd51-monsters.json with zero issues and matches all 317 @pubdoor/dmv bare keys 1-to-1", async () => {
    const raw = JSON.parse(readFileSync(resolve(ENGINE_DIR, "content/srd51-monsters.json"), "utf8")) as unknown;
    const validated = loadPack2014(raw);
    expect(validated.pack).not.toBeNull();
    expect(validated.issues).toEqual([]);

    const dmvMonsters = JSON.parse(readFileSync(resolve(REPO_ROOT, "node_modules/@pubdoor/dmv/dist/content/monsters.json"), "utf8")) as { key: string }[];
    await loadMonsters("2014");
    const listed = listRecords("monsters", OPTS);
    expect(listed).toHaveLength(317);
    expect(listed.map((m) => m.key).sort()).toEqual(dmvMonsters.map((m) => m.key).sort());
    expect(listed.every((m) => !m.key.includes(":"))).toBe(true);
  });

  it("returns structured stat blocks via getRecord including normalized DMV skill and trait typos", async () => {
    await loadMonsters("2014");

    const aboleth = getRecord("monsters", "aboleth", OPTS);
    expect(aboleth).toMatchObject({
      key: "aboleth",
      name: "Aboleth",
      size: "large",
      type: "aberration",
      challenge: 10,
      armorClass: 17,
    });
    expect(aboleth?.traits?.length).toBeGreaterThan(0);
    expect(aboleth?.actions?.length).toBeGreaterThan(0);
    expect(aboleth?.legendaryActions?.actions.length).toBeGreaterThan(0);

    const wolf = getRecord("monsters", "wolf", OPTS);
    expect(wolf).toMatchObject({
      key: "wolf",
      name: "Wolf",
      size: "medium",
      type: "beast",
      challenge: 0.25,
      armorClass: 13,
    });
    expect(wolf?.traits?.some((t) => t.name.startsWith("Keen Hearing and Smell"))).toBe(true);
    expect(wolf?.traits?.some((t) => t.name === "Pack Tactics")).toBe(true);

    // Normalized top-level `persuasion`/`stealth` DMV typos into `skills`
    const greenDragon = getRecord("monsters", "adult-green-dragon", OPTS);
    expect(greenDragon?.skills?.persuasion).toBeTypeOf("number");
    expect(greenDragon?.skills?.stealth).toBeTypeOf("number");
    expect(greenDragon?.legendaryActions?.actions.length).toBeGreaterThan(0);

    expect(getRecord("monsters", "spy", OPTS)?.skills?.persuasion).toBeTypeOf("number");
    expect(getRecord("monsters", "succubus-incubus", OPTS)?.skills?.stealth).toBeTypeOf("number");

    // Normalized DMV singular `trait` key on `flying-snake` into `traits`
    const flyingSnake = getRecord("monsters", "flying-snake", OPTS);
    expect(flyingSnake?.traits?.map((t) => t.name)).toContain("Flyby");
  });
});
