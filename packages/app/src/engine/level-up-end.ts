// The play state after a level up (ORC-599, docs/design/level-up.md "What happens in play"). The SRD does not say what
// a level does to damage or to what is spent. The rule of the app: what the level adds is ready to use, and the rest
// stays as it was.

import { type Character2014, characterOf, withPlay } from "./character-2014.ts";
import type { Content, Engine, StrictEntity } from "./engine.ts";
import { engine2014 } from "./engine-2014.ts";
import type { LevelUpState } from "./level-up.ts";
import { sameJson } from "./same-json.ts";
import { sheetOf } from "./sheet.ts";
import { type SheetChanges, sheetChanges } from "./sheet-changes.ts";
import type { Replaced } from "./sheet-changes-spells.ts";
import type { SpellLookup } from "./spell-records.ts";
import { clearSpentSlots } from "./spells.ts";

/** The current hit points after the level: they rise with the maximum that shows. */
function hitPointsAfter(before: Character2014, after: Character2014): number {
  const { maxHitPointsAt, playValues } = engine2014();
  const { maxHitPoints: from, currentHitPoints: current } = playValues(before.play, before);
  const to = maxHitPointsAt(after, before.play.exhaustion);
  // With a missing class the record can have more hit points than the maximum that shows, and the level adds to them.
  const { currentHp: stored } = before.storedPlay;
  if (!before.hasLimits && stored > from && from > 0) return stored + to - from;
  // Full stays full at the new maximum. At 0 the character stays there: a level is not healing. A level gives at least
  // 1 hit point, so the maximum does not fall.
  if (current >= from) return to;
  return current === 0 ? 0 : current + to - from;
}

/**
 * The entity to save at the end of the popup, from the character before the level and the draft. The current hit points
 * rise with the maximum, and each spent slot keeps its kind: the stored positions of the pact slots change their
 * meaning when the number of slots changes (spells-panel.md, "When the number of slots changes"). The rest of the play
 * state is in the draft as it was. Known limit: a stored count of uses or hit dice above the total before the level, as
 * after a lower level in the builder, is read against the new total, as in the builder.
 */
export function levelUpEnd(e: Engine, { entity: beforeEntity }: LevelUpState, { entity: draft }: LevelUpState, content: Content): StrictEntity {
  const before = characterOf(beforeEntity, content);
  const { slotsSpent } = before.play;
  const isSame = sameJson(slotsSpent, characterOf(draft, content).play.slotsSpent);
  // Positions that change their meaning go before the write, also those that the slots of the draft do not show.
  const start = isSame ? draft : (clearSpentSlots(e, draft) as StrictEntity);
  const after = characterOf(start, content);
  return withPlay(e, start, { ...after.play, currentHp: hitPointsAfter(before, after), slotsSpent }, after, true);
}

/** What the level changes on the sheet: from the sheet of the character before it to the sheet that levelUpEnd gives. `replaced` has the replacements of the level (replacedPicks). */
export const levelUpChanges = (
  e: Engine,
  before: LevelUpState,
  after: LevelUpState,
  content: Content,
  lookup: SpellLookup | null,
  replaced: readonly Replaced[] = [],
): SheetChanges => sheetChanges(sheetOf(before.entity, content), sheetOf(levelUpEnd(e, before, after, content), content), lookup, replaced);
