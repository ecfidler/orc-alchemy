// Browser fallback for `#srd52-sync` (ORC-539). Browser callers load
// `srd52.json` asynchronously via `loadSrd52()` or statically via `built-in.ts`.

/** Returns `undefined` in browser environments. */
export function readSrd52JsonSync(): unknown {
  return undefined;
}
