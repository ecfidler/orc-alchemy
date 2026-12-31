// The Wild Shape limits of a druid circle, as its subclass item stores them (docs/design/homebrew-forms.md "Wild Shape
// limits", docs/design/wild-shape.md "The limits of a circle"; ORC-658): the highest challenge rating by druid level, the
// other forms, and the names of the features that give them. The reader leaves out each value that is not valid, one by
// one, and never throws. Call it below EngineGate: the challenge ratings are a list of the engine.
import { tag, untag } from "@orc-alchemy/engine/2014/stored";
import { srdCatalogs } from "../engine/catalogs.ts";
import { listOf, mapOf, maps, plainText } from "../engine/content.ts";
import type { StoredMap } from "../engine/engine-2014.ts";
import { keyToName } from "../engine/sheet-text.ts";
import { isLevel, type LevelStep } from "../resources/amount.ts";
import { WILD_SHAPE_KEY } from "../resources/pack-keys.ts";
import { writeSteps } from "../resources/pack-writer.ts";

/** The key of the class whose subclasses have Wild Shape limits. */
export const DRUID = "druid";

/** A creature that the circle adds: from a druid level, for a number of uses of Wild Shape. */
export interface CircleForm {
  /** The key of the creature, for example "air-elemental". */
  key: string;
  /** The name of the creature as stored, for a creature that the content does not have. */
  name: string;
  from: number;
  uses: number;
  /** The name of the feature that gives the form. */
  feature?: string;
}

export interface CircleLimits {
  /** The highest challenge rating from each druid level, in the order of the levels. Below the first one, the limit of the druid applies. */
  limits: LevelStep<number>[];
  otherForms: CircleForm[];
  /** The names of the features that give the limit. */
  features: string[];
}

const isCount = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= 1;

/** The items with the first one of each key only. */
const firstOfEach = <T>(items: readonly T[], keyOf: (item: T) => unknown): T[] => {
  const seen = new Set<unknown>();
  return items.filter((item) => !seen.has(keyOf(item)) && seen.add(keyOf(item)));
};

/**
 * The Wild Shape limits of a stored subclass item, or undefined when it stores none. A part with no valid value has empty
 * lists. A second limit of one level and a second row of one creature are left out.
 */
export function readCircleLimits(subclass: StoredMap): CircleLimits | undefined {
  const stored = subclass[WILD_SHAPE_KEY];
  if (stored === undefined) return undefined;
  const part = mapOf(stored);
  const ratings = srdCatalogs().challengeRatings;
  const limits = maps(part[tag("limits")]).flatMap((row) => {
    const from = row[tag("from")];
    const value = row[tag("value")];
    return isLevel(from) && ratings.some((r) => r.value === value) ? [{ from, value: value as number }] : [];
  });
  const otherForms = maps(part[tag("other-forms")]).flatMap((row): CircleForm[] => {
    const stored = row[tag("key")];
    const key = typeof stored === "string" ? untag(stored) : "";
    const from = row[tag("from")];
    const uses = row[tag("uses")];
    if (key === "" || !isLevel(from) || !isCount(uses)) return [];
    const feature = plainText(row[tag("feature")]);
    return [{ key, name: plainText(row[tag("name")])?.trim() || keyToName(key), from, uses, ...(feature ? { feature } : {}) }];
  });
  return {
    limits: firstOfEach(limits, ({ from }) => from).sort((a, b) => a.from - b.from),
    otherForms: firstOfEach(otherForms, ({ key }) => key),
    features: listOf(part[tag("features")]).flatMap((name) => plainText(name) || []),
  };
}

/** The item with the Wild Shape limits. A key of the stored part that this app does not have stays. */
export function withCircleLimits(subclass: StoredMap, { limits, otherForms, features }: CircleLimits): StoredMap {
  const { [tag("features")]: _old, ...rest } = mapOf(subclass[WILD_SHAPE_KEY]);
  return {
    ...subclass,
    [WILD_SHAPE_KEY]: {
      ...rest,
      [tag("limits")]: writeSteps(limits),
      [tag("other-forms")]: otherForms.map(({ key, name, from, uses, feature }) => ({
        [tag("key")]: tag(key),
        [tag("name")]: name,
        [tag("from")]: from,
        [tag("uses")]: uses,
        ...(feature ? { [tag("feature")]: feature } : {}),
      })),
      ...(features.length > 0 ? { [tag("features")]: features } : {}),
    },
  };
}
