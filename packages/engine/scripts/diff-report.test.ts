import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { evaluate as evaluateDmv, importCharacter as importDmvCharacter } from "@pubdoor/dmv";
import { afterEach, describe, expect, it } from "vitest";
import { evaluate } from "../src/facade.ts";
import {
  classifyKnownDifference,
  KNOWN_DIFFERENCE_DESCRIPTIONS,
  type KnownDiffContext,
  type KnownDifferenceCode,
  type KnownDifferenceTag,
} from "./diff-classify.ts";
import {
  compareBuiltSheets,
  computeDmvTotalWeight,
  extractKnownDiffContext,
  type ProjectedSheet,
  projectDmvSheet,
  projectEngineSheet,
  type SheetGroup,
  TRACKED_SHEET_FIELDS,
} from "./diff-compare.ts";
import {
  type CharacterDiffReport,
  type DiffReportResult,
  discoverFixtures,
  executeDiffCli,
  type FixtureDescriptor,
  formatCharacterMarkdown,
  formatStdout,
  formatSummaryMarkdown,
  parseDiffCliArgs,
  type RunDiffReportOptions,
  runDiffReport,
  writeDiffReport,
} from "./diff-report.ts";
import { stripTransitKeyword, transitToEntity2014 } from "./diff-transit.ts";
import { REPO_ROOT } from "./generate-corpus.ts";

const STRICT_SHIELD_ONLY = {
  "~:orcpub.entity.strict/selections": [
    {
      "~:orcpub.entity.strict/key": "~:ability-scores",
      "~:orcpub.entity.strict/option": {
        "~:orcpub.entity.strict/key": "~:standard-scores",
        "~:orcpub.entity.strict/map-value": {
          "~:orcpub.dnd.e5.character/str": 15,
          "~:orcpub.dnd.e5.character/dex": 14,
          "~:orcpub.dnd.e5.character/con": 13,
          "~:orcpub.dnd.e5.character/int": 12,
          "~:orcpub.dnd.e5.character/wis": 10,
          "~:orcpub.dnd.e5.character/cha": 8,
        },
      },
    },
    {
      "~:orcpub.entity.strict/key": "~:armor",
      "~:orcpub.entity.strict/options": [
        {
          "~:orcpub.entity.strict/key": "~:shield",
          "~:orcpub.entity.strict/map-value": {
            "~:orcpub.dnd.e5.character.equipment/equipped?": true,
            "~:orcpub.dnd.e5.character.equipment/quantity": 1,
          },
        },
      ],
    },
  ],
};

const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "orc-alchemy-diff-report-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

describe("transitToEntity2014", () => {
  it("strips Transit prefixes and namespaces, ignores :db/id, and unwraps ~#set", () => {
    expect(stripTransitKeyword("~:orcpub.dnd.e5.character/str")).toBe("str");
    expect(stripTransitKeyword("~:fighter")).toBe("fighter");
    expect(stripTransitKeyword("plain")).toBe("plain");

    const entity = transitToEntity2014({
      "~:db/id": 123,
      "~:orcpub.entity.strict/selections": [
        {
          "~:db/id": 124,
          "~:orcpub.entity.strict/key": "~:ability-scores",
          "~:orcpub.entity.strict/option": {
            "~:orcpub.entity.strict/key": "~:standard-scores",
            "~:orcpub.entity.strict/map-value": {
              "~:db/id": 125,
              "~:orcpub.dnd.e5.character/str": 15,
              "~:dex": 14,
              "~:con": 13,
              "~:int": 12,
              "~:wis": 10,
              "~:cha": 8,
            },
          },
        },
        {
          "~:orcpub.entity.strict/key": "~:equipment",
          "~:orcpub.entity.strict/options": {
            "~#set": [
              {
                "~:orcpub.entity.strict/key": "~:incense",
                "~:orcpub.entity.strict/map-value": {
                  "~:db/id": 126,
                  "~:orcpub.dnd.e5.character.equipment/quantity": "5",
                },
              },
            ],
          },
        },
      ],
      "~:orcpub.entity.strict/values": {
        "~:db/id": 127,
        "~:orcpub.dnd.e5.character/character-name": "",
        "~:orcpub.dnd.e5.character/worn-armor": "~:chain-mail",
        "~:orcpub.dnd.e5.character/wielded-shield": "~:shield",
        "~:orcpub.dnd.e5.character/main-hand-weapon": "~:longsword",
        "~:orcpub.dnd.e5.character/off-hand-weapon": null,
        "~:orcpub.dnd.e5.character/attuned-magic-items": { "~#set": ["~:ring-of-protection"] },
        "~:custom-equipment": [{ "~:name": "Relic", "~:quantity": "2", "~:weight": "1½ lb.", "~:equipped?": true }],
      },
    });

    expect(entity.selections[0].option?.value).toEqual({ str: 15, dex: 14, con: 13, int: 12, wis: 10, cha: 8 });
    expect(entity.selections[1].options?.[0]).toEqual({ key: "incense", value: { quantity: 5, equipped: false } });
    expect(entity.values).toEqual({
      name: "",
      wornArmor: "chain-mail",
      wieldedShield: "shield",
      mainHandWeapon: "longsword",
      offHandWeapon: null,
      attunedItems: ["ring-of-protection"],
      customItems: [{ name: "Relic", quantity: 2, equipped: true, weight: 1.5 }],
    });
  });

  it("handles legacy fixtures R3 through R9 including zero int-value, string quantities, and unqualified keys", () => {
    const r4Raw = JSON.parse(readFileSync(resolve(REPO_ROOT, "fixtures/legacy/r4-zero-int-value.strict.json"), "utf8"));
    const r4 = transitToEntity2014(r4Raw);
    expect(r4.values?.name).toBe("");
    const fighter = r4.selections.find((s) => s.key === "class")?.options?.[0];
    const level2 = fighter?.selections?.find((s) => s.key === "levels")?.options?.find((o) => o.key === "level-2");
    const hpRoll = level2?.selections?.find((s) => s.key === "hit-points")?.option;
    expect(hpRoll).toEqual({ key: "roll", value: 0 });

    const r6Raw = JSON.parse(readFileSync(resolve(REPO_ROOT, "fixtures/legacy/r6-quantity-string.strict.json"), "utf8"));
    const r6 = transitToEntity2014(r6Raw);
    const incense = r6.selections.find((s) => s.key === "equipment")?.options?.find((o) => o.key === "incense");
    expect(incense?.value).toEqual({ quantity: 5, equipped: true, starting: "background" });

    const r7Raw = JSON.parse(readFileSync(resolve(REPO_ROOT, "fixtures/legacy/r7-unqualified-keys.strict.json"), "utf8"));
    const r7 = transitToEntity2014(r7Raw);
    expect(r7.values?.name).toBe("Durga Anvilmar");
    expect(r7.values?.customItems).toEqual([{ name: "Clan signet", quantity: 1, equipped: true }]);
    expect(r7.selections.find((s) => s.key === "ability-scores")?.option?.value).toEqual({ str: 16, dex: 12, con: 15, int: 10, wis: 13, cha: 8 });

    for (const name of ["r3-slots-used-vectors", "r5-xps-string", "r5-xps-blank-string", "r8-unresolved-keys", "r9-duplicate-options"]) {
      const raw = JSON.parse(readFileSync(resolve(REPO_ROOT, `fixtures/legacy/${name}.strict.json`), "utf8"));
      expect(() => transitToEntity2014(raw)).not.toThrow();
    }
  });

  it("throws a descriptive error on invalid Transit strict entity inputs", () => {
    expect(() => transitToEntity2014(null)).toThrow(/expected a JSON object/i);
    expect(() => transitToEntity2014([])).toThrow(/expected a JSON object/i);
    expect(() => transitToEntity2014({})).toThrow(/missing.*selections/i);
    expect(() => transitToEntity2014({ "~:orcpub.entity.strict/selections": [{}] })).toThrow(/missing keyword key/i);
  });
});

describe("classifyKnownDifference and sheet comparison", () => {
  const emptyContext: KnownDiffContext = {
    missingWeightItems: [],
    expectedMissingWeightDelta: 0,
    customWeightDelta: 0,
    duelingWeapons: [],
    isDragonborn: false,
    mysticArcanumSpells: [],
    innateSources: [],
  };

  it("classifies every documented known intentional difference code", () => {
    const expectCode = (tag: KnownDifferenceTag | undefined, code: KnownDifferenceCode) => {
      expect(tag?.code).toBe(code);
      expect(KNOWN_DIFFERENCE_DESCRIPTIONS[code]).toBeTruthy();
    };

    expectCode(
      classifyKnownDifference(
        {
          group: "spells",
          field: "spellsKnown",
          dmv: [{ source: "druid", key: "cure-wounds" }],
          engine: [
            { source: "druid", key: "cure-wounds" },
            { source: "druid", key: "tsunami" },
          ],
        },
        emptyContext,
      ),
      "ORC-277",
    );

    expectCode(classifyKnownDifference({ group: "cantripAttacks", field: "cantripAttacks", dmv: [], engine: [{ key: "fire-bolt" }] }, emptyContext), "ORC-277");

    expectCode(
      classifyKnownDifference(
        {
          group: "spells",
          field: "spellsKnown",
          dmv: [{ source: "tiefling", key: "thaumaturgy" }],
          engine: [
            { source: "tiefling", key: "thaumaturgy" },
            { source: "tiefling", key: "hellish-rebuke" },
          ],
        },
        { ...emptyContext, innateSources: ["tiefling"] },
      ),
      "ORC-494",
    );

    expectCode(
      classifyKnownDifference(
        {
          group: "spells",
          field: "spellsKnown",
          dmv: [{ source: "warlock", key: "foresight" }],
          engine: [{ source: "mystic-arcanum", key: "foresight" }],
        },
        { ...emptyContext, mysticArcanumSpells: ["foresight"] },
      ),
      "ORC-494",
    );

    expectCode(
      classifyKnownDifference(
        {
          group: "spells",
          field: "spellModifiers",
          dmv: { tiefling: { ability: "cha", saveDc: 11, attackBonus: 3 } },
          engine: { tiefling: { ability: "cha", saveDc: 12, attackBonus: 4 } },
        },
        { ...emptyContext, innateSources: ["tiefling"] },
      ),
      "ORC-494",
    );

    expectCode(
      classifyKnownDifference(
        {
          group: "attacks",
          field: "specialAttacks",
          dmv: [{ name: "Breath Weapon", damage: "2d6", damageType: "acid", save: "dex", saveDc: 12 }],
          engine: [{ name: "Breath Weapon", damage: "3d6", damageType: "acid", save: "dex", saveDc: 13 }],
        },
        { ...emptyContext, isDragonborn: true },
      ),
      "ORC-495",
    );

    expectCode(
      classifyKnownDifference(
        {
          group: "classResources",
          field: "classResources",
          dmv: [{ name: "Breath Weapon", max: 1, recharge: "long-rest" }],
          engine: [{ name: "Breath Weapon", max: 1, recharge: "short-rest" }],
        },
        { ...emptyContext, isDragonborn: true },
      ),
      "ORC-495",
    );

    expectCode(
      classifyKnownDifference(
        {
          group: "carryingCapacity",
          field: "itemUses",
          dmv: [],
          engine: [{ id: "item/equipment/healers-kit", key: "healers-kit", consumed: false, uses: { amount: 10 } }],
        },
        emptyContext,
      ),
      "ORC-527",
    );

    expectCode(
      classifyKnownDifference(
        { group: "carryingCapacity", field: "totalWeight", dmv: 0, engine: 6 },
        { ...emptyContext, missingWeightItems: ["shield (6 lb.)"], expectedMissingWeightDelta: 6 },
      ),
      "ORC-528",
    );

    expectCode(
      classifyKnownDifference(
        {
          group: "ac",
          field: "armorClassOptions",
          dmv: [
            { armor: "leather", shield: null, ac: 13 },
            { armor: null, shield: null, ac: 13 },
          ],
          engine: [
            { armor: null, shield: null, ac: 13 },
            { armor: "leather", shield: null, ac: 13 },
          ],
        },
        emptyContext,
      ),
      "tie-break-first-use",
    );
  });

  it("does not over-classify ORC-528, ORC-495, or ORC-494 when engine data is missing or other items differ", () => {
    // ORC-528: delta does not match missing-item weight delta even when carrying a shield.
    expect(
      classifyKnownDifference(
        { group: "carryingCapacity", field: "totalWeight", dmv: 130.5, engine: 6 },
        { ...emptyContext, missingWeightItems: ["shield (6 lb.)"], expectedMissingWeightDelta: 6 },
      ),
    ).toBeUndefined();

    // ORC-495: engine has empty specialAttacks / classResources, or another special attack differs on a Dragonborn.
    expect(
      classifyKnownDifference(
        {
          group: "attacks",
          field: "specialAttacks",
          dmv: [{ name: "Breath Weapon", damage: "2d6", damageType: "acid", save: "dex", saveDc: 12 }],
          engine: [],
        },
        { ...emptyContext, isDragonborn: true },
      ),
    ).toBeUndefined();
    expect(
      classifyKnownDifference(
        {
          group: "classResources",
          field: "classResources",
          dmv: [{ name: "Breath Weapon", max: 1, recharge: "long-rest" }],
          engine: [],
        },
        { ...emptyContext, isDragonborn: true },
      ),
    ).toBeUndefined();
    expect(
      classifyKnownDifference(
        {
          group: "attacks",
          field: "specialAttacks",
          dmv: [
            { name: "Breath Weapon", damage: "2d6", damageType: "acid", save: "dex", saveDc: 12 },
            { name: "Martial Arts", damage: "1d4", damageType: "bludgeoning", save: null, saveDc: null },
          ],
          engine: [{ name: "Breath Weapon", damage: "3d6", damageType: "acid", save: "dex", saveDc: 13 }],
        },
        { ...emptyContext, isDragonborn: true },
      ),
    ).toBeUndefined();

    // ORC-494: engine has empty spellsKnown or empty spellModifiers.
    expect(
      classifyKnownDifference(
        { group: "spells", field: "spellsKnown", dmv: [{ source: "tiefling", key: "thaumaturgy" }], engine: [] },
        { ...emptyContext, innateSources: ["tiefling"] },
      ),
    ).toBeUndefined();
    expect(
      classifyKnownDifference(
        { group: "spells", field: "spellsKnown", dmv: [{ source: "warlock", key: "foresight" }], engine: [] },
        { ...emptyContext, mysticArcanumSpells: ["foresight"] },
      ),
    ).toBeUndefined();
    expect(
      classifyKnownDifference(
        { group: "spells", field: "spellModifiers", dmv: { tiefling: { ability: "cha", saveDc: 11, attackBonus: 3 } }, engine: {} },
        { ...emptyContext, innateSources: ["tiefling"] },
      ),
    ).toBeUndefined();
  });

  it("compares unarmoredArmorClass and active armorClass semantically on an armored character", () => {
    const strictArmored = {
      ...STRICT_SHIELD_ONLY,
      "~:orcpub.entity.strict/selections": [
        ...STRICT_SHIELD_ONLY["~:orcpub.entity.strict/selections"].slice(0, 1),
        {
          "~:orcpub.entity.strict/key": "~:armor",
          "~:orcpub.entity.strict/options": [
            { "~:orcpub.entity.strict/key": "~:chain-mail", "~:orcpub.entity.strict/map-value": { "~:orcpub.dnd.e5.character.equipment/quantity": 1 } },
            { "~:orcpub.entity.strict/key": "~:shield", "~:orcpub.entity.strict/map-value": { "~:orcpub.dnd.e5.character.equipment/quantity": 1 } },
          ],
        },
      ],
      "~:orcpub.entity.strict/values": {
        "~:orcpub.dnd.e5.character/worn-armor": "~:chain-mail",
        "~:orcpub.dnd.e5.character/wielded-shield": "~:shield",
      },
    };
    const dmvBuilt = evaluateDmv(importDmvCharacter(strictArmored).entity).built;
    const engineBuilt = evaluate(transitToEntity2014(strictArmored), { rules: "2014" }).built;
    const projectedDmv = projectDmvSheet(dmvBuilt);
    const projectedEngine = projectEngineSheet(engineBuilt);

    expect(projectedDmv.unarmoredArmorClass).toBe(12);
    expect(projectedEngine.unarmoredArmorClass).toBe(12);
    expect(projectedDmv.armorClass).toBe(18);
    expect(projectedEngine.armorClass).toBe(18);
    expect(compareBuiltSheets(dmvBuilt, engineBuilt).filter((d) => d.field === "unarmoredArmorClass" || d.field === "armorClass")).toEqual([]);
  });

  it("tags Shield 6 lb. weight difference (ORC-528) between DMV and engine on a targeted character carrying a shield", () => {
    const dmvBuilt = evaluateDmv(importDmvCharacter(STRICT_SHIELD_ONLY).entity).built;
    const engineBuilt = evaluate(transitToEntity2014(STRICT_SHIELD_ONLY), { rules: "2014" }).built;

    expect(computeDmvTotalWeight(dmvBuilt)).toBe(0);
    expect(engineBuilt.totalWeight).toBe(6);

    const projectedDmv: ProjectedSheet = projectDmvSheet(dmvBuilt);
    const projectedEngine: ProjectedSheet = projectEngineSheet(engineBuilt);
    expect(projectedDmv.totalWeight).toBe(0);
    expect(projectedEngine.totalWeight).toBe(6);

    const ctx = extractKnownDiffContext(dmvBuilt, engineBuilt);
    expect(ctx.missingWeightItems).toContain("shield (6 lb.)");
    expect(ctx.expectedMissingWeightDelta).toBe(6);

    const diffs = compareBuiltSheets(dmvBuilt, engineBuilt);
    const weightDiff = diffs.find((d) => d.field === "totalWeight");
    expect(weightDiff).toBeDefined();
    expect(weightDiff?.dmv).toBe(0);
    expect(weightDiff?.engine).toBe(6);
    expect(weightDiff?.intentional?.code).toBe("ORC-528");
  });
});

describe("parseDiffCliArgs and discoverFixtures", () => {
  it("parses defaults and explicit CLI flags and rejects invalid flags", () => {
    expect(parseDiffCliArgs([], "/repo")).toEqual({ corpusDir: resolve("/repo", "fixtures/corpus"), suite: "all", quiet: false });
    expect(parseDiffCliArgs(["--out", "/tmp/report", "--corpus-dir", "/tmp/corpus", "--suite", "golden", "--quiet"], "/repo")).toEqual({
      outDir: resolve("/tmp/report"),
      corpusDir: resolve("/tmp/corpus"),
      suite: "golden",
      quiet: true,
    });
    expect(() => parseDiffCliArgs(["--suite", "invalid"])).toThrow(/Invalid --suite/);
    expect(() => parseDiffCliArgs(["--out"])).toThrow(/Missing value/);
    expect(() => parseDiffCliArgs(["--bogus"])).toThrow(/Unknown argument/);
  });

  it("discovers all 14 golden, 11 legacy, and 60 committed corpus fixtures", () => {
    const all: FixtureDescriptor[] = discoverFixtures();
    expect(all.filter((f) => f.suite === "golden")).toHaveLength(14);
    expect(all.filter((f) => f.suite === "legacy")).toHaveLength(11);
    expect(all.filter((f) => f.suite === "corpus")).toHaveLength(60);
    expect(all).toHaveLength(85);
  });
});

describe("2014 difference report end-to-end (ORC-239 scenarios)", () => {
  it("evaluates all 85 golden, legacy, and corpus characters cleanly, exits 0, prints per-character and grouped summaries, and writes --out files", () => {
    const outDir = makeTempDir();
    const { exitCode, stdout, stderr, report } = executeDiffCli(["--out", outDir]);

    expect(exitCode).toBe(0);
    expect(stderr).toBe("");
    expect(report.errors).toEqual([]);
    expect(report.suiteCounts).toEqual({ golden: 14, legacy: 11, corpus: 60 });
    expect(report.totalCharacters).toBe(85);
    expect(report.evaluatedCount).toBe(85);

    const coveredGroups = new Set<SheetGroup>(report.fieldSummary.map((row) => row.group));
    const expectedGroups: SheetGroup[] = [
      "abilities",
      "classes",
      "ac",
      "hp",
      "hitDice",
      "speeds",
      "proficiencies",
      "attacks",
      "cantripAttacks",
      "spells",
      "slots",
      "pactSlots",
      "features",
      "classResources",
      "carryingCapacity",
    ];
    expect(coveredGroups).toEqual(new Set(expectedGroups));
    expect(report.fieldSummary).toHaveLength(TRACKED_SHEET_FIELDS.length);

    const fighter1: CharacterDiffReport | undefined = report.characters.find((c) => c.suite === "golden" && c.name === "fighter-1");
    expect(fighter1).toBeDefined();
    expect(stdout).toContain("[golden/fighter-1]");
    expect(stdout).toContain("Grouped by sheet field:");

    expect(existsSync(join(outDir, "summary.md"))).toBe(true);
    expect(existsSync(join(outDir, "report.json"))).toBe(true);
    const charFiles = readdirSync(join(outDir, "characters")).sort();
    expect(charFiles).toHaveLength(85);
    expect(charFiles).toContain("golden-fighter-1.md");
    expect(readFileSync(join(outDir, "summary.md"), "utf8")).toContain("85/85");
    const parsedJson = JSON.parse(readFileSync(join(outDir, "report.json"), "utf8")) as DiffReportResult;
    expect(parsedJson.totalCharacters).toBe(85);
    expect(parsedJson.errors).toEqual([]);
  }, 60_000);

  it("prints ORC-528 and exits 0 end-to-end for a Shield-carrying corpus character with a genuine +6 lb. delta (Scenario 4)", () => {
    const tempCorpusDir = makeTempDir();
    const outDir = makeTempDir();
    writeFileSync(join(tempCorpusDir, "shield-bearer.strict.json"), `${JSON.stringify(STRICT_SHIELD_ONLY)}\n`, "utf8");
    writeFileSync(join(tempCorpusDir, "shield-bearer.meta.json"), '{"name":"shield-bearer","orcbrew":[]}\n', "utf8");

    const { exitCode, stdout, stderr, report } = executeDiffCli(["--suite", "corpus", "--corpus-dir", tempCorpusDir, "--out", outDir]);

    expect(exitCode).toBe(0);
    expect(stderr).toBe("");
    expect(report.errors).toEqual([]);
    expect(report.characters).toHaveLength(1);
    const weightDiff = report.characters[0]?.diffs.find((d) => d.field === "totalWeight");
    expect(weightDiff?.dmv).toBe(0);
    expect(weightDiff?.engine).toBe(6);
    expect(weightDiff?.intentional?.code).toBe("ORC-528");
    expect(stdout).toContain("[corpus/shield-bearer]");
    expect(stdout).toContain("ORC-528");
    expect(readFileSync(join(outDir, "summary.md"), "utf8")).toContain("ORC-528");
  }, 30_000);

  it("exits non-zero and names the failing character and error when evaluate() throws", () => {
    const failingName = "srd-fighter-1-half-elf";
    const options: RunDiffReportOptions = {
      suite: "corpus",
      evaluateEngine: (entity, fixture) => {
        if (fixture.name === failingName) {
          throw new Error("Simulated evaluation explosion");
        }
        return evaluate(entity, { rules: "2014" });
      },
    };

    const report = runDiffReport(options);
    expect(report.errors).toHaveLength(1);
    expect(report.errors[0]).toMatchObject({
      suite: "corpus",
      name: failingName,
      engine: "engine",
      stage: "evaluate",
      message: "Simulated evaluation explosion",
    });

    const cliResult = executeDiffCli(["--suite", "corpus", "--quiet"], { evaluateEngine: options.evaluateEngine });
    expect(cliResult.exitCode).toBe(1);
    expect(cliResult.stderr).toContain(`corpus/${failingName}`);
    expect(cliResult.stderr).toContain("Simulated evaluation explosion");

    const failedChar = report.characters.find((c) => c.name === failingName)!;
    expect(formatCharacterMarkdown(failedChar)).toContain("Simulated evaluation explosion");
    expect(formatSummaryMarkdown(report)).toContain(`corpus/${failingName}`);
    expect(formatStdout(report, true)).toContain("1 error(s)");

    const outDir = makeTempDir();
    writeDiffReport(report, outDir);
    expect(readFileSync(join(outDir, "characters", `corpus-${failingName}.md`), "utf8")).toContain("FAILED");
  }, 30_000);

  it("exits non-zero from the CLI subprocess when a corpus fixture fails to import", () => {
    const badCorpusDir = makeTempDir();
    writeFileSync(join(badCorpusDir, "broken-char.strict.json"), '{"not":"a strict entity"}\n', "utf8");
    writeFileSync(join(badCorpusDir, "broken-char.meta.json"), '{"name":"broken-char","orcbrew":[]}\n', "utf8");

    const proc = spawnSync(
      "bun",
      [resolve(REPO_ROOT, "packages/engine/scripts/diff-report.ts"), "--suite", "corpus", "--corpus-dir", badCorpusDir, "--quiet"],
      {
        encoding: "utf8",
      },
    );

    expect(proc.status).toBe(1);
    expect(proc.stderr).toContain("corpus/broken-char");
  }, 30_000);
});
