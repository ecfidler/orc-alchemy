// Test helpers for the play state: a character with only the build and the play state that a test gives, and a character
// after actions of the sheet.
import { type Character2014, characterOf, type PlayedEntity, type UnbuiltCharacter } from "./character-2014.ts";
import { statusOf } from "./conditions.ts";
import type { Content } from "./engine.ts";
import { type Built2014, engine2014, type PlayState, type StoredPlay } from "./engine-2014.ts";
import { applyPlay, type PlayAction, slotsChange } from "./play-change.ts";
import type { SlotGroup } from "./spells.ts";

/** A character with no choices and full hit points. `play` and `built` replace parts of its play state and of what the engine builds. */
export function testCharacter(play: Partial<PlayState> = {}, built: Partial<Built2014> = {}): Character2014 {
  const empty = characterOf({ entity: engine2014().emptyCharacter() });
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

/** The play state of a character, within its limits. */
export const playOf = (character: UnbuiltCharacter, content?: Content): PlayState => characterOf(character, content).play;

/** The character with parts of its stored play state replaced. */
export const withPlay = <T extends PlayedEntity>(character: T, play: Partial<StoredPlay>): T => ({ ...character, play: { ...character.play, ...play } });

/** The character after actions of the sheet, one after the other. */
export function afterActions<T extends PlayedEntity>(character: T, actions: readonly PlayAction[], content?: Content): T {
  let { play } = character;
  for (const action of actions) play = applyPlay({ entity: character.entity, play }, content, action).play;
  return { ...character, play };
}

/** The character with these spent counts by id, as stored. A count of 0 goes. */
export function withSpent<T extends PlayedEntity>(character: T, ...counts: [id: string, spent: number][]): T {
  const spent = Object.entries({ ...character.play.spent, ...Object.fromEntries(counts) }).filter(([, count]) => count > 0);
  return withPlay(character, { spent: Object.fromEntries(spent) });
}

/** The character after one action, with the texts of the action. */
export function applied<T extends PlayedEntity>(character: T, action: PlayAction, content?: Content) {
  const { play, ...said } = applyPlay(character, content, action);
  return { character: { ...character, play }, ...said };
}

/** The character with spent slots, by their group. */
export const spendSlots = <T extends PlayedEntity>(character: T, ...spent: [group: SlotGroup, n: number][]): T =>
  afterActions(
    character,
    spent.map(([group, n]) => slotsChange(group, n)),
  );
