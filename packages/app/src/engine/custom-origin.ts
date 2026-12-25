// Custom Origin (ORC-138, docs/design/homebrew-forms.md "Custom Origin"): the player moves the ability score increases of
// a race, and swaps its languages and its skill, tool and weapon proficiencies for others. The engine has one optional
// selection for each value that the race gives, a slot, and a pick in it is a swap. The dialog works on a draft of the
// character, and these are its reads and its changes.
import type { CharacterBuild } from "./character-2014.ts";
import type { ContentType } from "./engine.ts";
import { type Built2014, type Entity2014, type EvaluateOptions2014, engine2014 } from "./engine-2014.ts";
import { SUBRACE_KEY, withSoleSubrace } from "./race-step.ts";
import type { Ability } from "./sheet.ts";
import { ABILITIES, ABILITY_NAMES } from "./sheet-text.ts";

export const RACE_TYPE: ContentType = "orcpub.dnd.e5/races";

const RACE_PATH = ["race"];

/** True when the character has a swap of Custom Origin. */
export const hasCustomOrigin = ({ originSwaps }: Pick<Built2014, "originSwaps">) => originSwaps.length > 0;

/** The name of a race, as the builder shows it: "Dwarf", or "Dwarf (Custom Origin)" with a swap. */
export const raceTitle = (name: string, built: Pick<Built2014, "originSwaps">) => (hasCustomOrigin(built) ? `${name} (Custom Origin)` : name);

/**
 * The race and the subrace of a character, as the sheet and the lists show them. With a swap, the subrace takes the place
 * of the race: "Hill Dwarf (Custom Origin)".
 */
export function raceNames(race: string | null, subrace: string | null, built: Pick<Built2014, "originSwaps">): { race: string | null; subrace: string | null } {
  if (race === null || !hasCustomOrigin(built)) return { race, subrace };
  return { race: raceTitle(subrace ?? race, built), subrace: null };
}

/** The kinds of what a race gives that Custom Origin changes. A weapon can become another weapon or a tool; each other kind stays of its kind. */
export type OriginKind = "ability" | "language" | "skill" | "tool" | "weapon";

/** A value that a slot can take. */
export interface OriginChoice {
  /** The key of the option of the slot, or the key of the value that the race gives. */
  key: string;
  name: string;
  /** The kind of the value: a weapon slot also takes a tool. */
  kind: OriginKind;
  /** The key of the value itself. */
  value: string;
}

/** One value that the race gives, and what the character gets in its place. */
export interface OriginSlot {
  /** The path of the selection of the slot. */
  path: string[];
  kind: OriginKind;
  /** The bonus of an ability slot, such as 2. */
  amount?: number;
  /** What the race gives. */
  race: OriginChoice;
  /** What the character gets: `race`, or the pick of the player. */
  now: OriginChoice;
  /**
   * What the slot can take, with `now`. A value that the character has already is not in it. The value of the race is in
   * it, unless another slot holds that value.
   */
  options: OriginChoice[];
}

/** The key of a slot, custom-origin-{kind}-{value}. A second increase of one ability has its number at the end. */
const SLOT_KEY = /^custom-origin-(ability|language|skill|tool|weapon)-(.+)$/;
/** The key of a tool among the options of a weapon slot. */
const TOOL_PREFIX = "tool:";

const isRaceIncrease = ({ grant, amount }: Built2014["abilityIncreases"][number]) =>
  (grant?.recordType === "races" || grant?.recordType === "subraces") && amount > 0;

/** The slots of the race of the character: those of the race first, then those of its subrace and of the picks under it. */
export function originSlots({ selections, built }: Pick<CharacterBuild, "selections" | "built">): OriginSlot[] {
  const byDepth = [...selections].sort((a, b) => a.actualPath.length - b.actualPath.length);
  return byDepth.flatMap(({ key, name, actualPath, selected, options }): OriginSlot[] => {
    const match = SLOT_KEY.exec(key);
    if (match === null) return [];
    const kind = match[1] as OriginKind;
    const isAbility = kind === "ability";
    const value = isAbility ? match[2].slice(0, 3) : match[2];
    const race: OriginChoice = { key: value, name: isAbility ? ABILITY_NAMES[value as Ability] : name, kind, value };
    const id = actualPath.join("/");
    const choices = options.map((option) => {
      const isTool = kind === "weapon" && option.key.startsWith(TOOL_PREFIX);
      const choice: OriginChoice = {
        key: option.key,
        name: option.name,
        kind: isTool ? "tool" : kind,
        value: isTool ? option.key.slice(TOOL_PREFIX.length) : option.key,
      };
      return { choice, isPicked: selected.includes(option.key), offered: option.available };
    });
    const now = choices.find(({ isPicked }) => isPicked)?.choice ?? race;
    const isTaken = built.originSwaps.some((swap) => swap.slot !== id && swap.toKind === kind && swap.to === value);
    return [
      {
        path: actualPath,
        kind,
        ...(isAbility && { amount: Number(/\+(\d+)$/.exec(name)?.[1] ?? 0) }),
        race,
        now,
        options: [...(isTaken ? [] : [race]), ...choices.flatMap(({ choice, isPicked, offered }) => (isPicked || offered ? [choice] : []))],
      },
    ];
  });
}

/** True when the race gives an increase to each of the six abilities, as the Human does: then no increase can move. */
export const raisesEachAbility = ({ abilityIncreases }: Pick<Built2014, "abilityIncreases">) =>
  ABILITIES.every((ability) => abilityIncreases.some((increase) => increase.ability === ability && isRaceIncrease(increase)));

/** The character with the choice in the slot. The value of the race takes the swap away. */
export function withSlotChoice(entity: Entity2014, { path, race, now }: OriginSlot, key: string, options: EvaluateOptions2014): Entity2014 {
  const { select, deselect } = engine2014();
  if (key === now.key) return entity;
  return key === race.key ? deselect(entity, path, now.key, options) : select(entity, path, key, options);
}

/** The key of the race of the character, or null. */
export const raceOf = (entity: Entity2014): string | null => engine2014().optionsAt(entity, RACE_PATH)[0]?.key ?? null;

/** The key of the subrace of the character, or null. */
export function subraceOf(entity: Entity2014): string | null {
  const race = raceOf(entity);
  return race === null ? null : (engine2014().optionsAt(entity, [...RACE_PATH, race, SUBRACE_KEY])[0]?.key ?? null);
}

/** The character with the race, and with the one subrace of a race that has one. A character of the race stays as it is. */
export const withRace = (entity: Entity2014, race: string, options: EvaluateOptions2014): Entity2014 =>
  raceOf(entity) === race ? entity : withSoleSubrace(engine2014().select(entity, RACE_PATH, race, options), RACE_PATH, race, options);

/** The character with the subrace of its race, or with none for null. */
export function withSubrace(entity: Entity2014, subrace: string | null, options: EvaluateOptions2014): Entity2014 {
  const race = raceOf(entity);
  const now = subraceOf(entity);
  if (race === null || now === subrace) return entity;
  const path = [...RACE_PATH, race, SUBRACE_KEY];
  const { select, clearChoice } = engine2014();
  return subrace !== null ? select(entity, path, subrace, options) : clearChoice(entity, path, now as string, options);
}

/**
 * The paths of the picks that the character has and `after` does not, such as ["race", "human", "variant",
 * "variant-human"]. The race itself and the swaps are not in it, because the dialog shows them. A pick under a listed
 * pick is not listed.
 */
export function lostPicks(before: Entity2014, after: Entity2014): string[][] {
  const { flattenOptions } = engine2014();
  const left = new Set(flattenOptions(after).map(({ path }) => path.join("/")));
  const lost = flattenOptions(before)
    .map(({ path }) => [...path])
    .filter((path) => !left.has(path.join("/")) && !(path.length === 2 && path[0] === "race") && !path.some((key) => SLOT_KEY.test(key)));
  return lost.filter((path) => !lost.some((other) => other.length < path.length && other.every((key, i) => path[i] === key)));
}
