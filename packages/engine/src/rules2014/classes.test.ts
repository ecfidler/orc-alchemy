// Contract C3 key-preservation, SRD 5.1 class/subclass mechanics, resources,
// scaled uses, prose, and 1-20 level table tests (ORC-240).

import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import type { Option, Selection } from "../core/template.ts";
import { addClass, deselect, emptyCharacter, evaluate, getRecord, listRecords, select, setClassLevel, setValue } from "../facade.ts";
import type { AbilityScores2014, Built2014, Entity2014 } from "./built.ts";
import { templateFor2014 } from "./options.ts";
import { evaluateScaledAmount2014 } from "./resources.ts";
import { setAbilityScores } from "./template.ts";

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(HERE, "../../../..");
const OPTS = { rules: "2014" } as const;

const ALL_CLASSES = ["barbarian", "bard", "cleric", "druid", "fighter", "monk", "paladin", "ranger", "rogue", "sorcerer", "warlock", "wizard"] as const;
const ALL_SUBCLASSES = [
  "path-of-the-berserker",
  "college-of-lore",
  "life-domain",
  "circle-of-the-land",
  "champion",
  "way-of-the-open-hand",
  "oath-of-devotion",
  "hunter",
  "thief",
  "draconic-bloodline",
  "the-fiend",
  "school-of-evocation",
] as const;

interface BaselineOption {
  key: string;
  selections?: BaselineSelection[];
}
interface BaselineSelection {
  key: string;
  options?: BaselineOption[];
}

const SKIP_POOL_OPTION_KEYS = new Set(["bard-magical-secrets", "spell-mastery-level-1-spell", "spell-mastery-level-2-spell", "signature-spells"]);

function isDynamicPoolKey(key: string): boolean {
  return SKIP_POOL_OPTION_KEYS.has(key) || key.endsWith("-spells-known") || key.endsWith("-cantrips-known") || key.startsWith("mystic-arcanum-spell-level-");
}

function normalizeBaselineKey(key: string): string {
  const slash = key.lastIndexOf("/");
  return slash >= 0 ? key.slice(slash + 1) : key;
}

function engineOptionsOf(sel: Selection<Built2014>): readonly Option<Built2014>[] {
  return sel.options;
}

function collectOptionDiffs(dSel: BaselineSelection, eSel: Selection<Built2014>, path: string, diffs: string[]): void {
  const dOpts = (dSel.options ?? []).filter((o) => o.key !== "custom");
  const eOpts = engineOptionsOf(eSel);
  const dMap = new Map(dOpts.map((o) => [normalizeBaselineKey(o.key), o]));
  const eMap = new Map(eOpts.map((o) => [o.key, o]));
  for (const ok of dMap.keys()) {
    if (!eMap.has(ok)) diffs.push(`missing option ${path}/${ok}`);
  }
  for (const ok of eMap.keys()) {
    if (!dMap.has(ok)) diffs.push(`extra option ${path}/${ok}`);
  }
  for (const [ok, dOpt] of dMap) {
    const eOpt = eMap.get(ok);
    if (eOpt && ((dOpt.selections?.length ?? 0) > 0 || (eOpt.selections?.length ?? 0) > 0)) {
      collectC3Diffs(dOpt.selections ?? [], eOpt.selections ?? [], `${path}/${ok}`, diffs);
    }
  }
}

function collectC3Diffs(dmvSels: readonly BaselineSelection[], engSels: readonly Selection<Built2014>[], path: string, diffs: string[]): void {
  const dmvKeys = dmvSels.map((s) => s.key);
  const engKeys = engSels.map((s) => s.key);
  if (dmvKeys.length !== engKeys.length || dmvKeys.some((k, i) => k !== engKeys[i])) {
    diffs.push(`selection order mismatch at ${path || "/"}: dmv=[${dmvKeys.join(",")}] eng=[${engKeys.join(",")}]`);
  }
  const dmvByKey = new Map(dmvSels.map((s) => [s.key, s]));
  const engByKey = new Map(engSels.map((s) => [s.key, s]));
  for (const key of dmvByKey.keys()) {
    if (!engByKey.has(key)) diffs.push(`missing selection ${path}/${key}`);
  }
  for (const key of engByKey.keys()) {
    if (!dmvByKey.has(key)) diffs.push(`extra selection ${path}/${key}`);
  }
  for (const [key, dSel] of dmvByKey) {
    const eSel = engByKey.get(key);
    if (eSel && !isDynamicPoolKey(key)) collectOptionDiffs(dSel, eSel, `${path}/${key}`, diffs);
  }
}

function makeHero(scores: Partial<AbilityScores2014> = {}): Entity2014 {
  const base: AbilityScores2014 = { str: 14, dex: 14, con: 14, int: 14, wis: 14, cha: 14, ...scores };
  return setAbilityScores(emptyCharacter("2014"), base, "manual-entry");
}

function withClassAt(entity: Entity2014, classKey: string, level: number): Entity2014 {
  let next = addClass(entity, classKey, OPTS);
  if (level > 1) next = setClassLevel(next, classKey, level, OPTS);
  return next;
}

function withSubclass(entity: Entity2014, classKey: string, subLevel: number, selKey: string, subKey: string): Entity2014 {
  return select(entity, ["class", classKey, "levels", `level-${subLevel}`, selKey], subKey, OPTS);
}

describe("Contract C3 key preservation for all 12 classes and 12 subclasses", () => {
  it("matches every class, subclass, level-N, equipment, and choice key in _srd-baseline.template.json.gz", () => {
    const gz = readFileSync(resolve(REPO_ROOT, "fixtures/orcbrew/_srd-baseline.template.json.gz"));
    const baseline = JSON.parse(gunzipSync(gz).toString("utf8")) as { shape: BaselineSelection[] };
    const dmvClass = baseline.shape.find((s) => s.key === "class");
    const engClass = templateFor2014(OPTS).selections.find((s) => s.key === "class");
    expect(dmvClass).toBeDefined();
    expect(engClass).toBeDefined();

    const diffs: string[] = [];
    collectC3Diffs([dmvClass!], [engClass!], "", diffs);
    expect(diffs).toEqual([]);

    // Explicit spot-checks of critical C3 keys
    const engClasses = engineOptionsOf(engClass!);
    expect(engClasses.map((o) => o.key).sort()).toEqual([...ALL_CLASSES].sort());
    const ranger = engClasses.find((o) => o.key === "ranger")!;
    expect(ranger.selections.some((s) => s.key === "favored-enemy-1")).toBe(true);
    expect(ranger.selections.some((s) => s.key === "favored-terrain")).toBe(true);
    const wizard = engClasses.find((o) => o.key === "wizard")!;
    const wizLevels = engineOptionsOf(wizard.selections.find((s) => s.key === "levels")!);
    expect(wizLevels[17].selections.some((s) => s.key === "spell-mastery-level-1-spell")).toBe(true);
    expect(wizLevels[17].selections.some((s) => s.key === "spell-mastery-level-2-spell")).toBe(true);
    expect(wizLevels[19].selections.some((s) => s.key === "signature-spells")).toBe(true);
    const warlock = engClasses.find((o) => o.key === "warlock")!;
    const warLevels = engineOptionsOf(warlock.selections.find((s) => s.key === "levels")!);
    for (const [idx, lvl] of [
      [10, 6],
      [12, 7],
      [14, 8],
      [16, 9],
    ] as const) {
      expect(warLevels[idx].selections.some((s) => s.key === `mystic-arcanum-spell-level-${lvl}`)).toBe(true);
    }
  });
});

describe("2014-engine.md spec scenarios: classes, subclasses, and resources", () => {
  it("merges Cleric and Paladin Channel Divinity under shared/channel-divinity taking the larger maximum", () => {
    const check = (clericLevel: number, paladinLevel: number, expectedMax: number) => {
      let c = makeHero({ str: 14, wis: 14, cha: 14 });
      c = withClassAt(c, "cleric", clericLevel);
      c = withSubclass(c, "cleric", 1, "divine-domain", "life-domain");
      c = withClassAt(c, "paladin", paladinLevel);
      c = withSubclass(c, "paladin", 3, "sacred-oath", "oath-of-devotion");
      const { built } = evaluate(c, OPTS);
      const cd = built.resources.find((r) => r.id === "shared/channel-divinity");
      expect(cd).toBeDefined();
      expect(cd?.max).toBe(expectedMax);
      expect(cd?.recharge).toBe("short-rest");
      expect(cd?.memberIds).toEqual(["resource/cleric/channel-divinity", "resource/paladin/channel-divinity"]);
      expect(cd?.options.some((o) => o.featureName === "Channel Divinity: Turn Undead" && o.cost?.kind === "fixed")).toBe(true);
      expect(cd?.options.some((o) => o.featureName === "Channel Divinity: Preserve Life" && o.cost?.kind === "fixed")).toBe(true);
      expect(cd?.options.some((o) => o.featureName === "Channel Divinity: Sacred Weapon" && o.cost?.kind === "fixed")).toBe(true);
      expect(cd?.options.some((o) => o.featureName === "Channel Divinity: Turn the Unholy" && o.cost?.kind === "fixed")).toBe(true);
    };
    check(2, 3, 1);
    check(6, 3, 2);

    // Cleric 18 / Paladin 3 (level 21 imported character) merges to max 3
    const imported21: Entity2014 = {
      selections: [
        { key: "ability-scores", option: { key: "manual-entry", value: { str: 14, dex: 14, con: 14, int: 14, wis: 14, cha: 14 } } },
        {
          key: "class",
          options: [
            {
              key: "cleric",
              selections: [
                {
                  key: "levels",
                  options: Array.from({ length: 18 }, (_, i) => ({
                    key: `level-${i + 1}`,
                    ...(i === 0 ? { selections: [{ key: "divine-domain", option: { key: "life-domain" } }] } : {}),
                  })),
                },
              ],
            },
            {
              key: "paladin",
              selections: [
                {
                  key: "levels",
                  options: Array.from({ length: 3 }, (_, i) => ({
                    key: `level-${i + 1}`,
                    ...(i === 2 ? { selections: [{ key: "sacred-oath", option: { key: "oath-of-devotion" } }] } : {}),
                  })),
                },
              ],
            },
          ],
        },
      ],
    };
    expect(evaluate(imported21, OPTS).built.resources.find((r) => r.id === "shared/channel-divinity")?.max).toBe(3);
  });

  it("scales Barbarian Rage from 2 to unlimited at level 20 with Rage damage facts", () => {
    const expectations: [number, number | "unlimited", string][] = [
      [1, 2, "+2"],
      [3, 3, "+2"],
      [6, 4, "+2"],
      [9, 4, "+3"],
      [12, 5, "+3"],
      [16, 5, "+4"],
      [17, 6, "+4"],
      [20, "unlimited", "+4"],
    ];
    for (const [lvl, max, dmg] of expectations) {
      const { built } = evaluate(withClassAt(makeHero(), "barbarian", lvl), OPTS);
      const rage = built.resources.find((r) => r.key === "rage");
      expect(rage?.max).toBe(max);
      expect(rage?.recharge).toBe("long-rest");
      expect(rage?.facts).toContainEqual({ label: "Rage damage", value: dmg });
    }
  });

  it("marks Paladin Divine Smite and Ranger Primeval Awareness as slot-cost features rather than counted pools", () => {
    const pal = evaluate(withClassAt(makeHero(), "paladin", 5), OPTS).built;
    const smite = pal.features.find((f) => f.name === "Divine Smite");
    expect(smite?.cost).toEqual({ kind: "slot" });
    expect(smite?.uses).toBeUndefined();
    expect(pal.resources.some((r) => r.name === "Divine Smite")).toBe(false);

    const rng = evaluate(withClassAt(makeHero(), "ranger", 3), OPTS).built;
    const pa = rng.features.find((f) => f.name === "Primeval Awareness");
    expect(pa?.cost).toEqual({ kind: "slot" });
    expect(pa?.uses).toBeUndefined();
    expect(rng.resources.some((r) => r.name === "Primeval Awareness")).toBe(false);
  });

  it("gives every level 3 Champion Fighter feature id, source, level, pickGroup, and section", () => {
    let c = withClassAt(makeHero(), "fighter", 3);
    c = select(c, ["class", "fighter", "fighting-style"], "dueling", OPTS);
    c = withSubclass(c, "fighter", 3, "martial-archetype", "champion");
    const { built } = evaluate(c, OPTS);

    const dueling = built.features.find((f) => f.name === "Dueling");
    expect(dueling).toMatchObject({
      id: "class/fighter/dueling",
      source: "fighter",
      level: 1,
      pickGroup: "fighting-style",
      section: "trait",
    });
    const secondWind = built.features.find((f) => f.name === "Second Wind");
    expect(secondWind).toMatchObject({ id: "class/fighter/second-wind", source: "fighter", level: 1, section: "bonus-action" });
    const actionSurge = built.features.find((f) => f.name === "Action Surge");
    expect(actionSurge).toMatchObject({ id: "class/fighter/action-surge", source: "fighter", level: 2, section: "action" });
    const crit = built.features.find((f) => f.name === "Improved Critical");
    expect(crit).toMatchObject({ id: "subclass/fighter/champion/improved-critical", source: "fighter/champion", level: 3, section: "trait" });
  });
});

describe("All 7 SRD resources, option costs, and scaled feature uses", () => {
  it("evaluates Bardic Inspiration (CHA min 1, short rest from L5, d6..d12, Cutting Words cost 1)", () => {
    // Low CHA (8 -> -1 mod, min 1)
    const low = evaluate(withClassAt(makeHero({ cha: 8 }), "bard", 1), OPTS).built;
    const lowBi = low.resources.find((r) => r.key === "bardic-inspiration");
    expect(lowBi).toMatchObject({ max: 1, die: 6, recharge: "long-rest" });

    // L5 Lore Bard with CHA 18 (+4)
    let lore = withClassAt(makeHero({ cha: 18 }), "bard", 5);
    lore = withSubclass(lore, "bard", 3, "bard-college", "college-of-lore");
    const b5 = evaluate(lore, OPTS).built;
    const bi5 = b5.resources.find((r) => r.key === "bardic-inspiration");
    expect(bi5).toMatchObject({ max: 4, die: 8, recharge: "short-rest" });
    expect(bi5?.options.some((o) => o.featureName === "Cutting Words" && o.cost?.kind === "fixed" && o.cost.amount === 1)).toBe(true);

    // Die scaling d10 at L10, d12 at L15
    expect(evaluate(withClassAt(makeHero({ cha: 16 }), "bard", 10), OPTS).built.resources.find((r) => r.key === "bardic-inspiration")?.die).toBe(10);
    expect(evaluate(withClassAt(makeHero({ cha: 16 }), "bard", 15), OPTS).built.resources.find((r) => r.key === "bardic-inspiration")?.die).toBe(12);
  });

  it("evaluates Druid Wild Shape (2 short-rest, unlimited at L20, Max CR and Duration facts)", () => {
    const d2 = evaluate(withClassAt(makeHero(), "druid", 2), OPTS).built.resources.find((r) => r.key === "wild-shape");
    expect(d2).toMatchObject({ max: 2, recharge: "short-rest" });
    expect(d2?.facts).toContainEqual({ label: "Max CR", value: "1/4" });
    expect(d2?.facts).toContainEqual({ label: "Limit", value: "No flying or swimming speed" });
    expect(d2?.facts).toContainEqual({ label: "Duration", value: "1 hour" });

    const d8 = evaluate(withClassAt(makeHero(), "druid", 8), OPTS).built.resources.find((r) => r.key === "wild-shape");
    expect(d8?.facts).toContainEqual({ label: "Max CR", value: "1" });
    expect(d8?.facts).toContainEqual({ label: "Duration", value: "4 hours" });

    const d20 = evaluate(withClassAt(makeHero(), "druid", 20), OPTS).built.resources.find((r) => r.key === "wild-shape");
    expect(d20?.max).toBe("unlimited");
    expect(d20?.facts).toContainEqual({ label: "Duration", value: "10 hours" });
  });

  it("evaluates Monk Ki (level scaling, Flurry 1, Quivering Palm 3, Empty Body 4/8)", () => {
    let c = withClassAt(makeHero(), "monk", 18);
    c = withSubclass(c, "monk", 3, "monastic-tradition", "way-of-the-open-hand");
    const { built } = evaluate(c, OPTS);
    const ki = built.resources.find((r) => r.key === "ki");
    expect(ki).toMatchObject({ max: 18, recharge: "short-rest" });
    const costByName = new Map(ki?.options.map((o) => [o.featureName, o.cost]));
    expect(costByName.get("Flurry of Blows")).toEqual({ kind: "fixed", amount: 1 });
    expect(costByName.get("Quivering Palm")).toEqual({ kind: "fixed", amount: 3 });
    expect(costByName.get("Empty Body: Invisibility")).toEqual({ kind: "fixed", amount: 4 });
    expect(costByName.get("Empty Body: Astral Projection")).toEqual({ kind: "fixed", amount: 8 });
  });

  it("evaluates Sorcerer Sorcery Points (level scaling, fixed/chosen Metamagic, Flexible Casting, L20 short rest 4)", () => {
    let c = withClassAt(makeHero(), "sorcerer", 20);
    c = select(c, ["class", "sorcerer", "metamagic"], "quickened-spell", OPTS);
    c = select(c, ["class", "sorcerer", "metamagic"], "heightened-spell", OPTS);
    c = select(c, ["class", "sorcerer", "metamagic"], "twinned-spell", OPTS);
    c = select(c, ["class", "sorcerer", "metamagic"], "subtle-spell", OPTS);
    const { built } = evaluate(c, OPTS);
    const sp = built.resources.find((r) => r.key === "sorcery-points");
    expect(sp?.max).toBe(20);
    expect(sp?.rest).toContainEqual({ rest: "long", amount: "all" });
    expect(sp?.rest).toContainEqual({ rest: "short", amount: 4, from: 20 });
    const costByName = new Map(sp?.options.map((o) => [o.featureName, o.cost]));
    expect(costByName.get("Subtle Spell")).toEqual({ kind: "fixed", amount: 1 });
    expect(costByName.get("Quickened Spell")).toEqual({ kind: "fixed", amount: 2 });
    expect(costByName.get("Heightened Spell")).toEqual({ kind: "fixed", amount: 3 });
    expect(costByName.get("Twinned Spell")).toEqual({ kind: "chosen" });
    expect(costByName.get("Flexible Casting")).toEqual({ kind: "chosen" });
  });

  it.each([
    ["type", "favored-enemy-type", ["construct"], ["modron"]],
    ["type", "favored-enemy-type", ["ooze"], []],
    ["two-humanoid-races", "favored-enemy-race", ["goblin", "kobold"], ["goblin", "draconic"]],
    ["two-humanoid-races", "favored-enemy-race", ["orc", "gnoll"], ["orc"]],
  ])("a Ranger learns the one language that a favored enemy speaks: %s, %s, %j (ORC-243)", (kind, pool, enemies, languages) => {
    const start = select(withClassAt(makeHero(), "ranger", 1), ["class", "ranger", "favored-enemy-1"], kind, OPTS);
    const ranger = enemies.reduce((entity, enemy) => select(entity, ["class", "ranger", pool], enemy, OPTS), start);
    const before = evaluate(start, OPTS).built.languages;
    expect(
      evaluate(ranger, OPTS)
        .built.languages.filter((key) => !before.includes(key))
        .sort(),
    ).toEqual([...languages].sort());
  });

  it("evaluates scaled feature uses (Fighter & Paladin) and evaluateScaledAmount2014 proficiency formulas", () => {
    const f17 = evaluate(withClassAt(makeHero(), "fighter", 17), OPTS).built;
    expect(f17.features.find((f) => f.name === "Second Wind")?.uses).toEqual({ amount: 1, recharge: "short-rest" });
    expect(f17.features.find((f) => f.name === "Action Surge")?.uses).toEqual({ amount: 2, recharge: "short-rest" });
    expect(f17.features.find((f) => f.name === "Indomitable")?.uses).toEqual({ amount: 3, recharge: "long-rest" });

    const p14 = evaluate(withClassAt(makeHero({ cha: 16 }), "paladin", 14), OPTS).built;
    expect(p14.features.find((f) => f.name === "Lay on Hands")?.uses).toEqual({ amount: 70, recharge: "long-rest" });
    expect(p14.features.find((f) => f.name === "Divine Sense")?.uses).toEqual({ amount: 4, recharge: "long-rest" });
    expect(p14.features.find((f) => f.name === "Cleansing Touch")?.uses).toEqual({ amount: 3, recharge: "long-rest" });

    // SRD 5.1 gives Divine Sense 1 + the Charisma modifier with no minimum, so Charisma 8 gives no use (ORC-243).
    const p1 = evaluate(withClassAt(makeHero({ cha: 8 }), "paladin", 1), OPTS).built;
    expect(p1.features.find((f) => f.name === "Divine Sense")).toMatchObject({ name: "Divine Sense" });
    expect(p1.features.find((f) => f.name === "Divine Sense")?.uses).toBeUndefined();

    // Unit test evaluateScaledAmount2014 across all kinds including proficiency + times/plus/min
    const nums = { level: 5, proficiencyBonus: 3, abilityModifiers: { str: 2, dex: 1, con: 0, int: -1, wis: 3, cha: -2 } };
    expect(evaluateScaledAmount2014({ kind: "proficiency", times: 2, plus: 1 }, nums)).toBe(7);
    expect(evaluateScaledAmount2014({ kind: "proficiency", plus: -5, min: 1 }, nums)).toBe(1);
    expect(evaluateScaledAmount2014({ kind: "ability", ability: "cha", min: 1 }, nums)).toBe(1);
    expect(evaluateScaledAmount2014({ kind: "level", times: 5 }, nums)).toBe(25);
    expect(evaluateScaledAmount2014({ kind: "number", value: 3, plus: 2 }, nums)).toBe(5);
  });
});

describe("All 12 classes and 12 subclasses mechanics across levels 1-20", () => {
  it("enforces multiclass prerequisites, first-class vs multiclass proficiencies, starting equipment, and level 20 cap", () => {
    // First class has no ability prereq even with all 8s
    const weak = makeHero({ str: 12, dex: 14, con: 10, int: 10, wis: 10, cha: 10 });
    expect(
      evaluate(weak, OPTS)
        .selections.find((s) => s.key === "class")
        ?.options.every((o) => o.available),
    ).toBe(true);

    // Weak Fighter (STR 12, DEX 14) cannot multiclass into Barbarian (needs STR 13)
    const weakFighter = withClassAt(weak, "fighter", 1);
    const barbOpt = evaluate(weakFighter, OPTS)
      .selections.find((s) => s.key === "class")
      ?.options.find((o) => o.key === "barbarian");
    expect(barbOpt?.available).toBe(false);
    expect(barbOpt?.unmetPrereqs.some((u) => u.code === "ability-minimum" && u.ability === "str" && u.minimum === 13)).toBe(true);

    // Level 20 cap blocks adding a new class
    const f20 = withClassAt(makeHero(), "fighter", 20);
    const wizOpt = evaluate(f20, OPTS)
      .selections.find((s) => s.key === "class")
      ?.options.find((o) => o.key === "wizard");
    expect(wizOpt?.available).toBe(false);
    expect(wizOpt?.unmetPrereqs.some((u) => u.code === "max-level")).toBe(true);

    // Multiclassing into Fighter omits heavy armor, saves, and starting equipment choices
    const wizFight = withClassAt(withClassAt(makeHero(), "wizard", 1), "fighter", 1);
    const ev = evaluate(wizFight, OPTS);
    expect([...ev.built.savingThrowProficiencies].sort()).toEqual(["int", "wis"]);
    expect(ev.built.armorProficiencies).toContain("medium");
    expect(ev.built.armorProficiencies).not.toContain("heavy");
    expect(ev.selections.some((s) => s.path.includes("fighter") && s.key.startsWith("starting-equipment-"))).toBe(false);
  });

  it("applies Unarmored Defense, Draconic Resilience (AC & HP), Fighting Styles, and Extra Attack", () => {
    // Barbarian Unarmored Defense (10 + 2 DEX + 3 CON = 15, +2 shield = 17)
    let barb = withClassAt(makeHero({ dex: 14, con: 16 }), "barbarian", 1);
    expect(evaluate(barb, OPTS).built.armorClass).toBe(15);
    barb = select(barb, ["armor"], "shield", OPTS);
    expect(evaluate(barb, OPTS).built.armorClass).toBe(17);

    // Monk Unarmored Defense (10 + 3 DEX + 3 WIS = 16, no shield)
    const monk = withClassAt(makeHero({ dex: 16, wis: 16 }), "monk", 1);
    expect(evaluate(monk, OPTS).built.armorClass).toBe(16);

    // Draconic Bloodline Sorcerer L5: AC 13 + 2 DEX = 15; HP = (6 + 4*4 + 5*2) + 5 = 37
    let sorc = withClassAt(makeHero({ dex: 14, con: 14 }), "sorcerer", 5);
    sorc = withSubclass(sorc, "sorcerer", 1, "sorcerous-origin", "draconic-bloodline");
    const sorcBuilt = evaluate(sorc, OPTS).built;
    expect(sorcBuilt.armorClass).toBe(15);
    expect(sorcBuilt.maxHitPoints).toBe(37);

    // Fighting Styles: Archery (+2 ranged atk), Defense (+1 AC armoredOnly), Dueling (+2 melee w/ shield), TWF
    let fArch = select(withClassAt(makeHero({ dex: 16 }), "fighter", 1), ["class", "fighter", "fighting-style"], "archery", OPTS);
    fArch = select(fArch, ["weapons"], "longbow", OPTS);
    expect(evaluate(fArch, OPTS).built.weaponAttacks.find((w) => w.key === "longbow")?.attackBonus).toBe(7); // +3 DEX +2 PB +2 Archery

    let fDef = select(withClassAt(makeHero({ dex: 14 }), "fighter", 1), ["class", "fighter", "fighting-style"], "defense", OPTS);
    expect(evaluate(fDef, OPTS).built.armorClass).toBe(12); // unarmored -> no Defense bonus
    fDef = select(fDef, ["armor"], "chain-mail", OPTS);
    expect(evaluate(fDef, OPTS).built.armorClass).toBe(17); // 16 + 1 Defense

    let fDuel = select(withClassAt(makeHero({ str: 16 }), "fighter", 1), ["class", "fighter", "fighting-style"], "dueling", OPTS);
    fDuel = select(select(fDuel, ["weapons"], "longsword", OPTS), ["armor"], "shield", OPTS);
    fDuel = setValue(fDuel, "offHandWeapon", "shield");
    expect(evaluate(fDuel, OPTS).built.weaponAttacks.find((w) => w.key === "longsword")?.damageModifier).toBe(5); // +3 STR +2 Dueling

    let fTwf = select(withClassAt(makeHero({ dex: 16 }), "fighter", 1), ["class", "fighter", "fighting-style"], "two-weapon-fighting", OPTS);
    fTwf = select(fTwf, ["weapons"], "dagger", OPTS);
    expect(evaluate(fTwf, OPTS).built.weaponAttacks.find((w) => w.key === "dagger")?.offHandDamageModifier).toBe(3);

    // Extra Attack scaling: Fighter 2/3/4
    expect(evaluate(withClassAt(makeHero(), "fighter", 5), OPTS).built.attacksPerAction).toBe(2);
    expect(evaluate(withClassAt(makeHero(), "fighter", 11), OPTS).built.attacksPerAction).toBe(3);
    expect(evaluate(withClassAt(makeHero(), "fighter", 20), OPTS).built.attacksPerAction).toBe(4);
  });

  it("lowers the critical hit roll of a Champion at levels 3 and 15, and of no other fighter", () => {
    const minimumAt = (entity: Entity2014) => evaluate(entity, OPTS).built.criticalHitMinimum;
    const championAt = (level: number) => withSubclass(withClassAt(makeHero(), "fighter", level), "fighter", 3, "martial-archetype", "champion");
    expect([3, 14, 15, 20].map((level) => minimumAt(championAt(level)))).toEqual([19, 19, 18, 18]);
    expect(minimumAt(withClassAt(makeHero(), "fighter", 20))).toBe(20);
  });

  it("applies speed bonuses, Martial Arts die, Sneak Attack, half-proficiency, auras, immunities, saves, and Primal Champion", () => {
    // Barbarian Fast Movement (+10 unarmored/medium, 0 heavy) + Primal Champion (+4 STR/CON max 24)
    let barb20 = withClassAt(makeHero({ str: 20, con: 20 }), "barbarian", 20);
    const b20 = evaluate(barb20, OPTS).built;
    expect(b20.speed).toBe(40);
    expect(b20.abilities.str).toBe(24);
    expect(b20.abilities.con).toBe(24);
    // Unarmored Defense (17) is better than Chain mail (16), so the user puts the armor on.
    barb20 = setValue(select(barb20, ["armor"], "chain-mail", OPTS), "wornArmor", "chain-mail");
    expect(evaluate(barb20, OPTS).built.speed).toBe(30);

    // Monk Unarmored Movement (+10..+30), Martial Arts die (d4..d10), Purity of Body, Diamond Soul
    for (const [lvl, spd, die] of [
      [1, 30, 4],
      [2, 40, 4],
      [6, 45, 6],
      [10, 50, 6],
      [14, 55, 8],
      [18, 60, 10],
    ] as const) {
      const mb = evaluate(withClassAt(makeHero(), "monk", lvl), OPTS).built;
      expect(mb.speed).toBe(spd);
      expect(mb.martialArtsDie).toBe(die);
    }
    const monk14 = evaluate(withClassAt(makeHero(), "monk", 14), OPTS).built;
    expect(monk14.immunities).toContain("poison");
    expect(monk14.conditionImmunities).toContain("poisoned");
    expect([...monk14.savingThrowProficiencies].sort()).toEqual(["cha", "con", "dex", "int", "str", "wis"]);
    expect(evaluate(select(withClassAt(makeHero(), "monk", 18), ["armor"], "shield", OPTS), OPTS).built.speed).toBe(30);

    // Rogue Sneak Attack 1d6..10d6 & Slippery Mind (WIS save at L15)
    expect(evaluate(withClassAt(makeHero(), "rogue", 1), OPTS).built.sneakAttackDice).toBe(1);
    const rogue19 = evaluate(withClassAt(makeHero(), "rogue", 19), OPTS).built;
    expect(rogue19.sneakAttackDice).toBe(10);
    expect(rogue19.savingThrowProficiencies).toContain("wis");

    // Bard Jack of All Trades & Champion Remarkable Athlete
    const bard5 = evaluate(withClassAt(makeHero({ dex: 14, int: 10 }), "bard", 5), OPTS).built;
    expect(bard5.skillBonuses.arcana).toBe(1); // floor(3/2)
    expect(bard5.initiative).toBe(3); // +2 DEX + 1 JOAT
    const champ11 = withSubclass(withClassAt(makeHero({ dex: 14 }), "fighter", 11), "fighter", 3, "martial-archetype", "champion");
    const c11 = evaluate(champ11, OPTS).built;
    expect(c11.skillBonuses.stealth).toBe(4); // +2 DEX + ceil(4/2)
    expect(c11.initiative).toBe(4);

    // Paladin Aura of Protection (+CHA min 1 to all saves) & Aura of Courage (frightened immunity)
    const pal10 = evaluate(withClassAt(makeHero({ cha: 18, dex: 10 }), "paladin", 10), OPTS).built;
    expect(pal10.saveBonuses.dex).toBe(4);
    expect(pal10.conditionImmunities).toContain("frightened");
  });

  it("grants Domain, Circle, Oath, and Fiend subclass spells plus Wizard Spell Mastery & Signature Spells", () => {
    // Life Domain Cleric 5
    const life = evaluate(withSubclass(withClassAt(makeHero(), "cleric", 5), "cleric", 1, "divine-domain", "life-domain"), OPTS).built;
    const clericSc = life.spellcasting.find((s) => s.classKey === "cleric")!;
    expect(clericSc.alwaysPrepared).toEqual(
      expect.arrayContaining(["bless", "cure-wounds", "lesser-restoration", "spiritual-weapon", "beacon-of-hope", "revivify"]),
    );

    // Circle of the Land (Arctic) Druid 5
    let druid = withSubclass(withClassAt(makeHero(), "druid", 5), "druid", 2, "druid-circle", "circle-of-the-land");
    druid = select(druid, ["class", "druid", "levels", "level-2", "druid-circle", "circle-of-the-land", "land-type"], "arctic", OPTS);
    const druidSc = evaluate(druid, OPTS).built.spellcasting.find((s) => s.classKey === "druid")!;
    expect(druidSc.alwaysPrepared).toEqual(expect.arrayContaining(["hold-person", "spike-growth", "sleet-storm", "slow"]));

    // Oath of Devotion Paladin 5
    const dev = evaluate(withSubclass(withClassAt(makeHero(), "paladin", 5), "paladin", 3, "sacred-oath", "oath-of-devotion"), OPTS).built;
    expect(dev.spellcasting.find((s) => s.classKey === "paladin")?.alwaysPrepared).toEqual(
      expect.arrayContaining(["protection-from-evil-and-good", "sanctuary", "lesser-restoration", "zone-of-truth"]),
    );

    // The Fiend Warlock level-gates expanded spells: L1 gets burning-hands/command only; L5 unlocks fireball
    const fiendL1 = withSubclass(withClassAt(makeHero(), "warlock", 1), "warlock", 1, "otherworldly-patron", "the-fiend");
    const l1Spells = evaluate(fiendL1, OPTS).selections.find((s) => s.key === "warlock-spells-known")!;
    expect(l1Spells.options.find((o) => o.key === "burning-hands")).toMatchObject({ available: true, hidden: false });
    expect(l1Spells.options.find((o) => o.key === "command")).toMatchObject({ available: true, hidden: false });
    expect(l1Spells.options.find((o) => o.key === "fireball")).toMatchObject({ available: false, hidden: true });
    expect(l1Spells.options.find((o) => o.key === "flame-strike")).toMatchObject({ available: false, hidden: true });
    expect(() => select(fiendL1, ["class", "warlock", "warlock-spells-known"], "fireball", OPTS)).toThrow();
    const withBurningHands = select(fiendL1, ["class", "warlock", "warlock-spells-known"], "burning-hands", OPTS);
    expect(evaluate(withBurningHands, OPTS).built.spellcasting[0].spells).toContain("burning-hands");

    const fiendL5 = evaluate(withSubclass(withClassAt(makeHero(), "warlock", 5), "warlock", 1, "otherworldly-patron", "the-fiend"), OPTS);
    const l5Spells = fiendL5.selections.find((s) => s.key === "warlock-spells-known")!;
    expect(l5Spells.options.find((o) => o.key === "fireball")).toMatchObject({ available: true, hidden: false });
    expect(l5Spells.options.find((o) => o.key === "flame-strike")).toMatchObject({ available: false, hidden: true });

    // Wizard 20 offers Spell Mastery (L18) and Signature Spells (L20)
    const wiz20 = evaluate(withClassAt(makeHero(), "wizard", 20), OPTS);
    expect(wiz20.selections.some((s) => s.key === "spell-mastery-level-1-spell")).toBe(true);
    expect(wiz20.selections.some((s) => s.key === "spell-mastery-level-2-spell")).toBe(true);
    expect(wiz20.selections.some((s) => s.key === "signature-spells")).toBe(true);
  });

  it("supports +2 single-ability ASI via allowDuplicates and sets default kind/tags on spell, skill, and tool choices", () => {
    let fighter = withClassAt(makeHero({ str: 14 }), "fighter", 4);
    const asiPath = ["class", "fighter", "levels", "level-4", "asi-or-feat", "ability-score-improvement", "asi"];
    fighter = select(fighter, ["class", "fighter", "levels", "level-4", "asi-or-feat"], "ability-score-improvement", OPTS);
    fighter = select(fighter, asiPath, "str", OPTS);
    fighter = select(fighter, asiPath, "str", OPTS);
    expect(evaluate(fighter, OPTS).built.abilities.str).toBe(16);
    fighter = deselect(fighter, asiPath, "str", OPTS);
    expect(evaluate(fighter, OPTS).built.abilities.str).toBe(15);

    const bard10 = evaluate(withSubclass(withClassAt(makeHero(), "bard", 10), "bard", 3, "bard-college", "college-of-lore"), OPTS);
    const secrets = bard10.selections.find((s) => s.key === "bard-magical-secrets");
    expect(secrets?.kind).toBe("spell");
    expect(secrets?.tags).toContain("spell");
    expect(bard10.selections.find((s) => s.key === "tool-selection--:musical-instruments")?.kind).toBe("tool");
    expect(bard10.selections.find((s) => s.key === "skill-proficiency" && s.path.includes("college-of-lore"))?.kind).toBe("skill");
  });
});

describe("SRD 5.1 class & subclass prose and 1-20 level tables via listRecords / getRecord", () => {
  it("returns full descriptions, Compendium prose, and 20-row level tables without trial-character simulation", () => {
    expect(listRecords("classes", OPTS)).toHaveLength(12);
    expect(listRecords("subclasses", OPTS)).toHaveLength(12);

    for (const key of ALL_CLASSES) {
      const rec = getRecord("classes", key, OPTS);
      expect(rec?.description?.length).toBeGreaterThan(20);
      expect(rec?.table?.rows).toHaveLength(20);
      expect(rec?.table?.columns[0]).toBe("Level");
      expect(rec?.features?.every((f) => f.text.length > 0)).toBe(true);
    }

    for (const key of ALL_SUBCLASSES) {
      const rec = getRecord("subclasses", key, OPTS);
      expect(rec?.description?.length).toBeGreaterThan(20);
      expect(rec?.features?.length).toBeGreaterThan(0);
      expect(rec?.features?.every((f) => f.text.length > 0)).toBe(true);
    }

    // Verify [[type:key|text]] Compendium cross-links are preserved directly in srd51.json prose
    expect(getRecord("classes", "barbarian", OPTS)?.features?.some((f) => f.text.includes("[[subclasses:path-of-the-berserker|"))).toBe(true);
    expect(getRecord("subclasses", "circle-of-the-land", OPTS)?.features?.some((f) => f.text.includes("[[spells:hold-person|"))).toBe(true);
  });
});
