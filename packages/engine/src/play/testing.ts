// What the tests of the play-state rules share: built characters of both
// editions, and characters with only some fields.

import type { MonsterRecord2014 } from "../format/srd51-monster-schema.ts";
import type { Entity2014 } from "../rules2014/built.ts";
import { getSrd51Monsters } from "../rules2014/built-in.ts";
import { evaluate2014 } from "../rules2014/evaluate.ts";
import { addClass2014, autofill2014, select2014, setClassLevel2014 } from "../rules2014/lifecycle.ts";
import { setAbilityScores } from "../rules2014/template.ts";
import type { Built2024 } from "../rules2024/built.ts";
import { autofill as autofill2024, type Entity2024, evaluate as evaluate2024, select as select2024 } from "../rules2024/evaluate.ts";
import { addClass as addClass2024, setClassLevel as setClassLevel2024 } from "../rules2024/lifecycle.ts";
import type { PlayedCharacter } from "./character.ts";
import { initialPlayState, type PlayState } from "./state.ts";

type Played2014 = Extract<PlayedCharacter, { rules: "2014" }>;
type Played2024 = Extract<PlayedCharacter, { rules: "2024" }>;

const EMPTY_2014 = evaluate2014({ selections: [] }).built;
const EMPTY_2024 = evaluate2024({ selections: [] }, { rules: "2024" }).built;

/** A 2014 character with these fields, and the fields of a character with no choices. */
export const played2014 = (fields: Partial<Played2014["built"]> = {}): Played2014 => ({ rules: "2014", built: { ...EMPTY_2014, ...fields } });
/** A 2024 character with these fields, and the fields of a character with no choices. */
export const played2024 = (fields: Partial<Built2024> = {}): Played2024 => ({ rules: "2024", built: { ...EMPTY_2024, ...fields } });

/** The record of an SRD 5.1 creature, with some changes. */
export function creature(key: string, changes: Partial<MonsterRecord2014> = {}): MonsterRecord2014 {
  const found = getSrd51Monsters().monsters?.find((monster) => monster.key === key);
  if (!found) throw new Error(`No creature ${key}`);
  return { ...found, ...changes };
}

/** The build of a 2014 entity. */
export const playedEntity = (entity: Entity2014): Played2014 => ({ rules: "2014", built: evaluate2014(entity).built });

/** Scores that pass the ability prerequisites of each class. */
const SCORES = { str: 14, dex: 14, con: 14, int: 16, wis: 16, cha: 16 };

/** A 2014 character with these class levels and picks, and seeded picks for the rest. */
export function classCharacter2014(levels: Readonly<Record<string, number>>, picks: readonly (readonly [path: string, key: string])[] = []): Entity2014 {
  const picked = picks.reduce<Entity2014>((entity, [path, key]) => select2014(entity, path.split("/"), key), setAbilityScores({ selections: [] }, SCORES));
  const leveled = Object.entries(levels).reduce((entity, [key, level]) => setClassLevel2014(addClass2014(entity, key), key, level), picked);
  return autofill2014(leveled, { seed: 3 });
}

/** The play state of a rested character with some changes. */
export const playOf = ({ built }: PlayedCharacter, changes: Partial<PlayState> = {}): PlayState => ({ ...initialPlayState(built), ...changes });

/** A 2024 character of one class, with seeded picks. */
export function classCharacter2024(classKey: string, level: number, picks: readonly (readonly [path: string, key: string])[] = []): Entity2024 {
  const options = { rules: "2024" } as const;
  const leveled = setClassLevel2024(addClass2024({ selections: [] }, classKey, options), classKey, level, options);
  const picked = picks.reduce((entity, [path, key]) => select2024(entity, path.split("/"), key, options), leveled);
  return autofill2024(picked, { ...options, seed: 3 });
}

/** The build of a 2024 entity. */
export const playedEntity2024 = (entity: Entity2024): Played2024 => ({ rules: "2024", built: evaluate2024(entity, { rules: "2024" }).built });
