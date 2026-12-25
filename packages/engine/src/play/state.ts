// The play state of a character: what changes at the table, apart from its
// choices. It is plain JSON. The coins, the prepared spells, the item facts,
// the size, the variant encumbrance and the worn pair are in the values of the
// entity. The rules that change it are in the other files of this folder.
// Spec: docs/design/2014-engine.md ("Play-state schema").

/** The two counts of the death saves, each from 0 to 3. */
export interface DeathSaves {
  readonly successes: number;
  readonly failures: number;
}

/** The spent spell slots. The Pact Magic slots have a count of their own. */
export interface SlotsSpent {
  /** By spell level. A level with none spent has no entry. */
  regular: Readonly<Record<string, number>>;
  pact: number;
}

/** The play state of a character. */
export interface PlayState {
  currentHp: number;
  tempHp: number;
  deathSaves: DeathSaves;
  /** By die, as `hitPointDice` of the built character names it: "d10". A die with none spent has no entry. */
  hitDiceSpent: Readonly<Record<string, number>>;
  /** By the id of a feature, a resource, an item or a spell with its own uses (counts.ts). An id with none spent has no entry. */
  spent: Readonly<Record<string, number>>;
  slotsSpent: SlotsSpent;
  /** The key of the spell that the character concentrates on. */
  concentration: string | null;
  /** The keys of the conditions, in the order of CONDITION_KEYS. */
  conditions: readonly ConditionKey[];
  /** From 0 to 6. */
  exhaustion: number;
  inspiration: boolean;
}

/** The play state as a record keeps it. Null for the current hit points is full: they follow the maximum when it changes. */
export interface StoredPlay extends Omit<PlayState, "currentHp"> {
  currentHp: number | null;
}

/** The death saves of a character that has made none. */
export const NO_DEATH_SAVES: DeathSaves = { successes: 0, failures: 0 };
/** The highest count of successful and of failed death saves. */
export const MAX_DEATH_SAVES = 3;
/** The highest exhaustion level: death. */
export const MAX_EXHAUSTION = 6;

/** The conditions that a character can have, in their order on the sheet. */
export const CONDITION_KEYS = [
  "blinded",
  "charmed",
  "deafened",
  "frightened",
  "grappled",
  "incapacitated",
  "invisible",
  "paralyzed",
  "petrified",
  "poisoned",
  "prone",
  "restrained",
  "stunned",
  "unconscious",
] as const;
export type ConditionKey = (typeof CONDITION_KEYS)[number];

/** The play state of a rested character: full hit points, and nothing spent. */
export function initialPlayState(built: { readonly maxHitPoints: number }): PlayState {
  return {
    currentHp: built.maxHitPoints,
    tempHp: 0,
    deathSaves: NO_DEATH_SAVES,
    hitDiceSpent: {},
    spent: {},
    slotsSpent: { regular: {}, pact: 0 },
    concentration: null,
    conditions: [],
    exhaustion: 0,
    inspiration: false,
  };
}

/** What the record of a new character keeps: full hit points, and nothing spent. */
export const NEW_PLAY: StoredPlay = { ...initialPlayState({ maxHitPoints: 0 }), currentHp: null };
