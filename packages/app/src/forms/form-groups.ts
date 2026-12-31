// The list of the popup of the forms (docs/design/wild-shape.md "The list of forms", "Choose forms" and "Seen forms"):
// its groups by challenge rating, after the search, the menu of the creature types and the movement buttons.
import type { MonsterRecord2014 } from "../engine/engine-2014.ts";
import type { Creature } from "../engine/monsters.ts";
import { byName, capitalized } from "../engine/sheet-text.ts";
import { challengeLabel, creatureTypeWords, isGiven } from "../engine/stat-block.ts";
import type { SeenForm } from "./seen-forms.ts";
import { climbs, type FormSource, flies, swims } from "./source.ts";

/** The ways to move: the words of the buttons and of the tags of a row. */
export const MOVEMENT = { Climbs: climbs, Flies: flies, Swims: swims };
export type Movement = keyof typeof MOVEMENT;
export const MOVEMENTS = Object.keys(MOVEMENT) as Movement[];

/** The tags of a creature. */
export const movementsOf = (creature: MonsterRecord2014) => MOVEMENTS.filter((word) => MOVEMENT[word](creature));

/** A row of the list. With no `creature`, it is a seen creature or a form of a circle that the content does not have. */
export interface FormRow extends SeenForm {
  creature?: Creature;
  /** True for a form of a druid circle, which has no checkbox "Seen". */
  ofCircle?: boolean;
}

export interface FormHeading {
  /** The words, with the count of the forms in a group that closes: "CR 5 (12)". */
  text: string;
  /** The name for a screen reader, when the text is not words. */
  name?: string;
}

/** The rows of a group that have one heading. A group with one part has no second heading. */
export interface FormPart {
  id: string;
  heading?: FormHeading;
  rows: FormRow[];
}

export interface FormGroup {
  id: string;
  heading: FormHeading;
  /** The group has a chevron, and starts closed. */
  closes: boolean;
  parts: FormPart[];
}

export interface FormQuery {
  text: string;
  movements: readonly Movement[];
  /** The key of a creature type, or null for all types. */
  type: string | null;
}

export const NO_QUERY: FormQuery = { text: "", movements: [], type: null };

/** True for a search, a pressed movement button or a creature type. Then each group is open. */
export const isSearching = ({ text, movements, type }: FormQuery) => text.trim() !== "" || movements.length > 0 || type !== null;

/** The type of a creature, or null for one whose pack gives none. */
const typeOf = ({ record }: Creature) => (isGiven(record, "type") ? record.type : null);

/** The options of the menu "Creature type": "All types", then the types of the creatures that the source gives, A to Z. */
export function typeOptions(source: FormSource, creatures: readonly Creature[]): [type: string | null, label: string][] {
  const types = new Set(creatures.filter(({ record }) => source.gives(record)).map(typeOf));
  const labels = [...types].flatMap((type): [string, string][] => (type === null ? [] : [[type, capitalized(creatureTypeWords(type))]]));
  return [[null, "All types"], ...labels.sort(([, a], [, b]) => a.localeCompare(b))];
}

/** The id of the forms with no challenge rating. The challenge rating of a creature that is not in the content is not known. */
const UNRATED = "none";
const NO_CHALLENGE: FormHeading = { text: "--", name: "No challenge rating" };

const rowOf = (creature: Creature): FormRow => ({ key: creature.record.key, name: creature.record.name, creature });

/** The creatures by challenge rating, the highest first, and those with none last. */
function byChallenge(creatures: readonly Creature[], toRow = rowOf): Required<FormPart>[] {
  const ratingOf = ({ record }: Creature) => (isGiven(record, "challenge") ? record.challenge : -1);
  const ratings = [...new Set(creatures.map(ratingOf))].sort((a, b) => b - a);
  return ratings.map((rating) => ({
    id: rating < 0 ? UNRATED : `cr-${rating}`,
    heading: rating < 0 ? NO_CHALLENGE : { text: `CR ${challengeLabel(rating)}` },
    rows: byName(creatures.filter((creature) => ratingOf(creature) === rating).map(toRow)),
  }));
}

/** What the list shows. */
export interface FormListContent {
  source: FormSource;
  /** Each creature of the content. */
  creatures: readonly Creature[];
  seen: readonly SeenForm[];
  /** The check mode: each creature that the source gives, and not only the seen ones. A source with no seen list always gives each one. */
  checking: boolean;
}

/** The heading of a group that closes, with the count of its forms. */
const withCount = ({ text, name }: FormHeading, count: number): FormHeading => ({
  text: `${text} (${count})`,
  ...(name !== undefined && { name: `${name} (${count})` }),
});

/**
 * The groups of the list: the other forms of a druid circle under its name, a heading for each challenge rating, the forms
 * of a higher level in one group that closes, and
 * the creatures with no challenge rating with, after them, the seen creatures that the content does not have. A form that
 * no level allows is in no group. How a creature that is not in the content moves is not known, and its type is not, so a
 * movement button and a type take it out. For a source of many types, each group closes.
 */
export function formGroups({ source, creatures, seen, checking }: FormListContent, { text, movements, type }: FormQuery): FormGroup[] {
  const find = text.trim().toLocaleLowerCase();
  const isFound = (name: string) => name.toLocaleLowerCase().includes(find);
  const seenKeys = new Set(seen.map(({ key }) => key));
  const statusOf = ({ record }: Creature) => source.circle?.statusOf(record.key, record) ?? null;
  const isListed = (creature: Creature) =>
    source.gives(creature.record) && (checking || !source.usesSeen || seenKeys.has(creature.record.key) || statusOf(creature) !== null);
  const isMatch = (creature: Creature) =>
    isFound(creature.record.name) && movements.every((word) => MOVEMENT[word](creature.record)) && (type === null || typeOf(creature) === type);
  const shown = creatures.filter((creature) => isListed(creature) && isMatch(creature));
  const ofCircle = shown.filter((creature) => statusOf(creature) === "now");
  const allowed = shown.filter((creature) => source.unmet(creature.record).length === 0 && !ofCircle.includes(creature));
  const later = shown.filter(({ record }) => source.unmet(record).length > 0 && source.allowedLater(record));
  const inContent = new Set(creatures.map(({ record }) => record.key));
  const isMissing = ({ key, name }: SeenForm) => movements.length === 0 && type === null && !inContent.has(key) && isFound(name);
  const isMissingOfCircle = ({ key }: SeenForm) => source.circle?.statusOf(key, undefined) === "now";
  const missing = source.usesSeen ? seen.filter((form) => isMissing(form) && !isMissingOfCircle(form)) : [];
  const circleRows: FormRow[] = byName([
    ...ofCircle.map(rowOf),
    ...(source.circle?.forms ?? []).filter((form) => isMissing(form) && isMissingOfCircle(form)).map(({ key, name }) => ({ key, name })),
  ]).map((row) => ({ ...row, ofCircle: true }));
  const laterRow = (creature: Creature): FormRow => ({ ...rowOf(creature), ...(statusOf(creature) !== null && { ofCircle: true }) });

  const parts = byChallenge(allowed);
  const unrated = [...(parts.find(({ id }) => id === UNRATED)?.rows ?? []), ...byName(missing.map(({ key, name }) => ({ key, name })))];
  const closes = source.manyTypes;
  const group = ({ id, heading, rows }: Required<FormPart>): FormGroup => ({
    id,
    heading: closes ? withCount(heading, rows.length) : heading,
    closes,
    parts: [{ id, rows }],
  });
  return [
    ...(source.circle && circleRows.length > 0
      ? [{ id: "circle", heading: { text: source.circle.name }, closes: false, parts: [{ id: "circle", rows: circleRows }] }]
      : []),
    ...parts.filter(({ id }) => id !== UNRATED).map(group),
    ...(later.length > 0
      ? [{ id: "later", heading: withCount({ text: "Forms available at higher levels" }, later.length), closes: true, parts: byChallenge(later, laterRow) }]
      : []),
    ...(unrated.length > 0 ? [group({ id: UNRATED, heading: NO_CHALLENGE, rows: unrated })] : []),
  ];
}

/** The rows of a group, in their order. */
export const rowsIn = (group: FormGroup): FormRow[] => group.parts.flatMap(({ rows }) => rows);

/** True when no row of the list is a seen form. A form of a circle can be one too. */
export const hasNoSeen = (groups: readonly FormGroup[], seen: readonly SeenForm[]) =>
  !groups.flatMap(rowsIn).some((row) => seen.some(({ key }) => key === row.key));

/** The first row of the first group that is open at the start. */
const firstOpenRow = (groups: readonly FormGroup[]): FormRow | undefined => groups.find(({ closes }) => !closes)?.parts[0]?.rows[0];

/** How the popup opens. */
export interface FormListStart {
  checking: boolean;
  /** The row that is selected. */
  selected?: FormRow;
  /** The ids of the groups that close and are open. */
  opened: string[];
}

/**
 * How the popup opens: in check mode when it has a seen list and no seen form shows outside it, and at the first of the
 * wanted creatures that the list has, for example the current form of the character, or else at the first row that shows.
 */
export function startOfList(content: Omit<FormListContent, "checking">, ...wanted: readonly (string | undefined)[]): FormListStart {
  const listed = formGroups({ ...content, checking: false }, NO_QUERY);
  const checking = content.source.usesSeen && hasNoSeen(listed, content.seen);
  const groups = checking ? formGroups({ ...content, checking }, NO_QUERY) : listed;
  const rows = groups.flatMap(rowsIn);
  const current = wanted.find((key) => rows.some((row) => row.key === key));
  const home = groups.find((group) => rowsIn(group).some(({ key }) => key === current));
  if (!home) return { checking, selected: firstOpenRow(groups), opened: [] };
  return { checking, selected: rowsIn(home).find(({ key }) => key === current), opened: home.closes ? [home.id] : [] };
}
