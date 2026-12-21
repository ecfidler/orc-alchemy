// Generates the deterministic 2014 differential corpus under fixtures/corpus/ from @pubdoor/dmv (ORC-98).
//
// Usage:
//   bun scripts/generate-corpus.ts [--size ci|large|N] [--seed <int>] [--out <dir>] [--check]

import { existsSync, mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  type AvailableSelection,
  addClass,
  addLevel,
  autofill,
  emptyCharacter,
  evaluate,
  type MutationOptions,
  parseOrcbrew,
  select,
  setClass,
  setField,
} from "@pubdoor/dmv";
import {
  type AbilityScoresSpec,
  buildCorpusCases,
  CI_CORPUS_SIZE,
  type ClassLevelSpec,
  type CorpusCaseSpec,
  type CorpusCategory,
  DEFAULT_BASE_SEED,
  LARGE_CORPUS_SIZE,
  multiclassAbilityScores,
} from "./corpus-cases.ts";

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = resolve(SCRIPT_DIR, "../../..");
export const DEFAULT_ORCBREW_DIR = resolve(REPO_ROOT, "fixtures/orcbrew");
const CORPUS_FILE_PATTERN = /\.(strict|expected|meta)\.json$/;

export interface CorpusMeta {
  name: string;
  category: CorpusCategory;
  description: string;
  seed: number;
  dmvVersion: string;
  race: string;
  classes: ClassLevelSpec[];
  orcbrew: string[];
  unfilledSelections: string[][];
}

export interface GeneratedCase {
  name: string;
  strictJson: string;
  expectedJson: string;
  metaJson: string;
  meta: CorpusMeta;
}

export interface CliOptions {
  size: number;
  sizeArg: string;
  seed: number;
  outDir: string;
  check: boolean;
}

export interface CheckResult {
  ok: boolean;
  diffs: string[];
}

function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sortKeys);
  }
  if (value !== null && typeof value === "object") {
    const record = value as Record<string, unknown>;
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(record).sort()) {
      const entry = record[key];
      if (entry !== undefined) {
        sorted[key] = sortKeys(entry);
      }
    }
    return sorted;
  }
  return value;
}

/** Formats JSON with sorted object keys, preserved array order, 2-space indent, and a trailing newline. */
export function canonicalJson(value: unknown): string {
  return `${JSON.stringify(sortKeys(value), null, 2)}\n`;
}

/** Reads the installed `@pubdoor/dmv` package version. */
export function readDmvVersion(): string {
  const require = createRequire(import.meta.url);
  const entryPath = require.resolve("@pubdoor/dmv");
  const pkgPath = resolve(dirname(entryPath), "../package.json");
  const pkg = JSON.parse(readFileSync(pkgPath, "utf8")) as { version?: string };
  if (!pkg.version) {
    throw new Error(`Could not read version from ${pkgPath}`);
  }
  return pkg.version;
}

function toTransitAbilityScores(scores: AbilityScoresSpec): Record<string, number> {
  return {
    "~:orcpub.dnd.e5.character/str": scores.str,
    "~:orcpub.dnd.e5.character/dex": scores.dex,
    "~:orcpub.dnd.e5.character/con": scores.con,
    "~:orcpub.dnd.e5.character/int": scores.int,
    "~:orcpub.dnd.e5.character/wis": scores.wis,
    "~:orcpub.dnd.e5.character/cha": scores.cha,
  };
}

/** Loads and merges one or more `.orcbrew` packs from `orcbrewDir`, reusing `cache` when provided. */
export function loadOrcbrewPacks(
  packs: readonly string[],
  orcbrewDir: string = DEFAULT_ORCBREW_DIR,
  cache: Map<string, Record<string, object>> = new Map(),
): Record<string, object> | undefined {
  if (packs.length === 0) return undefined;
  const cacheKey = `${orcbrewDir}::${packs.join("|")}`;
  const cached = cache.get(cacheKey);
  if (cached) return cached;

  let existing: Record<string, object> | undefined;
  for (const relativePack of packs) {
    const packPath = resolve(orcbrewDir, relativePack);
    const text = readFileSync(packPath, "utf8");
    const name = relativePack.replace(/\.orcbrew$/, "");
    const parsed = parseOrcbrew(text, existing ? { name, existing } : { name });
    if (!parsed.success || !parsed.data) {
      throw new Error(`Failed to parse .orcbrew pack ${relativePack}: ${parsed.log.message}`);
    }
    existing = parsed.data;
  }

  if (!existing) {
    throw new Error(`Loaded zero packs for ${packs.join(", ")}`);
  }
  cache.set(cacheKey, existing);
  return existing;
}

/**
 * Computes unfilled selection paths from `evaluate().selections`, combining `ref` selections
 * across occurrences the same way `entity/combine-selections` does.
 */
export function computeUnfilledSelections(selections: readonly AvailableSelection[]): string[][] {
  const refGroups = new Map<string, { path: string[]; totalMin: number; selectedCount: number; anyRemaining: boolean }>();
  const unfilled: string[][] = [];
  const seen = new Set<string>();

  for (const selection of selections) {
    const key = JSON.stringify(selection.actualPath);
    if (selection.ref) {
      const existing = refGroups.get(key);
      if (existing) {
        existing.totalMin += selection.min ?? 0;
        existing.anyRemaining = existing.anyRemaining || selection.remaining > 0;
      } else {
        refGroups.set(key, {
          path: selection.actualPath,
          totalMin: selection.min ?? 0,
          selectedCount: selection.selected.length,
          anyRemaining: selection.remaining > 0,
        });
      }
    } else if (selection.remaining > 0 && !seen.has(key)) {
      seen.add(key);
      unfilled.push(selection.actualPath);
    }
  }

  for (const [key, group] of refGroups) {
    const remaining = group.totalMin - group.selectedCount;
    const isUnfilled = group.totalMin > 0 ? remaining > 0 : group.anyRemaining;
    if (isUnfilled && !seen.has(key)) {
      seen.add(key);
      unfilled.push(group.path);
    }
  }

  return unfilled;
}

function buildEntityForCase(spec: CorpusCaseSpec, seed: number, options: MutationOptions): object {
  const [firstClass, ...extraClasses] = spec.classes;
  if (!firstClass) {
    throw new Error(`Case ${spec.name} must declare at least one class.`);
  }

  let entity = emptyCharacter();
  // emptyCharacter() starts at level 1 barbarian; setClass(e, 0, "barbarian") throws.
  if (firstClass.classKey !== "barbarian") {
    entity = setClass(entity, 0, firstClass.classKey, options);
  }

  const scores = spec.abilityScores ?? (extraClasses.length > 0 ? multiclassAbilityScores(spec.classes) : undefined);
  if (scores) {
    entity = setField(entity, ["ability-scores", "standard-scores"], toTransitAbilityScores(scores), options);
  }

  entity = select(entity, ["race"], spec.race, options);

  const pins = spec.pins ?? [];
  const earlyPins = pins.filter((pin) => pin.path[0] === "race" || pin.path[0] === "background");
  const latePins = pins.filter((pin) => pin.path[0] !== "race" && pin.path[0] !== "background");
  for (const pin of earlyPins) {
    entity = select(entity, pin.path, pin.optionKey, options);
  }

  // Monk level 13 (Tongue of the Sun and Moon) grants all 16 SRD languages, which prevents
  // autofill from filling Acolyte's language picks after level 13. Fill level-1 selections first.
  const hasHighLevelMonk = spec.classes.some((entry) => entry.classKey === "monk" && entry.level >= 13);
  if (hasHighLevelMonk) {
    entity = autofill(entity, { ...options, seed: seed ^ 0x13, keepAll: true });
  }

  for (let level = 1; level < firstClass.level; level++) {
    entity = addLevel(entity, firstClass.classKey, options);
  }

  for (const extra of extraClasses) {
    entity = addClass(entity, extra.classKey, options);
    for (let level = 1; level < extra.level; level++) {
      entity = addLevel(entity, extra.classKey, options);
    }
  }

  for (const pin of latePins) {
    entity = select(entity, pin.path, pin.optionKey, options);
  }

  return autofill(entity, { ...options, seed, keepAll: true });
}

/** Generates one corpus case (strict entity, built values, and deterministic metadata). */
export function generateCorpusCase(
  spec: CorpusCaseSpec,
  baseSeed: number,
  orcbrewDir: string,
  dmvVersion: string,
  packCache: Map<string, Record<string, object>> = new Map(),
): GeneratedCase {
  const orcbrewList = spec.orcbrew ?? [];
  const homebrew = loadOrcbrewPacks(orcbrewList, orcbrewDir, packCache);
  const options: MutationOptions = homebrew ? { homebrew } : {};
  const seed = (baseSeed + spec.seedOffset) | 0;

  const strictEntity = buildEntityForCase(spec, seed, options);
  const { built, selections } = evaluate(strictEntity, options);
  const unfilledSelections = computeUnfilledSelections(selections);

  const meta: CorpusMeta = {
    name: spec.name,
    category: spec.category,
    description: spec.description,
    seed,
    dmvVersion,
    race: spec.race,
    classes: spec.classes,
    orcbrew: orcbrewList,
    unfilledSelections,
  };

  return {
    name: spec.name,
    strictJson: canonicalJson(strictEntity),
    expectedJson: canonicalJson(built),
    metaJson: canonicalJson(meta),
    meta,
  };
}

/** Generates `size` corpus cases deterministically from `seed`. */
export function generateCorpus(options: { size: number; seed: number; orcbrewDir?: string }): GeneratedCase[] {
  const orcbrewDir = options.orcbrewDir ?? DEFAULT_ORCBREW_DIR;
  const dmvVersion = readDmvVersion();
  const packCache = new Map<string, Record<string, object>>();
  const specs = buildCorpusCases(options.size);
  return specs.map((spec) => generateCorpusCase(spec, options.seed, orcbrewDir, dmvVersion, packCache));
}

/** Lists sorted `.strict.json`, `.expected.json`, and `.meta.json` files directly inside `dir`. */
export function listCorpusFiles(dir: string): string[] {
  if (!existsSync(dir)) return [];
  const files: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isFile() && CORPUS_FILE_PATTERN.test(entry.name)) {
      files.push(entry.name);
    }
  }
  return files.sort();
}

function expectedFileMap(cases: readonly GeneratedCase[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const item of cases) {
    map.set(`${item.name}.strict.json`, item.strictJson);
    map.set(`${item.name}.expected.json`, item.expectedJson);
    map.set(`${item.name}.meta.json`, item.metaJson);
  }
  return map;
}

/** Writes all generated corpus files to `outDir`, removing stale corpus files without touching subdirectories. */
export function writeCorpus(cases: readonly GeneratedCase[], outDir: string): void {
  mkdirSync(outDir, { recursive: true });
  const expected = expectedFileMap(cases);

  for (const existing of listCorpusFiles(outDir)) {
    if (!expected.has(existing)) {
      unlinkSync(join(outDir, existing));
    }
  }

  for (const [fileName, content] of expected) {
    writeFileSync(join(outDir, fileName), content, "utf8");
  }
}

/** Verifies byte-for-byte equality between `cases` and the corpus files on disk in `outDir`. */
export function checkCorpus(cases: readonly GeneratedCase[], outDir: string): CheckResult {
  const diffs: string[] = [];
  if (!existsSync(outDir)) {
    return { ok: false, diffs: [`Output directory does not exist: ${outDir}`] };
  }

  const expected = expectedFileMap(cases);
  const actualFiles = new Set(listCorpusFiles(outDir));

  for (const [fileName, expectedContent] of expected) {
    if (!actualFiles.has(fileName)) {
      diffs.push(`Missing file: ${fileName}`);
      continue;
    }
    const actualContent = readFileSync(join(outDir, fileName), "utf8");
    if (actualContent !== expectedContent) {
      diffs.push(`Modified file: ${fileName}`);
    }
  }

  for (const actualFile of actualFiles) {
    if (!expected.has(actualFile)) {
      diffs.push(`Extra file: ${actualFile}`);
    }
  }

  return { ok: diffs.length === 0, diffs };
}

function parseSizeFlag(value: string): { size: number; sizeArg: string } {
  if (value === "ci") {
    return { size: CI_CORPUS_SIZE, sizeArg: "ci" };
  }
  if (value === "large") {
    return { size: LARGE_CORPUS_SIZE, sizeArg: "large" };
  }
  if (!/^\d+$/.test(value)) {
    throw new Error(`Invalid --size value "${value}". Expected "ci", "large", or a positive integer.`);
  }
  const parsed = Number.parseInt(value, 10);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) {
    throw new Error(`Invalid --size value "${value}". Expected a positive integer.`);
  }
  return { size: parsed, sizeArg: value };
}

function parseSeedFlag(value: string): number {
  if (!/^-?\d+$/.test(value)) {
    throw new Error(`Invalid --seed value "${value}". Expected an integer.`);
  }
  const parsed = Number.parseInt(value, 10);
  if (!Number.isSafeInteger(parsed)) {
    throw new Error(`Invalid --seed value "${value}". Expected a safe integer.`);
  }
  return parsed;
}

/** Returns the value argument following `flag`, throwing if missing or another flag. */
export function requireNextArg(argv: readonly string[], index: number, flag: string): string {
  const next = argv[index + 1];
  if (next === undefined || next.startsWith("--")) {
    throw new Error(`Missing value for ${flag}.`);
  }
  return next;
}

/** Parses CLI flags for `generate-corpus.ts`. */
export function parseCliArgs(argv: readonly string[], repoRoot: string = REPO_ROOT): CliOptions {
  let size = CI_CORPUS_SIZE;
  let sizeArg = "ci";
  let seed = DEFAULT_BASE_SEED;
  let explicitOutDir: string | undefined;
  let check = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--check") {
      check = true;
    } else if (arg === "--size") {
      const parsed = parseSizeFlag(requireNextArg(argv, i, "--size"));
      size = parsed.size;
      sizeArg = parsed.sizeArg;
      i++;
    } else if (arg === "--seed") {
      seed = parseSeedFlag(requireNextArg(argv, i, "--seed"));
      i++;
    } else if (arg === "--out") {
      explicitOutDir = resolve(requireNextArg(argv, i, "--out"));
      i++;
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }

  const defaultOutDir = sizeArg === "ci" ? resolve(repoRoot, "fixtures/corpus") : resolve(repoRoot, "fixtures/corpus/local");

  return {
    size,
    sizeArg,
    seed,
    outDir: explicitOutDir ?? defaultOutDir,
    check,
  };
}

function main(): void {
  const options = parseCliArgs(process.argv.slice(2));
  const startedAt = Date.now();
  const cases = generateCorpus({ size: options.size, seed: options.seed });
  const elapsedMs = Date.now() - startedAt;

  if (options.check) {
    const result = checkCorpus(cases, options.outDir);
    if (!result.ok) {
      console.error(`Corpus check failed (${result.diffs.length} difference(s)) in ${options.outDir}:`);
      for (const diff of result.diffs) {
        console.error(`  - ${diff}`);
      }
      process.exit(1);
    }
    console.log(`Corpus check passed: ${cases.length} cases in ${options.outDir} (${elapsedMs} ms).`);
    return;
  }

  writeCorpus(cases, options.outDir);
  console.log(`Generated ${cases.length} corpus cases (${cases.length * 3} files) in ${options.outDir} (${elapsedMs} ms).`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
