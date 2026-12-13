// Browser fallback for `#monsters-sync` (ORC-236). The browser loads
// `srd52-monsters.json` asynchronously via `loadMonsters()`.

export function readMonstersJsonSync(): unknown {
  return undefined;
}
