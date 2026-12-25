// Test helper for the homebrew store: the modules of the app as a new page load has them, and the packs of fixtures/.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { vi } from "vitest";

export const fixturesDir = join(import.meta.dirname, "../../../../fixtures");
export const readPack = (name: string) => readFileSync(join(fixturesDir, "orcbrew", `${name}.orcbrew`), "utf8");

/** The app's modules as a new page load has them: nothing read from storage yet, and the engine loaded. */
export async function reload() {
  vi.resetModules();
  const { engine2014, loadEngine2014 } = await import("../engine/engine-2014.ts");
  await loadEngine2014();
  const { bundleHomebrew, restorePacks, useHomebrew } = await import("./homebrew.ts");
  const storage = await import("../storage/packs.ts");
  const load = (name: string) => useHomebrew.getState().load(`${name}.orcbrew`, readPack(name));
  const imports = await import("../engine/import.ts");
  const drafts = await import("../storage/form-drafts.ts");
  const { optionsOf } = await import("../engine/character-2014.ts");
  /** The records that a character of the loaded content can use. */
  const recordsOf = (type: "classes" | "feats" | "races" | "spells") => {
    const { contentFor2014, recordsOf } = engine2014();
    return recordsOf(contentFor2014(optionsOf(useHomebrew.getState().content)), type);
  };
  const keysOf = (type: "classes" | "feats" | "races" | "spells") => [...new Set(recordsOf(type).map(({ key }) => key))].sort();
  return { engine: engine2014, recordsOf, keysOf, bundleHomebrew, restorePacks, useHomebrew, load, drafts, ...imports, ...storage };
}
