// A stored 2014 character as the new engine reads it (ORC-543, docs/design/2014-engine.md): the one seam between the
// stored form and the sheet. The builder still uses the old engine, so a character keeps its old form: a strict entity
// in Transit-JSON. characterOf converts and builds it. withPlay writes a changed play state back to the stored keys.
//
// The engine keeps the last builds, so the character is not built again after a change of the play state alone.
import { isMap, strictValues, tag } from "./content.ts";
import { CUSTOM_PACK } from "./custom.ts";
import type { Content, Engine, StrictEntity } from "./engine.ts";
import { type Built2014, type Content2014, engine2014, type ImportedCharacter, type PlayState, type StoredPlugin } from "./engine-2014.ts";
import {
  setConcentration,
  setConditions,
  setCurrentHitPoints,
  setDeathSaves,
  setExhaustion,
  setHitDiceSpent,
  setInspiration,
  setTempHitPoints,
} from "./play.ts";
import { sameJson } from "./same-json.ts";
import { type SlotGroup, setSpentSlots } from "./spells.ts";
import { setSpentCounts } from "./spent.ts";
import { VALUES } from "./strict.ts";

/** A 2014 character of the new engine: its choices, its play state, and what the engine builds from them. */
export interface Character2014 extends Pick<ImportedCharacter, "entity" | "play" | "storedPlay" | "hasLimits" | "options" | "unresolved" | "issues"> {
  /** With `built`, the character of the play-state rules (PlayedCharacter of the engine). */
  rules: "2014";
  built: Built2014;
  selections: ImportedCharacter["evaluation"]["selections"];
  /** The records that the character builds against. */
  content: Content2014;
  /** The start of the count id of each item that is a custom item in the engine and not in the record (part 2 of ORC-543). */
  movedItems: readonly { stored: string; played: string }[];
}

/** The content of a character without a pack. */
const SRD_ONLY: Content = { homebrew: undefined };

type StoredItems = Parameters<ReturnType<typeof engine2014>["convertMagicItems"]>[0];
type Packs = NonNullable<ImportedCharacter["options"]["packs"]>;

/** The packs of a content for the engine, and the custom content of the character (characterContent in custom.ts), apart. */
function packsOf({ homebrew, magicItems }: Content): { packs: Packs; custom: StoredPlugin | undefined } {
  if (typeof homebrew === "string" || typeof magicItems === "string") throw new Error("The content must be parsed");
  const { [CUSTOM_PACK]: custom, ...plugins } = (homebrew ?? {}) as Record<string, StoredPlugin>;
  const packs: Packs = Object.entries(plugins)
    .filter(([, plugin]) => isMap(plugin))
    .map(([name, plugin]) => ({ format: "orcbrew", name, plugin }));
  // The engine keeps its result by the identity of the array.
  const items = magicItems?.length ? [engine2014().convertMagicItems(magicItems as unknown as StoredItems).pack] : [];
  return { packs: [...packs, ...items], custom };
}

/**
 * The spent uses of the old app stay in a record after its import, and the app never changes them (moveOldUses). They
 * are not the play state, thus the engine does not get them.
 */
const OLD_USES = tag("orcpub.dnd.e5.character/features-used");

function withoutOldUses(entity: StrictEntity): StrictEntity {
  const { [OLD_USES]: old, ...values } = strictValues(entity);
  return old === undefined ? entity : ({ ...(entity as object), [VALUES]: values } as unknown as StrictEntity);
}

function read(entity: StrictEntity, content: Content): Character2014 {
  const { packs, custom } = packsOf(content);
  const imported = engine2014().importCharacter({ format: "dmv-character", version: 2, entity, ...(custom ? { custom } : {}) }, { packs });
  const { play, storedPlay, hasLimits, options, unresolved, issues, evaluation } = imported;
  return {
    rules: "2014",
    entity: imported.entity,
    play,
    storedPlay,
    hasLimits,
    options,
    unresolved,
    issues,
    built: evaluation.built,
    selections: evaluation.selections,
    content: engine2014().contentFor2014(options),
    movedItems: issues.flatMap((issue) =>
      issue.reason === "converted-item" ? [{ stored: `item/other-magic-items/${issue.key}`, played: `item/custom/${issue.id}` }] : [],
    ),
  };
}

const characters = new WeakMap<object, WeakMap<Content, Character2014>>();

/**
 * The character of a stored entity with its content (characterContent). The same objects give the same result. Throws
 * when the engine cannot build it, and before loadEngine resolves.
 */
export function characterOf(entity: StrictEntity, content: Content = SRD_ONLY): Character2014 {
  // The old engine takes an entity as a text too.
  if (typeof entity !== "object") return characterOf(JSON.parse(entity) as StrictEntity, content);
  let byContent = characters.get(entity);
  if (byContent === undefined) {
    byContent = new WeakMap();
    characters.set(entity, byContent);
  }
  let character = byContent.get(content);
  if (character === undefined) {
    character = read(withoutOldUses(entity), content);
    byContent.set(content, character);
  }
  return character;
}

/** An id with another start: of the item itself, or of one of its options. */
function renamed(id: string, names: readonly { from: string; to: string }[]): string {
  const name = names.find(({ from }) => id === from || id.startsWith(`${from}/`));
  return name ? name.to + id.slice(name.from.length) : id;
}

/** The id in the play state for the id of a count in the record. Only an item of `movedItems` has another one. */
export const playedCountId = ({ movedItems }: Character2014, id: string): string =>
  renamed(
    id,
    movedItems.map(({ stored, played }) => ({ from: stored, to: played })),
  );

/** The spent counts of a play state with the ids of the record. */
const storedCounts = ({ movedItems }: Character2014, spent: PlayState["spent"]): Map<string, number> => {
  const names = movedItems.map(({ stored, played }) => ({ from: played, to: stored }));
  return new Map(Object.entries(spent).map(([id, n]) => [renamed(id, names), n]));
};

/**
 * The entity with the spent uses of the old app as counts by id, at an import. Only an entity that has no counts of
 * this app changes. The old key stays as it is.
 */
export function moveOldUses(e: Engine, entity: StrictEntity, content: Content = SRD_ONLY): StrictEntity {
  const values = strictValues(entity);
  if (!(OLD_USES in values) || tag("orc-alchemy.play/uses-spent") in values || tag("orc-alchemy.play/spent") in values) return entity;
  const character = read(entity, content);
  const spent = storedCounts(character, character.play.spent);
  return spent.size > 0 ? (setSpentCounts(e, entity, spent) as StrictEntity) : entity;
}

/** The id that the engine gives to an id of a feature in the record, as `class/fighter/Second Wind`. An unknown id stays. */
export const currentId = ({ built, options }: Character2014, id: string): string => engine2014().featureIdOf(id, built, options);

/** The entries of a map of counts that an action changed, with their new counts. */
const changedCounts = (before: Readonly<Record<string, number>>, after: Readonly<Record<string, number>>): [key: string, count: number][] =>
  [...new Set([...Object.keys(before), ...Object.keys(after)])].flatMap((key) =>
    (before[key] ?? 0) === (after[key] ?? 0) ? [] : [[key, after[key] ?? 0] as [string, number]],
  );

/**
 * The hit points to write, null for full ones, or undefined for no write. The record is right when it gives the hit
 * points of the play state at the new exhaustion level. Only a maximum that exhaustion halves is written over higher hit
 * points, because they do not come back with the maximum. `isSet` writes them at any record.
 */
function hitPointsToWrite(play: PlayState, character: Character2014, isSet: boolean): number | null | undefined {
  const { storedPlay, hasLimits, built } = character;
  const [before, after] = [character.play, play].map(({ exhaustion }) => engine2014().maxHitPointsAt(character, exhaustion)) as [number, number];
  const isHalved = after < Math.min(storedPlay.currentHp, before);
  if (!isSet && !isHalved && Math.min(storedPlay.currentHp, after) === Math.min(play.currentHp, after)) return undefined;
  // At the maximum of the engine the record has no number, so that full hit points follow a higher maximum. The maximum
  // of a character with missing content is not known, thus it is a number.
  return hasLimits && play.currentHp >= built.maxHitPoints ? null : play.currentHp;
}

/** The parts of the play state apart from the hit points, which depend on the exhaustion too. */
type PlayPart = Exclude<keyof PlayState, "currentHp">;

/**
 * The writer of each part of the play state. It writes only what the action changed. A count that is above its limit in
 * the record, such as one of a class whose pack is off, stays as it is stored.
 */
const WRITERS: { [K in PlayPart]: (e: Engine, entity: StrictEntity, value: PlayState[K], character: Character2014) => unknown } = {
  tempHp: setTempHitPoints,
  deathSaves: setDeathSaves,
  hitDiceSpent: (e, entity, value, { play, storedPlay }) => {
    const spent = { ...storedPlay.hitDiceSpent, ...Object.fromEntries(changedCounts(play.hitDiceSpent, value)) };
    return setHitDiceSpent(e, entity, new Map(Object.entries(spent).map(([die, n]) => [Number(die.slice(1)), n])));
  },
  spent: (e, entity, value, character) => {
    const spent = { ...character.storedPlay.spent, ...Object.fromEntries(changedCounts(character.play.spent, value)) };
    return setSpentCounts(e, entity, storedCounts(character, spent));
  },
  slotsSpent: (e, entity, { regular, pact }, { play: { slotsSpent: before }, built }) => {
    const levels = changedCounts(before.regular, regular).map(([level, n]): [SlotGroup, number] => [Number(level), n]);
    return setSpentSlots(e, entity, built, new Map(pact === before.pact ? levels : [...levels, ["pact", pact]]));
  },
  concentration: setConcentration,
  conditions: setConditions,
  exhaustion: setExhaustion,
  inspiration: setInspiration,
};

const withPart = <K extends PlayPart>(e: Engine, entity: StrictEntity, key: K, play: PlayState, character: Character2014): StrictEntity =>
  sameJson(play[key], character.play[key]) ? entity : (WRITERS[key](e, entity, play[key], character) as StrictEntity);

/**
 * The stored entity with a changed play state. `character` is what characterOf gives for the entity. Only the keys
 * whose value changes are written, and the entity is the same object when none does. The spent counts are written by the
 * ids of the engine. The old AC pick is not play state.
 */
export function withPlay(e: Engine, entity: StrictEntity, play: PlayState, character: Character2014, setsHitPoints = false): StrictEntity {
  const hitPoints = hitPointsToWrite(play, character, setsHitPoints);
  const start = hitPoints === undefined ? entity : (setCurrentHitPoints(e, entity, hitPoints) as StrictEntity);
  return (Object.keys(WRITERS) as PlayPart[]).reduce((next, key) => withPart(e, next, key, play, character), start);
}
