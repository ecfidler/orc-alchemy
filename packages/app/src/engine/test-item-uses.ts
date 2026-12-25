// Test helper for the uses of items: fighter-20 with a Staff of Fire and a Wand of Web, which come back at dawn.
import type { SavedCharacter } from "./character-2014.ts";
import { type Entity2014, engine2014 } from "./engine-2014.ts";
import { strictCharacter, withItem } from "./test-characters.ts";
import { withSpent } from "./test-play.ts";

type Uses = NonNullable<NonNullable<NonNullable<Entity2014["values"]>["itemFacts"]>[string]["uses"]>;

/** The ids of the counts of the Staff of Fire and of the Wand of Web. */
export const FIRE = "item/magic-weapons/staff-of-fire";
export const WEB = "item/other-magic-items/wand-of-web";

/** fighter-20 with a Staff of Fire and a Wand of Web, and these spent counts. */
export function withStaffAndWand(...spent: [id: string, n: number][]): SavedCharacter {
  const { play, ...character } = strictCharacter("fighter-20");
  const held = withItem(withItem({ ...character, play: { ...play, spent: {} } }, "magic-weapons", "staff-of-fire"), "other-magic-items", "wand-of-web");
  return withSpent(held, ...spent);
}

/** The character of withStaffAndWand with these uses of the staff, as the user sets them by hand. */
export const withStaffUses = (character: SavedCharacter, uses: Uses): SavedCharacter => ({
  ...character,
  entity: engine2014().setValue(character.entity, "itemFacts", { ...character.entity.values?.itemFacts, "magic-weapons/staff-of-fire": { uses } }),
});
