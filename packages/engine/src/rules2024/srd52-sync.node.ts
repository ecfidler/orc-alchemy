// Synchronous reader for `srd52.json` under Node and Bun (ORC-539).
// Kept behind `#srd52-sync` so browser bundles never import `node:fs`.

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const SRD52_PATH = resolve(import.meta.dirname, "../../content/srd52.json");

/** Reads `srd52.json` synchronously from disk. */
export function readSrd52JsonSync(): unknown {
  return JSON.parse(readFileSync(SRD52_PATH, "utf8"));
}
