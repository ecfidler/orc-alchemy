// 2014 (SRD 5.1) Eldritch Invocation and Pact Boon option builders (ORC-541,
// docs/design/2014-engine.md). Evaluates structured prerequisites (Warlock
// level, Pact Boon, known cantrip, non-duplicate) and emits spells, mechanics,
// features, and nested selections (for example `book-of-ancient-secrets-rituals`
// and `book-of-shadows-cantrips`).

import type { Modifier } from "../core/modifiers.ts";
import { type Option, option, type Prereq, type Selection } from "../core/template.ts";
import type { BoonRecord2014, ClassChoiceSpec2014, ClassSpellGrant2014, InvocationRecord2014, ProseBlock2014 } from "../format/srd51-schema.ts";
import { type Built2014, type ClassSpellEntry2014, m2014 } from "./built.ts";
import type { PoolContext2014 } from "./class-selections.ts";
import { findRecord2014, grantFor2014 } from "./content.ts";
import { grantSkillModifiers2014, titleFromKey2014 } from "./pool-helpers.ts";
import type { PendingFeature2014 } from "./resources.ts";
import { buildCantripDamageBonusModifiers2014, classSpellEntryModifier2014 } from "./spell-helpers.ts";

const MARKED_LINK_RE = /\[\[([^:|\]]+):([^|\]]+)\|(.+?)\]\]/g;

function stripMarks(text: string): string {
  return text.replace(MARKED_LINK_RE, "$3").replace(/_(.+?)_/g, "$1");
}

/** Extracts plain text from Compendium `ProseBlock2014[]` for sheet features and option help. */
export function proseBlocksToText2014(blocks: readonly ProseBlock2014[] | undefined, fallback = ""): string {
  if (!blocks?.length) return fallback;
  const parts = blocks.flatMap((block) => {
    if (typeof block === "string") return [stripMarks(block)];
    if ("lead" in block) return [`${stripMarks(block.lead)}. ${stripMarks(block.text)}`];
    if ("list" in block) return block.list.map(stripMarks);
    return [];
  });
  return parts.length > 0 ? parts.join(" ") : fallback;
}

/** Callback compiling a nested `ClassChoiceSpec2014` on an invocation or pact boon. */
export type NestedClassChoiceBuilder2014 = (choice: ClassChoiceSpec2014) => Selection<Built2014>;

export interface RecordPoolContext2014 extends PoolContext2014 {
  sourceName: string;
}

function knowsSpellOrCantrip2014(built: Built2014, spellKey: string): boolean {
  return (
    built.spellcasting.some(
      (sc) =>
        sc.cantrips.includes(spellKey) ||
        sc.spells.includes(spellKey) ||
        sc.atWill.includes(spellKey) ||
        sc.specialSpells.some((entry) => entry.spell === spellKey),
    ) || built.innateSpells.some((innate) => innate.spell === spellKey)
  );
}

function buildInvocationPrereqs(ctx: RecordPoolContext2014, record: InvocationRecord2014, featureId: string): Prereq<Built2014>[] {
  const prereqs: Prereq<Built2014>[] = [];
  if (!record.repeatable) {
    prereqs.push({
      label: "Not taken already",
      canChoose: (b) => !b.features.some((f) => f.id === featureId),
      stillValid: (b) => b.features.filter((f) => f.id === featureId).length <= 1,
      failure: { code: "already-taken", label: `"${record.name}" is already taken`, required: record.key },
    });
  }
  const req = record.prerequisites;
  if (!req) return prereqs;

  if (req.minWarlockLevel !== undefined) {
    const minLevel = req.minWarlockLevel;
    const label = `${ctx.sourceName} level ${minLevel}`;
    prereqs.push({
      label,
      canChoose: (b) => (b.classLevels[ctx.classKey] ?? 0) >= minLevel,
      failure: { code: "class-level", label, minimum: minLevel },
    });
  }
  if (req.pactBoon !== undefined) {
    const boonKey = req.pactBoon;
    const boonName = findRecord2014(ctx.content, "boons", boonKey)?.name ?? titleFromKey2014(boonKey);
    const label = `${boonName} feature`;
    prereqs.push({
      label,
      canChoose: (b) => b.pactBoon === boonKey,
      failure: { code: "pact-boon", label, required: boonKey },
    });
  }
  if (req.cantrip !== undefined) {
    const spellKey = req.cantrip;
    const spellName = findRecord2014(ctx.content, "spells", spellKey)?.name ?? titleFromKey2014(spellKey);
    const label = `${spellName} cantrip`;
    prereqs.push({
      label,
      canChoose: (b) => knowsSpellOrCantrip2014(b, spellKey),
      failure: { code: "spell-known", label, required: spellKey },
    });
  }
  return prereqs;
}

function spellGrantEntry(
  ctx: RecordPoolContext2014,
  recordKey: string,
  recordName: string,
  featureId: string,
  grant: ClassSpellGrant2014,
  isInvocation: boolean,
): ClassSpellEntry2014 {
  const level = grant.level ?? findRecord2014(ctx.content, "spells", grant.spell)?.level;
  const includeInvocationCost = isInvocation || grant.usesPactSlot !== undefined;
  return {
    spell: grant.spell,
    source: recordKey,
    ...(level !== undefined ? { level } : {}),
    ...(grant.alwaysPrepared ? { alwaysPrepared: true } : {}),
    ...(grant.ritualOnly ? { ritualOnly: true } : {}),
    ...(grant.atWill ? { atWill: true } : {}),
    ...(grant.uses ? { uses: grant.uses } : {}),
    ...(includeInvocationCost
      ? {
          invocationCost: {
            featureId,
            featureName: recordName,
            usesPactSlot: grant.usesPactSlot ?? false,
            ...(grant.uses ? { uses: grant.uses } : {}),
          },
        }
      : {}),
    ...(grant.castNote ? { castNote: grant.castNote } : {}),
  };
}

/** Builds a Contract C3 `Option<Built2014>` for one Eldritch Invocation record. */
export function buildInvocationOption2014(
  ctx: RecordPoolContext2014,
  record: InvocationRecord2014,
  buildNestedChoice: NestedClassChoiceBuilder2014,
): Option<Built2014> {
  const featureId = `class/${ctx.classKey}/invocation/${record.key}`;
  const desc = record.description ?? proseBlocksToText2014(record.blocks);
  const feature: PendingFeature2014 = {
    id: featureId,
    name: record.name,
    text: desc,
    source: ctx.classKey,
    classKey: ctx.classKey,
    level: ctx.choice.level,
    pickGroup: ctx.choice.pickGroup ?? ctx.choice.selectionKey,
    section: record.section ?? "trait",
    ...(record.facts ? { facts: record.facts } : {}),
  };
  const mods: Modifier<Built2014>[] = [m2014.push("pendingFeatures", feature, { ...ctx.gate, name: record.name })];

  if (record.cantripDamageBonuses?.length) {
    mods.push(
      ...buildCantripDamageBonusModifiers2014(
        record.name,
        record.cantripDamageBonuses.map((bonus) => ({ ...bonus, source: bonus.source ?? record.name })),
        ctx.gate,
      ),
    );
  }
  for (const skill of record.skillProficiencies ?? []) {
    const grant = grantFor2014(ctx.content, record.key, "invocations", record.name, { grantKey: `skill:${skill}`, grantMode: "fixed" });
    mods.push(...grantSkillModifiers2014(skill, { ...ctx.gate, name: record.name, grant }));
  }
  if (record.darkvision !== undefined) {
    const dv = record.darkvision;
    mods.push(m2014.update("darkvision", (cur) => Math.max(cur, dv), { ...ctx.gate, name: record.name }));
  }
  if (record.attacksPerAction !== undefined) {
    const attacks = record.attacksPerAction;
    mods.push(m2014.update("attacksPerAction", (cur) => Math.max(cur, attacks), { ...ctx.gate, name: record.name }));
  }
  for (const grant of record.spellGrants ?? []) {
    const entry = spellGrantEntry(ctx, record.key, record.name, featureId, grant, true);
    mods.push(classSpellEntryModifier2014(ctx.classKey, entry, record.name, { modOpts: ctx.gate, alsoAddToKnown: grant.addToKnown }));
  }

  return option<Built2014>({
    key: record.key,
    name: record.name,
    ...(desc ? { help: desc } : {}),
    grant: grantFor2014(ctx.content, record.key, "invocations"),
    modifiers: mods,
    selections: (record.choices ?? []).map(buildNestedChoice),
    prereqs: buildInvocationPrereqs(ctx, record, featureId),
  });
}

/** Builds a Contract C3 `Option<Built2014>` for one Pact Boon record. */
export function buildBoonOption2014(ctx: RecordPoolContext2014, record: BoonRecord2014, buildNestedChoice: NestedClassChoiceBuilder2014): Option<Built2014> {
  const featureId = `class/${ctx.classKey}/boon/${record.key}`;
  const desc = record.description ?? proseBlocksToText2014(record.blocks);
  const feature: PendingFeature2014 = {
    id: featureId,
    name: record.name,
    text: desc,
    source: ctx.classKey,
    classKey: ctx.classKey,
    level: ctx.choice.level,
    pickGroup: ctx.choice.pickGroup ?? ctx.choice.selectionKey,
    section: record.section ?? "trait",
  };
  const mods: Modifier<Built2014>[] = [
    m2014.set("pactBoon", record.key, { ...ctx.gate, name: record.name }),
    m2014.push("pendingFeatures", feature, { ...ctx.gate, name: record.name }),
  ];
  for (const grant of record.spellGrants ?? []) {
    const entry = spellGrantEntry(ctx, record.key, record.name, featureId, grant, false);
    mods.push(classSpellEntryModifier2014(ctx.classKey, entry, record.name, { modOpts: ctx.gate, alsoAddToKnown: grant.addToKnown }));
  }

  return option<Built2014>({
    key: record.key,
    name: record.name,
    ...(desc ? { help: desc } : {}),
    grant: grantFor2014(ctx.content, record.key, "boons"),
    modifiers: mods,
    selections: (record.choices ?? []).map(buildNestedChoice),
  });
}
