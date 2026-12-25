// The choices of a character that no content has (quirk R8): the label of each one, the loaded content that can replace
// it, and the change of its key to a replacement.

import { nameToKey } from "@orc-alchemy/engine/2014/stored";
import type { CharacterBuild } from "./character-2014.ts";
import { type Entity2014, type EvaluateOptions2014, engine2014, type UnresolvedKey, type UnresolvedKind } from "./engine-2014.ts";

/** The label of an unresolved choice that is not content, such as a skill. */
export const OPTION_LABEL = "Option";

/** Loaded content that can replace a missing key. */
export interface ContentSuggestion {
  key: string;
  name: string;
  /** The name of its pack, or null for the SRD. */
  source: string | null;
  /** How much the two keys are the same, from 0 to 1. */
  similarity: number;
}

/** An unresolved choice for the pages that list it. */
export interface UnresolvedChoice extends UnresolvedKey {
  /** The content type, such as "Subclass", or OPTION_LABEL for any other choice. */
  label: string;
  /** Loaded content that can replace the key, best first. Always empty for an OPTION_LABEL key. */
  suggestions: ContentSuggestion[];
}

/** The content types in the order of the list, with their labels and the records that can replace a missing key. */
const TYPES = {
  race: { label: "Race", records: "races" },
  subrace: { label: "Subrace", records: "subraces" },
  background: { label: "Background", records: "backgrounds" },
  class: { label: "Class", records: "classes" },
  subclass: { label: "Subclass", records: "subclasses" },
  feat: { label: "Feat", records: "feats" },
} as const;
type ContentKind = keyof typeof TYPES;

const ORDER: readonly UnresolvedKind[] = ["race", "subrace", "background", "class", "feat", "subclass"];
const placeOf = (kind: UnresolvedKind) => {
  const place = ORDER.indexOf(kind);
  return place === -1 ? ORDER.length : place;
};

const SUGGESTIONS_SHOWN = 5;
/** The first word of a key: "artificer" of "artificer-kibbles". */
const baseOf = (key: string) => key.split("-")[0];

function similarityOf(missing: string, key: string, nameKey: string): number {
  if (missing === key) return 1;
  if (baseOf(missing) === baseOf(key)) return 0.8;
  if (missing.startsWith(key) || key.startsWith(missing)) return 0.7;
  return baseOf(missing) === baseOf(nameKey) ? 0.6 : 0;
}

function suggestionsFor(kind: ContentKind, missing: string, options: EvaluateOptions2014): ContentSuggestion[] {
  const { contentFor2014, listRecords } = engine2014();
  const { packs } = contentFor2014(options);
  const type = TYPES[kind].records;
  /** The name of the user pack that has the record. */
  const sourceOf = (record: object) => {
    const pack = packs.findLast((candidate) => (candidate[type] as readonly object[]).includes(record))?.pack;
    return pack === undefined || pack.id === "srd51" ? null : pack.name;
  };
  return listRecords(type, options)
    .map(({ key, record }) => ({ key, record, similarity: similarityOf(missing, key, nameToKey(record.name)) }))
    .filter(({ similarity }) => similarity > 0)
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, SUGGESTIONS_SHOWN)
    .map(({ key, record, similarity }) => ({ key, name: record.name, source: sourceOf(record), similarity }));
}

const isContentKind = (kind: UnresolvedKind): kind is ContentKind => kind in TYPES;

/** The unresolved choices of a character (evaluationOf) for a list: the content first, then the other choices, each with its label and suggestions. */
export const unresolvedChoices = ({ unresolved, options }: Pick<CharacterBuild, "unresolved" | "options">): UnresolvedChoice[] =>
  unresolved
    .map(({ kind, key, path }) =>
      isContentKind(kind)
        ? { kind, key, path, label: TYPES[kind].label, suggestions: suggestionsFor(kind, key, options) }
        : { kind, key, path, label: OPTION_LABEL, suggestions: [] },
    )
    .sort((a, b) => placeOf(a.kind) - placeOf(b.kind));

/**
 * Gives the choice at `path` (UnresolvedKey.path) a new key, and returns the new entity. The choice keeps its own
 * selections, so a remapped class keeps its levels. Throws when the character does not have the choice, or when its
 * selection has a choice with the new key.
 */
export function remapChoice(entity: Entity2014, path: readonly string[], newKey: string): Entity2014 {
  const [selection, key] = [path.slice(0, -1), path.at(-1) ?? ""];
  const chosen = engine2014()
    .optionsAt(entity, selection)
    .map((option) => option.key);
  if (!chosen.includes(key)) throw new Error(`The option ${path.join(" / ")} is not in the character`);
  if (chosen.includes(newKey)) throw new Error(`The character already has ${newKey} under ${path.at(-2)}`);
  return engine2014().remapOption(entity, selection, key, newKey);
}
