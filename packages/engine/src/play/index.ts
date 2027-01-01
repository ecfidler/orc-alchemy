// The play-state rules, for a 2014 and a 2024 character.
// Spec: docs/design/2014-engine.md ("Play-state rules") and
// docs/design/wild-shape.md ("The life of a form").

export {
  type CastableSpell,
  type CastEligibility,
  type CastPick,
  type CastRefusal,
  type CastResult,
  type CastWay,
  castEligibility,
  castSpell,
} from "./cast.ts";
export type { PlayedCharacter } from "./character.ts";
export { concentrationSaveDc, endConcentration, setConcentration } from "./concentration.ts";
export {
  type ActiveCondition,
  activeConditions,
  addCondition,
  type ConditionMenuEntry,
  conditionMenu,
  INCAPACITATING,
  isDead,
  maxHitPointsAt,
  type PlayCause,
  type PlayValues,
  playValues,
  type RollDisadvantage,
  removeCondition,
  SPEED_ZERO,
  setExhaustion,
} from "./conditions.ts";
export {
  invocationUses2014,
  type PlayCount,
  playCounts,
  type RecoverAmount,
  type RestKind,
  regainUses,
  setSpent,
  specialAttackId,
  spendUses,
  spentOf,
  usesLeft,
} from "./counts.ts";
export {
  changeForm,
  creatureLimits,
  creatureOfForm,
  type FormLimit,
  type FormStart,
  formHitPoints,
  formMayLast,
  formMayStay,
  type HitPoints,
  keepForm,
  setFormSpent,
  startForm,
  turnBack,
} from "./form.ts";
export { type HitDieCount, type HitDieRoll, hitDice, hitDiceBack, hitDieHealing, hitDieModifier, isHitDieRoll, regainHitDie, spendHitDie } from "./hit-dice.ts";
export { type DamageOutcome, type DamageResult, damage, heal, setDeathSaves, setHitPoints, setTempHitPoints } from "./hit-points.ts";
export { type PreparedStatus, type PrepareKind, preparedStatus, prepareKind } from "./prepare.ts";
export {
  allowedSlotPicks,
  dawn,
  type LongRestPicks,
  longRest,
  type RestUse,
  restUses,
  type ShortRestPicks,
  type SlotPicks,
  type SlotRecovery,
  shortRest,
  slotRecoveries,
} from "./rest.ts";
export { type SlotPick, type SlotPool, setSlotsSpent, slotPools, spendSlot } from "./slots.ts";
export {
  CONDITION_KEYS,
  type ConditionKey,
  type DeathSaves,
  type FormSource,
  initialPlayState,
  isKeepingForm,
  MAX_DEATH_SAVES,
  MAX_EXHAUSTION,
  NEW_PLAY,
  type PlayForm,
  type PlayState,
  type SlotsSpent,
  type StoredPlay,
  withoutForm,
} from "./state.ts";
export { type HigherAmount, type HigherLevels, type HigherLevelsText, higherLevels, type Upcast, upcast } from "./upcast.ts";
