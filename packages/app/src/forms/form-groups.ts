// The list of the popup of the forms (docs/design/wild-shape.md "The list of forms", "Choose forms" and "Seen forms"):
// its groups by challenge rating, after the search and the movement buttons.
import type { MonsterRecord2014 } from "../engine/engine-2014.ts";
import type { Creature } from "../engine/monsters.ts";
import { byName } from "../engine/sheet-text.ts";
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
}

export const NO_QUERY: FormQuery = { text: "", movements: [] };

/** True for a search or a pressed movement button. Then each group is open. */
export const isSearching = ({ text, movements }: FormQuery) => text.trim() !== "" || movements.length > 0;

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
  /** The check mode: each creature that the source gives, and not only the seen ones. */
  checking: boolean;
}

/**
 * The groups of the list: a heading for each challenge rating, the forms of a higher level in one group that closes, and
 * the creatures with no challenge rating with, after them, the seen creatures that the content does not have. A form that
 * no level allows is in no group. How a creature that is not in the content moves is not known, so a movement button takes
 * it out.
 */
export function formGroups({ source, creatures, seen, checking }: FormListContent, { text, movements }: FormQuery): FormGroup[] {
  const find = text.trim().toLocaleLowerCase();
  const isFound = (name: string) => name.toLocaleLowerCase().includes(find);
  const seenKeys = new Set(seen.map(({ key }) => key));
  const shown = creatures.filter(
    ({ record }) => source.gives(record) && (checking || seenKeys.has(record.key)) && isFound(record.name) && movements.every((word) => MOVEMENT[word](record)),
  );
  const allowed = shown.filter(({ record }) => source.unmet(record).length === 0);
  const later = shown.filter(({ record }) => source.unmet(record).length > 0 && source.allowedLater(record));
  const inContent = new Set(creatures.map(({ record }) => record.key));
  const missing = movements.length > 0 ? [] : seen.filter(({ key, name }) => !inContent.has(key) && isFound(name));

  const parts = byChallenge(allowed);
  const unrated = [...(parts.find(({ id }) => id === UNRATED)?.rows ?? []), ...byName(missing.map(({ key, name }) => ({ key, name })))];
  return [
    ...parts.filter(({ id }) => id !== UNRATED).map(({ id, heading, rows }) => ({ id, heading, closes: false, parts: [{ id, rows }] })),
    ...(later.length > 0
      ? [{ id: "later", heading: { text: `Forms available at higher levels (${later.length})` }, closes: true, parts: byChallenge(later) }]
      : []),
    ...(unrated.length > 0 ? [{ id: UNRATED, heading: NO_CHALLENGE, closes: false, parts: [{ id: UNRATED, rows: unrated }] }] : []),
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
 * How the popup opens: in check mode when no row shows outside it, and at the current form of the character when the list
 * has it, or else at the first row that shows.
 */
export function startOfList(content: Omit<FormListContent, "checking">, current: string | undefined): FormListStart {
  const seenGroups = formGroups({ ...content, checking: false }, NO_QUERY);
  const checking = seenGroups.length === 0;
  const groups = checking ? formGroups({ ...content, checking }, NO_QUERY) : seenGroups;
  const home = groups.find((group) => rowsIn(group).some(({ key }) => key === current));
  if (!home) return { checking, selected: firstOpenRow(groups), opened: [] };
  return { checking, selected: rowsIn(home).find(({ key }) => key === current), opened: home.closes ? [home.id] : [] };
}
