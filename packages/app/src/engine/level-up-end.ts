// The play state after a level up (ORC-599, docs/design/level-up.md "What happens in play"). The SRD does not say what
// a level does to damage or to what is spent. The rule of the app: what the level adds is ready to use, and the rest
// stays as it was.

import { shownMaxHitPoints } from "./conditions.ts";
import type { Engine, StrictEntity } from "./engine.ts";
import type { LevelUpState } from "./level-up.ts";
import { currentHitPoints, exhaustion, setCurrentHitPoints } from "./play.ts";
import { toSheet } from "./sheet.ts";
import { type SheetChanges, sheetChanges } from "./sheet-changes.ts";
import type { Replaced } from "./sheet-changes-spells.ts";
import type { SheetContent } from "./sheet-content.ts";
import type { SpellLookup } from "./spell-records.ts";
import { setAllSpentSlots, slotLayout, slotPositions, spentByGroup } from "./spells.ts";

/** The draft with the current hit points risen by the rise of the maximum that shows. */
function withHitPoints(e: Engine, before: LevelUpState, after: LevelUpState): StrictEntity {
  const exhaustionLevel = exhaustion(before.entity);
  const full = after.built["max-hit-points"] ?? 0;
  const from = shownMaxHitPoints(before.built["max-hit-points"] ?? 0, exhaustionLevel);
  const to = shownMaxHitPoints(full, exhaustionLevel);
  const current = currentHitPoints(before.entity, from);
  // Null is full, and stays full at the new maximum. At 0 the character stays there: a level is not healing.
  if (current === null || current === 0) return after.entity;
  // The maximum can fall: a level with no hit points yet and a negative Constitution modifier. That does not take a
  // character to 0.
  const next = Math.max(1, current + to - from);
  // Null only at the maximum of the engine, as in the Hit points popup (hit-points.ts).
  return setCurrentHitPoints(e, after.entity, next >= full ? null : next) as StrictEntity;
}

/**
 * The entity to save at the end of the popup, from the character before the level and the draft. The current hit points
 * rise with the maximum, and each spent slot keeps its kind: the stored positions of the pact slots change their
 * meaning when the number of slots changes (spells-panel.md, "When the number of slots changes"). The rest of the play
 * state is in the draft as it was. Known limit: a stored count of uses or hit dice above the total before the level, as
 * after a lower level in the builder, is read against the new total, as in the builder.
 */
export function levelUpEnd(e: Engine, before: LevelUpState, after: LevelUpState): StrictEntity {
  const entity = withHitPoints(e, before, after);
  if (slotPositions(before.entity).size === 0) return entity;
  return setAllSpentSlots(e, entity, slotLayout(after.built), spentByGroup(before.entity, slotLayout(before.built))) as StrictEntity;
}

/** What the level changes on the sheet: from the sheet of the character before it to the sheet that levelUpEnd gives. `replaced` has the replacements of the level (replacedPicks). */
export const levelUpChanges = (
  e: Engine,
  before: LevelUpState,
  after: LevelUpState,
  content: SheetContent | null,
  lookup: SpellLookup | null,
  replaced: readonly Replaced[] = [],
): SheetChanges => sheetChanges(toSheet(before.built, before.entity, content), toSheet(after.built, levelUpEnd(e, before, after), content), lookup, replaced);
