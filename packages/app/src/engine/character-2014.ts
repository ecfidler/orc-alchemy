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
import { type SlotGroup, type SlotLayout, setAllSpentSlots } from "./spells.ts";
import { setSpentCounts } from "./spent.ts";
import { VALUES } from "./strict.ts";

/** A 2014 character of the new engine: its choices, its play state, and what the engine builds from them. */
export interface Character2014 extends Pick<ImportedCharacter, "entity" | "play" | "options" | "unresolved" | "issues"> {
  /** With `built`, the character of the play-state rules (PlayedCharacter of the engine). */
  rules: "2014";
  built: Built2014;
  selections: ImportedCharacter["evaluation"]["selections"];
  /** The records that the character builds against. */
  content: Content2014;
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
  const { play, options, unresolved, issues, evaluation } = imported;
  return {
    rules: "2014",
    entity: imported.entity,
    play,
    options,
    unresolved,
    issues,
    built: evaluation.built,
    selections: evaluation.selections,
    content: engine2014().contentFor2014(options),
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

/**
 * The entity with the spent uses of the old app as counts by id, at an import. Only an entity that has no counts of
 * this app changes. The old key stays as it is.
 */
export function moveOldUses(e: Engine, entity: StrictEntity, content: Content = SRD_ONLY): StrictEntity {
  const values = strictValues(entity);
  if (!(OLD_USES in values) || tag("orc-alchemy.play/uses-spent") in values || tag("orc-alchemy.play/spent") in values) return entity;
  const spent = Object.entries(read(entity, content).play.spent);
  return spent.length > 0 ? (setSpentCounts(e, entity, new Map(spent)) as StrictEntity) : entity;
}

/** The id that the engine gives to an id of a feature in the record, as `class/fighter/Second Wind`. An unknown id stays. */
export const currentId = ({ built, options }: Character2014, id: string): string => engine2014().featureIdOf(id, built, options);

/**
 * The slots of the character for the writers of spells.ts. A character whose class is missing has no slots, and its
 * spent slots must stay, so a level has at least its spent slots. The positions of the pact slots start after the
 * other slots of their level, thus that level has only the slots of the build.
 */
function layoutOf({ spellSlots, pactSlots }: Built2014, { regular }: PlayState["slotsSpent"]): SlotLayout {
  const levels = new Set([...spellSlots.keys()].map((i) => i + 1).concat(Object.keys(regular).map(Number)));
  const slots = [...levels].map((level) => {
    const count = spellSlots[level - 1] ?? 0;
    return { level, count: level === pactSlots?.level ? count : Math.max(count, regular[level] ?? 0) };
  });
  return { slots: slots.filter(({ count }) => count > 0), pact: pactSlots && { slotLevel: pactSlots.level, count: pactSlots.count } };
}

function withSlots(e: Engine, entity: StrictEntity, built: Built2014, spent: PlayState["slotsSpent"]): StrictEntity {
  const groups = Object.entries(spent.regular).map(([level, n]): [SlotGroup, number] => [Number(level), n]);
  return setAllSpentSlots(e, entity, layoutOf(built, spent), new Map([...groups, ["pact", spent.pact]])) as StrictEntity;
}

/** The writer of each part of the play state. */
const WRITERS: { [K in keyof PlayState]: (e: Engine, entity: StrictEntity, value: PlayState[K], built: Built2014) => unknown } = {
  // At the maximum of the engine the record has no number, so that full hit points follow a higher maximum. The maximum
  // that exhaustion halves is a number, because the hit points do not come back when the exhaustion ends.
  currentHp: (e, entity, value, { maxHitPoints }) => setCurrentHitPoints(e, entity, value >= maxHitPoints ? null : value),
  tempHp: setTempHitPoints,
  deathSaves: setDeathSaves,
  hitDiceSpent: (e, entity, value) => setHitDiceSpent(e, entity, new Map(Object.entries(value).map(([die, n]) => [Number(die.slice(1)), n]))),
  spent: (e, entity, value) => setSpentCounts(e, entity, new Map(Object.entries(value))),
  slotsSpent: (e, entity, value, built) => withSlots(e, entity, built, value),
  concentration: setConcentration,
  conditions: setConditions,
  exhaustion: setExhaustion,
  inspiration: setInspiration,
};

function withPart<K extends keyof PlayState>(e: Engine, entity: StrictEntity, key: K, play: PlayState, { play: before, built }: Character2014): StrictEntity {
  // The hit points that a record holds read as another number at another exhaustion level.
  const isSame = sameJson(play[key], before[key]) && (key !== "currentHp" || play.exhaustion === before.exhaustion);
  return isSame ? entity : (WRITERS[key](e, entity, play[key], built) as StrictEntity);
}

/**
 * The stored entity with a changed play state. `character` is what characterOf gives for the entity. Only the keys
 * whose value changes are written, and the entity is the same object when none does. The spent counts are written by the
 * ids of the engine. The old AC pick is not play state.
 */
export function withPlay(e: Engine, entity: StrictEntity, play: PlayState, character: Character2014): StrictEntity {
  return (Object.keys(WRITERS) as (keyof PlayState)[]).reduce((next, key) => withPart(e, next, key, play, character), entity);
}
