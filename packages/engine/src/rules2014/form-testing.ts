// What the tests of a character in a form share: a form, a character with a few parts, and its build.

import { CURRENT_VERSION, FORMAT } from "../format/schema.ts";
import type { MonsterRecord2014 } from "../format/srd51-monster-schema.ts";
import { type Pack2014, RECORD_TYPES_2014 } from "../format/srd51-schema.ts";
import type { PlayForm } from "../play/state.ts";
import { creature } from "../play/testing.ts";
import {
  type AbilityScores2014,
  addClass2014,
  type Entity2014,
  type EntityValues2014,
  type EvaluateOptions2014,
  evaluate2014,
  select2014,
  setAbilityScores,
  setClassLevel2014,
} from "./index.ts";

export const formOf = (of: string | MonsterRecord2014, changes: Partial<PlayForm> = {}): PlayForm => ({
  source: "wild-shape",
  creature: typeof of === "string" ? creature(of) : of,
  currentHp: null,
  hitDiceSpent: 0,
  unmerged: [],
  spent: {},
  ...changes,
});

interface Parts {
  scores?: Partial<AbilityScores2014>;
  race?: string;
  /** The stored items by identity, with their equipped flag. */
  items?: Readonly<Record<string, boolean>>;
  values?: Partial<EntityValues2014>;
}

/** A character with these class levels, each score 10 but `scores`, and these items. */
export function character(levels: Readonly<Record<string, number>>, { scores = {}, race, items = {}, values }: Parts = {}): Entity2014 {
  let entity = setAbilityScores({ selections: [] }, { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10, ...scores });
  for (const [key, level] of Object.entries(levels)) entity = setClassLevel2014(addClass2014(entity, key), key, level);
  if (race) entity = select2014(entity, ["race"], race);
  // The starting equipment of the class goes, so the character has only the items of the test.
  const lists = new Map<string, { key: string; value: { quantity: number; equipped: boolean } }[]>();
  for (const [identity, equipped] of Object.entries(items)) {
    const [list, key] = identity.split("/") as [string, string];
    lists.set(list, [...(lists.get(list) ?? []), { key, value: { quantity: 1, equipped } }]);
  }
  const others = entity.selections.filter(({ key }) => !["armor", "weapons", "equipment", "magic-weapons", "other-magic-items", "magic-armor"].includes(key));
  return {
    selections: [...others, ...[...lists].map(([key, options]) => ({ key, options }))],
    values: { ...entity.values, ...values },
  };
}

/** Options with the records of a homebrew pack. */
export function optionsWith(records: Partial<Pack2014>): EvaluateOptions2014 {
  const none = Object.fromEntries(RECORD_TYPES_2014.map((type) => [type, []]));
  const pack = { format: FORMAT, version: CURRENT_VERSION, rules: "2014", pack: { id: "custom", name: "Custom", version: "1.0.0" } };
  return { characterCustom: { ...pack, ...none, exhaustionLevels: [], deathSaveRules: [], ...records } as unknown as Pack2014 };
}

/** The build of a character, in a form when the test gives one. */
export const built = (entity: Entity2014, form?: PlayForm, options?: EvaluateOptions2014) => evaluate2014(entity, options, form).built;
