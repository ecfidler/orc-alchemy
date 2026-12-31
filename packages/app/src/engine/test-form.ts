// Test helper for a character in the form of a creature. Load the monsters first (`loadMonsters`).
import type { SavedCharacter } from "./character-2014.ts";
import { engine2014, type MonsterRecord2014, type PlayForm } from "./engine-2014.ts";
import { withPlay } from "./test-play.ts";

/**
 * The character in the form of an SRD creature: Wild Shape, with full hit points and each item merged. `form` replaces parts
 * of the form, and its `of` replaces parts of the stat block.
 */
export function inForm(character: SavedCharacter, key: string, { of, ...form }: Partial<PlayForm> & { of?: Partial<MonsterRecord2014> } = {}): SavedCharacter {
  const creature = { ...(engine2014().getRecord("monsters", key) as MonsterRecord2014), ...of };
  return withPlay(character, { form: { source: "wild-shape", creature, currentHp: null, hitDiceSpent: 0, unmerged: [], spent: {}, ...form } });
}
