// Lazy loader for built-in SRD 5.1 (`srd51.json`) and SRD 5.1 monsters
// (`srd51-monsters.json`) content packs (ORC-539). Never statically imports
// `srd51.json` or any `rules2024` module so 2024 callers never load 2014 data.

import { readSrd51JsonSync, readSrd51MonstersJsonSync } from "#srd51-sync";
import { CURRENT_VERSION, FORMAT } from "../format/schema.ts";
import { loadPack2014 } from "../format/srd51-load.ts";
import { type Pack2014, RECORD_TYPES_2014, SRD51_MONSTERS_PACK, SRD51_PACK } from "../format/srd51-schema.ts";
import type { Content2014 } from "./content.ts";

let cachedSrd51: Pack2014 | null = null;
let pendingSrd51: Promise<Pack2014> | null = null;
let cachedBuiltIn: Content2014 | null = null;

let cachedMonsters: Pack2014 | null = null;
let pendingMonsters: Promise<Pack2014> | null = null;

function validatePack(name: string, raw: unknown): Pack2014 {
  const loaded = loadPack2014(raw);
  if (!loaded.pack || loaded.issues.length > 0) {
    throw new Error(`The built-in pack ${name} does not load: ${loaded.issues.map((issue) => issue.message).join("; ")}`);
  }
  return loaded.pack;
}

function emptyMonstersPack2014(): Pack2014 {
  const lists = Object.fromEntries(RECORD_TYPES_2014.map((type) => [type, []]));
  return {
    format: FORMAT,
    version: CURRENT_VERSION,
    rules: "2014",
    pack: { id: SRD51_MONSTERS_PACK, name: "SRD 5.1 Monsters", version: "0.0.0" },
    ...lists,
    exhaustionLevels: [],
    deathSaveRules: [],
  } as unknown as Pack2014;
}

/** Returns true when `srd51.json` has been loaded and cached in memory. */
export function isSrd51Loaded(): boolean {
  return cachedSrd51 !== null;
}

/** Loads and caches `srd51.json` asynchronously (works in browser and Node/Bun). */
export function loadSrd51(): Promise<Pack2014> {
  if (cachedSrd51) return Promise.resolve(cachedSrd51);
  if (!pendingSrd51) {
    // No import attribute: the Vite dev server serves JSON as a JS module, and the browser refuses it for an
    // import with `type: "json"` (ORC-555). Vite, Vitest and Bun read the JSON with no attribute.
    pendingSrd51 = import("../../content/srd51.json")
      .then(({ default: raw }) => {
        cachedSrd51 = validatePack(SRD51_PACK, raw);
        cachedBuiltIn = { packs: [cachedSrd51] };
        return cachedSrd51;
      })
      .finally(() => {
        pendingSrd51 = null;
      });
  }
  return pendingSrd51;
}

/**
 * Returns the cached SRD 5.1 pack, or reads it synchronously under Node/Bun.
 * In the browser, callers must `await loadSrd51()` before synchronous access.
 */
export function getSrd51(): Pack2014 {
  if (cachedSrd51) return cachedSrd51;
  const raw = readSrd51JsonSync();
  if (raw === undefined) {
    throw new Error("The srd51 pack is not loaded yet. Call await loadSrd51() before evaluating a 2014 character in the browser.");
  }
  cachedSrd51 = validatePack(SRD51_PACK, raw);
  cachedBuiltIn = { packs: [cachedSrd51] };
  return cachedSrd51;
}

/** Returns the built-in 2014 `Content2014` containing the cached `srd51` pack. */
export function getBuiltIn2014(): Content2014 {
  if (!cachedBuiltIn) {
    cachedBuiltIn = { packs: [getSrd51()] };
  }
  return cachedBuiltIn;
}

/** Clears the cached SRD 5.1 pack for tests. */
export function resetSrd51ForTest(): void {
  cachedSrd51 = null;
  pendingSrd51 = null;
  cachedBuiltIn = null;
}

/** Returns true when `srd51-monsters` has been loaded and cached in memory. */
export function isMonstersLoaded2014(): boolean {
  return cachedMonsters !== null;
}

const SRD51_MONSTERS_SPECIFIER = "../../content/srd51-monsters.json";

/**
 * Loads and caches the SRD 5.1 monsters pack asynchronously.
 * Returns an empty `srd51-monsters` pack until `srd51-monsters.json` is added (ORC-541).
 */
export function loadMonsters2014(): Promise<Pack2014> {
  if (cachedMonsters) return Promise.resolve(cachedMonsters);
  if (!pendingMonsters) {
    pendingMonsters = (async () => {
      const syncRaw = readSrd51MonstersJsonSync();
      if (syncRaw !== undefined) {
        cachedMonsters = validatePack(SRD51_MONSTERS_PACK, syncRaw);
        return cachedMonsters;
      }
      let raw: unknown;
      try {
        // No import attribute: the Vite dev server serves JSON as a JS module, and the browser refuses it for an
        // import with `type: "json"` (ORC-555). Vite, Vitest and Bun read the JSON with no attribute.
        const mod = (await import(SRD51_MONSTERS_SPECIFIER)) as { default: unknown };
        raw = mod.default;
      } catch {
        cachedMonsters = emptyMonstersPack2014();
        return cachedMonsters;
      }
      cachedMonsters = validatePack(SRD51_MONSTERS_PACK, raw);
      return cachedMonsters;
    })().finally(() => {
      pendingMonsters = null;
    });
  }
  return pendingMonsters;
}

/**
 * Returns the cached SRD 5.1 monsters pack, or reads it synchronously under
 * Node/Bun (falling back to an empty monsters pack until `srd51-monsters.json`
 * is present).
 */
export function getSrd51Monsters(): Pack2014 {
  if (cachedMonsters) return cachedMonsters;
  const raw = readSrd51MonstersJsonSync();
  cachedMonsters = raw !== undefined ? validatePack(SRD51_MONSTERS_PACK, raw) : emptyMonstersPack2014();
  return cachedMonsters;
}

/** Returns `content` with `srd51-monsters` inserted after `content.packs[0]` when not already present. */
export function withSrd51Monsters(content: Content2014): Content2014 {
  if (content.packs.some((pack) => pack.pack.id === SRD51_MONSTERS_PACK)) return content;
  const monsters = getSrd51Monsters();
  return {
    ...content,
    packs: content.packs.length > 0 ? [content.packs[0], monsters, ...content.packs.slice(1)] : [monsters],
  };
}

/** Clears the cached 2014 monsters pack for tests. */
export function resetMonsters2014ForTest(): void {
  cachedMonsters = null;
  pendingMonsters = null;
}
