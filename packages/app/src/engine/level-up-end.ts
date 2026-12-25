// The end of a level up (ORC-599, docs/design/level-up.md "What happens in play"). The SRD does not say what a level does
// to damage or to what is spent. The rule of the app: what the level adds is ready to use, and the rest stays as it was.

import { type Character2014, characterOf, type PlayedEntity, playToStore } from "./character-2014.ts";
import { engine2014 } from "./engine-2014.ts";
import type { LevelUpState } from "./level-up.ts";
import { sheetOf } from "./sheet.ts";
import { type SheetChanges, sheetChanges } from "./sheet-changes.ts";
import type { Replaced } from "./sheet-changes-spells.ts";
import type { SpellLookup } from "./spell-records.ts";

/** The current hit points after the level: they rise with the maximum that shows. */
function hitPointsAfter(before: Character2014, after: Character2014): number {
  const { maxHitPointsAt } = engine2014();
  const { exhaustion, currentHp: current } = before.play;
  const [from, to] = [before, after].map((character) => maxHitPointsAt(character, exhaustion));
  // With a missing class the record can have more hit points than the maximum that shows, and the level adds to them.
  const { currentHp: stored } = before.storedPlay;
  if (!before.hasLimits && stored !== null && stored > from && from > 0) return stored + to - from;
  // Full stays full at the new maximum. At 0 the character stays there: a level is not healing. A level gives at least
  // 1 hit point, so the maximum does not fall.
  if (current >= from) return to;
  return current === 0 ? 0 : current + to - from;
}

/**
 * The character to save at the end of the popup, from the character before the level and the draft. Full hit points have
 * no number in the record, so they follow the maximum, and a number rises with it. A slot that is spent stays spent, and
 * a new one is free. The rest of the play state is that of the draft. Known limit: a stored count of uses or hit dice
 * above the total before the level, as after a lower level in the builder, is read against the new total, as in the
 * builder.
 */
export function levelUpEnd(before: LevelUpState, { entity, play, content }: LevelUpState): PlayedEntity {
  const was = characterOf(before, before.content);
  const after = characterOf({ entity, play }, content);
  const isFull = was.storedPlay.currentHp === null;
  const currentHp = isFull ? after.play.currentHp : hitPointsAfter(was, after);
  const stays = isFull || currentHp === was.play.currentHp;
  return { entity, play: playToStore({ ...after.play, currentHp, slotsSpent: was.play.slotsSpent }, after, !stays) };
}

/** What the level changes on the sheet: from the sheet of the character before it to the sheet that levelUpEnd gives. `replaced` has the replacements of the level (replacedPicks). */
export const levelUpChanges = (before: LevelUpState, after: LevelUpState, lookup: SpellLookup | null, replaced: readonly Replaced[] = []): SheetChanges =>
  sheetChanges(sheetOf(before, before.content), sheetOf(levelUpEnd(before, after), after.content), lookup, replaced);
