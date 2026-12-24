// Synchronous reader for `srd51.json` and `srd51-monsters.json` under Node and
// Bun (ORC-539). Kept behind `#srd51-sync` so browser bundles never import
// `node:fs`.

import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const MODULE_DIR = dirname(fileURLToPath(import.meta.url));
const SRD51_PATH = resolve(MODULE_DIR, "../../content/srd51.json");
const SRD51_MONSTERS_PATH = resolve(MODULE_DIR, "../../content/srd51-monsters.json");

/** Reads `srd51.json` synchronously from disk. */
export function readSrd51JsonSync(): unknown {
  return JSON.parse(readFileSync(SRD51_PATH, "utf8"));
}

/** Reads `srd51-monsters.json` synchronously if present on disk, else `undefined`. */
export function readSrd51MonstersJsonSync(): unknown {
  if (!existsSync(SRD51_MONSTERS_PATH)) return undefined;
  return JSON.parse(readFileSync(SRD51_MONSTERS_PATH, "utf8"));
}
