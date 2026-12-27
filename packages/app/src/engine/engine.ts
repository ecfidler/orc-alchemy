// The engine of the Compendium and the homebrew forms, `@pubdoor/dmv`: only src/engine/ touches it. A character uses the
// engine of engine-2014.ts. loadEngine loads the two.

import type * as Dmv from "@pubdoor/dmv";
import type { BuiltTemplate, ContentType, Homebrew, MagicItems, MagicItemsOptions, ParsedOrcbrew, Rules, StrictEntity, ValidationProblem } from "@pubdoor/dmv";
import { loadEngine2014 } from "./engine-2014.ts";

export type { ContentType, Homebrew, MagicItems, ParsedOrcbrew, Rules, StrictEntity, ValidationProblem };

/**
 * The content a character builds against, as the engine's options take it:
 * the loaded packs and the enabled custom magic items. Without either, the
 * character builds against the SRD alone.
 */
export interface Content {
  /** Required, so a bare multi-plugin map is not taken for a Content by mistake. */
  homebrew: Homebrew | undefined;
  magicItems?: MagicItems;
  /** The custom content of one character (characterContent in custom.ts), a plugin map. The engine of the Compendium does not read it. */
  custom?: object;
}

export type Engine = typeof Dmv;

let loading: Promise<Engine> | undefined;
let loaded: Engine | undefined;

/** Loads this engine and the one of the characters (engine-2014.ts) once; later calls return the same promise. */
export function loadEngine(): Promise<Engine> {
  loading ??= Promise.all([import("@pubdoor/dmv"), loadEngine2014()]).then(([mod]) => (loaded = { ...mod }));
  return loading;
}

/** The loaded engine. Throws before loadEngine resolves; EngineGate guarantees it below the gate. */
export function engine(): Engine {
  if (!loaded) throw new Error("The engine is not loaded yet");
  return loaded;
}

/** The templates kept by buildTemplate. A character's content changes seldom, so a few are enough. */
const TEMPLATES_KEPT = 8;
const templates = new Map<string, BuiltTemplate>();

/**
 * The engine's buildTemplate, kept for the last few contents by their JSON
 * text (ORC-361). The engine builds the template again on each call, and a
 * build takes 100 to 300 ms. The JSON text of a large pack takes a few ms.
 * The result is shared, so a caller must not change it. A content that does
 * not build throws on each call, as the engine does.
 */
export function buildTemplate(homebrew?: Homebrew, options?: MagicItemsOptions): BuiltTemplate {
  // All of options is in the key, so a new option also gets its own template.
  const key = JSON.stringify([homebrew ?? null, options ?? {}]);
  const kept = templates.get(key);
  if (kept !== undefined) {
    // To the end of the map, so the oldest template goes first.
    templates.delete(key);
    templates.set(key, kept);
    return kept;
  }
  const built = engine().buildTemplate(homebrew, options);
  templates.set(key, built);
  if (templates.size > TEMPLATES_KEPT) templates.delete(templates.keys().next().value as string);
  return built;
}
