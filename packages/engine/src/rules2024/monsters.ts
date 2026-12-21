// On-demand loader for the SRD 5.2.1 monsters pack (`srd52-monsters`, ORC-236).
// Never statically imports `srd52-monsters.json` so the pack stays out of the
// initial bundle and is never parsed until a character or caller needs monsters.

import { readMonstersJsonSync } from "#monsters-sync";
import { SRD_MONSTERS_PACK } from "../format/keys.ts";
import type { Pack } from "../format/schema.ts";
import type { Content } from "./content.ts";
import { loadContentPack } from "./packs.ts";

let cached: Pack | null = null;
let pending: Promise<Pack> | null = null;

function validateAndCache(raw: unknown): Pack {
  const loaded = loadContentPack(raw);
  if (!loaded.pack || loaded.issues.length > 0) {
    throw new Error(`The built-in pack srd52-monsters does not load: ${loaded.issues.map((issue) => issue.message).join("; ")}`);
  }
  cached = loaded.pack;
  return cached;
}

/** Returns whether `srd52-monsters` is already loaded in memory. */
export function isMonstersLoaded(): boolean {
  return cached !== null;
}

/** Loads and caches the SRD 5.2.1 monsters pack asynchronously (browser and Node/Bun). */
export function loadMonsters(): Promise<Pack> {
  if (cached) return Promise.resolve(cached);
  if (!pending) {
    // No import attribute: the Vite dev server serves JSON as a JS module, and the browser refuses it for an
    // import with `type: "json"` (ORC-555). Vite, Vitest and Bun read the JSON with no attribute.
    pending = import("../../content/srd52-monsters.json")
      .then(({ default: raw }) => validateAndCache(raw))
      .finally(() => {
        pending = null;
      });
  }
  return pending;
}

/**
 * Returns the cached SRD 5.2.1 monsters pack, or reads it synchronously under
 * Node and Bun. In the browser, callers must `await loadMonsters()` first.
 */
function getSrdMonsters(): Pack {
  if (cached) return cached;
  const raw = readMonstersJsonSync();
  if (raw === undefined) {
    throw new Error("The srd52-monsters pack is not loaded yet. Call await loadMonsters() before evaluating a character that needs monster data.");
  }
  return validateAndCache(raw);
}

/**
 * Returns `content` with the built-in `srd52-monsters` pack inserted after
 * `content.packs[0]` when not already present.
 */
export function withSrdMonsters(content: Content): Content {
  if (content.packs.some((pack) => pack.pack.id === SRD_MONSTERS_PACK)) return content;
  const monsters = getSrdMonsters();
  return { packs: content.packs.length > 0 ? [content.packs[0], monsters, ...content.packs.slice(1)] : [monsters] };
}

/** Clears the cached monsters pack for tests. */
export function resetMonstersForTest(): void {
  cached = null;
  pending = null;
}
