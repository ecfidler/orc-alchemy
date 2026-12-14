// Applies a cast to the strict entity (ORC-320, docs/design/sheet-interactivity.md
// "A cast with a spell slot", "A spell with its own uses" and "Concentration"):
// it spends one slot of the group or one use of a feature, or both, and sets
// the concentration mark, for one sheet change. The slot writes are the ones
// of the Spells panel (spells.ts), and the use writes the ones of the use
// bubble (spent.ts), so the sheet shows the same counts. A slot cost of a
// feature (ORC-470) is the second writer of the spent slots, with the same write.
// A cast also gives what it changed, for the Undo button of its toast (ORC-502).
import { sheetSpentFeatures } from "../resources/sheet-resources.ts";
import { type CastAction, type CastSlot, castSlots, castStatus, slotCostStatus } from "./cast.ts";
import type { Engine, StrictEntity } from "./engine.ts";
import { concentration, setConcentration } from "./play.ts";
import type { Sheet } from "./sheet.ts";
import { featureUses } from "./sheet-features.ts";
import { type SlotGroup, type SlotLayout, type SpentSlotGroups, setSpentSlots, spentSlotGroups } from "./spells.ts";
import { featureSpent, setFeatureSpent } from "./spent.ts";

/** The slot layout of the sheet: its spellcasting, or no slots for a sheet with no spellcasting. */
export const sheetSlotLayout = (sheet: Pick<Sheet, "spellcasting">): SlotLayout => sheet.spellcasting ?? { slots: [], pact: null };

/**
 * Spends one slot of `group` for a spell of `level`, with the spent slots `now` of the record: the entity, and the
 * slot with the count left after it. Null when the group cannot cast a spell of that level or has no slot left.
 */
function spendSlot(e: Engine, from: StrictEntity, layout: SlotLayout, now: SpentSlotGroups, group: SlotGroup, level: number) {
  const slot = castSlots(now, level).find((s) => s.group === group);
  if (!slot || slot.left === 0) return null;
  const spent = group === "pact" ? (now.pact?.spent ?? 0) : (now.slots.find((s) => s.level === group)?.spent ?? 0);
  const left: CastSlot = { ...slot, left: slot.left - 1 };
  return { entity: setSpentSlots(e, from, layout, group, spent + 1), slot: left, before: { group, spent } };
}

/**
 * What a cast changed, as it was before the cast (ORC-502, sheet-interactivity.md "Casting a spell"). The status toast
 * keeps it while it shows the text of the cast, for its Undo button. It is not a general undo stack: only the last cast
 * has an undo.
 */
export interface CastUndo {
  /** The spell name, for the status text after the undo. */
  name: string;
  /** True for the Concentrate button: the status text after the undo names the concentration, not a cast. */
  concentrate: boolean;
  /** The spent slots of the group that the cast spent, before the cast; null when it spent no slot. */
  slot: { group: SlotGroup; spent: number } | null;
  /** The spent uses of the feature whose use the cast spent, by its id, before the cast; null when it spent no use. */
  use: { id: string; spent: number } | null;
  /** The concentration mark before the cast: a spell key or null. Absent when the cast did not set the mark. */
  concentration?: string | null;
}

/**
 * The entity after a cast, and the status text.
 *
 * - A cast with a slot spends one slot of its group, read from the record as
 *   it is now. A group that cannot cast the spell, or that has no slot
 *   left, changes nothing, and the status is "".
 * - A cast with a use spends one use of its feature, read from the record as
 *   it is now, and for an invocation spell also one pact slot. A feature
 *   that the sheet does not have, or with no use left, or no pact slot left,
 *   changes nothing, and the status is "".
 * - A spell that needs concentration sets the mark to its key. The caller
 *   asks first when the mark is for another spell (asksFirst).
 * - The Concentrate button only sets the mark.
 * - `undo` is what the cast changed, as it was before it (CastUndo). A cast that changes nothing has none.
 */
export function applyCast(
  e: Engine,
  entity: StrictEntity,
  sheet: Pick<Sheet, "spellcasting" | "features" | "resources">,
  action: CastAction,
): { entity: StrictEntity; status: string; undo?: CastUndo } {
  const mark = concentration(entity);
  if (action.kind === "concentrate") {
    const undo: CastUndo = { name: action.name, concentrate: true, slot: null, use: null, concentration: mark };
    return { entity: setConcentration(e, entity, action.key), status: castStatus(action), undo };
  }
  const unchanged = { entity, status: "" };
  const layout = sheetSlotLayout(sheet);
  const now = spentSlotGroups(entity, layout);
  const spend = (from: StrictEntity, group: SlotGroup) => spendSlot(e, from, layout, now, group, action.level);

  let next: StrictEntity;
  let status: string;
  const undo: CastUndo = { name: action.name, concentrate: false, slot: null, use: null };
  if (action.kind === "slot") {
    const cast = spend(entity, action.group);
    if (!cast) return unchanged;
    next = cast.entity;
    status = castStatus(action, cast.slot);
    undo.slot = cast.before;
  } else {
    const feature = featureUses(sheet).find((u) => u.id === action.feature);
    if (!feature) return unchanged;
    const spent = featureSpent(entity, feature, feature.amount);
    if (spent >= feature.amount) return unchanged;
    // The first write of the counts by id moves each old count, also the count of a resource (ORC-469).
    const withUse = setFeatureSpent(e, entity, sheetSpentFeatures(sheet), feature.id, spent + 1);
    const cast = action.pact ? spend(withUse, "pact") : { entity: withUse, slot: undefined, before: null };
    if (!cast) return unchanged;
    next = cast.entity;
    status = castStatus(action, cast.slot, feature.amount - spent - 1);
    undo.use = { id: feature.id, spent };
    undo.slot = cast.before;
  }
  if (action.concentration) {
    next = setConcentration(e, next, action.key);
    undo.concentration = mark;
  }
  return { entity: next, status, undo };
}

/**
 * The entity after the Undo button of the toast of a cast (ORC-502), and the status text: "Cast of Bless undone.", or
 * "Concentration on Guidance undone." after the Concentrate button. It writes back the spent slots of the group, the
 * spent uses of the feature, and the concentration mark, as they were before the cast, in one sheet change. Any other
 * sheet change ends the undo (the sheet page takes it away), so the counts are still the ones of the cast.
 */
export function applyCastUndo(
  e: Engine,
  entity: StrictEntity,
  sheet: Pick<Sheet, "spellcasting" | "features" | "resources">,
  undo: CastUndo,
): { entity: StrictEntity; status: string } {
  let next = entity;
  if (undo.slot) next = setSpentSlots(e, next, sheetSlotLayout(sheet), undo.slot.group, undo.slot.spent);
  if (undo.use) next = setFeatureSpent(e, next, sheetSpentFeatures(sheet), undo.use.id, undo.use.spent);
  if (undo.concentration !== undefined) next = setConcentration(e, next, undo.concentration);
  return { entity: next, status: undo.concentrate ? `Concentration on ${undo.name} undone.` : `Cast of ${undo.name} undone.` };
}

/**
 * The entity after a click on an item of the menu of a slot cost (features-and-traits.md, "A slot cost"), and the
 * status text: one slot of `group` spent, with the slot write of a cast, read from the record as it is now. It sets
 * no concentration mark. A group with no slot left changes nothing, and the status is "".
 */
export function applySlotCost(
  e: Engine,
  entity: StrictEntity,
  sheet: Pick<Sheet, "spellcasting">,
  cost: { name: string; slot: SlotGroup },
): { entity: StrictEntity; status: string } {
  const layout = sheetSlotLayout(sheet);
  const spent = spendSlot(e, entity, layout, spentSlotGroups(entity, layout), cost.slot, 1);
  return spent ? { entity: spent.entity, status: slotCostStatus(cost.name, spent.slot) } : { entity, status: "" };
}
