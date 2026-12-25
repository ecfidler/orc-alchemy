// The options of the 2014 facade, and the content and the template that they
// give: the one place that reads `packs` and `characterCustom`. A stored
// .orcbrew pack converts in memory here.
// Spec: docs/design/2014-engine.md ("`evaluate`" and "2014 homebrew format
// at rest").

import type { Template } from "../core/template.ts";
import { validatePackEnvelope } from "../format/pack-validation.ts";
import { type Pack2014, SRD51_MONSTERS_PACK, SRD51_PACK } from "../format/srd51-schema.ts";
import { convertHomebrew, type HomebrewPack2014, isStoredPack } from "../orcbrew/convert/index.ts";
import type { Built2014 } from "./built.ts";
import { getBuiltIn2014 } from "./built-in.ts";
import type { Content2014 } from "./content.ts";
import { createTemplate2014 } from "./template.ts";

/** Options for evaluating or querying 2014 rules content. */
export interface EvaluateOptions2014 {
  rules?: "2014";
  /**
   * Enabled user packs. Built-in SRD 5.1 is always included beneath them. The engine keeps its last few results by the
   * identity of each content pack, and of the `plugin` of each stored pack: give a new object for a changed one, and do
   * not edit it in place.
   */
  packs?: readonly HomebrewPack2014[];
  /** Character-scoped custom content layer, taking precedence over all packs. */
  characterCustom?: HomebrewPack2014;
}

export const DEFAULT_OPTIONS_2014: EvaluateOptions2014 = { rules: "2014" };

const RESERVED_2014_PACK_IDS = [SRD51_PACK, SRD51_MONSTERS_PACK] as const;

function validatePack2014(pack: Pack2014, seen: Set<string>): void {
  validatePackEnvelope(pack, "2014", RESERVED_2014_PACK_IDS, seen, "for 2014 engine");
}

/** The content of some packs, with its template when a caller asked for it. */
interface CachedContent {
  /** What the content comes from: the built-in content, and the identity and name of each pack. */
  parts: readonly unknown[];
  content: Content2014;
  template?: Template<Built2014>;
}

/** Enough for the characters and the preview of one page. The cache holds its packs in memory. */
const CACHE_SIZE = 4;

/** The last contents, the newest one first. */
let cache: CachedContent[] = [];

/** The caller can make a new wrapper for each call. The plugin in it is the same object until the pack changes. */
const partsOf = (pack: HomebrewPack2014): readonly unknown[] => (isStoredPack(pack) ? ["orcbrew", pack.name, pack.plugin] : ["pack", pack]);

/** The content for the options, from the cache when the same packs were there in one of the last calls. */
function cachedContentFor({ rules, packs = [], characterCustom }: EvaluateOptions2014): CachedContent {
  if (rules !== undefined && rules !== "2014") throw new Error(`Unsupported rules edition for 2014 engine: ${String(rules)}`);
  const builtIn = getBuiltIn2014();
  const parts = [builtIn, ...packs.flatMap(partsOf), "characterCustom", ...(characterCustom ? partsOf(characterCustom) : [])];
  let entry = cache.find((other) => other.parts.length === parts.length && other.parts.every((part, i) => part === parts[i]));
  if (entry === undefined) {
    let content = builtIn;
    if (packs.length > 0 || characterCustom) {
      // The converter reads the records of the content packs, so these must be packs of this engine first.
      const seen = new Set<string>([SRD51_PACK]);
      for (const pack of packs) if (!isStoredPack(pack)) validatePack2014(pack, seen);
      if (characterCustom && !isStoredPack(characterCustom)) validatePack2014(characterCustom, new Set<string>([SRD51_PACK]));
      const { issues: _issues, ...resolved } = convertHomebrew(packs, { characterCustom });
      content = { ...resolved, packs: [...builtIn.packs, ...resolved.packs] };
    }
    entry = { parts, content };
  }
  const newest = entry;
  cache = [newest, ...cache.filter((other) => other !== newest)].slice(0, CACHE_SIZE);
  return newest;
}

/** Resolves `Content2014` for `options`, validating that all packs target `"2014"`. */
export function contentFor2014(options: EvaluateOptions2014 = DEFAULT_OPTIONS_2014): Content2014 {
  return cachedContentFor(options).content;
}

/** Returns the 2014 template for `options`. The same packs give the same template. */
export function templateFor2014(options: EvaluateOptions2014 = DEFAULT_OPTIONS_2014): Template<Built2014> {
  const entry = cachedContentFor(options);
  entry.template ??= createTemplate2014(entry.content);
  return entry.template;
}
