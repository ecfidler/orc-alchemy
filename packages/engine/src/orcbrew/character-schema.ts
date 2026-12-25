// The shape of a character in a `dmv-character` file of version 3: plain
// JSON from any source, so each part is checked before the engine reads it.
// Spec: docs/design/2014-engine.md ("Legacy DMV character and magic-item
// import/export").

import { z } from "zod";
import type { StrictOption, StrictSelection } from "../core/entity.ts";
import { ItemUseCost } from "../format/srd51-schema.ts";
import { isObject } from "../format/zod-issues.ts";
import { CONDITION_KEYS, MAX_DEATH_SAVES, MAX_EXHAUSTION, type PlayState } from "../play/state.ts";
import { CARRY_SIZE_FACTORS, type Entity2014, type Size2014 } from "../rules2014/built.ts";
import { CharacterImportError } from "./import-error.ts";

const Count = z.int().min(0);
export const Text = z.string().min(1);
const KeyOrNone = Text.nullable();
export const Amount = z.number().min(0);

// The items.

export const Recover = z.union([Amount, Text]);
export const OptionCost = z.union([z.literal("choice"), ItemUseCost]);
const Uses = z.object({
  unit: Text.optional(),
  amount: Amount.optional(),
  recharge: Text.optional(),
  recover: Recover.optional(),
  options: z
    .array(
      z.object({
        name: Text,
        cost: OptionCost.optional(),
        uses: z.object({ amount: Amount, recharge: Text.optional(), recover: Recover.optional() }).optional(),
      }),
    )
    .optional(),
});

/** The facts of one item. */
const FACTS = {
  notes: z.string().optional(),
  uses: Uses.optional(),
  consumable: z.boolean().optional(),
  weight: Amount.optional(),
  cost: Amount.optional(),
  picked: z.object({ quantity: Count.optional(), equipped: z.boolean().optional(), removed: z.boolean().optional() }).optional(),
};

const CustomItem = z.looseObject({
  id: Text.optional(),
  type: z.enum(["gear", "treasure"]).optional(),
  name: z.string(),
  quantity: Count,
  equipped: z.boolean().optional(),
  weight: Amount.optional(),
  starting: z.enum(["class", "background"]).optional(),
});

// The entity.

const Option: z.ZodType<StrictOption> = z.lazy(() =>
  z.object({
    key: Text,
    value: z.union([z.number(), z.string(), z.record(z.string(), z.unknown())]).optional(),
    selections: z.array(Selection).optional(),
  }),
);

const Selection: z.ZodType<StrictSelection> = z.lazy(() => z.object({ key: Text, option: Option.optional(), options: z.array(Option).optional() }));

/** The values. One with a name that this version does not know stays. */
const Values = z.looseObject({
  name: z.string().optional(),
  hitPointsMethod: z.enum(["average", "rolled"]).optional(),
  preparedSpells: z.record(z.string(), z.array(Text)).optional(),
  details: z
    .looseObject({ xps: Count.optional() })
    .catchall(z.union([z.string(), z.number()]))
    .optional(),
  other: z.record(z.string(), z.unknown()).optional(),
  customItems: z.array(CustomItem).optional(),
  itemFacts: z.record(z.string(), z.object(FACTS)).optional(),
  attunedItems: z.array(Text).optional(),
  wornArmor: KeyOrNone.optional(),
  wieldedShield: KeyOrNone.optional(),
  mainHandWeapon: KeyOrNone.optional(),
  offHandWeapon: KeyOrNone.optional(),
  acPick: z.object({ armor: KeyOrNone, shield: KeyOrNone }).optional(),
  carryingSizeOverride: z
    .enum(Object.keys(CARRY_SIZE_FACTORS) as Size2014[])
    .nullable()
    .optional(),
  variantEncumbrance: z.boolean().optional(),
});

const Entity = z.object({ selections: z.array(Selection), values: Values.optional() });

// The play state.

const Counts = z.record(z.string(), Count);

const Play = z.object({
  currentHp: Count,
  tempHp: Count,
  deathSaves: z.object({ successes: Count.max(MAX_DEATH_SAVES), failures: Count.max(MAX_DEATH_SAVES) }),
  hitDiceSpent: Counts,
  spent: Counts,
  slotsSpent: z.object({ regular: Counts, pact: Count }),
  concentration: KeyOrNone,
  conditions: z.array(z.enum(CONDITION_KEYS)),
  exhaustion: Count.max(MAX_EXHAUSTION),
  inspiration: z.boolean(),
});

function parsed<T>(schema: z.ZodType<T>, value: unknown, part: string): T {
  const result = schema.safeParse(value);
  if (result.success) return result.data;
  const [issue] = result.error.issues;
  const path = [part, ...issue.path.filter((key) => typeof key !== "symbol")];
  throw new CharacterImportError("damaged-character", `The character file is damaged at ${path.join(".")}: ${issue.message}`, { path });
}

/** The entity of a file of version 3. Throws a CharacterImportError with the path of the part that is not valid. */
export function parseEntity(value: unknown): Entity2014 {
  if (!isObject(value) || !Array.isArray(value.selections)) throw new CharacterImportError("not-a-character", "The file has no entity with selections.");
  const entity = parsed(Entity, value, "entity") as Entity2014;
  if (entity.selections.length === 0 && Object.keys(entity.values ?? {}).length === 0) {
    throw new CharacterImportError("not-a-character", "The character of the file is empty.");
  }
  return entity;
}

/** The play state of a file of version 3. Throws a CharacterImportError with the path of the part that is not valid. */
export const parsePlay = (value: unknown): PlayState => parsed(Play, value, "play");
