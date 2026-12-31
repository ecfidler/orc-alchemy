// Conditions and exhaustion: what they do to the speeds, the hit point
// maximum and the d20 rolls, and when a character is dead or unconscious.
// Spec: docs/design/2014-engine.md ("Exhaustion and conditions") and
// docs/design/wild-shape.md ("The life of a form").

import { ABILITIES_2014, type Ability2014, type SpecialSpeedKind2014 } from "../rules2014/constants.ts";
import type { PlayedCharacter } from "./character.ts";
import { setConcentration } from "./concentration.ts";
import { formHitPoints, type HitPoints, withFormExhaustion } from "./form.ts";
import { maxHitPointsAt2014 } from "./limits.ts";
import { wholeNumber } from "./numbers.ts";
import { CONDITION_KEYS, type ConditionKey, MAX_DEATH_SAVES, MAX_EXHAUSTION, type PlayState, withoutForm } from "./state.ts";

type Edition = PlayedCharacter["rules"];

const SPEED_ZERO_2024: readonly ConditionKey[] = ["grappled", "paralyzed", "petrified", "restrained", "unconscious"];

/** The conditions that set each speed to 0. A Stunned character cannot move in SRD 5.1, and SRD 5.2.1 does not say so. */
export const SPEED_ZERO: Readonly<Record<Edition, ReadonlySet<ConditionKey>>> = {
  "2014": new Set([...SPEED_ZERO_2024, "stunned"]),
  "2024": new Set(SPEED_ZERO_2024),
};

/** The conditions with which a character is incapacitated. They end concentration. */
export const INCAPACITATING: ReadonlySet<ConditionKey> = new Set(["incapacitated", "paralyzed", "petrified", "stunned", "unconscious"]);

/** The normal hit point maximum at an exhaustion level. Only 2014 exhaustion changes it. */
export const maxHitPointsAt = ({ rules, built }: PlayedCharacter, exhaustion: number): number =>
  Math.max(0, rules === "2014" ? maxHitPointsAt2014(built.maxHitPoints, exhaustion) : built.maxHitPoints);

/** False for a character with no hit point maximum: it has no class yet, or its class is missing. Its hit points are not known, and no rule changes them. */
export const hasHitPoints = ({ built }: PlayedCharacter): boolean => built.maxHitPoints > 0;

/** The current normal hit points, at most the maximum. The maximum can go down after the play state was stored. */
export const currentHitPoints = (play: PlayState, character: PlayedCharacter): number =>
  Math.min(wholeNumber(play.currentHp), maxHitPointsAt(character, play.exhaustion));

/** The hit points that the sheet shows and that damage changes: those of the form, or the normal ones. */
export const shownHitPoints = (play: PlayState, character: PlayedCharacter): HitPoints =>
  play.form ? formHitPoints(play.form, play.exhaustion) : { current: currentHitPoints(play, character), max: maxHitPointsAt(character, play.exhaustion) };

/** Ends concentration when the normal hit points are 0. In a form, they are not in use. */
export const endConcentrationAtZero = (play: PlayState, character: PlayedCharacter): PlayState =>
  !play.form && hasHitPoints(character) && play.currentHp === 0 ? setConcentration(play, null) : play;

/** Death ends each form and the concentration. */
export const endAtDeath = (play: PlayState): PlayState => setConcentration(withoutForm(play), null);

/** True after three failed death saves, and at exhaustion level 6. */
export const isDead = ({ deathSaves, exhaustion }: Pick<PlayState, "deathSaves" | "exhaustion">): boolean =>
  deathSaves.failures >= MAX_DEATH_SAVES || exhaustion >= MAX_EXHAUSTION;

/** A condition that applies. `automatic` is true for the Unconscious of 0 hit points, which the play state does not store. */
export interface ActiveCondition {
  condition: ConditionKey;
  automatic: boolean;
}

/** The conditions that apply, in the order of CONDITION_KEYS, then the automatic Unconscious, which a form does not have. */
export function activeConditions(play: PlayState, character: PlayedCharacter): ActiveCondition[] {
  const stored = CONDITION_KEYS.filter((condition) => play.conditions.includes(condition)).map((condition) => ({ condition, automatic: false }));
  const down = !play.form && hasHitPoints(character) && currentHitPoints(play, character) === 0;
  if (!down || isDead(play) || play.conditions.includes("unconscious")) return stored;
  return [...stored, { condition: "unconscious", automatic: true }];
}

/** An entry of the menu that adds a condition. */
export interface ConditionMenuEntry {
  condition: ConditionKey | "exhaustion";
  /** `immune`: the character is immune to it, and the user can still add it. `speed-0`: it sets each speed to 0. */
  notes: readonly ("immune" | "speed-0")[];
}

/** The conditions that the play state does not have, in the order of CONDITION_KEYS, then Exhaustion at level 0. */
export function conditionMenu(play: PlayState, { rules, built }: PlayedCharacter): ConditionMenuEntry[] {
  // A 2024 immunity is a reference, such as "srd52:poisoned".
  const immune = new Set(built.conditionImmunities.map((key) => key.slice(key.indexOf(":") + 1)));
  const entry = (condition: ConditionMenuEntry["condition"], speedZero: boolean): ConditionMenuEntry => ({
    condition,
    notes: [...(immune.has(condition) ? (["immune"] as const) : []), ...(speedZero ? (["speed-0"] as const) : [])],
  });
  return [
    ...CONDITION_KEYS.filter((condition) => !play.conditions.includes(condition)).map((condition) => entry(condition, SPEED_ZERO[rules].has(condition))),
    ...(play.exhaustion > 0 ? [] : [entry("exhaustion", false)]),
  ];
}

/** Adds a condition. An incapacitating one ends concentration, and Unconscious ends Wild Shape. */
export function addCondition(play: PlayState, condition: ConditionKey): PlayState {
  if (play.conditions.includes(condition)) return play;
  const start = condition === "unconscious" && play.form?.source === "wild-shape" ? withoutForm(play) : play;
  const next = { ...start, conditions: CONDITION_KEYS.filter((key) => key === condition || play.conditions.includes(key)) };
  return INCAPACITATING.has(condition) ? setConcentration(next, null) : next;
}

/** Removes a condition. */
export function removeCondition(play: PlayState, condition: ConditionKey): PlayState {
  return play.conditions.includes(condition) ? { ...play, conditions: play.conditions.filter((key) => key !== condition) } : play;
}

/**
 * Sets the exhaustion level, from 0 to 6. Only when the hit point maximum goes down, the hit points go down to it, and
 * they do not come back with the maximum. The same applies to the hit points of a form. Level 6 is death: it ends
 * concentration, as 0 hit points do, and it ends a form.
 */
export function setExhaustion(play: PlayState, level: number, character: PlayedCharacter): PlayState {
  const exhaustion = Math.min(MAX_EXHAUSTION, wholeNumber(level));
  if (exhaustion === play.exhaustion) return play;
  const max = maxHitPointsAt(character, exhaustion);
  const currentHp = max < maxHitPointsAt(character, play.exhaustion) ? Math.min(play.currentHp, max) : play.currentHp;
  const next = { ...play, exhaustion, currentHp };
  return exhaustion === MAX_EXHAUSTION ? endAtDeath(next) : endConcentrationAtZero(withFormExhaustion(next, play.exhaustion), character);
}

/** What changes a speed or gives disadvantage. */
export type PlayCause = ConditionKey | "exhaustion" | "dead";

interface SpeedEffect {
  cause: PlayCause;
  feet: (feet: number) => number;
}

const NO_SPEED = () => 0;

function exhaustionSpeedEffects(level: number, rules: Edition): SpeedEffect[] {
  if (rules === "2024") return level > 0 ? [{ cause: "exhaustion", feet: (feet) => Math.max(0, feet - 5 * level) }] : [];
  if (level >= 5) return [{ cause: "exhaustion", feet: NO_SPEED }];
  return level >= 2 ? [{ cause: "exhaustion", feet: (feet) => Math.floor(feet / 2) }] : [];
}

/** The effect with the lowest walking speed. Of two with the same result, the first: death, a condition, exhaustion. */
function speedEffect(play: PlayState, { rules, built }: PlayedCharacter, conditions: readonly ActiveCondition[]): SpeedEffect | undefined {
  const effects: SpeedEffect[] = [
    ...(isDead(play) ? [{ cause: "dead" as const, feet: NO_SPEED }] : []),
    ...conditions.filter(({ condition }) => SPEED_ZERO[rules].has(condition)).map(({ condition }) => ({ cause: condition, feet: NO_SPEED })),
    ...exhaustionSpeedEffects(play.exhaustion, rules),
  ];
  return effects.toSorted((a, b) => a.feet(built.speed) - b.feet(built.speed))[0];
}

/** The causes of disadvantage on each kind of d20 roll. An empty list is no disadvantage. */
export interface RollDisadvantage {
  checks: readonly PlayCause[];
  attacks: readonly PlayCause[];
  saves: Readonly<Record<Ability2014, readonly PlayCause[]>>;
}

interface DisadvantageRule {
  cause: ConditionKey | "exhaustion";
  /** The first exhaustion level with the rule. */
  level?: number;
  checks?: true;
  attacks?: true;
  saves?: readonly Ability2014[];
}

/**
 * The rolls of the character with disadvantage. The table leaves out the rolls of other creatures, the saves that fail
 * automatically, and a rule that depends on the target (Grappled in 2024). Frightened applies while the source of the
 * fear is in sight, which the play state does not know.
 */
const CONDITION_DISADVANTAGE: readonly DisadvantageRule[] = [
  { cause: "blinded", attacks: true },
  { cause: "frightened", checks: true, attacks: true },
  { cause: "poisoned", checks: true, attacks: true },
  { cause: "prone", attacks: true },
  { cause: "restrained", attacks: true, saves: ["dex"] },
];
const DISADVANTAGE: Readonly<Record<Edition, readonly DisadvantageRule[]>> = {
  "2014": [...CONDITION_DISADVANTAGE, { cause: "exhaustion", level: 1, checks: true }, { cause: "exhaustion", level: 3, attacks: true, saves: ABILITIES_2014 }],
  "2024": CONDITION_DISADVANTAGE,
};

function rollDisadvantage(play: PlayState, rules: Edition, conditions: readonly ActiveCondition[]): RollDisadvantage {
  const active = new Set<PlayCause>(conditions.map(({ condition }) => condition));
  const applying = DISADVANTAGE[rules].filter(({ cause, level }) => (level === undefined ? active.has(cause) : play.exhaustion >= level));
  const causesOf = (applies: (rule: DisadvantageRule) => boolean | undefined) => applying.filter(applies).map(({ cause }) => cause);
  const save = (ability: Ability2014) => causesOf((rule) => rule.saves?.includes(ability));
  return {
    checks: causesOf((rule) => rule.checks),
    attacks: causesOf((rule) => rule.attacks),
    saves: { str: save("str"), dex: save("dex"), con: save("con"), int: save("int"), wis: save("wis"), cha: save("cha") },
  };
}

/** The numbers of the sheet that the play state changes. In a form, the hit points are those of the form. */
export interface PlayValues {
  maxHitPoints: number;
  currentHitPoints: number;
  dead: boolean;
  conditions: readonly ActiveCondition[];
  speed: number;
  speeds: Readonly<Partial<Record<SpecialSpeedKind2014, number>>>;
  /** What changed the speeds, or null. */
  speedCause: PlayCause | null;
  /** What each D20 Test (ability check, attack roll, saving throw) adds: 0 or less. Only 2024 exhaustion gives one. */
  d20Modifier: number;
  disadvantage: RollDisadvantage;
}

/** The numbers of the sheet at a play state. */
export function playValues(play: PlayState, character: PlayedCharacter): PlayValues {
  const { rules, built } = character;
  const hitPoints = shownHitPoints(play, character);
  const conditions = activeConditions(play, character);
  const effect = speedEffect(play, character, conditions);
  const feet = (speed: number) => effect?.feet(speed) ?? speed;
  return {
    maxHitPoints: hitPoints.max,
    currentHitPoints: hitPoints.current,
    dead: isDead(play),
    conditions,
    speed: feet(built.speed),
    speeds: Object.fromEntries(Object.entries(built.speeds).map(([kind, speed]) => [kind, feet(speed)])),
    speedCause: effect?.cause ?? null,
    d20Modifier: rules === "2024" && play.exhaustion > 0 ? -2 * play.exhaustion : 0,
    disadvantage: rollDisadvantage(play, rules, conditions),
  };
}
