// The mechanics that a class or subclass record gives from a level, and the
// choices of one place that share their key. The records of homebrew packs use
// both (docs/design/2014-engine.md, "`.orcbrew` pipeline, conflict settlement,
// and static validation").

import type { Modifier, ModifierOptions } from "../core/modifiers.ts";
import type { ClassChoiceSpec2014, ClassRecord2014, SubclassRecord2014 } from "../format/srd51-schema.ts";
import { type Built2014, m2014 } from "./built.ts";
import type { Content2014 } from "./content.ts";
import { applyOriginMechanics2014, type OriginContext2014 } from "./origin-choices.ts";
import { gated2014 } from "./pool-helpers.ts";
import type { PendingResourceOption2014 } from "./resources.ts";

/** The class of a class or subclass record, and the place of its option. */
interface RecordPlace {
  classKey: string;
  choicePath: readonly string[];
  /** The condition of a level, for a subclass, whose option holds each level. */
  gateFor?: (level: number) => ModifierOptions<Built2014>;
}

/** The modifiers of the `levelMechanics` of a class or subclass. With `level`, only those of the level. */
export function levelMechanicsModifiers2014(
  content: Content2014,
  record: ClassRecord2014 | SubclassRecord2014,
  { classKey, choicePath, gateFor }: RecordPlace,
  level?: number,
): Modifier<Built2014>[] {
  const isSubclass = "classKey" in record;
  const ctx: OriginContext2014 = {
    content,
    recordKey: record.key,
    recordType: isSubclass ? "subclasses" : "classes",
    parentKey: isSubclass ? classKey : undefined,
    sourceKey: isSubclass ? `${classKey}/${record.key}` : record.key,
    sourceName: record.name,
    idPrefix: isSubclass ? `subclass/${classKey}/${record.key}` : `class/${classKey}`,
    choicePath,
  };
  return (record.levelMechanics ?? [])
    .filter((entry) => level === undefined || entry.level === level)
    .flatMap((entry) => applyOriginMechanics2014(ctx, entry.mechanics).map((modifier) => gated2014(modifier, gateFor?.(entry.level) ?? {})));
}

/** The options that a record adds to resources of other records of its class. */
export function resourceOptionModifiers2014(classKey: string, record: ClassRecord2014 | SubclassRecord2014): Modifier<Built2014>[] {
  return (record.resourceOptions ?? []).map((link) =>
    m2014.push("pendingResourceOptions", { classKey, ...link } satisfies PendingResourceOption2014, { name: record.name }),
  );
}

/** A choice, and the level of its picks. */
export interface PooledChoice2014 {
  choice: ClassChoiceSpec2014;
  /** The level of `choice`. In a pool, no pick shows which level it is from, so each one has the lowest level of the pool. */
  pickLevel: number;
}

/**
 * The choices of one place, where those with the same key get that place as
 * their `ref`: they are one pool, and their counts add up as the levels come.
 */
export function pooledChoices2014(choices: readonly ClassChoiceSpec2014[], place: readonly string[]): PooledChoice2014[] {
  return choices.map((choice) => {
    const { selectionKey, ref, level } = choice;
    const pool = ref === undefined ? choices.filter((other) => other.selectionKey === selectionKey && other.ref === undefined) : [];
    if (pool.length < 2) return { choice, pickLevel: level };
    return { choice: { ...choice, ref: [...place, selectionKey] }, pickLevel: Math.min(...pool.map((other) => other.level)) };
  });
}
