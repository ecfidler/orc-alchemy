// The shape of a hook, the registry type, and shared hook argument schemas.

import { z } from "zod";
import type { Reader } from "../../core/modifiers.ts";
import type { OptionParts, Selection } from "../../core/template.ts";
import type { IssuePath } from "../../format/load.ts";
import { type Effect, Recovery } from "../../format/schema.ts";
import { type Built2024, type FeatCategory, SKILLS, type Skill, type Uses } from "../built.ts";
import type { Content } from "../content.ts";

/** A skill key of the 2024 rules, as a hook argument schema. */
export const SkillKey = z.enum(Object.keys(SKILLS) as [Skill, ...Skill[]]);

/** Casts without a spell slot: a number, or the Proficiency Bonus. */
export const SpellUses = z.strictObject({
  amount: z.union([z.int().min(1), z.literal("proficiency-bonus")]),
  recover: z.array(Recovery).min(1),
});

export type SpellUsesArg = z.infer<typeof SpellUses>;

/** Resolves a `SpellUses` hook argument into sheet `Uses`, reading `proficiencyBonus` when needed. */
export function resolveSpellUses(uses: SpellUsesArg, q: Reader<Built2024>): Uses {
  return { amount: uses.amount === "proficiency-bonus" ? q("proficiencyBonus") : uses.amount, recover: uses.recover };
}

/** Where a hook is called from, and what the converter gives it. */
export interface HookCall {
  /** The reference of the record that calls the hook. */
  record: string;
  /** The loaded content, for a hook that lists records. */
  content: Content;
  /** The spell list that a background gives to the feat that calls the hook, for Magic Initiate. */
  featSpellList?: string;
  /** A choice of one feat of the categories, as the converter makes it. */
  featSelection: (name: string, categories?: readonly FeatCategory[]) => Selection<Built2024>;
  /** Converts a list of effects for another record (for example an Eldritch Invocation). */
  effectParts: (record: string, effects: readonly Effect[], path: IssuePath) => OptionParts<Built2024>;
}

export interface Hook<A = unknown> {
  name: string;
  /** The schema of the arguments. */
  args: z.ZodType<A>;
  /** What the hook gives to the option of the record that calls it. */
  apply: (args: A, call: HookCall) => OptionParts<Built2024>;
}

export type HookRegistry = ReadonlyMap<string, Hook>;

/** A hook with typed arguments, for the registry. */
export function defineHook<A>(hook: Hook<A>): Hook {
  return hook as Hook;
}

export function registry(hooks: readonly Hook[]): HookRegistry {
  return new Map(hooks.map((hook) => [hook.name, hook]));
}
