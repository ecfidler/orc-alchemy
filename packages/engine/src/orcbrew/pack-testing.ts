// The packs that a fixture character uses, for the tests: its .orcbrew files, and the custom magic items of the old
// server (docs/design/2014-engine.md § 2014 homebrew format at rest).

import type { Pack2014 } from "../format/srd51-schema.ts";
import { packsOf } from "./convert/testing.ts";
import { convertMagicItems, type OrcbrewPack2014, parseOrcbrew, readServerEdn } from "./index.ts";
import type { Homebrew } from "./stored-helpers.ts";
import { type CharacterFolder, CUSTOM_ITEMS_EDN, read, readMeta } from "./testing.ts";

/** The packs of each list of files. The engine knows packs that it has converted by the identity of their plugins. */
const CACHE = new Map<string, OrcbrewPack2014[]>();
const MAGIC_ITEMS = readServerEdn(CUSTOM_ITEMS_EDN);

/** The stored packs of some fixture files, in the order in which they load. */
export function loadStoredPacks(files: readonly string[]): OrcbrewPack2014[] {
  const cacheKey = files.join("|");
  const cached = CACHE.get(cacheKey);
  if (cached) return cached;
  let homebrew: Homebrew = {};
  for (const file of files) {
    const parsed = parseOrcbrew(read(file), { name: file.replace(/\.orcbrew$/, ""), existing: homebrew });
    if (!parsed.data) throw new Error(`Failed to parse .orcbrew pack ${file}: ${parsed.log.message}`);
    homebrew = parsed.data;
  }
  const packs = packsOf(homebrew);
  CACHE.set(cacheKey, packs);
  return packs;
}

/** The packs of a fixture character: those of the files that its metadata names, and its custom magic items. */
export function packsOfCharacter(folder: CharacterFolder, name: string): (OrcbrewPack2014 | Pack2014)[] {
  const meta = readMeta<{ orcbrew?: string[]; magicItems?: string }>(folder, name);
  return [...loadStoredPacks(meta.orcbrew ?? []), ...(meta.magicItems ? [convertMagicItems(MAGIC_ITEMS).pack] : [])];
}
