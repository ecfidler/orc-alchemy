// The 2014 character of the app (docs/design/2014-engine.md): what the record keeps of it, what the engine builds from
// its choices, and what an action of the sheet writes to its play state. The builder, the sheet and the play actions
// share evaluationOf, so one change of a character evaluates one time.

import { isStoredMap } from "@orc-alchemy/engine/2014/stored";
import {
  type Built2014,
  type Content,
  type Content2014,
  type Entity2014,
  type EvaluateOptions2014,
  type Evaluation2014,
  engine2014,
  type PlayForm,
  type PlayState,
  type StoredPlay,
  type StoredPlugin,
  type UnresolvedKey,
} from "./engine-2014.ts";
import { sameJson } from "./same-json.ts";

/** What a sheet change can change of a character: its choices and its play state, as the record has them. */
export interface PlayedEntity {
  entity: Entity2014;
  play: StoredPlay;
}

/** A character as the record, a draft and a file keep it. */
export interface SavedCharacter extends PlayedEntity {
  /** The character's own options (custom.ts), in the form of a stored pack. Absent with none. */
  custom?: StoredPlugin;
}

/** What the engine makes of the choices of a character with its content. */
export interface CharacterBuild extends Evaluation2014, Pick<ReturnType<ReturnType<typeof engine2014>["characterLimits"]>, "hasLimits" | "counts"> {
  /** With `built`, the character of the play-state rules (PlayedCharacter of the engine). */
  rules: "2014";
  entity: Entity2014;
  /** The options for the other functions of the engine, such as `select`. */
  options: EvaluateOptions2014;
  /** The records that the character builds against. */
  content: Content2014;
  /** The choices that no content has. */
  unresolved: UnresolvedKey[];
}

/** A built character with its play state: what the sheet and the play actions read. */
export interface Character2014 extends CharacterBuild {
  /** The play state within the limits of the character, with full hit points as a number. */
  play: PlayState;
  /** The play state of the record, also with counts above a limit. */
  storedPlay: StoredPlay;
  /** The build in the form of the play state. Absent with no form. The rules of the play state read the normal build. */
  inForm?: CharacterBuild;
}

/** The content of a character without a pack. */
const SRD_ONLY: Content = { homebrew: undefined };

const optionsByContent = new WeakMap<Content, EvaluateOptions2014>();

/** The options of the engine for a content (characterContent): its packs, its magic items, and the custom content of the character. The same content gives the same options. */
export function optionsOf(content: Content = SRD_ONLY): EvaluateOptions2014 {
  let options = optionsByContent.get(content);
  if (options === undefined) {
    const { homebrew, magicItems, custom } = content;
    const packs = Object.entries(homebrew ?? {}).flatMap(([name, plugin]) => (isStoredMap(plugin) ? [{ format: "orcbrew" as const, name, plugin }] : []));
    // The engine keeps its result by the identity of the array.
    const items = magicItems?.length ? [engine2014().convertMagicItems(magicItems).pack] : [];
    options = engine2014().characterOptions([...packs, ...items], custom);
    optionsByContent.set(content, options);
  }
  return options;
}

type Builds = { byEntity: WeakMap<Entity2014, CharacterBuild>; bySelections: WeakMap<Entity2014["selections"], CharacterBuild> };
const buildsByContent = new WeakMap<Content, Builds>();

/** True when only values that no rule reads are different, such as the notes and the closed entries of the sheet. */
function buildsTheSame(a: Entity2014, b: Entity2014): boolean {
  const read = ({ values = {} }: Entity2014): Record<string, unknown> => ({ ...values, details: undefined, other: undefined });
  const [before, after] = [read(a), read(b)];
  return [...new Set([...Object.keys(before), ...Object.keys(after)])].every((key) => before[key] === after[key]);
}

function build(entity: Entity2014, content: Content): CharacterBuild {
  const options = optionsOf(content);
  const evaluation = engine2014().evaluate(entity, options);
  const limits = engine2014().characterLimits(entity, evaluation, options);
  return { rules: "2014", entity, options, content: engine2014().contentFor2014(options), ...evaluation, ...limits };
}

/**
 * The build of an entity with its content (characterContent). The same objects give the same result, so do not change
 * it. Throws when the engine cannot build the character, and before loadEngine2014 resolves.
 */
export function evaluationOf(entity: Entity2014, content: Content = SRD_ONLY): CharacterBuild {
  let builds = buildsByContent.get(content);
  if (builds === undefined) {
    builds = { byEntity: new WeakMap(), bySelections: new WeakMap() };
    buildsByContent.set(content, builds);
  }
  const kept = builds.byEntity.get(entity);
  if (kept !== undefined) return kept;
  const last = builds.bySelections.get(entity.selections);
  const result = last && buildsTheSame(last.entity, entity) ? { ...last, entity } : build(entity, content);
  builds.byEntity.set(entity, result);
  builds.bySelections.set(entity.selections, result);
  return result;
}

const formBuilds = new WeakMap<Built2014, { form: string; evaluation: Evaluation2014 }>();

/**
 * The build of a character in a form. Each read of the play state makes a new form object, so the kept one is found by its
 * content. The hit points, the Hit Dice and the spent counts change no value of the build.
 */
function formBuildOf(normal: CharacterBuild, { source, creature, keeps, unmerged, shownAc }: PlayForm): CharacterBuild {
  const { entity, options, built } = normal;
  const form = JSON.stringify([source, creature, keeps, unmerged, shownAc]);
  let kept = formBuilds.get(built);
  if (kept?.form !== form) {
    const read: PlayForm = { source, creature, keeps, unmerged, shownAc, currentHp: null, hitDiceSpent: 0, spent: {} };
    kept = { form, evaluation: engine2014().evaluate(entity, options, read, normal) };
    formBuilds.set(built, kept);
  }
  return { ...normal, ...kept.evaluation };
}

/** An entity with its stored play state. With no play state, it has full hit points and nothing spent. */
export type UnbuiltCharacter = Pick<PlayedEntity, "entity"> & Partial<PlayedEntity>;

/** The character of an entity and its stored play state, with its content (characterContent). */
export function characterOf({ entity, play: storedPlay = engine2014().NEW_PLAY }: UnbuiltCharacter, content?: Content): Character2014 {
  const evaluation = evaluationOf(entity, content);
  const play = engine2014().readStoredPlay(storedPlay, evaluation.built, evaluation);
  return { ...evaluation, storedPlay, play, ...(play.form && { inForm: formBuildOf(evaluation, play.form) }) };
}

/** The character with no form: its normal hit points, Hit Dice and values. */
export function normalCharacter(character: Character2014): Character2014 {
  if (!character.play.form) return character;
  const { inForm: _, ...normal } = character;
  const { form: _form, ...play } = character.play;
  return { ...normal, play };
}

/** The id that the engine gives to an id of a feature in an older record, as `class/fighter/Second Wind`. An unknown id stays. */
export const currentId = ({ built, options }: Pick<CharacterBuild, "built" | "options">, id: string): string => engine2014().featureIdOf(id, built, options);

/**
 * The hit points to store after an action, null for full ones. The stored ones stay when they give the hit points of the
 * play state at the new exhaustion level. Only a maximum that exhaustion halves is written over higher hit points,
 * because they do not come back with the maximum. `isSet` writes them at any stored value.
 */
function hitPointsToStore(play: PlayState, character: Character2014, isSet: boolean): number | null {
  const { storedPlay, hasLimits, built } = character;
  const stored = storedPlay.currentHp ?? built.maxHitPoints;
  const [before, after] = [character.play, play].map(({ exhaustion }) => engine2014().maxHitPointsAt(character, exhaustion)) as [number, number];
  const isHalved = after < Math.min(stored, before);
  if (!isSet && !isHalved && Math.min(stored, after) === Math.min(play.currentHp, after)) return storedPlay.currentHp;
  // Full hit points have no number, so they follow a higher maximum. The maximum of a character with missing content is
  // not known, thus it is a number.
  return hasLimits && play.currentHp >= built.maxHitPoints ? null : play.currentHp;
}

type Counts = Readonly<Record<string, number>>;

/** The stored counts with the ones that an action changed. A count that stays is as stored, also above its limit. */
function countsToStore(stored: Counts, before: Counts, after: Counts): Counts {
  const changed = [...new Set([...Object.keys(before), ...Object.keys(after)])].filter((key) => (before[key] ?? 0) !== (after[key] ?? 0));
  if (changed.length === 0) return stored;
  const next = { ...stored, ...Object.fromEntries(changed.map((key) => [key, after[key] ?? 0])) };
  return Object.fromEntries(Object.entries(next).filter(([key, count]) => count > 0 || !changed.includes(key)));
}

/**
 * The play state to store after an action that gives `play` for the character. It has the stored value of each part that
 * the action did not change, also of one that the character reads within its limit. `setsHitPoints` is for an action that sets the hit points.
 */
export function playToStore(play: PlayState, character: Character2014, setsHitPoints = false): StoredPlay {
  const { play: before, storedPlay: stored } = character;
  const { regular, pact } = play.slotsSpent;
  const kept = Object.fromEntries(
    Object.entries(play).map(([key, part]) => [key, sameJson(part, before[key as keyof PlayState]) ? stored[key as keyof PlayState] : part]),
  );
  return {
    ...play,
    ...kept,
    currentHp: hitPointsToStore(play, character, setsHitPoints),
    hitDiceSpent: countsToStore(stored.hitDiceSpent, before.hitDiceSpent, play.hitDiceSpent),
    spent: countsToStore(stored.spent, before.spent, play.spent),
    slotsSpent: {
      regular: countsToStore(stored.slotsSpent.regular, before.slotsSpent.regular, regular),
      pact: pact === before.slotsSpent.pact ? stored.slotsSpent.pact : pact,
    },
  };
}
