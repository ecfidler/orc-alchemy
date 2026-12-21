// Loader for a 2014 (SRD 5.1) content pack. Validates the envelope, rejects
// non-2014 packs and newer format versions, and validates every record list
// with structured LoadIssues (matching packages/engine/src/format/load.ts).

import { z } from "zod";
import { CURRENT_VERSION, FORMAT } from "./schema.ts";
import {
  type AnyRecord2014,
  Envelope2014,
  ExhaustionLevel2014,
  type Pack2014,
  RECORD_SCHEMAS_2014,
  RECORD_TYPES_2014,
  type RecordType2014,
} from "./srd51-schema.ts";
import { type IssuePath, isObject, type LoadIssue, toIssues } from "./zod-issues.ts";

export interface LoadResult2014 {
  /** null when the loader refused the whole pack. */
  pack: Pack2014 | null;
  issues: LoadIssue[];
}

function refuse(path: IssuePath, message: string): LoadResult2014 {
  return { pack: null, issues: [{ path, message, dropped: "pack" }] };
}

function validateHeader(raw: unknown): Record<string, unknown> | LoadResult2014 {
  if (!isObject(raw)) return refuse([], "A pack must be a JSON object");
  if (raw.format !== FORMAT) return refuse(["format"], `This is not a content pack: "format" must be "${FORMAT}"`);
  const version = raw.version;
  if (typeof version !== "number" || !Number.isInteger(version) || version < 1) {
    return refuse(["version"], '"version" must be a whole number from 1');
  }
  if (version > CURRENT_VERSION) {
    return refuse(["version"], `This pack has format version ${version}, and this engine reads version ${CURRENT_VERSION} or older.`);
  }
  if (raw.rules !== "2014") {
    return refuse(["rules"], `Expected 2014 content pack ("rules": "2014"), got ${JSON.stringify(raw.rules)}`);
  }
  return raw;
}

function loadRecordList(type: RecordType2014, rawList: unknown, issues: LoadIssue[]): AnyRecord2014[] {
  if (rawList === undefined) return [];
  if (!Array.isArray(rawList)) {
    issues.push({ path: [type], message: `"${type}" must be a list of records`, dropped: "record" });
    return [];
  }
  const records: AnyRecord2014[] = [];
  const keys = new Set<string>();
  const schema = RECORD_SCHEMAS_2014[type];
  rawList.forEach((raw, index) => {
    const parsed = schema.safeParse(raw);
    if (!parsed.success) {
      issues.push(...toIssues(parsed.error.issues, [type, index], "record"));
      return;
    }
    const record = parsed.data as AnyRecord2014;
    if (keys.has(record.key)) {
      issues.push({ path: [type, index, "key"], message: `Two ${type} records have the key "${record.key}"`, dropped: "record" });
      return;
    }
    keys.add(record.key);
    records.push(record);
  });
  return records;
}

function loadProseCatalogs(data: Record<string, unknown>, issues: LoadIssue[]): { exhaustionLevels: ExhaustionLevel2014[]; deathSaveRules: string[] } {
  const exhaustionParsed = z.array(ExhaustionLevel2014).safeParse(data.exhaustionLevels ?? []);
  const exhaustionLevels = exhaustionParsed.success ? exhaustionParsed.data : [];
  if (!exhaustionParsed.success) issues.push(...toIssues(exhaustionParsed.error.issues, ["exhaustionLevels"], "record"));

  const deathParsed = z.array(z.string().min(1)).safeParse(data.deathSaveRules ?? []);
  const deathSaveRules = deathParsed.success ? deathParsed.data : [];
  if (!deathParsed.success) issues.push(...toIssues(deathParsed.error.issues, ["deathSaveRules"], "record"));

  return { exhaustionLevels, deathSaveRules };
}

const KNOWN_TOP_KEYS = new Set<string>(["format", "version", "rules", "pack", "exhaustionLevels", "deathSaveRules", ...RECORD_TYPES_2014]);

/** Validate and load a 2014 (SRD 5.1) content pack from parsed JSON. */
export function loadPack2014(raw: unknown): LoadResult2014 {
  const checked = validateHeader(raw);
  if ("pack" in checked && "issues" in checked) return checked as LoadResult2014;

  const envelope = Envelope2014.safeParse({
    format: checked.format,
    version: checked.version,
    rules: checked.rules,
    pack: checked.pack,
  });
  if (!envelope.success) return { pack: null, issues: toIssues(envelope.error.issues, [], "pack") };

  const issues: LoadIssue[] = [];
  for (const key of Object.keys(checked)) {
    if (!KNOWN_TOP_KEYS.has(key)) {
      issues.push({ path: [key], message: `"${key}" is not a 2014 pack field, so the loader skips it`, dropped: "none" });
    }
  }

  const pack = { ...envelope.data } as Pack2014;
  for (const type of RECORD_TYPES_2014) {
    (pack as Record<RecordType2014, AnyRecord2014[]>)[type] = loadRecordList(type, checked[type], issues);
  }
  const prose = loadProseCatalogs(checked, issues);
  pack.exhaustionLevels = prose.exhaustionLevels;
  pack.deathSaveRules = prose.deathSaveRules;

  return { pack, issues };
}
