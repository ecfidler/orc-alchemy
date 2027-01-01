// Casting a spell: the ways to cast it now, and what a cast spends. A cast
// gives the play state before it, so that the user can undo it.
// Spec: docs/design/2014-engine.md ("Concentration" and "Spell casting,
// preparation, and upcasting").

import type { Built2014, ClassSpellcasting2014, ClassSpellEntry2014 } from "../rules2014/built.ts";
import type { Built2024 } from "../rules2024/built.ts";
import type { PlayedCharacter } from "./character.ts";
import { setConcentration } from "./concentration.ts";
import { classSpellCountId, grantedSpellCountId, innateSpellCountId, playCounts, spendUses, usesLeft } from "./counts.ts";
import { isPickedPool, type SlotPick, type SlotPool, slotPools, spendSlot } from "./slots.ts";
import type { PlayState } from "./state.ts";
import { type HigherLevelsText, type Upcast, upcast } from "./upcast.ts";

/** A spell record, with the key by which the built character names it: "fireball", or "srd52:fireball" in 2024. */
export interface CastableSpell extends HigherLevelsText {
  key: string;
  level: number;
  concentration: boolean;
  ritual?: boolean;
  /**
   * Only the ways of this source: the key of a class, or the source of a spell that another record gives. Without it, the
   * ways of all sources. A sheet with a row for each source of a spell needs it.
   */
  givenBy?: string;
}

/** A way to cast a spell. A way with 0 left shows why it is not there. */
export type CastWay =
  /** It spends nothing. */
  | { kind: "free"; reason: "cantrip" | "at-will" | "ritual" }
  /** A spell slot of the level of the spell or higher. */
  | { kind: "slot"; pool: SlotPool["kind"]; level: number; left: number }
  /** A use of the spell or of its feature, by its count id. `pactSlotsLeft` is null when the cast needs no Pact Magic slot too. */
  | { kind: "uses"; id: string; level: number; left: number; pactSlotsLeft: number | null };

/**
 * Why a character cannot cast a spell now:
 * - `unknown`: the character does not have the spell.
 * - `not-prepared`: the class prepares its spells, and this one is not prepared.
 * - `blocked`: a rule stops all spells, such as armor without training in 2024.
 * - `no-slots`: no slot of the level of the spell or higher is left.
 * - `no-uses`: the uses of the spell are spent.
 * - `no-pact-slot`: a use is left, and the Pact Magic slot that the cast needs too is not.
 */
export type CastRefusal = "unknown" | "not-prepared" | "blocked" | "no-slots" | "no-uses" | "no-pact-slot";

export interface CastEligibility {
  /** Each way to cast the spell, also those with nothing left: free, then the uses, then the slots. */
  ways: readonly CastWay[];
  /** Null when at least one way is open. */
  refusal: CastRefusal | null;
}

/** What the character has of a spell, from all its sources. */
interface SpellAccess {
  /** The free ways. */
  free: Extract<CastWay, { kind: "free" }>["reason"][];
  uses: { id: string; level?: number; pactSlot?: boolean }[];
  /** True when a spell slot can cast it. */
  slots: boolean;
  /** True when the character has it, and has not prepared it. */
  unprepared: boolean;
}

/** The parts of an access that one source gives. */
type AccessPart = Partial<SpellAccess>;

/** The access of a spell with a rule of its own: an invocation, a Mystic Arcanum, Spell Mastery. */
function specialAccess(classKey: string, { spell, source, atWill, ritualOnly, uses, invocationCost }: ClassSpellEntry2014): AccessPart {
  if (atWill) return { free: ["at-will"] };
  if (ritualOnly) return { free: ["ritual"] };
  if (invocationCost?.uses) return { uses: [{ id: invocationCost.featureId, pactSlot: invocationCost.usesPactSlot }] };
  return uses ? { uses: [{ id: classSpellCountId(classKey, source, spell) }] } : {};
}

function classAccess2014(caster: ClassSpellcasting2014, { key, level }: CastableSpell): AccessPart[] {
  const has = (list: readonly string[] | undefined) => list?.includes(key) === true;
  if (has(caster.cantrips) || (level === 0 && caster.specialSpells.some(({ spell }) => spell === key))) return [{ free: ["cantrip"] }];
  const special = caster.specialSpells.filter(({ spell }) => spell === key).map((entry) => specialAccess(caster.classKey, entry));
  const known = has(caster.spells) || has(caster.spellbook);
  const ready = has(caster.alwaysPrepared) || (known && (caster.knownMode === "schedule" || has(caster.prepared)));
  return [
    ...special,
    ...(has(caster.atWill) ? [{ free: ["at-will" as const] }] : []),
    ...(has(caster.ritualOnly) ? [{ free: ["ritual" as const] }] : []),
    { slots: ready, unprepared: known && !ready },
  ];
}

/** True for the source that the spell names, and for each source when it names none. */
const isSource = ({ givenBy }: CastableSpell, of: string): boolean => givenBy === undefined || givenBy === of;

function access2014({ spellcasting, innateSpells }: Built2014, castable: CastableSpell): AccessPart[] {
  const { key, level } = castable;
  const innate = innateSpells
    .filter(({ spell, source }) => spell === key && isSource(castable, source))
    .map(({ source, atWill, ritualOnly, uses, castLevel }): AccessPart => {
      if (level === 0) return { free: ["cantrip"] };
      if (atWill) return { free: ["at-will"] };
      if (ritualOnly) return { free: ["ritual"] };
      return uses ? { uses: [{ id: innateSpellCountId(source, key), level: castLevel }] } : { slots: true };
    });
  const ofClasses = spellcasting.filter(({ classKey }) => isSource(castable, classKey)).flatMap((caster) => classAccess2014(caster, castable));
  return [...ofClasses, ...innate];
}

/** In 2024 a prepared spell with the Ritual tag can be cast as a ritual (SRD 5.2.1 p104), and a granted spell with uses can use a slot too. */
function access2024({ spellcasting, spells }: Built2024, castable: CastableSpell): AccessPart[] {
  const { key, level, ritual } = castable;
  const prepared: AccessPart = level === 0 ? { free: ["cantrip"] } : { slots: true, ...(ritual ? { free: ["ritual"] } : {}) };
  const ofClasses = spellcasting.flatMap((caster): AccessPart[] => {
    if (!isSource(castable, caster.class)) return [];
    if (caster.cantrips.some(({ spell }) => spell === key) || caster.prepared.some(({ spell }) => spell === key)) return [prepared];
    if (caster.spellbook?.ritualSpells.some(({ spell }) => spell === key)) return [{ free: ["ritual"], unprepared: true }];
    return caster.spellbook?.spells.some(({ spell }) => spell === key) ? [{ unprepared: true }] : [];
  });
  const granted = spells
    .filter(({ spell, source }) => spell === key && isSource(castable, source))
    .flatMap(({ source, atWill, uses }): AccessPart[] => [
      prepared,
      ...(atWill ? [{ free: ["at-will" as const] }] : []),
      ...(uses ? [{ uses: [{ id: grantedSpellCountId(source, key) }] }] : []),
    ]);
  return [...ofClasses, ...granted];
}

function accessOf({ rules, built }: PlayedCharacter, spell: CastableSpell): SpellAccess {
  const parts = rules === "2014" ? access2014(built, spell) : access2024(built, spell);
  return {
    free: [...new Set(parts.flatMap(({ free = [] }) => free))],
    uses: parts.flatMap(({ uses = [] }) => uses),
    slots: parts.some(({ slots }) => slots),
    unprepared: parts.some(({ unprepared }) => unprepared),
  };
}

function usesWays(play: PlayState, character: PlayedCharacter, spell: CastableSpell, uses: SpellAccess["uses"]): CastWay[] {
  if (uses.length === 0) return [];
  const counts = new Map(playCounts(character).map((count) => [count.id, count]));
  const pact = slotPools(play, character, spell.level).find(({ kind }) => kind === "pact");
  return uses.flatMap(({ id, level = spell.level, pactSlot = false }): CastWay[] => {
    const count = counts.get(id);
    if (!count) return [];
    const left = usesLeft(play, count);
    return [{ kind: "uses", id, left, ...(pactSlot ? { level: pact?.level ?? level, pactSlotsLeft: pact?.left ?? 0 } : { level, pactSlotsLeft: null }) }];
  });
}

/** Why a way is closed, or null for an open one. */
function closedReason(way: CastWay): "no-slots" | "no-uses" | "no-pact-slot" | null {
  if (way.kind === "free") return null;
  if (way.left === 0) return way.kind === "slot" ? "no-slots" : "no-uses";
  return way.kind === "uses" && way.pactSlotsLeft === 0 ? "no-pact-slot" : null;
}

/** The ways to cast a spell at a play state, or why the character cannot cast it. */
export function castEligibility(play: PlayState, character: PlayedCharacter, spell: CastableSpell): CastEligibility {
  if (character.rules === "2024" && character.built.spellcastingBlocked) return { ways: [], refusal: "blocked" };
  const access = accessOf(character, spell);
  const slots = access.slots ? slotPools(play, character, spell.level) : [];
  const ways: CastWay[] = [
    ...access.free.map((reason) => ({ kind: "free" as const, reason })),
    ...usesWays(play, character, spell, access.uses),
    ...slots.map(({ kind, level, left }) => ({ kind: "slot" as const, pool: kind, level, left })),
  ];
  const refusal = (): CastRefusal => {
    if (access.slots) return "no-slots";
    const reasons = ways.map(closedReason);
    return reasons.find((reason) => reason === "no-pact-slot") ?? reasons[0] ?? (access.unprepared ? "not-prepared" : "unknown");
  };
  return { ways, refusal: ways.some((way) => closedReason(way) === null) ? null : refusal() };
}

/** The way that the user picks: a free one, the slots of a level, the Pact Magic slots, or the uses with an id. */
export type CastPick = { kind: "free" } | { kind: "slot"; slot: SlotPick } | { kind: "uses"; id: string };

function isPicked(pick: CastPick, way: CastWay): boolean {
  if (pick.kind === "slot") return way.kind === "slot" && isPickedPool(pick.slot, { kind: way.pool, level: way.level });
  return pick.kind === "uses" ? way.kind === "uses" && way.id === pick.id : way.kind === "free";
}

export type CastResult =
  | {
      ok: true;
      play: PlayState;
      /** The play state before the cast. */
      undo: PlayState;
      /** The level of the cast. */
      level: number;
      /** What the spell gives at that level. */
      upcast: Upcast;
      /** The other spell whose concentration the cast ended, or null. */
      concentrationEnded: string | null;
    }
  /** The cast ends the concentration on another spell. Ask the user, then cast with `endConcentration`. */
  | { ok: false; reason: "concentration"; spell: string }
  /** Why the picked way is closed. `no-such-way`: the spell has other ways, and not this one. */
  | { ok: false; reason: CastRefusal | "no-such-way" };

/** The play state after the costs of a way, or null when a cost cannot be paid. */
function pay(play: PlayState, character: PlayedCharacter, way: CastWay): PlayState | null {
  if (way.kind === "free") return play;
  if (way.kind === "slot") return spendSlot(play, { kind: way.pool, level: way.level }, character);
  const count = playCounts(character).find(({ id }) => id === way.id);
  const used = count ? spendUses(play, count) : null;
  return used && way.pactSlotsLeft !== null ? spendSlot(used, { kind: "pact" }, character) : used;
}

/** Casts a spell in one way. A spell with concentration sets the mark, and it asks before it ends another one. */
export function castSpell(
  play: PlayState,
  character: PlayedCharacter,
  spell: CastableSpell,
  pick: CastPick,
  { endConcentration = false }: { endConcentration?: boolean } = {},
): CastResult {
  const { ways, refusal } = castEligibility(play, character, spell);
  const way = ways.find((option) => isPicked(pick, option));
  if (!way) return { ok: false, reason: ways.length === 0 && refusal ? refusal : "no-such-way" };
  const paid = pay(play, character, way);
  if (!paid) return { ok: false, reason: closedReason(way) ?? "no-such-way" };
  const other = spell.concentration && play.concentration !== spell.key ? play.concentration : null;
  if (other !== null && !endConcentration) return { ok: false, reason: "concentration", spell: other };
  const level = way.kind === "free" ? spell.level : way.level;
  return {
    ok: true,
    play: spell.concentration ? setConcentration(paid, spell.key) : paid,
    undo: play,
    level,
    upcast: upcast(spell, level),
    concentrationEnded: other,
  };
}
