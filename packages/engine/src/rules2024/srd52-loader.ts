// Lazy loader for the built-in SRD 5.2.1 (`srd52.json`) content pack (ORC-539).
// Never statically imports `srd52.json` or any `rules2014` module so 2014
// callers never load 2024 content.

import { readSrd52JsonSync } from "#srd52-sync";
import type { Template } from "../core/template.ts";
import type { Pack } from "../format/schema.ts";
import type { Built2024 } from "./built.ts";
import type { Content } from "./content.ts";
import { loadContentPack } from "./packs.ts";
import { createTemplate } from "./template.ts";

let cachedSrd52: Pack | null = null;
let pendingSrd52: Promise<Pack> | null = null;
let cachedBuiltIn: Content | null = null;
let cachedTemplate: Template<Built2024> | null = null;

/** Validates and caches a raw SRD 5.2.1 pack object. */
export function hydrateSrd52(raw: unknown): Pack {
  const loaded = loadContentPack(raw);
  if (!loaded.pack) {
    throw new Error(`The built-in pack srd52 does not load: ${loaded.issues.map((issue) => issue.message).join("; ")}`);
  }
  cachedSrd52 = loaded.pack;
  cachedBuiltIn = { packs: [cachedSrd52] };
  cachedTemplate = null;
  return cachedSrd52;
}

/** Returns true when `srd52.json` has been loaded and cached in memory. */
export function isSrd52Loaded(): boolean {
  return cachedSrd52 !== null;
}

/** Loads and caches `srd52.json` asynchronously (works in browser and Node/Bun). */
export function loadSrd52(): Promise<Pack> {
  if (cachedSrd52) return Promise.resolve(cachedSrd52);
  if (!pendingSrd52) {
    // No import attribute: the Vite dev server serves JSON as a JS module, and the browser refuses it for an
    // import with `type: "json"` (ORC-555). Vite, Vitest and Bun read the JSON with no attribute.
    pendingSrd52 = import("../../content/srd52.json")
      .then(({ default: raw }) => hydrateSrd52(raw))
      .finally(() => {
        pendingSrd52 = null;
      });
  }
  return pendingSrd52;
}

/**
 * Returns the cached SRD 5.2.1 pack, or reads it synchronously under Node/Bun.
 * In the browser, callers must `await loadSrd52()` (or import `built-in.ts`) first.
 */
export function getSrd52(): Pack {
  if (cachedSrd52) return cachedSrd52;
  const raw = readSrd52JsonSync();
  if (raw === undefined) {
    throw new Error("The srd52 pack is not loaded yet. Call await loadSrd52() before evaluating a 2024 character in the browser.");
  }
  return hydrateSrd52(raw);
}

/** Returns the built-in 2024 `Content` containing the cached `srd52` pack. */
export function getBuiltIn2024(): Content {
  if (!cachedBuiltIn) {
    cachedBuiltIn = { packs: [getSrd52()] };
  }
  return cachedBuiltIn;
}

/** Returns the built-in 2024 `Template<Built2024>`, building and caching it lazily. */
export function getTemplate2024(): Template<Built2024> {
  const builtIn = getBuiltIn2024();
  if (!cachedTemplate) {
    cachedTemplate = createTemplate(builtIn);
  }
  return cachedTemplate;
}

/** Clears the cached SRD 5.2.1 pack and template for tests. */
export function resetSrd52ForTest(): void {
  cachedSrd52 = null;
  pendingSrd52 = null;
  cachedBuiltIn = null;
  cachedTemplate = null;
}
