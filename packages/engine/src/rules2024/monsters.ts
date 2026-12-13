// On-demand loader for the SRD 5.2.1 monsters pack (`srd52-monsters`, ORC-236).
// Never statically imports `srd52-monsters.json` so the pack stays out of the
// initial bundle and is never parsed until a character or caller needs monsters.

import { readMonstersJsonSync } from "#monsters-sync";
import { type ChoiceTree, chosenPaths, flattenOptions, pathKey } from "../core/entity.ts";
import type { Selection, Template } from "../core/template.ts";
import type { Pack } from "../format/schema.ts";
import type { Built2024 } from "./built.ts";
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
    pending = import("../../content/srd52-monsters.json", { with: { type: "json" } })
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
export function getSrdMonsters(): Pack {
  if (cached) return cached;
  const raw = readMonstersJsonSync();
  if (raw === undefined) {
    throw new Error("The srd52-monsters pack is not loaded yet. Call await loadMonsters() before evaluating a character that needs monster data.");
  }
  return validateAndCache(raw);
}

/** Clears the cached monsters pack for tests. */
export function resetMonstersForTest(): void {
  cached = null;
  pending = null;
}

/**
 * Returns true if any active selection of `entity` in `template` carries the
 * `"monsters"` tag, without touching `selection.options` on tagged selections.
 */
export function templateNeedsMonsters(template: Template<Built2024>, entity: ChoiceTree): boolean {
  const chosen = chosenPaths(flattenOptions(entity));
  const usedRefOptionPaths = new Set<string>();
  const walk = (selections: readonly Selection<Built2024>[], parentPath: readonly string[]): boolean => {
    for (const child of selections) {
      if (child.tags.includes("monsters")) return true;
      const basePath = child.ref ?? [...parentPath, child.key];
      for (const option of child.options) {
        const optionPath = [...basePath, option.key];
        const key = pathKey(optionPath);
        if (!chosen.has(key) || usedRefOptionPaths.has(key)) continue;
        if (child.ref) usedRefOptionPaths.add(key);
        if (walk(option.selections, optionPath)) return true;
      }
    }
    return false;
  };
  return walk(template.selections, []);
}
