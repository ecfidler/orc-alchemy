// Synchronous reader for `srd52-monsters.json` under Node and Bun (ORC-236).
// Kept behind `#monsters-sync` so the browser bundle never imports `node:fs`.

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

export function readMonstersJsonSync(): unknown {
  return JSON.parse(readFileSync(resolve(import.meta.dirname, "../../content/srd52-monsters.json"), "utf8"));
}
