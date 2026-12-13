// Applies a cast to the strict entity (ORC-320, docs/design/sheet-interactivity.md
// "A cast with a spell slot", "A spell with its own uses" and "Concentration"):
// it spends one slot of the group or one use of a feature, or both, and sets
// the concentration mark, for one sheet change. The slot writes are the ones
// of the Spells panel (spells.ts), and the use writes the ones of the use
// bubble (spent.ts), so the sheet shows the same counts. A slot cost of a
// feature (ORC-470) is the second writer of the spent slots, with the same write.
import { sheetSpentFeatures } from "../resources/sheet-resources.ts";
import { type CastAction, type CastSlot, castSlots, castStatus, slotCostStatus } from "./cast.ts";
import type { Engine, StrictEntity } from "./engine.ts";
import { setConcentration } from "./play.ts";
import type { Sheet } from "./sheet.ts";
import { featureUses } from "./sheet-features.ts";
import { type SlotGroup, type SlotLayout, type SpentSlotGroups, setSpentSlots, spentSlotGroups } from "./spells.ts";
import { featureSpent, setFeatureSpent } from "./spent.ts";

/**
 * Spends one slot of `group` for a spell of `level`, with the spent slots `now` of the record: the entity, and the
 * slot with the count left after it. Null when the group cannot cast a spell of that level or has no slot left.
 */
function spendSlot(e: Engine, from: StrictEntity, layout: SlotLayout, now: SpentSlotGroups, group: SlotGroup, level: number) {
  const slot = castSlots(now, level).find((s) => s.group === group);
  if (!slot || slot.left === 0) return null;
  const spent = group === "pact" ? (now.pact?.spent ?? 0) : (now.slots.find((s) => s.level === group)?.spent ?? 0);
  const left: CastSlot = { ...slot, left: slot.left - 1 };
  return { entity: setSpentSlots(e, from, layout, group, spent + 1), slot: left };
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
 */
export function applyCast(
  e: Engine,
  entity: StrictEntity,
  sheet: Pick<Sheet, "spellcasting" | "features" | "resources">,
  action: CastAction,
): { entity: StrictEntity; status: string } {
  if (action.kind === "concentrate") return { entity: setConcentration(e, entity, action.key), status: castStatus(action) };
  const unchanged = { entity, status: "" };
  const layout = sheet.spellcasting ?? { slots: [], pact: null };
  const now = spentSlotGroups(entity, layout);
  const spend = (from: StrictEntity, group: SlotGroup) => spendSlot(e, from, layout, now, group, action.level);

  let next: StrictEntity;
  let status: string;
  if (action.kind === "slot") {
    const cast = spend(entity, action.group);
    if (!cast) return unchanged;
    next = cast.entity;
    status = castStatus(action, cast.slot);
  } else {
    const feature = featureUses(sheet).find((u) => u.id === action.feature);
    if (!feature) return unchanged;
    const spent = featureSpent(entity, feature, feature.amount);
    if (spent >= feature.amount) return unchanged;
    // The first write of the counts by id moves each old count, also the count of a resource (ORC-469).
    const withUse = setFeatureSpent(e, entity, sheetSpentFeatures(sheet), feature.id, spent + 1);
    const cast = action.pact ? spend(withUse, "pact") : { entity: withUse, slot: undefined };
    if (!cast) return unchanged;
    next = cast.entity;
    status = castStatus(action, cast.slot, feature.amount - spent - 1);
  }
  if (action.concentration) next = setConcentration(e, next, action.key);
  return { entity: next, status };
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
  const layout = sheet.spellcasting ?? { slots: [], pact: null };
  const spent = spendSlot(e, entity, layout, spentSlotGroups(entity, layout), cost.slot, 1);
  return spent ? { entity: spent.entity, status: slotCostStatus(cost.name, spent.slot) } : { entity, status: "" };
}
