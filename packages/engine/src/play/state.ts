// The play state of a character: what changes at the table, apart from its
// choices. It is plain JSON. The coins, the prepared spells, the item facts,
// the size, the variant encumbrance and the worn pair are in the values of the
// entity. The rules that change it are in the other files of this folder.
// Spec: docs/design/2014-engine.md ("Play-state schema") and
// docs/design/wild-shape.md ("The form in the play state").

import type { MonsterRecord2014 } from "../format/srd51-monster-schema.ts";
import type { Ability2014 } from "../rules2014/constants.ts";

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

/** What gives a character the form of a creature. */
export const FORM_SOURCES = ["wild-shape", "polymorph", "true-polymorph", "shapechange", "animal-shapes"] as const;
export type FormSource = (typeof FORM_SOURCES)[number];

/** True for a form that keeps the class features, the race traits, the feats and the proficiencies, and that can wear items. In the other forms each item merges. */
export const isKeepingForm = ({ source }: Pick<PlayForm, "source">): boolean => source === "wild-shape" || source === "shapechange";

/** The form of a creature that a character is in. */
export interface PlayForm {
  source: FormSource;
  /** A copy of the stat block, so the form works after the creature is changed or deleted. */
  creature: MonsterRecord2014;
  /** True when the concentration of this character carries the form. */
  ownCast?: true;
  /** True for a True Polymorph that lasts without concentration. */
  lasting?: true;
  /** The abilities that stay the normal ones. */
  keeps?: readonly Ability2014[];
  /** Null is full. */
  currentHp: number | null;
  /** A creature has one die size, so this is one number. */
  hitDiceSpent: number;
  /** The identities of the items that did not merge into the form. */
  unmerged: readonly string[];
  /** By the name of an action, a trait or a reaction. One with none spent has no entry. */
  spent: Readonly<Record<string, number>>;
  /** What the sheet shows the Armor Class for: the form, or this armor and shield. */
  shownAc?: "form" | { readonly armor: string | null; readonly shield: string | null };
}

/** The play state of a character. The hit points, the death saves and the Hit Dice are always the normal ones, also in a form. */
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
  /** The form that the character is in. With no form, the key is absent. */
  form?: PlayForm;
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

/** The play state with no form. */
export function withoutForm(play: PlayState): PlayState {
  if (!("form" in play)) return play;
  const { form: _, ...normal } = play;
  return normal;
}
