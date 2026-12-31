// PROTOTYPE (ORC-639), throwaway: what each way to take a form allows, and the groups of its list.
import { ALL, CIRCLE_FORMS, crText, flies, MOVES, type Monster, monsterOf, nth, SRD, swims } from "./monsters.ts";

export type DoorId = "wild-shape" | "shapechange" | "polymorph" | "true-polymorph" | "animal-shapes" | "cloak";

/** A way to take a form. */
export interface Door {
  id: DoorId;
  title: string;
  /** The line under the title. */
  line: string;
  /** The boxes of the header. The Uses box of Wild Shape comes from the sheet. */
  boxes: [label: string, value: string][];
  /** The list is the seen list of the character. */
  seen: boolean;
  /** The creatures that the way can give at all, also past the limits. */
  pool: Monster[];
  /** Why a form is past a limit: one sentence for each limit. It never stops the pick. */
  limits: (m: Monster) => string[];
  /** A higher level allows the form. */
  later: (m: Monster) => boolean;
  /** The player picks which items the form wears. */
  items: boolean;
  /** The menu "Creature type". */
  types: boolean;
}

const isBeast = (m: Monster) => m.type === "beast";
const crLimit = (m: Monster, max: number) =>
  m.challenge !== undefined && m.challenge > max ? [`You do not meet the requirements for CR ${crText(m.challenge)}. Your highest is CR ${crText(max)}.`] : [];

export function wildShape(level: number): Door {
  const max = level >= 8 ? 1 : level >= 4 ? 0.5 : 0.25;
  const noFly = level < 8;
  const noSwim = level < 4;
  const line = `Druid ${level}${noSwim ? " · No flying or swimming speed" : noFly ? " · No flying speed" : ""}`;
  return {
    id: "wild-shape",
    title: "Wild Shape",
    line,
    boxes: [
      ["Max CR", crText(max)],
      ["Duration", `${Math.floor(level / 2)} hours`],
    ],
    seen: true,
    pool: ALL.filter(isBeast),
    limits: (m) => [
      ...crLimit(m, max),
      ...(noFly && flies(m) ? ["You do not meet the requirements for flying speed. Allowed from druid level 8."] : []),
      ...(noSwim && swims(m) ? ["You do not meet the requirements for swimming speed. Allowed from druid level 4."] : []),
    ],
    later: (m) => m.challenge === undefined || m.challenge <= 1,
    items: true,
    types: false,
  };
}

const SIZES = ["tiny", "small", "medium", "large", "huge", "gargantuan"];
const tooLarge = (m: Monster) => SIZES.indexOf(m.size ?? "") > 3;

export function spellDoor(id: Exclude<DoorId, "wild-shape">, level: number): Door {
  const byLevel = { limits: (m: Monster) => crLimit(m, level), later: (m: Monster) => (m.challenge ?? 0) <= 20 };
  const cr: [string, string] = ["Max CR", String(level)];
  const spell = (n: number, title: string) => ({ title, line: `${nth(n)}-level spell` });
  switch (id) {
    case "shapechange":
      return {
        id,
        ...spell(9, "Shapechange"),
        boxes: [cr, ["Duration", "1 hour"]],
        seen: true,
        pool: ALL.filter((m) => m.type !== "construct" && m.type !== "undead"),
        ...byLevel,
        items: true,
        types: true,
      };
    case "polymorph":
      return {
        id,
        ...spell(4, "Polymorph"),
        boxes: [cr, ["Duration", "1 hour"]],
        seen: false,
        pool: ALL.filter(isBeast),
        ...byLevel,
        items: false,
        types: false,
      };
    case "true-polymorph":
      return { id, ...spell(9, "True Polymorph"), boxes: [cr, ["Duration", "1 hour"]], seen: false, pool: ALL, ...byLevel, items: false, types: true };
    case "animal-shapes":
      return {
        id,
        ...spell(8, "Animal Shapes"),
        boxes: [
          ["Max CR", "4"],
          ["Max size", "Large"],
          ["Duration", "24 hours"],
        ],
        seen: false,
        pool: ALL.filter(isBeast),
        limits: (m) => [
          ...crLimit(m, 4),
          ...(tooLarge(m)
            ? [`You do not meet the requirements for ${m.size === "huge" ? "Huge" : "Gargantuan"}. The largest size you have access to is Large.`]
            : []),
        ],
        later: () => false,
        items: false,
        types: false,
      };
    case "cloak":
      return {
        id,
        title: "Cloak of the Bat",
        line: "Polymorph, once a day",
        boxes: [["Duration", "1 hour"]],
        seen: false,
        pool: SRD.filter((m) => m.key === "bat"),
        limits: () => [],
        later: () => false,
        items: false,
        types: false,
      };
  }
}

/** The invented circle of the prototype. */
export const CIRCLE_NAME = "Circle of the Weathervane";

/** A group of the list. A group with `subs` has a small heading for each challenge rating. */
export interface FormGroup {
  id: string;
  heading: string;
  /** The name for a screen reader, when the heading is not words. */
  name?: string;
  forms: Monster[];
  /** The group has a chevron, and starts closed. */
  closes: boolean;
  subs?: boolean;
}

const byName = (a: Monster, b: Monster) => a.name.localeCompare(b.name);
/** The challenge ratings from high to low, and no challenge rating last. */
export function byCr(forms: Monster[]): [cr: number | undefined, forms: Monster[]][] {
  const crs = [...new Set(forms.map((m) => m.challenge))].sort((a, b) => (b ?? -1) - (a ?? -1));
  return crs.map((cr) => [cr, forms.filter((m) => m.challenge === cr).sort(byName)]);
}

export interface ListQuery {
  text: string;
  moves: string[];
  type: string | null;
}

/** The groups of the list of a way, after the search. `shown` is null for all the creatures of the way. */
export function formGroups(door: Door, shown: string[] | null, circle: boolean, { text, moves, type }: ListQuery): FormGroup[] {
  const find = text.trim().toLowerCase();
  const match = (m: Monster) =>
    (find === "" || m.name.toLowerCase().includes(find)) &&
    MOVES.every(([word, test]) => !moves.includes(word) || test(m)) &&
    (type === null || m.type === type);
  const forms = door.pool.filter((m) => match(m) && (shown === null || shown.includes(m.key)));
  const fits = forms.filter((m) => door.limits(m).length === 0);
  const past = forms.filter((m) => door.limits(m).length > 0);
  const large = door.id === "animal-shapes" ? past.filter((m) => tooLarge(m) && (m.challenge ?? 0) <= 4) : [];
  // Ethan removed the heading for the beasts that are only too large, so the list of Animal Shapes leaves them out.
  const later = past.filter((m) => !large.includes(m) && door.later(m));
  const never = past.filter((m) => !large.includes(m) && !door.later(m));
  // A spell that allows any creature has a long list, so its groups start closed, with their counts.
  const closes = !door.seen && door.pool.length > 1;
  const own = byCr(fits).map(
    ([cr, group]): FormGroup => ({
      id: `cr-${crText(cr)}`,
      heading: `${cr === undefined ? "--" : `CR ${crText(cr)}`}${closes ? ` (${group.length})` : ""}`,
      name: cr === undefined ? "No challenge rating" : undefined,
      forms: group,
      closes,
    }),
  );
  const more = (id: string, heading: string, group: Monster[]): FormGroup[] =>
    group.length === 0 ? [] : [{ id, heading: `${heading} (${group.length})`, forms: byCr(group).flatMap(([, g]) => g), closes: true, subs: true }];
  const given = circle && door.id === "wild-shape" ? CIRCLE_FORMS.filter(match) : [];
  return [
    ...(given.length > 0 ? [{ id: "circle", heading: CIRCLE_NAME, forms: given, closes: false }] : []),
    ...own,
    ...more("later", "Forms available at higher levels", later),
    ...more("never", "Forms past your CR limit", never),
  ];
}

export const isCircleForm = (key: string) => CIRCLE_FORMS.some((m) => m.key === key);
export { monsterOf };
