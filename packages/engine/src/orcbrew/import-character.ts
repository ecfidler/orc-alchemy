// The importer of one 2014 character: a strict entity of the old app, the
// EDN of its server, or a `dmv-character` file.
// Spec: docs/design/2014-engine.md ("Legacy DMV character and magic-item
// import/export").

import { withinLimits2014 } from "../play/limits.ts";
import { initialPlayState, type PlayState } from "../play/state.ts";
import type { Built2014, Entity2014 } from "../rules2014/built.ts";
import { type Content2014, findRecord2014 } from "../rules2014/content.ts";
import { type Evaluation2014, evaluate2014 } from "../rules2014/evaluate.ts";
import { itemCountId2014, storedItemFlags2014 } from "../rules2014/item-facts.ts";
import { contentFor2014, type EvaluateOptions2014 } from "../rules2014/options.ts";
import { type CustomContentProblem, checkCustom } from "./character-custom.ts";
import { type CharacterSource, readCharacterSource } from "./character-file.ts";
import { CharacterImportError } from "./import-error.ts";
import { pruneStoredCustom } from "./prune.ts";
import { type ConvertedItem, convertRemovedItems } from "./removed-items.ts";
import { countOfUses, type SpentCount, spentById, spentCountsOf, usesAsStored, withArcanumUses } from "./spent-ids.ts";
import { isStoredMap, isStoredText, type StoredMap, type StoredPlugin, tag, textOf } from "./stored.ts";
import { type StrictEntityIssue, transitToEntity2014 } from "./strict-entity.ts";
import { type StoredPlay, storedPlayOf } from "./strict-play.ts";
import { type UnresolvedKey, unresolvedOf } from "./unresolved.ts";

/** Something that the importer changed or left out. The app writes the text for each reason. */
export type CharacterImportIssue =
  /** A part of the custom content is not valid, and it is left out. */
  | { reason: "custom-content"; problem: CustomContentProblem }
  /** The character does not build with its custom content, and all of it is left out. */
  | { reason: "custom-does-not-build"; message: string }
  /** An item that the SRD 5.1 does not have is now a custom item. */
  | ({ reason: "converted-item" } & ConvertedItem)
  /**
   * The record counts uses of a feature that the character does not have. `unit` is the old name of the recharge.
   * `count` is there when it is known. The uses stay in `values.other`, under their old key.
   */
  | { reason: "unknown-feature-uses"; name: string; unit: string; count?: number }
  | StrictEntityIssue;

/** Options for importCharacter. */
export interface ImportCharacterOptions {
  /** The enabled packs, as evaluate takes them. The custom magic items of the old app are one of them (convertMagicItems). */
  packs?: EvaluateOptions2014["packs"];
}

/** An imported character. */
export interface ImportedCharacter {
  entity: Entity2014;
  play: PlayState;
  /** The play state with the counts and the hit points as the record has them, also above their limits. The ids are the ones of `play`. */
  storedPlay: PlayState;
  /** False when a class, a subclass, a race, a subrace or a feat of the character is missing: the limits are not known, and `play` can be above those of the build. */
  hasLimits: boolean;
  /** The checked custom content that the entity uses, in its stored form. Give it to evaluate as `characterCustom`. */
  custom: StoredPlugin | undefined;
  /** The id of the character in the old app, or null. */
  legacyId: string | null;
  /** The name of the character, or null. */
  name: string | null;
  /** The keys that neither the packs nor the custom content have. */
  unresolved: UnresolvedKey[];
  issues: CharacterImportIssue[];
  /** The build of the entity with its packs and its custom content. The importer keeps it, so do not change it. */
  evaluation: Evaluation2014;
  /** The options of the evaluation, for the other functions of the engine. */
  options: EvaluateOptions2014;
}

/** The name of the pack of the custom content. The user does not see it. */
const CUSTOM_PACK = "Custom";

const optionsWith = (packs: EvaluateOptions2014["packs"], custom: StoredPlugin | undefined): EvaluateOptions2014 => ({
  rules: "2014",
  packs,
  ...(custom ? { characterCustom: { format: "orcbrew", name: CUSTOM_PACK, plugin: custom } } : {}),
});

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

/** The names of a class in the packs and in the custom content of the character. */
function classNamesIn(packs: EvaluateOptions2014["packs"], custom: StoredPlugin | undefined) {
  const content = contentFor2014({ packs });
  const customClasses = custom?.[tag("orcpub.dnd.e5/classes")];
  return (key: string): string[] => {
    const own = isStoredMap(customClasses) ? customClasses[tag(key)] : undefined;
    const ownName = isStoredMap(own) ? own["~:name"] : undefined;
    const record = findRecord2014(content, "classes", key);
    return [...(isStoredText(ownName) ? [textOf(ownName)] : []), ...(record ? [record.name] : [])];
  };
}

/** Enough for one character that the user plays, before and after its removed items are converted, and one beside it. */
const KEPT = 4;

/** Puts an entry at the end of a map, and removes the oldest entry above KEPT. */
function keep<V>(entries: Map<string, V>, key: string, value: V): V {
  entries.delete(key);
  entries.set(key, value);
  if (entries.size > KEPT) entries.delete(entries.keys().next().value as string);
  return value;
}

/** The last evaluations for each content, by the JSON text of the choices. */
const evaluations = new WeakMap<Content2014, Map<string, Evaluation2014>>();

/**
 * Evaluates the entity, or gives the evaluation of the same choices again. The app imports a character at each change
 * of its play state, and a build with many packs takes a few hundred milliseconds. No rule reads `values.other`.
 */
function evaluated(entity: Entity2014, options: EvaluateOptions2014): Evaluation2014 {
  const content = contentFor2014(options);
  const kept = evaluations.get(content) ?? new Map<string, Evaluation2014>();
  evaluations.set(content, kept);
  const key = JSON.stringify({ ...entity, values: { ...entity.values, other: undefined } });
  return keep(kept, key, kept.get(key) ?? evaluate2014(entity, options));
}

/** The last custom contents, by their JSON text. */
const customs = new Map<string, StoredPlugin>();

/** One object for the same custom content: the engine keeps its converted content by the identity of the object. */
function sameCustom(custom: StoredPlugin | undefined): StoredPlugin | undefined {
  if (custom === undefined) return undefined;
  const key = JSON.stringify(custom);
  return keep(customs, key, customs.get(key) ?? custom);
}

/** A built character, with the custom content that it builds with. */
interface Build {
  evaluation: Evaluation2014;
  options: EvaluateOptions2014;
  custom: StoredPlugin | undefined;
  issues: CharacterImportIssue[];
}

/** Builds the character with its custom content, else without it. Throws when it does not build alone either. */
function buildWith(entity: Entity2014, packs: EvaluateOptions2014["packs"], custom: StoredPlugin | undefined): Build {
  const options = optionsWith(packs, custom);
  try {
    return { evaluation: evaluated(entity, options), options, custom, issues: [] };
  } catch (cause) {
    if (custom === undefined) throw new CharacterImportError("does-not-build", `The character does not build: ${messageOf(cause)}`, { cause });
    const alone = buildWith(entity, packs, undefined);
    return { ...alone, issues: [{ reason: "custom-does-not-build", message: messageOf(cause) }] };
  }
}

/** The spent slots by level from their positions. The old app puts the Pact Magic slots after the other slots of their level. */
function slotsSpentOf(slots: StoredPlay["slots"], built: Pick<Built2014, "spellSlots" | "pactSlots">, hasClasses: boolean): PlayState["slotsSpent"] {
  const regular: Record<string, number> = {};
  let pact = 0;
  for (const [level, positions] of slots) {
    // Without all its classes, a character has no slots to compare with, and all spent ones count. The level of the
    // Pact Magic slots comes from the warlock class alone, so there the slots of the build tell the two kinds apart.
    const isKnown = hasClasses || built.pactSlots?.level === level;
    const count = isKnown ? (built.spellSlots[level - 1] ?? 0) : Number.POSITIVE_INFINITY;
    const spent = [...positions].filter((position) => position < count).length;
    if (spent > 0) regular[level] = spent;
    if (built.pactSlots?.level === level) {
      const end = count + built.pactSlots.count;
      pact = [...positions].filter((position) => position >= count && position < end).length;
    }
  }
  return { regular, pact };
}

/** The play state of an old record, with the ids of this engine, and what to keep of the uses that no feature has. */
function playOfRecord(stored: StoredPlay, built: Built2014, counts: readonly SpentCount[], hasClasses: boolean): ReadRecord {
  const { uses, slots, currentHp, ...same } = stored;
  const { spent, notFound } = spentById(uses, counts);
  const slotsSpent = slotsSpentOf(slots, built, hasClasses);
  return {
    play: { ...same, currentHp: currentHp ?? initialPlayState(built).currentHp, spent: withArcanumUses(spent, built), slotsSpent },
    other: uses.by === "name" && notFound.length > 0 ? { [uses.key]: usesAsStored(notFound) } : {},
    issues: notFound.map((named) => {
      const count = countOfUses(named);
      return { reason: "unknown-feature-uses", name: named.name, unit: named.unit, ...(count === undefined ? {} : { count }) };
    }),
  };
}

/** The play state of a source, with the values that go to `values.other`. */
interface ReadRecord {
  play: PlayState;
  other: Record<string, unknown>;
  issues: CharacterImportIssue[];
}

/** The entity with more values in `values.other`. */
function withOther(entity: Entity2014, other: Record<string, unknown>): Entity2014 {
  if (Object.keys(other).length === 0) return entity;
  return { ...entity, values: { ...entity.values, other: { ...entity.values?.other, ...other } } };
}

/** The entity of a source. The class names of the content give the class keys of the prepared spells. */
function entityOf(source: CharacterSource, packs: EvaluateOptions2014["packs"], custom: StoredPlugin | undefined) {
  if (source.form === "plain") return { entity: source.entity, issues: [] };
  const issues: StrictEntityIssue[] = [];
  const entity = transitToEntity2014(source.entity, { classNames: classNamesIn(packs, custom), report: (issue) => issues.push(issue) });
  return { entity, issues };
}

/**
 * Imports one 2014 character. The input is a strict entity of the old app in verbose Transit-JSON, or a `dmv-character`
 * envelope of version 1, 2 or 3, each as an object or as JSON text, or the EDN text of the old server with one character.
 *
 * The entity and the play state are plain JSON. The play state has the ids of this engine, and no count above its
 * limit. When a class, a subclass, a race, a subrace or a feat of the character is missing, the limits are not known,
 * and the counts stay as they are. An old item that the SRD 5.1 does not have becomes a custom item (convertRemovedItems). Throws a
 * CharacterImportError for an input that is not a character, or that the engine cannot build. In the browser, await
 * loadSrd51() before the call.
 */
export function importCharacter(input: unknown, { packs }: ImportCharacterOptions = {}): ImportedCharacter {
  const source = readCharacterSource(input);
  const checked = checkCustom(source.custom);
  const { entity: oldEntity, issues: entityIssues } = entityOf(source, packs, checked.custom);
  const { evaluation, options, custom, issues } = buildWith(oldEntity, packs, sameCustom(pruneStoredCustom(oldEntity, checked.custom)));
  const { built } = evaluation;

  const missing = new Set(unresolvedOf(oldEntity, evaluation).map(({ kind }) => kind));
  const hasLimits = [...missing].every((kind) => kind === "item" || kind === "option" || kind === "background");
  const hasClasses = !missing.has("class") && !missing.has("subclass");
  const items = new Set([...storedItemFlags2014(oldEntity).keys()].map((identity) => itemCountId2014(identity)));
  const counts = spentCountsOf(built, contentFor2014(options), items);
  const old =
    source.form === "plain" ? { play: source.play, other: {}, issues: [] } : playOfRecord(storedPlayOf(source.entity as StoredMap), built, counts, hasClasses);
  const amounts = new Map(counts.flatMap(({ id, amount }) => (amount === undefined ? [] : [[id, amount] as const])));

  // A count of a removed item has no limit, so its new id makes no difference here.
  const { entity, play: storedPlay, converted } = convertRemovedItems(withOther(oldEntity, old.other), old.play, { packs });
  const finalEvaluation = converted.length > 0 ? evaluated(entity, options) : evaluation;
  return {
    entity,
    play: hasLimits ? withinLimits2014(storedPlay, { ...built, amounts }) : storedPlay,
    storedPlay,
    hasLimits,
    custom,
    legacyId: source.legacyId,
    name: built.name || null,
    unresolved: unresolvedOf(entity, finalEvaluation),
    issues: [
      ...checked.problems.map((problem) => ({ reason: "custom-content", problem }) as const),
      ...issues,
      ...entityIssues,
      ...old.issues,
      ...converted.map((item) => ({ reason: "converted-item", ...item }) as const),
    ],
    evaluation: finalEvaluation,
    options,
  };
}
