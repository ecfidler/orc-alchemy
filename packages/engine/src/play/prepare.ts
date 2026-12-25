// Prepared spells: how a spell takes part in preparing, and the count of each
// class that prepares.
// Spec: docs/design/2014-engine.md ("Spell casting, preparation, and
// upcasting").

import type { ClassSpellcasting2014 } from "../rules2014/built.ts";
import type { ClassSpellcasting } from "../rules2024/spellcasting.ts";
import type { PlayedCharacter } from "./character.ts";

/**
 * - `can-change`: a spell of a class that prepares.
 * - `always`: always prepared, such as a Domain spell. It does not count.
 * - `known`: a leveled spell of a source that does not prepare.
 * - `cantrip`: a spell of level 0.
 */
export type PrepareKind = "can-change" | "always" | "known" | "cantrip";

/** True for a 2014 class that prepares its spells. */
const prepares2014 = ({ knownMode }: ClassSpellcasting2014): boolean => knownMode !== "schedule";

/** The prepare kind of a spell from a source: the key of a class, or of another record that gives the spell. */
export function prepareKind({ rules, built }: PlayedCharacter, spell: { key: string; level: number; source: string }): PrepareKind {
  if (spell.level === 0) return "cantrip";
  if (rules === "2024") {
    if (built.spells.some((granted) => granted.spell === spell.key && granted.source === spell.source)) return "always";
    return built.spellcasting.some((caster) => caster.class === spell.source) ? "can-change" : "known";
  }
  const caster = built.spellcasting.find(({ classKey }) => classKey === spell.source);
  if (!caster || !prepares2014(caster)) return "known";
  return caster.alwaysPrepared.includes(spell.key) ? "always" : "can-change";
}

/** The prepared spells of a class against its limit. */
export interface PreparedStatus {
  classKey: string;
  /** The prepared spells that count: not the cantrips, and not the ones that are always prepared. */
  prepared: number;
  /** Null for a class with no known limit. */
  limit: number | null;
  status: "under" | "at" | "over" | "no-limit";
  /** The spells to remove to come back to the limit. */
  remove: number;
  /** The spells to prepare, at most the ones that the class has, or minus the spells to remove. Null with no known limit. */
  left: number | null;
}

function statusOf(classKey: string, prepared: number, limit: number | null, unprepared: number): PreparedStatus {
  if (limit === null) return { classKey, prepared, limit, status: "no-limit", remove: 0, left: null };
  const status = prepared < limit ? "under" : prepared === limit ? "at" : "over";
  return { classKey, prepared, limit, status, remove: Math.max(0, prepared - limit), left: Math.min(limit - prepared, unprepared) };
}

function status2014(caster: ClassSpellcasting2014): PreparedStatus {
  const always = new Set(caster.alwaysPrepared);
  const own = new Set([...caster.spells, ...(caster.spellbook ?? [])].filter((spell) => !always.has(spell)));
  const prepared = caster.prepared.filter((spell) => own.has(spell)).length;
  return statusOf(caster.classKey, prepared, caster.preparedCount ?? null, own.size - prepared);
}

/** Without a spellbook, a 2024 class prepares from its whole list, which is longer than its limit. */
function status2024({ class: classKey, prepared, preparedCount, spellbook }: ClassSpellcasting): PreparedStatus {
  const ready = new Set(prepared.map(({ spell }) => spell));
  const unprepared = spellbook?.spells.filter(({ spell }) => !ready.has(spell)).length ?? Number.POSITIVE_INFINITY;
  return statusOf(classKey, prepared.length, preparedCount, unprepared);
}

/** The status of each class that prepares its spells, in the order of the classes. */
export function preparedStatus({ rules, built }: PlayedCharacter): PreparedStatus[] {
  return rules === "2024" ? built.spellcasting.map(status2024) : built.spellcasting.filter(prepares2014).map(status2014);
}
