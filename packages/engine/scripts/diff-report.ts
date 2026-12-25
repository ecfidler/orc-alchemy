// 2014 port difference report harness comparing @pubdoor/dmv against
// @orc-alchemy/engine (rules: "2014") across golden, legacy, and corpus
// characters (ORC-239, docs/design/2014-engine.md).
//
// Usage:
//   bun scripts/diff-report.ts [--out <dir>] [--corpus-dir <dir>] [--suite all|golden|legacy|corpus] [--quiet]

import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  type Built2014 as DmvBuilt2014,
  type EvaluateOptions as DmvEvaluateOptions,
  evaluate as evaluateDmv,
  importCharacter as importDmvCharacter,
  readServerEdn,
} from "@pubdoor/dmv";
import { evaluate, loadSrd51 } from "../src/facade.ts";
import { importCharacter } from "../src/orcbrew/import-character.ts";
import type { Entity2014 } from "../src/rules2014/built.ts";
import type { Evaluation2014 } from "../src/rules2014/evaluate.ts";
import type { HomebrewPack2014 } from "../src/rules2014/index.ts";
import { KNOWN_DIFFERENCE_DESCRIPTIONS, type KnownDifferenceCode } from "./diff-classify.ts";
import { compareBuiltSheets, type FieldDiff, type SheetGroup, TRACKED_SHEET_FIELDS } from "./diff-compare.ts";
import { DEFAULT_ORCBREW_DIR, loadOrcbrewPacks, REPO_ROOT, requireNextArg } from "./generate-corpus.ts";
import { loadMagicItemPack, loadStoredPacks, type StoredMagicItemsCache, type StoredPackCache } from "./stored-packs.ts";

type SuiteName = "golden" | "legacy" | "corpus";
type SuiteFilter = "all" | SuiteName;

interface FixtureMeta {
  name?: string;
  description?: string;
  orcbrew?: string[];
  magicItems?: string;
}

export interface FixtureDescriptor {
  suite: SuiteName;
  name: string;
  strictPath: string;
  metaPath?: string;
}

interface CharacterError {
  suite: SuiteName;
  name: string;
  engine: "dmv" | "engine";
  stage: "read" | "import" | "evaluate";
  message: string;
}

export interface CharacterDiffReport {
  suite: SuiteName;
  name: string;
  description?: string;
  diffs: FieldDiff[];
  intentionalCount: number;
  nonIntentionalCount: number;
  error?: CharacterError;
}

interface FieldSummaryRow {
  group: SheetGroup;
  field: string;
  differingCount: number;
  intentionalCount: number;
  nonIntentionalCount: number;
  intentionalByCode: Partial<Record<KnownDifferenceCode, number>>;
  sampleCharacters: string[];
}

export interface DiffReportResult {
  suiteCounts: Record<SuiteName, number>;
  totalCharacters: number;
  evaluatedCount: number;
  charactersWithDiffs: number;
  totalDiffs: number;
  intentionalDiffs: number;
  nonIntentionalDiffs: number;
  intentionalTotals: Partial<Record<KnownDifferenceCode, number>>;
  characters: CharacterDiffReport[];
  fieldSummary: FieldSummaryRow[];
  errors: CharacterError[];
}

interface DiffCliOptions {
  outDir?: string;
  corpusDir: string;
  suite: SuiteFilter;
  quiet: boolean;
}

export interface RunDiffReportOptions {
  repoRoot?: string;
  corpusDir?: string;
  orcbrewDir?: string;
  magicItemsDir?: string;
  suite?: SuiteFilter;
  importEngine?: (raw: unknown, fixture: FixtureDescriptor, packs: readonly HomebrewPack2014[]) => Entity2014;
  evaluateEngine?: (entity: Entity2014, fixture: FixtureDescriptor, packs: readonly HomebrewPack2014[]) => Evaluation2014;
}

const KNOWN_CODES = Object.keys(KNOWN_DIFFERENCE_DESCRIPTIONS) as KnownDifferenceCode[];
const MAX_SAMPLE_CHARACTERS = 5;

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

function listFixturesInDir(dir: string, suite: SuiteName): FixtureDescriptor[] {
  if (!existsSync(dir)) return [];
  const entries = readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".strict.json"))
    .map((entry) => entry.name)
    .sort();

  return entries.map((fileName) => {
    const name = fileName.slice(0, -".strict.json".length);
    const metaPath = join(dir, `${name}.meta.json`);
    return {
      suite,
      name,
      strictPath: join(dir, fileName),
      ...(existsSync(metaPath) ? { metaPath } : {}),
    };
  });
}

/** Discovers committed golden, legacy, and corpus character fixtures. */
export function discoverFixtures(options: { repoRoot?: string; corpusDir?: string; suite?: SuiteFilter } = {}): FixtureDescriptor[] {
  const repoRoot = options.repoRoot ?? REPO_ROOT;
  const corpusDir = options.corpusDir ?? resolve(repoRoot, "fixtures/corpus");
  const suite = options.suite ?? "all";

  const suites: { name: SuiteName; dir: string }[] = [
    { name: "golden", dir: resolve(repoRoot, "fixtures/characters") },
    { name: "legacy", dir: resolve(repoRoot, "fixtures/legacy") },
    { name: "corpus", dir: corpusDir },
  ];

  const fixtures: FixtureDescriptor[] = [];
  for (const item of suites) {
    if (suite !== "all" && suite !== item.name) continue;
    fixtures.push(...listFixturesInDir(item.dir, item.name));
  }
  return fixtures;
}

function loadMagicItemsEdn(fileName: string, magicItemsDir: string, cache: Map<string, object[]>): object[] {
  const cacheKey = `${magicItemsDir}::${fileName}`;
  const cached = cache.get(cacheKey);
  if (cached) return cached;

  const text = readFileSync(resolve(magicItemsDir, fileName), "utf8");
  const items = readServerEdn(text);
  cache.set(cacheKey, items);
  return items;
}

function evaluateFixtureOnDmv(
  rawStrict: unknown,
  meta: FixtureMeta,
  fixture: FixtureDescriptor,
  orcbrewDir: string,
  magicItemsDir: string,
  packCache: Map<string, Record<string, object>>,
  magicItemsCache: Map<string, object[]>,
): { ok: true; built: DmvBuilt2014 } | { ok: false; error: CharacterError } {
  let importedEntity: object;
  try {
    importedEntity = importDmvCharacter(rawStrict as object).entity;
  } catch (err) {
    return { ok: false, error: { suite: fixture.suite, name: fixture.name, engine: "dmv", stage: "import", message: errorMessage(err) } };
  }

  try {
    const dmvOptions: DmvEvaluateOptions = {};
    if (meta.orcbrew && meta.orcbrew.length > 0) {
      dmvOptions.homebrew = loadOrcbrewPacks(meta.orcbrew, orcbrewDir, packCache);
    }
    if (meta.magicItems) {
      dmvOptions.magicItems = loadMagicItemsEdn(meta.magicItems, magicItemsDir, magicItemsCache);
    }
    return { ok: true, built: evaluateDmv(importedEntity, dmvOptions).built };
  } catch (err) {
    return { ok: false, error: { suite: fixture.suite, name: fixture.name, engine: "dmv", stage: "evaluate", message: errorMessage(err) } };
  }
}

function evaluateFixtureOnEngine(
  rawStrict: unknown,
  fixture: FixtureDescriptor,
  importEngine: NonNullable<RunDiffReportOptions["importEngine"]>,
  evaluateEngine: NonNullable<RunDiffReportOptions["evaluateEngine"]>,
  readPacks: () => HomebrewPack2014[],
): { ok: true; evaluation: Evaluation2014 } | { ok: false; error: CharacterError } {
  let entity: Entity2014;
  let packs: HomebrewPack2014[];
  try {
    packs = readPacks();
    entity = importEngine(rawStrict, fixture, packs);
  } catch (err) {
    return { ok: false, error: { suite: fixture.suite, name: fixture.name, engine: "engine", stage: "import", message: errorMessage(err) } };
  }

  try {
    return { ok: true, evaluation: evaluateEngine(entity, fixture, packs) };
  } catch (err) {
    return { ok: false, error: { suite: fixture.suite, name: fixture.name, engine: "engine", stage: "evaluate", message: errorMessage(err) } };
  }
}

function recordError(errors: CharacterError[], characters: CharacterDiffReport[], error: CharacterError, description?: string): void {
  errors.push(error);
  characters.push({
    suite: error.suite,
    name: error.name,
    ...(description ? { description } : {}),
    diffs: [],
    intentionalCount: 0,
    nonIntentionalCount: 0,
    error,
  });
}

function aggregateFieldSummary(characters: readonly CharacterDiffReport[]): {
  fieldSummary: FieldSummaryRow[];
  intentionalTotals: Partial<Record<KnownDifferenceCode, number>>;
} {
  const map = new Map<string, FieldSummaryRow>();
  for (const { group, field } of TRACKED_SHEET_FIELDS) {
    map.set(`${group}.${field}`, {
      group,
      field,
      differingCount: 0,
      intentionalCount: 0,
      nonIntentionalCount: 0,
      intentionalByCode: {},
      sampleCharacters: [],
    });
  }

  const intentionalTotals: Partial<Record<KnownDifferenceCode, number>> = {};

  for (const char of characters) {
    for (const diff of char.diffs) {
      const row = map.get(`${diff.group}.${diff.field}`);
      if (!row) continue;
      row.differingCount += 1;
      if (diff.intentional) {
        row.intentionalCount += 1;
        const code = diff.intentional.code;
        row.intentionalByCode[code] = (row.intentionalByCode[code] ?? 0) + 1;
        intentionalTotals[code] = (intentionalTotals[code] ?? 0) + 1;
      } else {
        row.nonIntentionalCount += 1;
      }
      if (row.sampleCharacters.length < MAX_SAMPLE_CHARACTERS) {
        row.sampleCharacters.push(`${char.suite}/${char.name}`);
      }
    }
  }

  return { fieldSummary: [...map.values()], intentionalTotals };
}

/** Runs the full 2014 differential report across all selected suites. */
export function runDiffReport(options: RunDiffReportOptions = {}): DiffReportResult {
  const repoRoot = options.repoRoot ?? REPO_ROOT;
  const orcbrewDir = options.orcbrewDir ?? DEFAULT_ORCBREW_DIR;
  const magicItemsDir = options.magicItemsDir ?? resolve(repoRoot, "fixtures/magic-items");
  const importEngine = options.importEngine ?? ((raw, _fixture, packs) => importCharacter(raw, { packs }).entity);
  const evaluateEngine = options.evaluateEngine ?? ((entity, _fixture, packs) => evaluate(entity, { rules: "2014", packs }));

  const fixtures = discoverFixtures({ repoRoot, corpusDir: options.corpusDir, suite: options.suite });
  const packCache = new Map<string, Record<string, object>>();
  const magicItemsCache = new Map<string, object[]>();
  const storedCache: StoredPackCache = new Map();
  const storedMagicItemsCache: StoredMagicItemsCache = new Map();

  const suiteCounts: Record<SuiteName, number> = { golden: 0, legacy: 0, corpus: 0 };
  const characters: CharacterDiffReport[] = [];
  const errors: CharacterError[] = [];

  for (const fixture of fixtures) {
    suiteCounts[fixture.suite] += 1;
    let rawStrict: unknown;
    let meta: FixtureMeta = {};
    try {
      rawStrict = JSON.parse(readFileSync(fixture.strictPath, "utf8"));
      if (fixture.metaPath) meta = JSON.parse(readFileSync(fixture.metaPath, "utf8")) as FixtureMeta;
    } catch (err) {
      recordError(errors, characters, { suite: fixture.suite, name: fixture.name, engine: "engine", stage: "read", message: errorMessage(err) });
      continue;
    }

    const dmvRun = evaluateFixtureOnDmv(rawStrict, meta, fixture, orcbrewDir, magicItemsDir, packCache, magicItemsCache);
    if (!dmvRun.ok) {
      recordError(errors, characters, dmvRun.error, meta.description);
      continue;
    }

    const engineRun = evaluateFixtureOnEngine(rawStrict, fixture, importEngine, evaluateEngine, () => [
      ...loadStoredPacks(meta.orcbrew ?? [], orcbrewDir, storedCache),
      ...(meta.magicItems ? [loadMagicItemPack(meta.magicItems, magicItemsDir, storedMagicItemsCache)] : []),
    ]);
    if (!engineRun.ok) {
      recordError(errors, characters, engineRun.error, meta.description);
      continue;
    }

    const diffs = compareBuiltSheets(dmvRun.built, engineRun.evaluation.built);
    const intentionalCount = diffs.filter((d) => d.intentional !== undefined).length;
    characters.push({
      suite: fixture.suite,
      name: fixture.name,
      ...(meta.description ? { description: meta.description } : {}),
      diffs,
      intentionalCount,
      nonIntentionalCount: diffs.length - intentionalCount,
    });
  }

  const { fieldSummary, intentionalTotals } = aggregateFieldSummary(characters);
  const totalDiffs = characters.reduce((sum, c) => sum + c.diffs.length, 0);
  const intentionalDiffs = characters.reduce((sum, c) => sum + c.intentionalCount, 0);

  return {
    suiteCounts,
    totalCharacters: fixtures.length,
    evaluatedCount: fixtures.length - errors.length,
    charactersWithDiffs: characters.filter((c) => c.diffs.length > 0).length,
    totalDiffs,
    intentionalDiffs,
    nonIntentionalDiffs: totalDiffs - intentionalDiffs,
    intentionalTotals,
    characters,
    fieldSummary,
    errors,
  };
}

function compactValue(value: unknown, maxLen = 100): string {
  const json = JSON.stringify(value) ?? "undefined";
  if (json.length <= maxLen) return json;
  return `${json.slice(0, maxLen - 3)}...`;
}

function escapeMdCell(text: string): string {
  return text.replace(/\|/g, "\\|").replace(/\n/g, " ");
}

/** Formats one character's difference report as Markdown. */
export function formatCharacterMarkdown(char: CharacterDiffReport): string {
  const lines: string[] = [`# ${char.suite}/${char.name}`, ""];
  if (char.description) {
    lines.push(char.description, "");
  }
  if (char.error) {
    lines.push(`**Status:** FAILED (${char.error.engine} ${char.error.stage})`, "", `> ${char.error.message}`, "");
    return `${lines.join("\n")}\n`;
  }

  lines.push(
    `**Status:** Evaluated cleanly | **Differences:** ${char.diffs.length} (${char.intentionalCount} intentional, ${char.nonIntentionalCount} other)`,
    "",
  );
  if (char.diffs.length === 0) {
    lines.push("No sheet differences between `@pubdoor/dmv` and `@orc-alchemy/engine`.", "");
    return `${lines.join("\n")}\n`;
  }

  lines.push("| Group | Field | Tag | `@pubdoor/dmv` | `@orc-alchemy/engine` |");
  lines.push("|---|---|---|---|---|");
  for (const diff of char.diffs) {
    const tag = diff.intentional ? `\`${diff.intentional.code}\`: ${diff.intentional.reason}` : "-";
    lines.push(
      `| ${diff.group} | \`${diff.field}\` | ${escapeMdCell(tag)} | \`${escapeMdCell(compactValue(diff.dmv, 140))}\` | \`${escapeMdCell(compactValue(diff.engine, 140))}\` |`,
    );
  }
  lines.push("");
  return `${lines.join("\n")}\n`;
}

/** Formats the grouped summary report as Markdown (also used for `$GITHUB_STEP_SUMMARY`). */
export function formatSummaryMarkdown(report: DiffReportResult): string {
  const lines: string[] = [
    "# 2014 Engine Difference Report (`@pubdoor/dmv` vs `@orc-alchemy/engine`)",
    "",
    `- **Characters:** ${report.totalCharacters} (golden: ${report.suiteCounts.golden}, legacy: ${report.suiteCounts.legacy}, corpus: ${report.suiteCounts.corpus})`,
    `- **Evaluated cleanly:** ${report.evaluatedCount}/${report.totalCharacters}`,
    `- **Import/evaluate errors:** ${report.errors.length}`,
    `- **Characters with differences:** ${report.charactersWithDiffs}/${report.evaluatedCount}`,
    `- **Total field differences:** ${report.totalDiffs} (intentional: ${report.intentionalDiffs}, other: ${report.nonIntentionalDiffs})`,
    "",
  ];

  if (report.errors.length > 0) {
    lines.push("## Import & Evaluation Failures", "");
    for (const err of report.errors) {
      lines.push(`- \`${err.suite}/${err.name}\` (${err.engine} ${err.stage}): ${err.message}`);
    }
    lines.push("");
  }

  lines.push("## Known Intentional Differences", "", "| Code | Count | Description |", "|---|---:|---|");
  for (const code of KNOWN_CODES) {
    lines.push(`| \`${code}\` | ${report.intentionalTotals[code] ?? 0} | ${KNOWN_DIFFERENCE_DESCRIPTIONS[code]} |`);
  }
  lines.push("");

  lines.push(
    "## Differences Grouped by Sheet Field",
    "",
    "| Group | Field | Diffs | Intentional | Other | Tags | Sample characters |",
    "|---|---|---:|---:|---:|---|---|",
  );
  for (const row of report.fieldSummary) {
    const tags = Object.entries(row.intentionalByCode)
      .map(([code, count]) => `${code} (${count})`)
      .join(", ");
    const samples = row.sampleCharacters.join(", ");
    lines.push(
      `| ${row.group} | \`${row.field}\` | ${row.differingCount} | ${row.intentionalCount} | ${row.nonIntentionalCount} | ${tags || "-"} | ${samples || "-"} |`,
    );
  }
  lines.push("");
  return `${lines.join("\n")}\n`;
}

/** Formats stdout output: per-character diff lines (unless `quiet`) plus the grouped per-field summary. */
export function formatStdout(report: DiffReportResult, quiet: boolean): string {
  const lines: string[] = [];

  if (!quiet) {
    for (const char of report.characters) {
      if (char.error) continue;
      if (char.diffs.length === 0) continue;
      lines.push(`[${char.suite}/${char.name}] ${char.diffs.length} diff(s) (${char.intentionalCount} intentional, ${char.nonIntentionalCount} other)`);
      for (const diff of char.diffs) {
        const badge = diff.intentional ? ` [${diff.intentional.code}: ${diff.intentional.reason}]` : "";
        lines.push(`  ${diff.group}.${diff.field}: dmv=${compactValue(diff.dmv, 80)} engine=${compactValue(diff.engine, 80)}${badge}`);
      }
    }
    if (lines.length > 0) lines.push("");
  }

  lines.push(
    `Summary: ${report.evaluatedCount}/${report.totalCharacters} evaluated cleanly (golden=${report.suiteCounts.golden}, legacy=${report.suiteCounts.legacy}, corpus=${report.suiteCounts.corpus}), ${report.errors.length} error(s), ${report.totalDiffs} diff(s) (${report.intentionalDiffs} intentional, ${report.nonIntentionalDiffs} other).`,
  );

  const activeTags = KNOWN_CODES.filter((code) => (report.intentionalTotals[code] ?? 0) > 0).map((code) => `${code}=${report.intentionalTotals[code]}`);
  if (activeTags.length > 0) {
    lines.push(`Intentional tags: ${activeTags.join(", ")}`);
  }

  lines.push("Grouped by sheet field:");
  for (const row of report.fieldSummary) {
    if (row.differingCount === 0) continue;
    const tagPart = Object.entries(row.intentionalByCode)
      .map(([code, count]) => `${code}:${count}`)
      .join(", ");
    lines.push(
      `  ${row.group}.${row.field}: ${row.differingCount} char(s) (intentional=${row.intentionalCount}, other=${row.nonIntentionalCount}${tagPart ? `, tags=[${tagPart}]` : ""})`,
    );
  }

  return `${lines.join("\n")}\n`;
}

/** Writes per-character Markdown reports, `summary.md`, and `report.json` under `outDir`. */
export function writeDiffReport(report: DiffReportResult, outDir: string): void {
  const charsDir = join(outDir, "characters");
  mkdirSync(charsDir, { recursive: true });

  for (const char of report.characters) {
    const filePath = join(charsDir, `${char.suite}-${char.name}.md`);
    writeFileSync(filePath, formatCharacterMarkdown(char), "utf8");
  }
  writeFileSync(join(outDir, "summary.md"), formatSummaryMarkdown(report), "utf8");
  writeFileSync(join(outDir, "report.json"), `${JSON.stringify(report, null, 2)}\n`, "utf8");
}

/** Parses CLI flags for `diff-report.ts`. */
export function parseDiffCliArgs(argv: readonly string[], repoRoot: string = REPO_ROOT): DiffCliOptions {
  let outDir: string | undefined;
  let corpusDir = resolve(repoRoot, "fixtures/corpus");
  let suite: SuiteFilter = "all";
  let quiet = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--quiet") {
      quiet = true;
    } else if (arg === "--out") {
      outDir = resolve(requireNextArg(argv, i, "--out"));
      i++;
    } else if (arg === "--corpus-dir") {
      corpusDir = resolve(requireNextArg(argv, i, "--corpus-dir"));
      i++;
    } else if (arg === "--suite") {
      const value = requireNextArg(argv, i, "--suite");
      if (value !== "all" && value !== "golden" && value !== "legacy" && value !== "corpus") {
        throw new Error(`Invalid --suite value "${value}". Expected all, golden, legacy, or corpus.`);
      }
      suite = value;
      i++;
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }

  return { ...(outDir ? { outDir } : {}), corpusDir, suite, quiet };
}

/** Executes the CLI workflow and returns structured output plus exit code (`0` on clean eval, `1` on errors). */
export function executeDiffCli(
  argv: readonly string[],
  overrides: Omit<RunDiffReportOptions, "corpusDir" | "suite"> = {},
): { exitCode: number; stdout: string; stderr: string; report: DiffReportResult } {
  const cli = parseDiffCliArgs(argv, overrides.repoRoot ?? REPO_ROOT);
  const report = runDiffReport({
    ...overrides,
    corpusDir: cli.corpusDir,
    suite: cli.suite,
  });

  if (cli.outDir) {
    writeDiffReport(report, cli.outDir);
  }

  const stdout = formatStdout(report, cli.quiet);
  const stderrLines: string[] = [];
  if (report.errors.length > 0) {
    stderrLines.push(`2014 difference report failed: ${report.errors.length} character(s) failed to import or evaluate:`);
    for (const err of report.errors) {
      stderrLines.push(`  - ${err.suite}/${err.name} (${err.engine} ${err.stage}): ${err.message}`);
    }
  }
  const stderr = stderrLines.length > 0 ? `${stderrLines.join("\n")}\n` : "";
  const exitCode = report.errors.length === 0 ? 0 : 1;

  return { exitCode, stdout, stderr, report };
}

async function main(): Promise<void> {
  await loadSrd51();
  const result = executeDiffCli(process.argv.slice(2));
  process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);
  if (result.exitCode !== 0) process.exit(result.exitCode);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}
