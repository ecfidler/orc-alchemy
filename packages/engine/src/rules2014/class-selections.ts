// Contract C3 2014 class selection helpers: multiclass prerequisites, 20-level
// cap, per-level Hit Points, ASI-or-Feat, starting equipment, and option pools
// (ORC-240, docs/design/2014-engine.md).

import type { Modifier, ModifierOptions, OptionModifier } from "../core/modifiers.ts";
import { type Option, option, type Prereq, type Selection, selection } from "../core/template.ts";
import type {
  ClassChoiceSpec2014,
  ClassOptionPool2014,
  ClassRecord2014,
  EquipmentGrant2014,
  EquipmentRecord2014,
  FutureRecord2014,
  StartingEquipmentChoice2014,
  StartingEquipmentOption2014,
  StartingEquipmentPool2014,
} from "../format/srd51-schema.ts";
import { normalizeCoins } from "./base-rules.ts";
import {
  ABILITIES_2014,
  ABILITY_CAP_2014,
  type Ability2014,
  type AbilityScores2014,
  ADD_ORDER_2014,
  averageHitPoints2014,
  type Built2014,
  COIN_KEYS,
  type CoinType,
  type HitPointRoll2014,
  type InventoryItem2014,
  MAX_CHARACTER_LEVEL_2014,
  m2014,
  SKILLS_2014,
  type Skill2014,
} from "./built.ts";
import { isProficient2014 } from "./combat.ts";
import { type Content2014, findRecord2014, grantFor2014, layerOf2014, recordsOf2014 } from "./content.ts";
import { armorStatsOf2014, expandPackRows2014, weaponStatsOf2014 } from "./equipment.ts";
import type { PendingFeature2014 } from "./resources.ts";
import { spellPoolOptions2014 } from "./spellcasting.ts";

/** Minimum ability score required to multiclass into or out of a 2014 class. */
export const MULTICLASS_MINIMUM_2014 = 13;

/** Display names of the six 2014 abilities. */
export const ABILITY_NAMES_2014: Readonly<Record<Ability2014, string>> = {
  str: "Strength",
  dex: "Dexterity",
  con: "Constitution",
  int: "Intelligence",
  wis: "Wisdom",
  cha: "Charisma",
};

type StringListKey2014 =
  | "armorProficiencies"
  | "weaponProficiencies"
  | "toolProficiencies"
  | "skillProficiencies"
  | "languages"
  | "resistances"
  | "immunities"
  | "conditionImmunities"
  | "savingThrowProficiencies";

/** Appends `item` to a string-list key without duplicating values while preserving grant contributions. */
export function addUnique2014<K extends StringListKey2014>(key: K, item: Built2014[K][number], options: ModifierOptions<Built2014> = {}): Modifier<Built2014> {
  return m2014.update(key, (items) => ((items as readonly unknown[]).includes(item) ? items : ([...items, item] as Built2014[K])), options);
}

/** Formats a bare key as a readable title fallback when a catalog entry is absent. */
export function titleFromKey2014(key: string): string {
  return key
    .split("-")
    .map((part) => (part ? part[0].toUpperCase() + part.slice(1) : ""))
    .join(" ");
}

/** Looks up the display name of a skill from `content` with a formatted fallback. */
export function skillName2014(content: Content2014, skill: Skill2014): string {
  return findRecord2014(content, "skills", skill)?.name ?? titleFromKey2014(skill);
}

// Multiclass prerequisites and 20-level total cap.

/** Whether `abilities` satisfy a class's `primaryAbility` multiclass requirement (13+). */
export function meetsPrimaryAbility2014(abilities: AbilityScores2014, primary: ClassRecord2014["primaryAbility"]): boolean {
  if (primary === undefined) return true;
  if (Array.isArray(primary)) return primary.every((ability) => abilities[ability] >= MULTICLASS_MINIMUM_2014);
  return primary.from.filter((ability) => abilities[ability] >= MULTICLASS_MINIMUM_2014).length >= primary.choose;
}

/** Human-readable label for a class's multiclass ability requirement. */
export function primaryAbilityLabel2014(primary: NonNullable<ClassRecord2014["primaryAbility"]>): string {
  const fmt = (ability: Ability2014) => `${ABILITY_NAMES_2014[ability]} ${MULTICLASS_MINIMUM_2014}`;
  if (Array.isArray(primary)) return primary.map(fmt).join(" and ");
  if (primary.choose === 1) return primary.from.map(fmt).join(" or ");
  return `${primary.choose} of ${primary.from.map(fmt).join(", ")}`;
}

function failedPrimary(abilities: AbilityScores2014, primary: NonNullable<ClassRecord2014["primaryAbility"]>): Ability2014[] {
  if (Array.isArray(primary)) return primary.filter((ability) => abilities[ability] < MULTICLASS_MINIMUM_2014);
  return meetsPrimaryAbility2014(abilities, primary) ? [] : primary.from.filter((ability) => abilities[ability] < MULTICLASS_MINIMUM_2014);
}

function currentClassFailures(content: Content2014, classKey: string, built: Built2014): Ability2014[] {
  const required: Ability2014[] = [];
  for (const key of built.classes) {
    if (key === classKey) continue;
    const primary = findRecord2014(content, "classes", key)?.primaryAbility;
    if (!primary || meetsPrimaryAbility2014(built.abilities, primary)) continue;
    for (const a of failedPrimary(built.abilities, primary)) if (!required.includes(a)) required.push(a);
  }
  return required;
}

/** Multiclass ability prerequisites (13+) and 20-level total cap on a 2014 class option. */
export function classMulticlassPrereqs2014(content: Content2014, classKey: string, record: ClassRecord2014): Prereq<Built2014>[] {
  const prereqs: Prereq<Built2014>[] = [];
  const { primaryAbility } = record;
  if (primaryAbility !== undefined) {
    const label = primaryAbilityLabel2014(primaryAbility);
    const required = Array.isArray(primaryAbility) ? [...primaryAbility] : [...primaryAbility.from];
    prereqs.push({
      label,
      canChoose: (b) => b.classes.length === 0 || meetsPrimaryAbility2014(b.abilities, primaryAbility),
      stillValid: (b) => b.classes.length <= 1 || meetsPrimaryAbility2014(b.abilities, primaryAbility),
      failure: (b) => {
        const failed = failedPrimary(b.abilities, primaryAbility);
        return { code: "ability-minimum", label, ...(failed[0] ? { ability: failed[0] } : {}), minimum: MULTICLASS_MINIMUM_2014, required };
      },
    });
  }
  prereqs.push({
    label: "Ability prerequisites of current classes",
    canChoose: (b) =>
      b.classes.length === 0 ||
      b.classes.filter((k) => k !== classKey).every((k) => meetsPrimaryAbility2014(b.abilities, findRecord2014(content, "classes", k)?.primaryAbility)),
    stillValid: () => true,
    failure: (b) => {
      const required = currentClassFailures(content, classKey, b);
      return {
        code: "ability-minimum",
        label: "Ability prerequisites of current classes",
        ...(required[0] ? { ability: required[0] } : {}),
        minimum: MULTICLASS_MINIMUM_2014,
        ...(required.length ? { required } : {}),
      };
    },
  });
  prereqs.push({
    label: `Total character level ${MAX_CHARACTER_LEVEL_2014} or less`,
    canChoose: (b) => b.totalLevel < MAX_CHARACTER_LEVEL_2014,
    stillValid: () => true,
    failure: { code: "max-level", maxLevel: MAX_CHARACTER_LEVEL_2014 },
  });
  return prereqs;
}

/** Prerequisite capping a character's total level across all classes at 20. */
export function maxTotalLevelPrereq2014(): Prereq<Built2014> {
  return {
    label: `Total character level ${MAX_CHARACTER_LEVEL_2014} or less`,
    canChoose: (b) => b.totalLevel < MAX_CHARACTER_LEVEL_2014,
    stillValid: (b) => b.totalLevel <= MAX_CHARACTER_LEVEL_2014,
    failure: { code: "max-level", maxLevel: MAX_CHARACTER_LEVEL_2014 },
  };
}

// Per-level Hit Points (supports both lifecycle `setLevelHitPoints` and legacy C3 `hit-points`).

/** Replaces an existing `(classKey, level)` roll entry in place or appends a new one to prevent double-counting. */
export function upsertHitPointRoll2014(rolls: readonly HitPointRoll2014[], entry: HitPointRoll2014): HitPointRoll2014[] {
  const index = rolls.findIndex((r) => r.classKey === entry.classKey && r.level === entry.level);
  return index >= 0 ? rolls.with(index, entry) : [...rolls, entry];
}

function positiveInt(value: unknown): number | undefined {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 ? value : undefined;
}

/** Base level-option modifier computing default or `setLevelHitPoints`-rolled HP for `(classKey, level)`. */
export function levelHitPointsModifier2014(classKey: string, className: string, level: number, hitDie: number): OptionModifier<Built2014> {
  const avg = averageHitPoints2014(hitDie);
  return m2014.deferred((value) => {
    const rolled = positiveInt(value);
    return m2014.update(
      "hitPointRolls",
      (rolls, q) => {
        const isFirst = level === 1 && q("classes")[0] === classKey;
        const base = isFirst ? hitDie : q("hitPointsMethod") === "rolled" && rolled !== undefined ? rolled : avg;
        return upsertHitPointRoll2014(rolls, { classKey, level, die: hitDie, base });
      },
      { deps: ["classes", "hitPointsMethod"], name: `${className} Level ${level} HP` },
    );
  }, 0);
}

/** Contract C3 `hit-points` selection (`average`, `roll`, `manual-entry`) nested under `level-N`. */
export function hitPointsSelection2014(classKey: string, className: string, level: number, hitDie: number): Selection<Built2014> {
  const avg = averageHitPoints2014(hitDie);
  const label = `Hit Points: ${className} ${level}`;
  const overrideMod = m2014.deferred((value) => {
    const base = positiveInt(value) ?? avg;
    return m2014.update("hitPointRolls", (rolls) => upsertHitPointRoll2014(rolls, { classKey, level, die: hitDie, base }), {
      order: ADD_ORDER_2014,
      name: label,
    });
  }, avg);

  return selection<Built2014>({
    key: "hit-points",
    name: label,
    kind: "hit-points",
    tags: ["class", "level", `level-${level}`],
    min: 1,
    max: 1,
    ...(level === 1 ? { prereq: (b) => b.classes[0] !== classKey } : {}),
    options: [
      option<Built2014>({ key: "average", name: "Average", modifiers: [overrideMod], autofillValue: () => avg }),
      option<Built2014>({ key: "roll", name: `Roll (1D${hitDie})`, modifiers: [overrideMod], autofillValue: (rand) => Math.floor(rand() * hitDie) + 1 }),
      option<Built2014>({ key: "manual-entry", name: "Manual Entry", modifiers: [overrideMod] }),
    ],
  });
}

// ASI-or-Feat selection.

/** Callback producing a feat option with explicit `choicePathPrefix` attribution. */
export type FeatOptionBuilder2014 = (content: Content2014, record: FutureRecord2014, choicePathPrefix: readonly string[]) => Option<Built2014>;

/** Builds the six +1 ability options for an ASI selection with `GrantSource` provenance. */
export function asiOptions2014(content: Content2014, classKey: string, level: number, choicePathPrefix: readonly string[]): Option<Built2014>[] {
  return ABILITIES_2014.map((ability) => {
    const baseGrant = grantFor2014(content, classKey, "classes", `Ability Score Improvement (Level ${level})`, { grantMode: "picked" });
    const fullGrant = { ...baseGrant, choicePath: [...choicePathPrefix, ability] };
    return option<Built2014>({
      key: ability,
      name: ABILITY_NAMES_2014[ability],
      grant: baseGrant,
      modifiers: [
        m2014.push(
          "abilityIncreases",
          { ability, amount: 1, max: ABILITY_CAP_2014, source: `${classKey}/level-${level}/asi`, grant: fullGrant },
          { name: `${ABILITY_NAMES_2014[ability]} +1`, grant: fullGrant },
        ),
      ],
    });
  });
}

/** Contract C3 `asi-or-feat` selection at an ASI level, keeping separate feat source attribution. */
export function asiOrFeatSelection2014(
  content: Content2014,
  classKey: string,
  className: string,
  level: number,
  buildFeatOption: FeatOptionBuilder2014,
): Selection<Built2014> {
  const asiPrefix = ["class", classKey, "levels", `level-${level}`, "asi-or-feat", "ability-score-improvement", "asi"];
  const featPrefix = ["class", classKey, "levels", `level-${level}`, "asi-or-feat", "feat", "feats"];
  return selection<Built2014>({
    key: "asi-or-feat",
    name: "Ability Score Improvement or Feat",
    kind: "asi-or-feat",
    tags: ["level", `level-${level}`, "asi", "ability-scores"],
    min: 1,
    max: 1,
    options: [
      option<Built2014>({
        key: "ability-score-improvement",
        name: "Ability Score Improvement",
        selections: [
          selection<Built2014>({
            key: "asi",
            name: "Ability Score Improvement",
            kind: "ability",
            tags: ["ability-scores", "ability"],
            min: 2,
            max: 2,
            multiselect: true,
            allowDuplicates: true,
            options: asiOptions2014(content, classKey, level, asiPrefix),
          }),
        ],
      }),
      option<Built2014>({
        key: "feat",
        name: "Feat",
        selections: [
          selection<Built2014>({
            key: "feats",
            name: `${className} Level ${level} Feat`,
            kind: "feat",
            tags: ["feat", "feats", "level", `level-${level}`],
            min: 1,
            max: 1,
            options: () => recordsOf2014(content, "feats").map(({ record }) => buildFeatOption(content, record, featPrefix)),
          }),
        ],
      }),
    ],
  });
}

// Starting equipment grants, pools, and choices.

function itemRow(
  rec: { key: string; name: string; weight?: number },
  list: string,
  quantity: number,
  layer: InventoryItem2014["layer"],
  extra: Partial<InventoryItem2014> = {},
): InventoryItem2014 {
  return { key: rec.key, name: rec.name, list, quantity, ...(rec.weight !== undefined ? { weight: rec.weight } : {}), layer, ...extra };
}

function singleGrantModifiers(content: Content2014, grant: EquipmentGrant2014, gate: ModifierOptions<Built2014>): Modifier<Built2014>[] {
  const qty = grant.quantity ?? 1;
  const pushInv = (row: InventoryItem2014) => m2014.push("inventory", row, gate);
  if (grant.list === "weapons") {
    const rec = findRecord2014(content, "weapons", grant.key);
    if (!rec) return [pushInv({ key: grant.key, name: titleFromKey2014(grant.key), list: "weapons", quantity: qty, equipped: true })];
    return [
      m2014.push("weapons", weaponStatsOf2014(rec), gate),
      pushInv(itemRow(rec, "weapons", qty, layerOf2014(content, grant.key, "weapons").layer, { equipped: true })),
    ];
  }
  if (grant.list === "armor") {
    const rec = findRecord2014(content, "armor", grant.key);
    if (!rec) return [pushInv({ key: grant.key, name: titleFromKey2014(grant.key), list: "armor", quantity: qty, equipped: true })];
    const stats = armorStatsOf2014(rec);
    const equip =
      rec.category === "shield"
        ? [m2014.set("shield", rec.key, gate), m2014.set("shieldStats", stats, gate)]
        : [m2014.set("wornArmor", rec.key, gate), m2014.set("wornArmorStats", stats, gate)];
    return [
      ...equip,
      m2014.push("carriedArmors", stats, gate),
      pushInv(itemRow(rec, "armor", qty, layerOf2014(content, grant.key, "armor").layer, { equipped: true })),
    ];
  }
  if (grant.list === "treasure") {
    const rec = findRecord2014(content, "treasure", grant.key);
    if (rec?.kind === "coin" && (COIN_KEYS as readonly string[]).includes(grant.key)) {
      const coin = grant.key as CoinType;
      return [m2014.update("coins", (cur) => ({ ...normalizeCoins(cur), [coin]: normalizeCoins(cur)[coin] + qty }), gate)];
    }
    return [pushInv({ key: grant.key, name: rec?.name ?? titleFromKey2014(grant.key), list: "treasure", quantity: qty, weight: 0 })];
  }
  const rec = findRecord2014(content, "equipment", grant.key);
  if (!rec) return [pushInv({ key: grant.key, name: titleFromKey2014(grant.key), list: "equipment", quantity: qty })];
  const { layer } = layerOf2014(content, grant.key, "equipment");
  if (rec.category === "pack" && rec.contents) {
    const rows = expandPackRows2014(content, rec, qty, layer);
    return [m2014.update("inventory", (items) => [...items, ...rows], gate)];
  }
  return [
    pushInv(
      itemRow(rec, "equipment", qty, layer, { ...(rec.uses ? { uses: rec.uses } : {}), ...(rec.consumed !== undefined ? { consumed: rec.consumed } : {}) }),
    ),
  ];
}

/** Converts fixed or chosen `EquipmentGrant2014` entries into `Built2014` inventory/weapon/armor modifiers. */
export function equipmentGrantModifiers2014(
  content: Content2014,
  grants: readonly EquipmentGrant2014[],
  gate: ModifierOptions<Built2014> = {},
): Modifier<Built2014>[] {
  return grants.flatMap((grant) => singleGrantModifiers(content, grant, gate));
}

const EQUIP_POOL_CATEGORIES: Partial<Record<StartingEquipmentPool2014, EquipmentRecord2014["category"]>> = {
  "musical-instruments": "musical-instrument",
  "artisans-tools": "artisans-tools",
  "gaming-sets": "gaming-set",
  "holy-symbols": "holy-symbol",
  "arcane-foci": "arcane-focus",
  "druidic-foci": "druidic-focus",
  packs: "pack",
};

function resolveEquipmentPool2014(content: Content2014, pool: StartingEquipmentPool2014): StartingEquipmentOption2014[] {
  const equipCategory = EQUIP_POOL_CATEGORIES[pool];
  if (equipCategory) {
    return recordsOf2014(content, "equipment")
      .filter(({ record }) => record.category === equipCategory)
      .map(({ key, record }) => ({ key, name: record.name, items: [{ list: "equipment", key }] }));
  }
  const wantCategory = pool.startsWith("simple") ? "simple" : "martial";
  const meleeOnly = pool.includes("melee");
  return recordsOf2014(content, "weapons")
    .filter(({ record }) => record.category === wantCategory && (!meleeOnly || record.melee))
    .map(({ key, record }) => ({ key, name: record.name, items: [{ list: "weapons", key }] }));
}

function buildStartingEquipmentChoice(
  content: Content2014,
  classKey: string,
  choice: StartingEquipmentChoice2014,
  inheritFirstClass: boolean,
): Selection<Built2014> {
  const onlyFirst = choice.onlyFirstClass ?? inheritFirstClass;
  const gate: ModifierOptions<Built2014> = onlyFirst ? { deps: ["classes"], when: (q) => q("classes")[0] === classKey } : {};
  const rawOptions = [...(choice.options ?? []), ...(choice.pool ? resolveEquipmentPool2014(content, choice.pool) : [])];
  const options: Option<Built2014>[] =
    choice.includeNone && !rawOptions.some((o) => o.key === "none") ? [option<Built2014>({ key: "none", name: "None" })] : [];
  for (const opt of rawOptions) {
    const req = opt.requiresProficiency;
    const reqWeapon = req?.list === "weapons" ? findRecord2014(content, "weapons", req.key) : undefined;
    const prereqs: Prereq<Built2014>[] = req
      ? [
          {
            label: `Proficiency with ${titleFromKey2014(req.key)}`,
            canChoose: (b) =>
              req.list === "armor"
                ? b.armorProficiencies.includes(req.key)
                : reqWeapon
                  ? isProficient2014(reqWeapon, b.weaponProficiencies)
                  : b.weaponProficiencies.includes(req.key),
            failure: { code: "proficiency", label: `Proficiency with ${titleFromKey2014(req.key)}`, required: req.key },
          },
        ]
      : [];
    options.push(
      option<Built2014>({
        key: opt.key,
        name: opt.name,
        modifiers: opt.none || !opt.items?.length ? [] : equipmentGrantModifiers2014(content, opt.items, gate),
        selections: (opt.choices ?? []).map((nested) => buildStartingEquipmentChoice(content, classKey, nested, onlyFirst)),
        prereqs,
      }),
    );
  }
  return selection<Built2014>({
    key: choice.selectionKey,
    name: choice.name,
    kind: "equipment",
    tags: [classKey, "equipment", "starting-equipment"],
    min: choice.min ?? 1,
    max: choice.max ?? 1,
    multiselect: choice.multiselect,
    ...(choice.allowDuplicates ? { allowDuplicates: true } : {}),
    ...(onlyFirst ? { prereq: (b) => b.classes[0] === classKey } : {}),
    options,
  });
}

/** Builds all first-class-gated starting equipment selections for `classKey`. */
export function buildStartingEquipmentSelections2014(
  content: Content2014,
  classKey: string,
  choices: readonly StartingEquipmentChoice2014[],
): Selection<Built2014>[] {
  return choices.map((choice) => buildStartingEquipmentChoice(content, classKey, choice, true));
}

// Generic `ClassOptionPool2014` option builders (skills, expertise, tools, languages, spells, invocations, boons, asi).

export interface PoolContext2014 {
  content: Content2014;
  classKey: string;
  choice: ClassChoiceSpec2014;
  subclassKey?: string;
  gate: ModifierOptions<Built2014>;
  recordKey: string;
  recordType: string;
}

function proficiencyOption<K extends "skillProficiencies" | "toolProficiencies" | "languages">(
  ctx: PoolContext2014,
  field: K,
  grantPrefix: string,
  key: Built2014[K][number],
  name: string,
  prereqs: Prereq<Built2014>[] = [],
): Option<Built2014> {
  const grant = grantFor2014(ctx.content, ctx.recordKey, ctx.recordType, ctx.choice.name, { grantKey: `${grantPrefix}:${key}`, grantMode: "picked" });
  return option<Built2014>({ key, name, grant, modifiers: [addUnique2014(field, key, { ...ctx.gate, name: ctx.choice.name, grant })], prereqs });
}

function needProfPrereq(label: string, required: string, check: (built: Built2014) => boolean): Prereq<Built2014> {
  return { label, canChoose: check, failure: { code: "proficiency", label, required } };
}

function buildExpertiseOptions(ctx: PoolContext2014, pool: Extract<ClassOptionPool2014, { kind: "expertise" }>): Option<Built2014>[] {
  const options: Option<Built2014>[] = (pool.from ?? (Object.keys(SKILLS_2014) as Skill2014[])).map((skill) => {
    const name = skillName2014(ctx.content, skill);
    return option<Built2014>({
      key: skill,
      name,
      grant: grantFor2014(ctx.content, ctx.recordKey, ctx.recordType, ctx.choice.name, { grantKey: `expertise:${skill}`, grantMode: "picked" }),
      modifiers: [m2014.push("expertise", skill, { ...ctx.gate, name: ctx.choice.name })],
      prereqs: [
        needProfPrereq(`Proficiency in ${name}`, skill, (b) => b.skillProficiencies.includes(skill)),
        {
          label: `Not already expert in ${name}`,
          canChoose: (b) => !b.expertise.includes(skill),
          stillValid: (b) => b.expertise.filter((s) => s === skill).length <= 1,
          failure: { code: "already-taken", label: `Already has expertise in ${name}`, required: skill },
        },
      ],
    });
  });
  if (pool.includeThievesTools) {
    const feat: PendingFeature2014 = {
      id: `class/${ctx.classKey}/expertise-thieves-tools`,
      name: "Expertise (Thieves' Tools)",
      text: "Your proficiency bonus is doubled for any ability check you make that uses thieves' tools.",
      source: ctx.subclassKey ? `${ctx.classKey}/${ctx.subclassKey}` : ctx.classKey,
      classKey: ctx.classKey,
      ...(ctx.subclassKey ? { subclassKey: ctx.subclassKey } : {}),
      level: ctx.choice.level,
      ...(ctx.choice.pickGroup ? { pickGroup: ctx.choice.pickGroup } : {}),
      section: "trait",
    };
    options.push(
      option<Built2014>({
        key: "thieves-tools",
        name: "Thieves' Tools",
        modifiers: [m2014.push("pendingFeatures", feat, { ...ctx.gate, name: feat.name })],
        prereqs: [needProfPrereq("Proficiency in Thieves' Tools", "thieves-tools", (b) => b.toolProficiencies.includes("thieves-tools"))],
      }),
    );
  }
  return options;
}

/** Builds `Option<Built2014>[]` for non-record `ClassOptionPool2014` kinds (skills, expertise, tools, languages, spells, asi). */
export function buildChoicePoolOptions2014(
  ctx: PoolContext2014,
  pool: Exclude<ClassOptionPool2014, { kind: "invocations" } | { kind: "boons" }>,
): Option<Built2014>[] {
  if (pool.kind === "skills") {
    return (pool.from ?? (Object.keys(SKILLS_2014) as Skill2014[])).map((skill) => {
      const name = skillName2014(ctx.content, skill);
      return proficiencyOption(ctx, "skillProficiencies", "skill", skill, name, [
        {
          label: `Not already proficient in ${name}`,
          canChoose: (b) => !b.skillProficiencies.includes(skill),
          stillValid: () => true,
          failure: { code: "already-proficient", label: `Already proficient in ${name}`, required: skill },
        },
      ]);
    });
  }
  if (pool.kind === "expertise") return buildExpertiseOptions(ctx, pool);
  if (pool.kind === "tools") {
    const entries = pool.keys
      ? pool.keys.map((key) => ({
          key,
          name: findRecord2014(ctx.content, "tools", key)?.name ?? findRecord2014(ctx.content, "equipment", key)?.name ?? titleFromKey2014(key),
        }))
      : recordsOf2014(ctx.content, "tools")
          .filter(({ record }) => !pool.categories || pool.categories.includes(record.toolCategory))
          .map(({ key, record }) => ({ key, name: record.name }));
    return entries.map(({ key, name }) => proficiencyOption(ctx, "toolProficiencies", "tool", key, name));
  }
  if (pool.kind === "languages") {
    return recordsOf2014(ctx.content, "languages")
      .filter(({ record }) => pool.includeExotic !== false || !record.exotic)
      .map(({ key, record }) => proficiencyOption(ctx, "languages", "language", key, record.name));
  }
  if (pool.kind === "spells") return spellPoolOptions2014(ctx.content, ctx.classKey, ctx.choice.selectionKey, ctx.choice.name, pool, ctx.gate);
  return asiOptions2014(ctx.content, ctx.classKey, ctx.choice.level, ["class", ctx.classKey, ctx.choice.selectionKey]);
}
