// Schema for a 2014 (SRD 5.1) content pack (docs/design/2014-engine.md,
// section "Content"). Bare DMV keys stay unchanged under Contract C3.

import { z } from "zod";
import { Ability, CURRENT_VERSION, FORMAT, PackInfo, Size, SkillKey } from "./schema.ts";
import { ClassRecord2014Schema, DmvKey, ItemRecharge, SubclassRecord2014Schema, TOOL_CATEGORIES_2014 } from "./srd51-class-schema.ts";
import { MonsterRecord2014Schema } from "./srd51-monster-schema.ts";
import {
  BackgroundRecord2014Schema,
  BoonRecord2014Schema,
  FeatRecord2014Schema,
  InvocationRecord2014Schema,
  RaceRecord2014Schema,
  SubraceRecord2014Schema,
} from "./srd51-origin-schema.ts";

export * from "./srd51-class-schema.ts";
export * from "./srd51-monster-schema.ts";
export * from "./srd51-origin-schema.ts";

/** Pack id of the built-in SRD 5.1 content pack. */
export const SRD51_PACK = "srd51";
/** Pack id of the lazy-loaded SRD 5.1 monsters pack. */
export const SRD51_MONSTERS_PACK = "srd51-monsters";

/** Record list keys of a 2014 content pack. */
export const RECORD_TYPES_2014 = [
  "equipment",
  "weapons",
  "armor",
  "treasure",
  "magicItems",
  "abilities",
  "skills",
  "damageTypes",
  "conditions",
  "languages",
  "tools",
  "weaponProperties",
  "sizes",
  "creatureTypes",
  "alignments",
  "challengeRatings",
  "magicItemTypes",
  "magicItemRarities",
  "featPrerequisites",
  "classes",
  "subclasses",
  "races",
  "subraces",
  "backgrounds",
  "feats",
  "spells",
  "invocations",
  "boons",
  "monsters",
] as const;
export type RecordType2014 = (typeof RECORD_TYPES_2014)[number];

// Item uses and charges (ORC-527).

/** Recovery rule on recharge: `"all"`, a fixed integer, or a dice roll such as `"1d6 + 1"`. */
export const ItemRecover = z.union([z.literal("all"), z.int().min(0), z.string().min(1)]);
export type ItemRecover = z.infer<typeof ItemRecover>;

/** Charge cost of one item option: fixed count, player-chosen count, or bounded range. A stored "choice" of the app reads as "chosen". */
export const ItemUseCost = z.union([
  z.int().min(0),
  z.literal("chosen"),
  z.literal("choice").transform(() => "chosen" as const),
  z.strictObject({ min: z.int().min(1), max: z.int().min(1).optional() }),
]);
export type ItemUseCost = z.infer<typeof ItemUseCost>;

/** Independent use pool owned by a single item option (for example Ivory Goats or Rod of Lordly Might). */
export const ItemOptionUses = z.strictObject({
  amount: z.int().min(0),
  recharge: ItemRecharge,
  recover: ItemRecover.optional(),
});
export type ItemOptionUses = z.infer<typeof ItemOptionUses>;

/** One named action or spell option on an item with uses. */
export const ItemUseOption = z.strictObject({
  name: z.string().min(1),
  cost: ItemUseCost.optional(),
  uses: ItemOptionUses.optional(),
  note: z.string().min(1).optional(),
});
export type ItemUseOption = z.infer<typeof ItemUseOption>;

/**
 * Uses and recharge metadata for an SRD 5.1 magic item or piece of gear. Uses with an amount have a unit, a recharge and
 * a recovery too. Uses with no amount have only options, each with its own uses or cost.
 */
export const ItemUses = z
  .strictObject({
    unit: z.string().min(1).optional(),
    amount: z.int().min(0).optional(),
    recharge: ItemRecharge.optional(),
    recover: ItemRecover.optional(),
    options: z.array(ItemUseOption).min(1).optional(),
  })
  .superRefine((uses, ctx) => {
    if (uses.amount === undefined) {
      if (!uses.options) ctx.addIssue({ code: "custom", path: ["amount"], message: "Uses need an amount or options" });
      return;
    }
    for (const field of ["unit", "recharge", "recover"] as const) {
      if (uses[field] === undefined) ctx.addIssue({ code: "custom", path: [field], message: `Uses with an amount need "${field}"` });
    }
  });
export type ItemUses = z.infer<typeof ItemUses>;

// Equipment, weapons, armor, treasure.

export const EQUIPMENT_CATEGORIES_2014 = [
  "adventuring-gear",
  "clothes",
  "holy-symbol",
  "arcane-focus",
  "druidic-focus",
  "ammunition",
  "pack",
  "tool",
  "musical-instrument",
  "artisans-tools",
  "misc-tool",
  "gaming-set",
  "vehicle",
  "mount",
] as const;
export type EquipmentCategory2014 = (typeof EQUIPMENT_CATEGORIES_2014)[number];

export const EquipmentRecord2014 = z.strictObject({
  key: DmvKey,
  name: z.string().min(1),
  category: z.enum(EQUIPMENT_CATEGORIES_2014),
  /** Weight per unit in pounds (for ammunition, bundle weight divided by bundleQuantity). */
  weight: z.number().min(0).optional(),
  /** Number of units sold in one bundle (for example 20 for arrows). */
  bundleQuantity: z.int().min(1).optional(),
  /** Cost in gold pieces. */
  cost: z.number().min(0).optional(),
  /** Pack contents keyed by bare DMV equipment key. */
  contents: z.record(DmvKey, z.int().min(1)).optional(),
  uses: ItemUses.optional(),
  consumed: z.boolean().optional(),
});
export type EquipmentRecord2014 = z.infer<typeof EquipmentRecord2014>;

export const WeaponDamage2014 = z.strictObject({
  count: z.int().min(1),
  die: z.int().min(1),
  type: DmvKey,
});

export const WeaponVersatile2014 = z.strictObject({
  count: z.int().min(1),
  die: z.int().min(1),
});

export const WeaponRecord2014 = z.strictObject({
  key: DmvKey,
  name: z.string().min(1),
  category: z.enum(["simple", "martial"]),
  melee: z.boolean(),
  ranged: z.boolean(),
  damage: WeaponDamage2014.optional(),
  versatile: WeaponVersatile2014.optional(),
  properties: z.array(DmvKey),
  range: z.tuple([z.int().min(0), z.int().min(0)]).optional(),
  thrownRange: z.tuple([z.int().min(0), z.int().min(0)]).optional(),
  subtype: DmvKey.optional(),
  weight: z.number().min(0).optional(),
  cost: z.number().min(0).optional(),
});
export type WeaponRecord2014 = z.infer<typeof WeaponRecord2014>;

export const ArmorRecord2014 = z.strictObject({
  key: DmvKey,
  name: z.string().min(1),
  category: z.enum(["light", "medium", "heavy", "shield"]),
  baseAc: z.int().min(0),
  dexLimit: z.int().min(0).nullable(),
  strength: z.int().min(0).optional(),
  stealthDisadvantage: z.boolean().optional(),
  weight: z.number().min(0).optional(),
  cost: z.number().min(0).optional(),
});
export type ArmorRecord2014 = z.infer<typeof ArmorRecord2014>;

export const TreasureRecord2014 = z.strictObject({
  key: DmvKey,
  name: z.string().min(1),
  kind: z.enum(["coin", "gem"]),
  gpValue: z.number().min(0),
});
export type TreasureRecord2014 = z.infer<typeof TreasureRecord2014>;

// Magic items (ORC-527, ORC-539).

export const MAGIC_ITEM_LISTS_2014 = ["magic-weapons", "magic-armor", "other-magic-items"] as const;
export const MAGIC_ITEM_TYPES_2014 = ["wondrous-item", "weapon", "armor", "ring", "wand", "rod", "scroll", "potion", "other"] as const;
export const MAGIC_ITEM_RARITIES_2014 = ["common", "uncommon", "rare", "very-rare", "legendary", "artifact", "varies"] as const;

export const MagicItemTrait2014 = z.strictObject({
  id: z.string().min(1),
  name: z.string().min(1),
  text: z.string().min(1),
  section: z.enum(["action", "bonus-action", "reaction", "trait"]).optional(),
});
export type MagicItemTrait2014 = z.infer<typeof MagicItemTrait2014>;

export const SpeedMode2014 = z.enum(["walk", "fly", "swim", "climb"]);

/** Structured modifiers converted from `@pubdoor/dmv` magic-item modifiers. */
export const MagicItemModifier2014 = z.discriminatedUnion("kind", [
  z.strictObject({
    kind: z.literal("ac-bonus"),
    value: z.int(),
    unarmoredOnly: z.boolean().optional(),
    baseUnarmoredAc: z.int().min(1).optional(),
  }),
  z.strictObject({
    kind: z.literal("ability-increase"),
    ability: Ability,
    value: z.int(),
    max: z.int().min(1).optional(),
    raisesMax: z.boolean().optional(),
    requiresItems: z.array(DmvKey).min(1).optional(),
  }),
  z.strictObject({
    kind: z.literal("ability-minimum"),
    ability: Ability,
    value: z.int().min(1),
  }),
  z.strictObject({
    kind: z.literal("ability-minimum-boost"),
    ability: Ability,
    value: z.int(),
    max: z.int().min(1),
    sources: z.array(DmvKey).min(1),
    requiresItems: z.array(DmvKey).min(1).optional(),
  }),
  z.strictObject({
    kind: z.literal("save-bonus"),
    value: z.int(),
    abilities: z.array(Ability).min(1).optional(),
  }),
  z.strictObject({
    kind: z.literal("save-advantage"),
    against: z.string().min(1),
  }),
  z.strictObject({
    kind: z.literal("damage-resistance"),
    damageType: DmvKey,
  }),
  z.strictObject({
    kind: z.literal("damage-immunity"),
    damageType: DmvKey,
  }),
  z.strictObject({
    kind: z.literal("damage-vulnerability"),
    damageType: DmvKey,
  }),
  z.strictObject({
    kind: z.literal("condition-immunity"),
    condition: DmvKey,
  }),
  z.strictObject({
    kind: z.literal("skill-bonus"),
    value: z.int(),
    skills: z.array(SkillKey).min(1).optional(),
    allSkills: z.boolean().optional(),
    note: z.string().min(1).optional(),
  }),
  z.strictObject({
    kind: z.literal("speed-override"),
    mode: SpeedMode2014,
    value: z.int().min(0),
  }),
  z.strictObject({
    kind: z.literal("speed-bonus"),
    mode: SpeedMode2014,
    value: z.int(),
  }),
  /** A special speed that is at least the walking speed. */
  z.strictObject({
    kind: z.literal("speed-equals-walking"),
    mode: SpeedMode2014.exclude(["walk"]),
  }),
  z.strictObject({
    kind: z.literal("spell-attack-bonus"),
    value: z.int(),
  }),
  z.strictObject({
    kind: z.literal("spell-save-dc-bonus"),
    value: z.int(),
  }),
  z.strictObject({
    kind: z.literal("darkvision"),
    range: z.int().min(0),
    mode: z.enum(["set", "bonus"]),
  }),
  z.strictObject({
    kind: z.literal("language"),
    language: DmvKey,
  }),
  z.strictObject({
    kind: z.literal("armor-proficiency"),
    armor: DmvKey,
  }),
  z.strictObject({
    kind: z.literal("weapon-proficiency"),
    weapon: DmvKey,
  }),
  z.strictObject({
    kind: z.literal("weapon-damage-bonus"),
    value: z.int(),
    weapons: z.array(DmvKey).min(1),
  }),
  z.strictObject({
    kind: z.literal("proficiency-bonus"),
    value: z.int(),
  }),
  z.strictObject({
    kind: z.literal("unarmed-attack"),
    name: z.string().min(1),
    attackBonus: z.int(),
    damageBonus: z.int(),
    damage: WeaponDamage2014,
  }),
]);
export type MagicItemModifier2014 = z.infer<typeof MagicItemModifier2014>;

export const MagicWeaponDetails2014 = z.strictObject({
  category: z.enum(["simple", "martial", "ammunition"]).optional(),
  melee: z.boolean(),
  ranged: z.boolean(),
  damage: WeaponDamage2014.optional(),
  versatile: WeaponVersatile2014.optional(),
  properties: z.array(DmvKey),
  range: z.tuple([z.int().min(0), z.int().min(0)]).optional(),
  thrownRange: z.tuple([z.int().min(0), z.int().min(0)]).optional(),
  subtype: DmvKey.optional(),
});

export const MagicArmorDetails2014 = z.strictObject({
  category: z.enum(["light", "medium", "heavy", "shield"]),
  baseAc: z.int().min(0),
  dexLimit: z.int().min(0).nullable(),
  strength: z.int().min(0).optional(),
  stealthDisadvantage: z.boolean().optional(),
});

export const MagicItemPrerequisite2014 = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("class"), classes: z.array(DmvKey).min(1), label: z.string().min(1) }),
  z.strictObject({ kind: z.literal("spellcaster"), label: z.string().min(1) }),
  z.strictObject({ kind: z.literal("alignment"), alignments: z.array(z.string().min(1)).min(1), label: z.string().min(1) }),
  z.strictObject({ kind: z.literal("race"), races: z.array(DmvKey).min(1), label: z.string().min(1) }),
  z.strictObject({ kind: z.literal("custom"), label: z.string().min(1) }),
]);
export type MagicItemPrerequisite2014 = z.infer<typeof MagicItemPrerequisite2014>;

export const MagicItemRecord2014 = z.strictObject({
  key: DmvKey,
  name: z.string().min(1),
  list: z.enum(MAGIC_ITEM_LISTS_2014),
  type: z.enum(MAGIC_ITEM_TYPES_2014),
  subtype: z.string().min(1).optional(),
  /** Absent on a custom item that does not say it. */
  rarity: z.enum(MAGIC_ITEM_RARITIES_2014).optional(),
  attunement: z.boolean(),
  attunementRequirement: z.string().min(1).optional(),
  prerequisites: z.array(MagicItemPrerequisite2014).min(1).optional(),
  description: z.string().optional(),
  summary: z.string().optional(),
  weight: z.number().min(0).optional(),
  cost: z.number().min(0).optional(),
  baseArmor: DmvKey.optional(),
  baseWeapon: DmvKey.optional(),
  baseKey: DmvKey.optional(),
  weapon: MagicWeaponDetails2014.optional(),
  armor: MagicArmorDetails2014.optional(),
  magicalAcBonus: z.int().optional(),
  magicalAttackBonus: z.int().optional(),
  magicalDamageBonus: z.int().optional(),
  magicalDamageType: DmvKey.optional(),
  magicalFinesse: z.boolean().optional(),
  uses: ItemUses.optional(),
  consumed: z.boolean().optional(),
  "orc-alchemy.items/uses": ItemUses.optional(),
  "orc-alchemy.items/consumed": z.boolean().optional(),
  replacesEngineFeatures: z.array(z.string().min(1)).min(1).optional(),
  traits: z.array(MagicItemTrait2014).min(1).optional(),
  modifiers: z.array(MagicItemModifier2014).min(1).optional(),
});
export type MagicItemRecord2014 = z.infer<typeof MagicItemRecord2014>;

// Reference catalogs.

export const AbilityRecord2014 = z.strictObject({
  key: Ability,
  name: z.string().min(1),
  abbr: z.string().min(1),
});

export const SkillRecord2014 = z.strictObject({
  key: SkillKey,
  name: z.string().min(1),
  ability: Ability,
});

export const DamageTypeRecord2014 = z.strictObject({
  key: DmvKey,
  name: z.string().min(1),
});

export const ConditionRecord2014 = z.strictObject({
  key: DmvKey,
  name: z.string().min(1),
  rules: z.array(z.string().min(1)).min(1),
});

export const LanguageRecord2014 = z.strictObject({
  key: DmvKey,
  name: z.string().min(1),
  exotic: z.boolean(),
});

export const ToolRecord2014 = z.strictObject({
  key: DmvKey,
  name: z.string().min(1),
  toolCategory: z.enum(TOOL_CATEGORIES_2014),
  weight: z.number().min(0).optional(),
  cost: z.number().min(0).optional(),
});

export const WeaponPropertyRecord2014 = z.strictObject({
  key: DmvKey,
  name: z.string().min(1),
});

export const SizeRecord2014 = z.strictObject({
  key: Size,
  name: z.string().min(1),
  carryFactor: z.number().positive(),
});

export const CreatureTypeRecord2014 = z.strictObject({
  key: DmvKey,
  name: z.string().min(1),
});

export const AlignmentRecord2014 = z.strictObject({
  key: DmvKey,
  name: z.string().min(1),
  kind: z.enum(["character", "monster"]),
});

export const ChallengeRatingRecord2014 = z.strictObject({
  key: DmvKey,
  value: z.number().min(0),
  label: z.string().min(1),
  xp: z.int().min(0),
});

export const MagicItemTypeRecord2014 = z.strictObject({
  key: z.enum(MAGIC_ITEM_TYPES_2014),
  name: z.string().min(1),
});

export const MagicItemRarityRecord2014 = z.strictObject({
  key: z.enum(MAGIC_ITEM_RARITIES_2014),
  name: z.string().min(1),
});

export const FeatPrerequisiteRecord2014 = z.strictObject({
  /** DMV prerequisite key (includes namespaced ability keys such as `orcpub.dnd.e5.character/str`). */
  key: z.string().min(1),
  name: z.string().min(1),
});

export const ExhaustionLevel2014 = z.strictObject({
  level: z.int().min(1).max(6),
  text: z.string().min(1),
});
export type ExhaustionLevel2014 = z.infer<typeof ExhaustionLevel2014>;

// Spells (ORC-540).

export const SPELL_SCHOOLS_2014 = ["abjuration", "conjuration", "divination", "enchantment", "evocation", "illusion", "necromancy", "transmutation"] as const;
export type SpellSchool2014 = (typeof SPELL_SCHOOLS_2014)[number];

export const SpellComponents2014 = z.strictObject({
  verbal: z.boolean(),
  somatic: z.boolean(),
  material: z.boolean(),
  materialComponent: z.string().min(1).optional(),
});
export type SpellComponents2014 = z.infer<typeof SpellComponents2014>;

export const SpellAttackScaling2014 = z.strictObject({
  mode: z.enum(["dice", "beams"]),
  perTier: z.int().min(1),
  tiers: z.array(z.int().min(1)).min(1),
});
export type SpellAttackScaling2014 = z.infer<typeof SpellAttackScaling2014>;

export const SpellAttackData2014 = z.strictObject({
  kind: z.enum(["attack", "save"]),
  attackType: z.enum(["melee", "ranged"]).optional(),
  save: Ability.optional(),
  damage: WeaponDamage2014.optional(),
  scaling: SpellAttackScaling2014.optional(),
});
export type SpellAttackData2014 = z.infer<typeof SpellAttackData2014>;

export const SpellRecord2014 = z.strictObject({
  key: DmvKey,
  name: z.string().min(1),
  level: z.int().min(0).max(9),
  school: z.enum(SPELL_SCHOOLS_2014),
  /** This text, the range, the duration and the description are empty when a homebrew pack does not have them. */
  castingTime: z.string(),
  range: z.string(),
  components: SpellComponents2014,
  duration: z.string(),
  concentration: z.boolean(),
  ritual: z.boolean(),
  description: z.string(),
  higherLevels: z.string().min(1).optional(),
  classes: z.array(DmvKey),
  attack: SpellAttackData2014.optional(),
});
export type SpellRecord2014 = z.infer<typeof SpellRecord2014>;

/** Schema for each record list in a 2014 pack. */
export const RECORD_SCHEMAS_2014 = {
  equipment: EquipmentRecord2014,
  weapons: WeaponRecord2014,
  armor: ArmorRecord2014,
  treasure: TreasureRecord2014,
  magicItems: MagicItemRecord2014,
  abilities: AbilityRecord2014,
  skills: SkillRecord2014,
  damageTypes: DamageTypeRecord2014,
  conditions: ConditionRecord2014,
  languages: LanguageRecord2014,
  tools: ToolRecord2014,
  weaponProperties: WeaponPropertyRecord2014,
  sizes: SizeRecord2014,
  creatureTypes: CreatureTypeRecord2014,
  alignments: AlignmentRecord2014,
  challengeRatings: ChallengeRatingRecord2014,
  magicItemTypes: MagicItemTypeRecord2014,
  magicItemRarities: MagicItemRarityRecord2014,
  featPrerequisites: FeatPrerequisiteRecord2014,
  classes: ClassRecord2014Schema,
  subclasses: SubclassRecord2014Schema,
  races: RaceRecord2014Schema,
  subraces: SubraceRecord2014Schema,
  backgrounds: BackgroundRecord2014Schema,
  feats: FeatRecord2014Schema,
  spells: SpellRecord2014,
  invocations: InvocationRecord2014Schema,
  boons: BoonRecord2014Schema,
  monsters: MonsterRecord2014Schema,
} as const satisfies Record<RecordType2014, z.ZodType>;

/** Record type map for a 2014 pack. */
export type Records2014 = {
  [K in RecordType2014]: z.infer<(typeof RECORD_SCHEMAS_2014)[K]>;
};
export type AnyRecord2014 = Records2014[RecordType2014];

export const Envelope2014 = z.object({
  format: z.literal(FORMAT),
  version: z.int().min(1).max(CURRENT_VERSION),
  rules: z.literal("2014"),
  pack: PackInfo,
});

/** A validated 2014 (SRD 5.1) content pack. */
export type Pack2014 = z.infer<typeof Envelope2014> & {
  [T in RecordType2014]: Records2014[T][];
} & {
  exhaustionLevels: ExhaustionLevel2014[];
  deathSaveRules: string[];
};
