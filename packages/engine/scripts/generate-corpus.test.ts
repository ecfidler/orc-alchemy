import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { type Built2014, evaluate, parseOrcbrew, reconcileMissingContent } from "@pubdoor/dmv";
import { afterEach, describe, expect, it } from "vitest";
import {
  buildCorpusCases,
  CI_CORPUS_SIZE,
  CORPUS_LEVELS,
  curatedCorpusCases,
  DEFAULT_BASE_SEED,
  LARGE_CORPUS_SIZE,
  SRD_CLASSES,
  SRD_RACES,
} from "./corpus-cases.ts";
import {
  type CorpusMeta,
  canonicalJson,
  checkCorpus,
  DEFAULT_ORCBREW_DIR,
  generateCorpus,
  generateCorpusCase,
  parseCliArgs,
  REPO_ROOT,
  readDmvVersion,
  writeCorpus,
} from "./generate-corpus.ts";

const CORPUS_DIR = resolve(REPO_ROOT, "fixtures/corpus");
const CLASS_RESOURCES = ["Rage", "Bardic Inspiration", "Channel Divinity", "Wild Shape", "Ki", "Sorcery Points", "Lay on Hands"] as const;
const EXPECTED_ORCBREW_PACKS = [
  "warlock-test-content.orcbrew",
  "scaled-uses.orcbrew",
  "community-mezzoloth-race.orcbrew",
  "community-dandwiki-star-elf.orcbrew",
  "community-gmbinder-homebrew.orcbrew",
  "duplicate-external-b.orcbrew",
] as const;

const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "orc-alchemy-corpus-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

function loadHomebrewForTest(packs: readonly string[], cache: Map<string, Record<string, object>>): Record<string, object> | undefined {
  if (packs.length === 0) return undefined;
  const key = packs.join("|");
  const cached = cache.get(key);
  if (cached) return cached;

  let existing: Record<string, object> | undefined;
  for (const pack of packs) {
    const text = readFileSync(resolve(DEFAULT_ORCBREW_DIR, pack), "utf8");
    const parsed = parseOrcbrew(text, existing ? { name: pack.replace(/\.orcbrew$/, ""), existing } : { name: pack.replace(/\.orcbrew$/, "") });
    if (!parsed.success || !parsed.data) {
      throw new Error(`Failed to parse ${pack}`);
    }
    existing = parsed.data;
  }
  if (!existing) throw new Error("Expected parsed homebrew data");
  cache.set(key, existing);
  return existing;
}

describe("parseCliArgs", () => {
  it("uses CI defaults with fixtures/corpus output", () => {
    const parsed = parseCliArgs([], "/repo");
    expect(parsed).toEqual({
      size: CI_CORPUS_SIZE,
      sizeArg: "ci",
      seed: DEFAULT_BASE_SEED,
      outDir: resolve("/repo", "fixtures/corpus"),
      check: false,
    });
  });

  it("routes --size large and numeric sizes to fixtures/corpus/local by default", () => {
    const large = parseCliArgs(["--size", "large"], "/repo");
    expect(large.size).toBe(LARGE_CORPUS_SIZE);
    expect(large.outDir).toBe(resolve("/repo", "fixtures/corpus/local"));

    const numeric = parseCliArgs(["--size", "75", "--seed", "12345", "--check"], "/repo");
    expect(numeric.size).toBe(75);
    expect(numeric.seed).toBe(12345);
    expect(numeric.check).toBe(true);
    expect(numeric.outDir).toBe(resolve("/repo", "fixtures/corpus/local"));
  });

  it("accepts an explicit --out override and rejects invalid flags", () => {
    const custom = parseCliArgs(["--size", "10", "--out", "/tmp/my-corpus"], "/repo");
    expect(custom.outDir).toBe(resolve("/tmp/my-corpus"));

    expect(() => parseCliArgs(["--size", "0"])).toThrow();
    expect(() => parseCliArgs(["--size", "small"])).toThrow();
    expect(() => parseCliArgs(["--seed", "nope"])).toThrow();
    expect(() => parseCliArgs(["--size"])).toThrow();
    expect(() => parseCliArgs(["--unknown"])).toThrow();
  });
});

describe("corpus case specifications", () => {
  it("defines 60 curated cases covering all 12 classes and 9 races at levels 1, 5, 11, and 20", () => {
    const cases = curatedCorpusCases();
    expect(cases).toHaveLength(CI_CORPUS_SIZE);
    expect(new Set(cases.map((entry) => entry.name)).size).toBe(CI_CORPUS_SIZE);

    const srd = cases.filter((entry) => entry.category === "srd");
    const multiclass = cases.filter((entry) => entry.category === "multiclass");
    const orcbrew = cases.filter((entry) => entry.category === "orcbrew");
    expect(srd).toHaveLength(48);
    expect(multiclass).toHaveLength(6);
    expect(orcbrew).toHaveLength(6);

    for (const level of CORPUS_LEVELS) {
      const atLevel = srd.filter((entry) => entry.classes[0].level === level);
      expect(new Set(atLevel.map((entry) => entry.classes[0].classKey))).toEqual(new Set(SRD_CLASSES));
      expect(new Set(atLevel.map((entry) => entry.race))).toEqual(new Set(SRD_RACES));
    }
  });

  it("expands deterministically for large local runs while keeping curated CI cases as a prefix", () => {
    const curated = curatedCorpusCases();
    const largeA = buildCorpusCases(LARGE_CORPUS_SIZE);
    const largeB = buildCorpusCases(LARGE_CORPUS_SIZE);

    expect(largeA).toHaveLength(LARGE_CORPUS_SIZE);
    expect(largeA).toEqual(largeB);
    expect(largeA.slice(0, CI_CORPUS_SIZE)).toEqual(curated);
    expect(new Set(largeA.map((entry) => entry.name)).size).toBe(LARGE_CORPUS_SIZE);
    expect(() => buildCorpusCases(0)).toThrow();
  });
});

describe("corpus determinism and writer checks", () => {
  it("emits byte-identical fixtures across two runs with the same seed and size", () => {
    const dmvVersion = readDmvVersion();
    const curated = curatedCorpusCases();
    const sampleSpecs = [
      curated.find((entry) => entry.name === "srd-barbarian-1-dragonborn")!,
      curated.find((entry) => entry.name === "mc-fighter-3-wizard-2")!,
      curated.find((entry) => entry.name === "orcbrew-warlock-test-drow-5")!,
    ];

    const run1 = sampleSpecs.map((spec) => generateCorpusCase(spec, DEFAULT_BASE_SEED, DEFAULT_ORCBREW_DIR, dmvVersion));
    const run2 = sampleSpecs.map((spec) => generateCorpusCase(spec, DEFAULT_BASE_SEED, DEFAULT_ORCBREW_DIR, dmvVersion));

    const dir1 = makeTempDir();
    const dir2 = makeTempDir();
    writeCorpus(run1, dir1);
    writeCorpus(run2, dir2);

    const files1 = readdirSync(dir1).sort();
    const files2 = readdirSync(dir2).sort();
    expect(files1).toEqual(files2);
    expect(files1).toHaveLength(sampleSpecs.length * 3);

    for (const file of files1) {
      expect(readFileSync(join(dir1, file), "utf8")).toBe(readFileSync(join(dir2, file), "utf8"));
    }

    expect(checkCorpus(run1, dir1)).toEqual({ ok: true, diffs: [] });
  }, 30_000);

  it("detects missing, modified, and extra files in checkCorpus and cleans stale files without touching subdirectories", () => {
    const cases = generateCorpus({ size: 2, seed: DEFAULT_BASE_SEED });
    const outDir = makeTempDir();
    const localSubdir = join(outDir, "local");
    mkdirSync(localSubdir, { recursive: true });
    writeFileSync(join(localSubdir, "keep.meta.json"), "{}\n", "utf8");
    writeFileSync(join(outDir, "stale-old-case.meta.json"), "{}\n", "utf8");

    writeCorpus(cases, outDir);
    expect(existsSync(join(outDir, "stale-old-case.meta.json"))).toBe(false);
    expect(existsSync(join(localSubdir, "keep.meta.json"))).toBe(true);
    expect(checkCorpus(cases, outDir).ok).toBe(true);

    writeFileSync(join(outDir, "extra.meta.json"), "{}\n", "utf8");
    expect(checkCorpus(cases, outDir).ok).toBe(false);
    rmSync(join(outDir, "extra.meta.json"));

    const firstMeta = join(outDir, `${cases[0].name}.meta.json`);
    writeFileSync(firstMeta, "{}\n", "utf8");
    expect(checkCorpus(cases, outDir).ok).toBe(false);
  });
});

interface LoadedCommittedCase {
  metaRaw: string;
  strictRaw: string;
  expectedRaw: string;
  meta: CorpusMeta;
  strict: object;
  built: Built2014;
}

function loadCommittedCases(): { allFiles: string[]; cases: LoadedCommittedCase[] } {
  const allFiles = readdirSync(CORPUS_DIR, { withFileTypes: true })
    .filter((entry) => entry.isFile() && /\.(strict|expected|meta)\.json$/.test(entry.name))
    .map((entry) => entry.name)
    .sort();
  const metaFiles = allFiles.filter((name) => name.endsWith(".meta.json"));

  const cases = metaFiles.map((metaFile) => {
    const metaRaw = readFileSync(join(CORPUS_DIR, metaFile), "utf8");
    const meta = JSON.parse(metaRaw) as CorpusMeta;
    const strictRaw = readFileSync(join(CORPUS_DIR, `${meta.name}.strict.json`), "utf8");
    const expectedRaw = readFileSync(join(CORPUS_DIR, `${meta.name}.expected.json`), "utf8");
    return {
      metaRaw,
      strictRaw,
      expectedRaw,
      meta,
      strict: JSON.parse(strictRaw) as object,
      built: JSON.parse(expectedRaw) as Built2014,
    };
  });

  return { allFiles, cases };
}

function builtFeatureNames(built: Built2014): string[] {
  return [...(built.traits ?? []), ...(built.actions ?? []), ...(built["bonus-actions"] ?? []), ...(built.reactions ?? [])].map((feature) => feature.name);
}

describe("committed CI corpus under fixtures/corpus/", () => {
  it("contains 60 complete, canonical, and fully resolved character fixtures", () => {
    const { allFiles, cases } = loadCommittedCases();
    expect(cases).toHaveLength(CI_CORPUS_SIZE);
    expect(allFiles).toHaveLength(CI_CORPUS_SIZE * 3);

    const dmvVersion = readDmvVersion();
    const packCache = new Map<string, Record<string, object>>();

    for (const item of cases) {
      expect(item.metaRaw).toBe(canonicalJson(item.meta));
      expect(item.strictRaw).toBe(canonicalJson(item.strict));
      expect(item.expectedRaw).toBe(canonicalJson(item.built));
      expect(item.meta.dmvVersion).toBe(dmvVersion);
      expect(item.meta.unfilledSelections).toEqual([]);
      expect(Object.keys(item.meta)).not.toContain("generatedAt");
      expect(Object.keys(item.meta)).not.toContain("timestamp");

      const homebrew = loadHomebrewForTest(item.meta.orcbrew, packCache);
      const reconcile = reconcileMissingContent(item.strict, homebrew);
      expect(reconcile.hasMissing, `${item.meta.name} has unresolved content`).toBe(false);
    }
  });

  it("covers all 12 classes, 9 races at levels 1/5/11/20, multiclassing, all 7 class resources, and 6 .orcbrew packs", () => {
    const { cases } = loadCommittedCases();
    const srdClassesByLevel = new Map<number, Set<string>>();
    const srdRacesByLevel = new Map<number, Set<string>>();
    const foundResources = new Set<string>();
    const foundPacks = new Set<string>();
    let multiclassCount = 0;

    for (const { meta, built } of cases) {
      if (meta.category === "srd") {
        const level = meta.classes[0].level;
        srdClassesByLevel.set(level, (srdClassesByLevel.get(level) ?? new Set()).add(meta.classes[0].classKey));
        srdRacesByLevel.set(level, (srdRacesByLevel.get(level) ?? new Set()).add(meta.race));
      }
      if (meta.classes.length >= 2) multiclassCount++;
      for (const pack of meta.orcbrew) foundPacks.add(pack);

      const featureNames = new Set(builtFeatureNames(built));
      for (const resource of CLASS_RESOURCES) {
        if (featureNames.has(resource)) foundResources.add(resource);
      }
    }

    for (const level of CORPUS_LEVELS) {
      expect(srdClassesByLevel.get(level)).toEqual(new Set(SRD_CLASSES));
      expect(srdRacesByLevel.get(level)).toEqual(new Set(SRD_RACES));
    }
    expect(multiclassCount).toBeGreaterThanOrEqual(6);
    expect(foundResources).toEqual(new Set(CLASS_RESOURCES));
    expect(foundPacks).toEqual(new Set(EXPECTED_ORCBREW_PACKS));
  });

  it("reproduces committed expected.json when re-evaluating representative strict.json fixtures", () => {
    const sampleNames = ["srd-barbarian-5-dwarf", "mc-fighter-3-wizard-2", "orcbrew-scaled-uses-tidecaller-7"];
    const packCache = new Map<string, Record<string, object>>();

    for (const name of sampleNames) {
      const meta = JSON.parse(readFileSync(join(CORPUS_DIR, `${name}.meta.json`), "utf8")) as CorpusMeta;
      const strict = JSON.parse(readFileSync(join(CORPUS_DIR, `${name}.strict.json`), "utf8")) as object;
      const expectedRaw = readFileSync(join(CORPUS_DIR, `${name}.expected.json`), "utf8");
      const homebrew = loadHomebrewForTest(meta.orcbrew, packCache);
      const { built } = evaluate(strict, homebrew ? { homebrew } : {});
      expect(canonicalJson(built)).toBe(expectedRaw);
    }
  });
});
