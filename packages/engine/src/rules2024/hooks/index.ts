// The hook registry: the rules that a record names when data cannot hold
// them (docs/design/2024-content-format.md, section "Hooks"). Only the engine
// defines a hook. Any pack can call one by name with its own arguments.
//
// Each hook is in a file of its own here, with a test in hooks.test.ts or a sibling *.test.ts file. The
// ticket that adds a hook puts it in the list of the format doc.

import { abilityMinimumBoostHook } from "./ability-minimum-boost.ts";
import { abilityScoreIncreaseHook } from "./ability-score-increase.ts";
import { abilityScoreMinimumHook } from "./ability-score-minimum.ts";
import { alwaysPreparedChoiceHook } from "./always-prepared-choice.ts";
import { alwaysPreparedSpellsHook } from "./always-prepared-spells.ts";
import { armorClassHook } from "./armor-class.ts";
import { eldritchInvocationsHook } from "./eldritch-invocations.ts";
import { expertiseHook } from "./expertise.ts";
import { extraCantripsHook } from "./extra-cantrips.ts";
import { extraSpellListsHook } from "./extra-spell-lists.ts";
import { featChoiceHook } from "./feat-choice.ts";
import { type HookRegistry, registry } from "./hook.ts";
import { jackOfAllTradesHook } from "./jack-of-all-trades.ts";
import { languageChoiceHook } from "./language-choice.ts";
import { magicInitiateHook } from "./magic-initiate.ts";
import { magicWeaponHook } from "./magic-weapon.ts";
import { memorizeSpellHook } from "./memorize-spell.ts";
import { metamagicHook } from "./metamagic.ts";
import { saveBonusHook } from "./save-bonus.ts";
import { savingThrowAttackHook } from "./saving-throw-attack.ts";
import { skillBonusHook } from "./skill-bonus.ts";
import { slotRecoveryHook } from "./slot-recovery.ts";
import { speedHook } from "./speed.ts";
import { spellbookAlwaysPreparedHook } from "./spellbook-always-prepared.ts";
import { spellbookSpellsHook } from "./spellbook-spells.ts";
import { spellcastingHook } from "./spellcasting.ts";
import { unarmedStrikeHook } from "./unarmed-strike.ts";
import { weaponDamageBonusHook } from "./weapon-damage-bonus.ts";
import { weaponMasteryHook } from "./weapon-mastery.ts";
import { wildShapeHook } from "./wild-shape.ts";
import { wildShapeFormsHook } from "./wild-shape-forms.ts";

export { defineHook, type Hook, type HookRegistry, registry } from "./hook.ts";

/** The hooks of the engine. */
export const HOOKS: HookRegistry = registry([
  armorClassHook,
  alwaysPreparedSpellsHook,
  alwaysPreparedChoiceHook,
  savingThrowAttackHook,
  abilityScoreIncreaseHook,
  abilityScoreMinimumHook,
  abilityMinimumBoostHook,
  featChoiceHook,
  magicInitiateHook,
  magicWeaponHook,
  weaponDamageBonusHook,
  weaponMasteryHook,
  unarmedStrikeHook,
  expertiseHook,
  jackOfAllTradesHook,
  languageChoiceHook,
  spellcastingHook,
  extraCantripsHook,
  extraSpellListsHook,
  skillBonusHook,
  saveBonusHook,
  speedHook,
  slotRecoveryHook,
  wildShapeHook,
  wildShapeFormsHook,
  spellbookSpellsHook,
  memorizeSpellHook,
  spellbookAlwaysPreparedHook,
  metamagicHook,
  eldritchInvocationsHook,
]);
