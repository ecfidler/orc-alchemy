// The .orcbrew packs and the custom magic items of a fixture, read by this engine, for its side of the
// differential report (ORC-241, ORC-242, docs/design/2014-engine.md § 2014 homebrew
// format at rest).

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Pack2014 } from "../src/format/srd51-schema.ts";
import { convertMagicItems, type OrcbrewPack2014, parseOrcbrew, readServerEdn } from "../src/orcbrew/index.ts";
import type { Homebrew, StoredMap } from "../src/orcbrew/stored-helpers.ts";
import { DEFAULT_ORCBREW_DIR } from "./generate-corpus.ts";

/** The packs of each list of files. The engine knows packs that it has converted by the identity of their plugins. */
export type StoredPackCache = Map<string, OrcbrewPack2014[]>;

/** The stored packs of some files in `orcbrewDir`, in the order in which they load. */
export function loadStoredPacks(files: readonly string[], orcbrewDir: string = DEFAULT_ORCBREW_DIR, cache: StoredPackCache = new Map()): OrcbrewPack2014[] {
  const cacheKey = `${orcbrewDir}::${files.join("|")}`;
  const cached = cache.get(cacheKey);
  if (cached) return cached;
  let homebrew: Homebrew = {};
  for (const file of files) {
    const parsed = parseOrcbrew(readFileSync(resolve(orcbrewDir, file), "utf8"), { name: file.replace(/\.orcbrew$/, ""), existing: homebrew });
    if (!parsed.data) throw new Error(`Failed to parse .orcbrew pack ${file}: ${parsed.log.message}`);
    homebrew = parsed.data;
  }
  const packs = Object.entries(homebrew).map(([name, plugin]): OrcbrewPack2014 => ({ format: "orcbrew", name, plugin }));
  cache.set(cacheKey, packs);
  return packs;
}

/** The magic items of each file. The engine knows items that it has converted by the identity of their array. */
export type StoredMagicItemsCache = Map<string, StoredMap[]>;

/** The content pack of the custom magic items in a file. A value that does not convert is an error, because the report must not hide it. */
export function loadMagicItemPack(file: string, magicItemsDir: string, cache: StoredMagicItemsCache = new Map()): Pack2014 {
  const path = resolve(magicItemsDir, file);
  const items = cache.get(path) ?? readServerEdn(readFileSync(path, "utf8"));
  cache.set(path, items);
  const { pack, issues } = convertMagicItems(items);
  if (issues.length > 0) throw new Error(`Failed to convert the magic items ${file}: ${issues.map(({ message }) => message).join("; ")}`);
  return pack;
}
