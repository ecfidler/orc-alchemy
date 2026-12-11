// The shape of a hook, the registry type, and shared hook argument schemas.

import { z } from "zod";
import type { Key, Reader } from "../../core/modifiers.ts";
import type { Option, OptionParts, Selection } from "../../core/template.ts";
import type { IssuePath } from "../../format/load.ts";
import { Recovery, Value } from "../../format/schema.ts";
import { ADD_ORDER, type Built2024, type FeatCategory, m, SKILLS, type Skill, type Uses } from "../built.ts";
import type { Content } from "../content.ts";
import { compileHookNumber, fromReader } from "../record-values.ts";

/** A skill key of the 2024 rules, as a hook argument schema. */
export const SkillKey = z.enum(Object.keys(SKILLS) as [Skill, ...Skill[]]);

/** Casts without a spell slot: a positive integer, `"proficiency-bonus"`, or a numeric `Value` expression. */
export const SpellUses = z.strictObject({
  amount: z.union([
    z.int().min(1),
    z.literal("proficiency-bonus"),
    Value.refine((v) => typeof v === "object", "must be a positive integer, 'proficiency-bonus', or a value expression"),
  ]),
  recover: z.array(Recovery).min(1),
});

export type SpellUsesArg = z.infer<typeof SpellUses>;

/** A compiled `SpellUses` argument: the sheet values its amount reads, and its resolver. */
export interface CompiledSpellUses {
  deps: Key<Built2024>[];
  resolve: (q: Reader<Built2024>) => Uses;
}

/**
 * Compiles a `SpellUses` hook argument into its sheet-value dependencies and a
 * resolver. `"proficiency-bonus"` is shorthand for `{ read: "proficiencyBonus" }`.
 */
export function compileSpellUses(
  uses: SpellUsesArg,
  call: Pick<HookCall, "record" | "content">,
  path: IssuePath = ["effects", "args", "uses", "amount"],
): CompiledSpellUses {
  const expr: Value = uses.amount === "proficiency-bonus" ? { read: "proficiencyBonus" } : uses.amount;
  const compiled = compileHookNumber(call, expr, path);
  return {
    deps: compiled.deps as Key<Built2024>[],
    resolve: (q) => ({ amount: compiled.get(fromReader(q)), recover: uses.recover }),
  };
}

type BonusRecordField = "saveBonuses" | "skillBonuses";

/** Compiles a hook `bonus` value into a modifier that adds it to `keys` of a bonus record field. */
export function recordBonusParts<F extends BonusRecordField>(
  field: F,
  keys: readonly (keyof Built2024[F] & string)[],
  bonus: Value,
  name: string,
  call: HookCall,
): OptionParts<Built2024> {
  const value = compileHookNumber(call, bonus, ["args", "bonus"]);
  return {
    modifiers: [
      m.update(
        field,
        (bonuses, q) => {
          const amount = value.get(fromReader(q));
          return {
            ...bonuses,
            ...Object.fromEntries(keys.map((key) => [key, (bonuses as Record<string, number>)[key] + amount])),
          };
        },
        // After the Proficiency Bonus (and Expertise for skills), as an `add`.
        { deps: value.deps as Key<Built2024>[], order: ADD_ORDER, name },
      ),
    ],
    selections: [],
  };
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
  /** The Eldritch Invocation options, as the converter makes them, with loop detection. */
  invocationOptions: (classRef: string) => Option<Built2024>[];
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
