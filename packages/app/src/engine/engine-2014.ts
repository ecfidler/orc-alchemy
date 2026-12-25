// The 2014 engine of the port (@orc-alchemy/engine), which the character sheet reads (ORC-543). It loads in chunks of
// its own, apart from the 2024 rules and from the SRD 5.2 content. loadEngine (engine.ts) loads it with the old engine,
// so each reader below EngineGate can call engine2014() at once.
//
// The types of this engine come from here. Its Built2014 is not the one of engine.ts, which is of the old engine.
import type * as Rules from "@orc-alchemy/engine/2014";
import type * as Orcbrew from "@orc-alchemy/engine/2014/orcbrew";
import type * as Play from "@orc-alchemy/engine/play";

export type { Built2014, Content2014, Feature2014, Resource2014 } from "@orc-alchemy/engine/2014";
export type { ImportedCharacter, StoredPlugin } from "@orc-alchemy/engine/2014/orcbrew";
export type {
  ActiveCondition,
  CastPick,
  CastWay,
  ConditionKey,
  DamageOutcome,
  DamageResult,
  DeathSaves,
  PlayCause,
  PlayState,
  PrepareKind,
  RestKind,
} from "@orc-alchemy/engine/play";

/** The rules and the content, the readers of the stored forms, and the rules of the play state. */
export type Engine2014 = Pick<typeof Rules, "contentFor2014" | "findRecord2014" | "srd51Catalogs"> &
  Pick<typeof Orcbrew, "convertMagicItems" | "featureIdOf" | "importCharacter"> &
  typeof Play;

let loading: Promise<Engine2014> | undefined;
let loaded: Engine2014 | undefined;

async function load(): Promise<Engine2014> {
  const [rules, orcbrew, play] = await Promise.all([
    import("@orc-alchemy/engine/2014"),
    import("@orc-alchemy/engine/2014/orcbrew"),
    import("@orc-alchemy/engine/play"),
  ]);
  // The rules read the content at once, and in the browser it is one more chunk.
  await rules.loadSrd51();
  const { contentFor2014, findRecord2014, srd51Catalogs } = rules;
  const { convertMagicItems, featureIdOf, importCharacter } = orcbrew;
  loaded = { ...play, contentFor2014, findRecord2014, srd51Catalogs, convertMagicItems, featureIdOf, importCharacter };
  return loaded;
}

/** Loads the engine and the SRD 5.1 content one time. */
export const loadEngine2014 = (): Promise<Engine2014> => {
  loading ??= load();
  return loading;
};

/** The loaded engine. Throws before loadEngine (engine.ts) resolves. */
export function engine2014(): Engine2014 {
  if (!loaded) throw new Error("The 2014 engine is not loaded yet");
  return loaded;
}
