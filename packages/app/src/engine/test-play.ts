// Test helpers for the play state: a character with only the build and the play state that a test gives, and a stored
// character after actions of the sheet.
import { type Character2014, characterOf } from "./character-2014.ts";
import { statusOf } from "./conditions.ts";
import { strictValues, tag } from "./content.ts";
import { type Content, engine, type StrictEntity } from "./engine.ts";
import type { Built2014, PlayState } from "./engine-2014.ts";
import { newCharacter } from "./new-character.ts";
import { applyPlay, type PlayAction, usesChange } from "./play-change.ts";
import { VALUES } from "./strict.ts";

/** A character with no choices and full hit points. `play` and `built` replace parts of its play state and of what the engine builds. */
export function testCharacter(play: Partial<PlayState> = {}, built: Partial<Built2014> = {}): Character2014 {
  const empty = characterOf(newCharacter(engine()));
  const full = { ...empty.built, maxHitPoints: 44, ...built };
  return { ...empty, built: full, play: { ...empty.play, currentHp: full.maxHitPoints, ...play } };
}

/** The conditions, the exhaustion and what they change, as the sheet of a character with this play state has them. */
export function statusFields(play: Partial<PlayState>, built?: Partial<Built2014>) {
  const character = testCharacter(play, built);
  const { maxHitPoints: _, ...status } = statusOf(character.play, character);
  return status;
}

/** What an action makes of a character: the play state and the texts. */
export const act = (character: Character2014, action: PlayAction) => action(character.play, character);

/** The play state of a stored entity. */
export const playOf = (entity: StrictEntity, content?: Content): PlayState => characterOf(entity, content).play;

/** The stored entity after actions of the sheet, one after the other. */
export const afterActions = (entity: StrictEntity, actions: readonly PlayAction[], content?: Content): object =>
  actions.reduce<StrictEntity>((current, action) => applyPlay(engine(), current, content, action).entity, entity) as object;

/** The stored entity with the spent uses of one count. */
export const withSpent = (entity: StrictEntity, id: string, spent: number, content?: Content): object => afterActions(entity, [usesChange(id, spent)], content);

/** The stored entity with a value of a play key as a test gives it, valid or not. */
export const withStored = (entity: StrictEntity, key: string, value: unknown): object => ({
  ...(entity as object),
  [VALUES]: { ...strictValues(entity), [tag(key)]: value },
});

const USES_SPENT = "orc-alchemy.play/uses-spent";

/**
 * The stored entity with a spent use as the app wrote it before ORC-467: by the unit of the recharge and the name of the
 * feature. The other uses in the old key stay.
 */
export function withOldSpent(entity: StrictEntity, unit: string, name: string, spent: number): object {
  const old = strictValues(entity)[tag(USES_SPENT)] as Record<string, Record<string, number>> | undefined;
  return withStored(entity, USES_SPENT, { ...old, [tag(unit)]: { ...old?.[tag(unit)], [name]: spent } });
}
