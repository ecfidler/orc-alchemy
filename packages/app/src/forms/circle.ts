// The Wild Shape limits of the druid circle of a character (ORC-660, docs/design/wild-shape.md "The limits of a circle" and
// "The cost buttons of a circle"), from the stored subclass of its content (circle-limits.ts).
import { tag, untag } from "@orc-alchemy/engine/2014/stored";
import type { Character2014 } from "../engine/character-2014.ts";
import { SUBCLASS_TYPE } from "../engine/class-detail.ts";
import { plainText } from "../engine/content.ts";
import { findOptionItem } from "../engine/custom.ts";
import type { EvaluateOptions2014, Resource2014, StoredMap } from "../engine/engine-2014.ts";
import { keyToName } from "../engine/sheet-text.ts";
import { challengeLabel } from "../engine/stat-block.ts";
import { type CircleForm, type CircleLimits, DRUID, readCircleLimits } from "./circle-limits.ts";

/** The id of the resource Wild Shape, and of its count. */
export const WILD_SHAPE_ID = "resource/druid/wild-shape";

/** The druid circle of a character, with the Wild Shape limits that its pack stores. */
export interface Circle extends CircleLimits {
  /** The name of the circle, for example "Circle of the Weathervane". */
  name: string;
}

/** The stored druid circle that the engine uses for a key. The custom content of the character is after the packs, so it wins. */
function storedCircle({ packs = [], characterCustom }: EvaluateOptions2014, key: string): StoredMap | undefined {
  const plugins = [...packs, ...(characterCustom ? [characterCustom] : [])].flatMap((pack) => (pack.format === "orcbrew" ? [pack.plugin] : []));
  return findOptionItem(plugins, SUBCLASS_TYPE, key, (item) => untag(item[tag("class")]) === DRUID)?.item;
}

/** The circle of a character; null with no circle, with one that has no Wild Shape limits, and with one whose pack is off. */
export function circleOf({ built, options }: Pick<Character2014, "built" | "options">): Circle | null {
  const key = built.subclasses[DRUID];
  const stored = key === undefined ? undefined : storedCircle(options, key);
  const limits = stored && readCircleLimits(stored);
  return limits ? { ...limits, name: plainText(stored[tag("name")])?.trim() || keyToName(key as string) } : null;
}

/** The highest challenge rating at a druid level: that of the last row of the circle that the level reaches, or else the one of each druid. */
export const maxChallenge = (level: number, circle: Circle | null): number =>
  circle?.limits.findLast(({ from }) => from <= level)?.value ?? (level >= 8 ? 1 : level >= 4 ? 1 / 2 : 1 / 4);

/** The label of the fact with the highest challenge rating. */
export const MAX_CR = "Max CR";

/** The facts of Wild Shape. With a circle, "Max CR" is the number that applies, also over a fact of its pack. */
export function wildShapeFacts(facts: Resource2014["facts"], level: number, circle: Circle | null): Resource2014["facts"] {
  if (!circle) return facts;
  const fact = { label: MAX_CR, value: challengeLabel(maxChallenge(level, circle)) };
  return facts.some(({ label }) => label === MAX_CR) ? facts.map((other) => (other.label === MAX_CR ? fact : other)) : [...facts, fact];
}

const isNamed = (name: string | undefined, feature: string) => name?.trim() === feature.trim();

/**
 * What the cost button of a feature of the circle opens, or null for a feature that gives no form: the first creature that
 * the feature gives, one whose level is reached before the others. A feature that gives only the limit has no creature.
 * `uses` is what that creature costs, or 1, for a feature whose own cost is not a fixed number.
 */
export function formsOfFeature({ features, otherForms }: Circle, feature: string, level: number): { creature?: string; uses: number } | null {
  const rows = otherForms.filter((row) => isNamed(row.feature, feature));
  const first: CircleForm | undefined = rows.find(({ from }) => from <= level) ?? rows[0];
  if (first) return { creature: first.key, uses: first.uses };
  return features.some((name) => isNamed(name, feature)) ? { uses: 1 } : null;
}
