// The hook `eldritch-invocations`: the Eldritch Invocation choices of a
// Warlock (SRD 5.2.1 p71 to p74). Each call opens `count` single-select
// slots so repeatable invocations (Agonizing Blast, Eldritch Spear, Lessons
// of the First Ones, Repelling Blast) can be taken more than once with their
// own child choices, and any slot can be replaced on a higher Warlock level.

import { z } from "zod";
import type { OptionModifier } from "../../core/modifiers.ts";
import { type Option, type OptionParts, option, type Prereq, type Selection, selection } from "../../core/template.ts";
import type { InvocationRecord, SpellRecord } from "../../format/schema.ts";
import { ADD_ORDER, type Built2024, m } from "../built.ts";
import { notAlready } from "../choices.ts";
import { type Content, recordsOf } from "../content.ts";
import { prerequisite } from "../record-values.ts";
import { entryOf } from "../spellcasting.ts";
import { defineHook } from "./hook.ts";

type CantripRequirement = NonNullable<InvocationRecord["cantripRequirement"]>;

const CANTRIP_REQUIREMENT_LABELS: Record<CantripRequirement, string> = {
  damage: "A Warlock cantrip that deals damage",
  "damage-range-10": "A Warlock cantrip that deals damage with a range of 10+ feet",
  "damage-attack": "A Warlock cantrip that deals damage via an attack roll",
};

/** Whether a spell's `range` string represents a range of at least 10 feet (excludes Touch, Self, and 5 feet). */
function hasRangeAtLeast10Feet(range: string): boolean {
  const feet = /^(\d+)\s+feet\b/i.exec(range.trim());
  if (feet) return Number(feet[1]) >= 10;
  return /\bmiles?\b/i.test(range);
}

/** Whether a cantrip record satisfies an invocation's `cantripRequirement`. */
function matchesCantripRequirement(spell: SpellRecord, requirement: CantripRequirement): boolean {
  if (!spell.dealsDamage) return false;
  if (requirement === "damage-range-10") return hasRangeAtLeast10Feet(spell.range);
  if (requirement === "damage-attack") return spell.attackRoll === true;
  return true;
}

/**
 * The character's known Warlock cantrips: cantrips of `classRef`'s
 * spellcasting entry plus any cantrip granted by a known Eldritch Invocation
 * (such as Pact of the Tome, SRD 5.2.1 p74).
 */
function warlockCantrips(built: Built2024, classRef: string): string[] {
  const classCantrips = entryOf(built, classRef)?.cantrips.map((c) => c.spell) ?? [];
  const invocationKeys = new Set(built.invocations.map((i) => i.key));
  const invocationCantrips = built.spells.filter((s) => s.level === 0 && invocationKeys.has(s.source)).map((s) => s.spell);
  return [...new Set([...classCantrips, ...invocationCantrips])];
}

/** Child selection choosing one eligible Warlock cantrip and binding it to this invocation entry in `built.invocations`. */
function cantripSelection(
  eligibleSpells: readonly { reference: string; record: SpellRecord }[],
  invocationRef: string,
  classRef: string,
): Selection<Built2024> {
  const options = eligibleSpells.map(({ reference: spellRef, record: spell }) =>
    option<Built2024>({
      key: spellRef,
      name: spell.name,
      spellLevel: spell.level,
      ...(spell.description ? { help: spell.description } : {}),
      modifiers: [
        m.update(
          "invocations",
          (list) => {
            const index = list.findIndex((entry) => entry.key === invocationRef && entry.cantrip === undefined);
            if (index === -1) return list;
            return list.map((entry, i) => (i === index ? { ...entry, cantrip: spellRef } : entry));
          },
          { order: ADD_ORDER },
        ),
      ],
      prereqs: [
        {
          label: "Known as a Warlock cantrip",
          canChoose: (built) => warlockCantrips(built, classRef).includes(spellRef),
          hideIfFail: true,
        },
        {
          ...notAlready(
            "Not already chosen for this invocation",
            (built) => built.invocations.filter((i) => i.key === invocationRef && i.cantrip !== undefined).map((i) => i.cantrip as string),
            spellRef,
          ),
          hideIfFail: true,
        },
      ],
    }),
  );
  return selection<Built2024>({
    key: "cantrip",
    name: "Cantrip",
    kind: "spell",
    tags: ["spell", "spells"],
    options,
  });
}

/**
 * Wraps a child feat selection on a repeatable invocation (such as Lessons of
 * the First Ones, SRD 5.2.1 p73) so each pick binds `feat` on its invocation
 * entry and blocks choosing the same feat twice via that invocation.
 */
function wrapRepeatableFeatSelection(invocationRef: string, featSel: Selection<Built2024>): Selection<Built2024> {
  return {
    ...featSel,
    options: featSel.options.map((opt) => ({
      ...opt,
      modifiers: [
        ...opt.modifiers,
        m.update(
          "invocations",
          (list) => {
            const index = list.findIndex((entry) => entry.key === invocationRef && entry.feat === undefined);
            if (index === -1) return list;
            return list.map((entry, i) => (i === index ? { ...entry, feat: opt.key } : entry));
          },
          { order: ADD_ORDER },
        ),
      ],
      prereqs: [
        ...opt.prereqs,
        notAlready(
          "Not already chosen for this invocation",
          (built) => built.invocations.filter((i) => i.key === invocationRef && i.feat !== undefined).map((i) => i.feat as string),
          opt.key,
        ),
      ],
    })),
  };
}

/** Builds one Eldritch Invocation option from its converted effects and feature modifiers. */
export function buildInvocationOption(
  content: Content,
  reference: string,
  record: InvocationRecord,
  classRef: string,
  effects: OptionParts<Built2024>,
  featureModifiers: readonly OptionModifier<Built2024>[],
): Option<Built2024> {
  const prereqContext = { record: reference, content, traits: [], uses: new Map(), via: [] };
  const prereqs: Prereq<Built2024>[] = (record.prerequisites ?? []).map((p, i) => prerequisite(prereqContext, p, ["prerequisites", i]));
  if (!record.repeatable) {
    prereqs.push(notAlready("Not taken already", (built) => built.invocations.map((i) => i.key), reference));
  }

  const selections: Selection<Built2024>[] = [];
  if (record.cantripRequirement) {
    const requirement = record.cantripRequirement;
    const eligibleSpells = recordsOf(content, "spells").filter(({ record: spell }) => spell.level === 0 && matchesCantripRequirement(spell, requirement));
    const eligible = new Set(eligibleSpells.map(({ reference: spellRef }) => spellRef));
    const eligibleKnownCount = (built: Built2024) => warlockCantrips(built, classRef).filter((ref) => eligible.has(ref)).length;
    const takenCount = (built: Built2024) => built.invocations.filter((i) => i.key === reference).length;
    prereqs.push({
      label: CANTRIP_REQUIREMENT_LABELS[requirement],
      canChoose: (built) => eligibleKnownCount(built) > takenCount(built),
      stillValid: (built) => eligibleKnownCount(built) >= takenCount(built),
    });
    selections.push(cantripSelection(eligibleSpells, reference, classRef));
  }

  const effectSelections = record.repeatable
    ? effects.selections.map((sel) => (sel.tags.includes("feat") ? wrapRepeatableFeatSelection(reference, sel) : sel))
    : effects.selections;

  return option<Built2024>({
    key: reference,
    name: record.name,
    modifiers: [m.push("invocations", { key: reference, name: record.name }), ...featureModifiers, ...effects.modifiers],
    selections: [...selections, ...effectSelections],
    prereqs,
  });
}

export const eldritchInvocationsHook = defineHook({
  name: "eldritch-invocations",
  args: z.strictObject({
    /** The number of Eldritch Invocation slots that this call opens. */
    count: z.int().min(1),
  }),
  apply: ({ count }, call) => {
    const options = call.invocationOptions(call.record);
    const selections = Array.from({ length: count }, (_, i) =>
      selection<Built2024>({
        name: count === 1 ? "Eldritch Invocation" : `Eldritch Invocation ${i + 1}`,
        tags: ["eldritch-invocation"],
        options,
      }),
    );
    return { modifiers: [], selections };
  },
});
