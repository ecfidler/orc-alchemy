// The list of the popup of the forms (docs/design/wild-shape.md "The list of forms", "Choose forms" and "Seen forms"):
// its groups by challenge rating, after the search, the menu of the creature types and the movement buttons.
import type { MonsterRecord2014 } from "../engine/engine-2014.ts";
import type { Creature } from "../engine/monsters.ts";
import { byName, capitalized } from "../engine/sheet-text.ts";
import { challengeLabel, isGiven } from "../engine/stat-block.ts";
import type { SeenForm } from "./seen-forms.ts";
import { climbs, type FormSource, flies, swims } from "./source.ts";

/** The ways to move: the words of the buttons and of the tags of a row. */
const MOVEMENT = { Climbs: climbs, Flies: flies, Swims: swims };
export type Movement = keyof typeof MOVEMENT;
export const MOVEMENTS = Object.keys(MOVEMENT) as Movement[];

/** The tags of a creature. */
export const movementsOf = (creature: MonsterRecord2014) => MOVEMENTS.filter((word) => MOVEMENT[word](creature));

/** A row of the list. With no `creature`, it is a seen creature that the content does not have. */
export interface FormRow extends SeenForm {
  creature?: Creature;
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
  const labels = [...types].flatMap((type): [string, string][] => (type === null ? [] : [[type, capitalized(type.replaceAll("-", " "))]]));
  return [[null, "All types"], ...labels.sort(([, a], [, b]) => a.localeCompare(b))];
}

/** The id of the forms with no challenge rating. The challenge rating of a creature that is not in the content is not known. */
const UNRATED = "none";
const NO_CHALLENGE: FormHeading = { text: "--", name: "No challenge rating" };

const rowsOf = (creatures: readonly Creature[]): FormRow[] =>
  byName(creatures.map((creature) => ({ key: creature.record.key, name: creature.record.name, creature })));

/** The creatures by challenge rating, the highest first, and those with none last. */
function byChallenge(creatures: readonly Creature[]): Required<FormPart>[] {
  const ratingOf = ({ record }: Creature) => (isGiven(record, "challenge") ? record.challenge : -1);
  const ratings = [...new Set(creatures.map(ratingOf))].sort((a, b) => b - a);
  return ratings.map((rating) => ({
    id: rating < 0 ? UNRATED : `cr-${rating}`,
    heading: rating < 0 ? NO_CHALLENGE : { text: `CR ${challengeLabel(rating)}` },
    rows: rowsOf(creatures.filter((creature) => ratingOf(creature) === rating)),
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
 * The groups of the list: a heading for each challenge rating, the forms of a higher level in one group that closes, and
 * the creatures with no challenge rating with, after them, the seen creatures that the content does not have. A form that
 * no level allows is in no group. How a creature that is not in the content moves is not known, and its type is not, so a
 * movement button and a type take it out. For a source of many types, each group closes.
 */
export function formGroups({ source, creatures, seen, checking }: FormListContent, { text, movements, type }: FormQuery): FormGroup[] {
  const find = text.trim().toLocaleLowerCase();
  const isFound = (name: string) => name.toLocaleLowerCase().includes(find);
  const seenKeys = new Set(seen.map(({ key }) => key));
  const isListed = ({ record }: Creature) => source.gives(record) && (checking || !source.usesSeen || seenKeys.has(record.key));
  const isMatch = (creature: Creature) =>
    isFound(creature.record.name) && movements.every((word) => MOVEMENT[word](creature.record)) && (type === null || typeOf(creature) === type);
  const shown = creatures.filter((creature) => isListed(creature) && isMatch(creature));
  const allowed = shown.filter(({ record }) => source.unmet(record).length === 0);
  const later = shown.filter(({ record }) => source.unmet(record).length > 0 && source.allowedLater(record));
  const inContent = new Set(creatures.map(({ record }) => record.key));
  const missing = !source.usesSeen || movements.length > 0 || type !== null ? [] : seen.filter(({ key, name }) => !inContent.has(key) && isFound(name));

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
    ...parts.filter(({ id }) => id !== UNRATED).map(group),
    ...(later.length > 0
      ? [{ id: "later", heading: withCount({ text: "Forms available at higher levels" }, later.length), closes: true, parts: byChallenge(later) }]
      : []),
    ...(unrated.length > 0 ? [group({ id: UNRATED, heading: NO_CHALLENGE, rows: unrated })] : []),
  ];
}

/** The rows of a group, in their order. */
export const rowsIn = (group: FormGroup): FormRow[] => group.parts.flatMap(({ rows }) => rows);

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
 * How the popup opens: in check mode when it has a seen list and no row shows outside it, and at the current form of the character when the list
 * has it, or else at the first row that shows.
 */
export function startOfList(content: Omit<FormListContent, "checking">, current: string | undefined): FormListStart {
  const listed = formGroups({ ...content, checking: false }, NO_QUERY);
  const checking = content.source.usesSeen && listed.length === 0;
  const groups = checking ? formGroups({ ...content, checking }, NO_QUERY) : listed;
  const home = groups.find((group) => rowsIn(group).some(({ key }) => key === current));
  if (!home) return { checking, selected: firstOpenRow(groups), opened: [] };
  return { checking, selected: rowsIn(home).find(({ key }) => key === current), opened: home.closes ? [home.id] : [] };
}
