// Browser fallback for `#srd51-sync` (ORC-539). Browser callers load
// `srd51.json` and `srd51-monsters.json` asynchronously via `loadSrd51()` and
// `loadMonsters2014()`.

/** Returns `undefined` in browser environments. */
export function readSrd51JsonSync(): unknown {
  return undefined;
}

/** Returns `undefined` in browser environments. */
export function readSrd51MonstersJsonSync(): unknown {
  return undefined;
}
