// Shared 2014 origin mechanics, dynamic Dragonborn Breath Weapon (ORC-495),
// and declarative origin choice/pool builders (ORC-541).

import type { Modifier, ModifierGrant, ModifierOptions } from "../core/modifiers.ts";
import { nameToKey, type Option, option, type Prereq, type Selection, selection } from "../core/template.ts";
import type {
  BreathWeaponSpec2014,
  FeatureUsesSpec2014,
  OriginChoiceSpec2014,
  OriginFeatureSpec2014,
  OriginMechanics2014,
  OriginOptionChoice2014,
  OriginOptionPool2014,
} from "../format/srd51-schema.ts";
import {
  ABILITIES_2014,
  ABILITY_CAP_2014,
  type Ability2014,
  type Built2014,
  m2014,
  type OriginSlotKind2014,
  type SpecialAttack2014,
  type SpecialSpeedKind2014,
} from "./built.ts";
import { ABILITY_NAMES_2014, type FeatOptionBuilder2014 } from "./class-selections.ts";
import { type Content2014, grantFor2014, recordsOf2014 } from "./content.ts";
import {
  choiceSlotScope2014,
  grantSlotId2014,
  isRaceRecord2014,
  nestedOriginContext2014,
  type OriginSlotScope2014,
  type OriginSlots2014,
  originPoolOptions2014,
  originSlotSelections2014,
  originSlots2014,
  raceAbilityGrantKey2014,
  unlessSwapped2014,
} from "./custom-origin.ts";
import { ID_KIND } from "./id-kinds.ts";
import { bonusMechanics2014 } from "./origin-bonuses.ts";
import {
  addUnique2014,
  grantSkillModifiers2014,
  grantToolModifiers2014,
  languagePoolOptions2014,
  skillPoolOptions2014,
  toolPoolOptions2014,
  weaponPoolOptions2014,
} from "./pool-helpers.ts";
import { type PendingFeature2014, stepAt2014 } from "./resources.ts";
import { buildCantripDamageBonusModifiers2014, buildInnateSpellModifiers2014, unknownSpellPrereq2014 } from "./spell-helpers.ts";

const DEFAULT_BREATH_TIERS_2014 = [
  { from: 1, value: 2 },
  { from: 6, value: 3 },
  { from: 11, value: 4 },
  { from: 16, value: 5 },
] as const;

const ORIGIN_POOL_KIND_DEFAULTS: Readonly<Record<OriginOptionPool2014["kind"], string>> = {
  skills: "skill",
  tools: "tool",
  languages: "language",
  weapons: "weapon",
  asi: "ability",
  feats: "feat",
  "innate-spells": "spell",
};

/** Context shared when compiling origin mechanics and nested origin choices. */
export interface OriginContext2014 {
  content: Content2014;
  recordKey: string;
  recordType: "races" | "subraces" | "backgrounds" | "feats" | "classes" | "subclasses";
  /** The race of a subrace, or the class of a subclass. */
  parentKey?: string;
  sourceKey: string;
  sourceName: string;
  idPrefix: string;
  choicePath: readonly string[];
  /** Set under a race or subrace, whose grants have Custom Origin slots. */
  slots?: OriginSlotScope2014;
}

function normalizeFeatureUses(uses: OriginFeatureSpec2014["uses"]): FeatureUsesSpec2014 | undefined {
  if (!uses) return undefined;
  if (typeof uses.amount === "object") return uses as FeatureUsesSpec2014;
  return {
    amount: uses.amount === "unlimited" ? { kind: "table", steps: [{ from: 1, value: "unlimited" }] } : { kind: "number", value: uses.amount },
    recharge: uses.recharge,
  };
}

function toPendingFeature(ctx: OriginContext2014, spec: OriginFeatureSpec2014): PendingFeature2014 {
  const slug = spec.key ?? nameToKey(spec.name);
  const uses = normalizeFeatureUses(spec.uses);
  return {
    id: spec.id ?? `${ctx.idPrefix}/${slug}`,
    name: spec.name,
    text: spec.text,
    source: spec.source ?? ctx.sourceKey,
    ...(spec.level !== undefined ? { level: spec.level } : {}),
    ...(spec.pickGroup !== undefined ? { pickGroup: spec.pickGroup } : {}),
    section: spec.section ?? "trait",
    ...(uses ? { uses } : {}),
  };
}

/** The parts of a breath weapon with a default. A choice whose options give the weapon has only these. */
export function breathWeaponOf2014({ key, name, dcAbility, die, tiers, recharge }: Partial<BreathWeaponSpec2014> = {}) {
  return {
    key: key ?? "breath-weapon",
    name: name ?? "Breath Weapon",
    dcAbility: dcAbility ?? "con",
    die: die ?? 6,
    tiers: tiers ?? DEFAULT_BREATH_TIERS_2014,
    recharge: recharge ?? "short-rest",
  };
}

/** Compiles a dynamic level-scaled breath weapon into both an area `SpecialAttack2014` and an action `Feature2014` (ORC-495). */
export function buildBreathWeaponModifiers2014(raceKey: string, spec: BreathWeaponSpec2014): Modifier<Built2014>[] {
  const { key, name, dcAbility, die, tiers, recharge } = breathWeaponOf2014(spec);
  const shapeText =
    spec.area.shape === "line" && spec.area.width ? `${spec.area.width} by ${spec.area.size} ft. line` : `${spec.area.size} ft. ${spec.area.shape}`;
  const text =
    spec.text ??
    `Exhale ${spec.damageType} energy in a ${shapeText} (${ABILITY_NAMES_2014[spec.save]} save, DC 8 + ${dcAbility.toUpperCase()} modifier + proficiency bonus; half damage on a success).`;

  const attackMod = m2014.push(
    "specialAttacks",
    (q): SpecialAttack2014 => {
      const level = Math.max(1, q("totalLevel"));
      const diceCount = stepAt2014(tiers, level) ?? 2;
      const saveDc = 8 + q("abilityModifiers")[dcAbility] + q("proficiencyBonus");
      return {
        key,
        name,
        source: raceKey,
        kind: "area",
        damage: `${diceCount}d${die}`,
        damageType: spec.damageType,
        save: spec.save,
        saveDc,
        halfOnSave: true,
        area: spec.area,
        text,
      };
    },
    { deps: ["totalLevel", "abilityModifiers", "proficiencyBonus"], name },
  );

  const featureMod = m2014.push(
    "pendingFeatures",
    {
      id: `${ID_KIND.race}/${raceKey}/${key}`,
      name,
      text,
      source: raceKey,
      section: "action",
      uses: { amount: { kind: "number", value: 1 }, recharge },
    } satisfies PendingFeature2014,
    { name },
  );

  return [attackMod, featureMod];
}

function applyIdentityAndDefenseMechanics(ctx: OriginContext2014, mech: OriginMechanics2014): Modifier<Built2014>[] {
  const name = ctx.sourceName;
  const mods: Modifier<Built2014>[] = [];
  if (mech.size) mods.push(m2014.set("size", mech.size, { name }));
  if (mech.creatureType) mods.push(m2014.set("creatureType", mech.creatureType, { name }));
  if (mech.speed !== undefined) mods.push(m2014.set("speed", mech.speed, { name }));
  if (mech.speeds) {
    for (const [kind, value] of Object.entries(mech.speeds) as [SpecialSpeedKind2014, number | undefined][]) {
      if (value === undefined) continue;
      mods.push(m2014.update("speeds", (cur) => ({ ...cur, [kind]: Math.max(cur[kind] ?? 0, value) }), { name }));
    }
  }
  if (mech.darkvision !== undefined) {
    const dv = mech.darkvision;
    mods.push(m2014.update("darkvision", (cur) => Math.max(cur, dv), { name }));
  }
  if (mech.hpPerLevel !== undefined) {
    mods.push(m2014.push("hpPerLevelBonuses", { classKey: "*", amount: mech.hpPerLevel, source: name }, { name }));
  }
  for (const res of mech.resistances ?? []) mods.push(addUnique2014("resistances", res, { name }));
  for (const imm of mech.immunities ?? []) mods.push(addUnique2014("immunities", imm, { name }));
  for (const cond of mech.conditionImmunities ?? []) mods.push(addUnique2014("conditionImmunities", cond, { name }));
  for (const adv of mech.saveAdvantages ?? []) {
    mods.push(m2014.push("saveAdvantages", { against: adv.against, source: adv.source ?? name }, { name }));
  }
  return mods;
}

function abilityIncreaseModifiers(ctx: OriginContext2014, mech: OriginMechanics2014, slots: OriginSlots2014): Modifier<Built2014>[] {
  return (mech.abilityIncreases ?? []).map(({ ability, amount, max }, index) => {
    // Only an increase of the race can collide with a moved one.
    const extra = isRaceRecord2014(ctx.recordType)
      ? ({ parentKey: ctx.parentKey, grantKey: raceAbilityGrantKey2014(ability), grantMode: "fixed" } as const)
      : { parentKey: ctx.parentKey };
    const grant = { ...grantFor2014(ctx.content, ctx.recordKey, ctx.recordType, undefined, extra), choicePath: ctx.choicePath };
    const increase = { ability, amount, max: max ?? ABILITY_CAP_2014, source: ctx.sourceKey, grant };
    return unlessSwapped2014(slots.get(grantSlotId2014("ability", index)), m2014.push("abilityIncreases", increase, { name: ctx.sourceName, grant }));
  });
}

/** Compiles declarative `OriginMechanics2014` fields into `Built2014` modifiers. */
export function applyOriginMechanics2014(ctx: OriginContext2014, mech: OriginMechanics2014): Modifier<Built2014>[] {
  const name = ctx.sourceName;
  const slots = originSlots2014(ctx, mech);
  const profGrant = (grantKey: string) => ({
    ...grantFor2014(ctx.content, ctx.recordKey, ctx.recordType, name, { parentKey: ctx.parentKey, grantKey, grantMode: "fixed" }),
    choicePath: ctx.choicePath,
  });
  const mods: Modifier<Built2014>[] = [...applyIdentityAndDefenseMechanics(ctx, mech)];
  const swappable = (kind: OriginSlotKind2014, value: string, make: (options: { name: string; grant: ModifierGrant }) => Modifier<Built2014>[]) =>
    make({ name, grant: profGrant(`${kind}:${value}`) }).map((modifier) => unlessSwapped2014(slots.get(grantSlotId2014(kind, value)), modifier));

  mods.push(...abilityIncreaseModifiers(ctx, mech, slots));
  for (const save of mech.savingThrowProficiencies ?? []) mods.push(addUnique2014("savingThrowProficiencies", save, { name }));
  for (const skill of mech.skillProficiencies ?? []) mods.push(...swappable("skill", skill, (options) => grantSkillModifiers2014(skill, options)));
  for (const tool of mech.toolProficiencies ?? []) mods.push(...swappable("tool", tool, (options) => grantToolModifiers2014(tool, options)));
  for (const weapon of mech.weaponProficiencies ?? [])
    mods.push(...swappable("weapon", weapon, (options) => [addUnique2014("weaponProficiencies", weapon, options)]));
  for (const armor of mech.armorProficiencies ?? []) mods.push(addUnique2014("armorProficiencies", armor, { name, grant: profGrant(`armor:${armor}`) }));
  for (const lang of mech.languages ?? []) mods.push(...swappable("language", lang, (options) => [addUnique2014("languages", lang, options)]));
  for (const formula of mech.armorClassFormulas ?? []) mods.push(m2014.push("armorClassFormulas", formula, { name }));
  if (mech.twoWeaponFighting) mods.push(m2014.set("twoWeaponFighting", true, { name }));
  mods.push(...bonusMechanics2014(name, mech));
  if (mech.innateSpells?.length) mods.push(...buildInnateSpellModifiers2014(ctx.sourceKey, name, mech.innateSpells));
  if (mech.cantripDamageBonuses?.length) {
    mods.push(
      ...buildCantripDamageBonusModifiers2014(
        name,
        mech.cantripDamageBonuses.map((b) => ({ ...b, source: b.source ?? name })),
      ),
    );
  }
  for (const attack of mech.specialAttacks ?? []) mods.push(m2014.push("specialAttacks", attack, { name }));
  if (mech.breathWeapon) mods.push(...buildBreathWeaponModifiers2014(ctx.sourceKey, mech.breathWeapon));
  for (const feat of mech.features ?? []) {
    const { level = 1 } = feat;
    const gate: ModifierOptions<Built2014> = level > 1 ? { deps: ["totalLevel"], when: (q) => q("totalLevel") >= level } : {};
    mods.push(m2014.push("pendingFeatures", toPendingFeature(ctx, feat), { ...gate, name: feat.name }));
  }
  return mods;
}

/** One ability takes no more than `each` picks of the choice. `pickPath` is the path of the ability in the choice. */
function pickLimitPrereq(ability: Ability2014, pickPath: readonly string[], each: number): Prereq<Built2014> {
  const path = pickPath.join("/");
  const picksOf = (built: Built2014) => built.abilityIncreases.filter(({ grant }) => grant?.choicePath.join("/") === path).length;
  return {
    label: `Fewer than ${each} increases of ${ABILITY_NAMES_2014[ability]} from this choice`,
    canChoose: (built) => picksOf(built) < each,
    stillValid: (built) => picksOf(built) <= each,
    failure: { code: "ability-already-increased", ability },
  };
}

function buildOriginPoolOptions(
  ctx: OriginContext2014,
  choice: OriginChoiceSpec2014,
  pool: OriginOptionPool2014,
  buildFeatOption: FeatOptionBuilder2014,
): Option<Built2014>[] | (() => Option<Built2014>[]) {
  const profCtx = {
    content: ctx.content,
    recordKey: ctx.recordKey,
    parentKey: ctx.parentKey,
    recordType: ctx.recordType,
    featureName: choice.name,
  };
  const selPath = choice.ref ?? [...ctx.choicePath, choice.selectionKey];

  if (pool.kind === "skills") return skillPoolOptions2014(profCtx, pool.from);
  if (pool.kind === "tools") return toolPoolOptions2014(profCtx, pool);
  if (pool.kind === "languages") return languagePoolOptions2014(profCtx, pool);
  if (pool.kind === "weapons") return weaponPoolOptions2014(profCtx, pool);
  if (pool.kind === "asi") {
    const amount = pool.amount ?? 1;
    const max = pool.max ?? ABILITY_CAP_2014;
    return (pool.from ?? ABILITIES_2014).map((ability: Ability2014) => {
      const baseGrant = grantFor2014(ctx.content, ctx.recordKey, ctx.recordType, choice.name, { parentKey: ctx.parentKey, grantMode: "picked" });
      const fullGrant = { ...baseGrant, choicePath: [...selPath, ability] };
      return option<Built2014>({
        key: ability,
        name: ABILITY_NAMES_2014[ability],
        grant: baseGrant,
        prereqs: pool.each === undefined ? [] : [pickLimitPrereq(ability, fullGrant.choicePath, pool.each)],
        modifiers: [
          m2014.push(
            "abilityIncreases",
            { ability, amount, max, source: `${ctx.sourceKey}/${choice.selectionKey}`, grant: fullGrant },
            { name: `${ABILITY_NAMES_2014[ability]} +${amount}`, grant: fullGrant },
          ),
          ...(pool.savingThrow ? [addUnique2014("savingThrowProficiencies", ability, { name: ctx.sourceName })] : []),
        ],
      });
    });
  }
  if (pool.kind === "feats") {
    return () => recordsOf2014(ctx.content, "feats").map(({ record }) => buildFeatOption(ctx.content, record, selPath));
  }
  return recordsOf2014(ctx.content, "spells")
    .filter(({ record }) => {
      if (!pool.anyClass && pool.classKey && !record.classes.includes(pool.classKey)) return false;
      if (pool.cantripsOnly && record.level !== 0) return false;
      if (pool.exactLevel !== undefined && record.level !== pool.exactLevel) return false;
      if (pool.maxLevel !== undefined && record.level > pool.maxLevel) return false;
      if (pool.attackRoll && record.attack?.kind !== "attack") return false;
      return !pool.ritualOnly || record.ritual;
    })
    .map(({ record }) =>
      option<Built2014>({
        key: record.key,
        name: record.name,
        spellLevel: record.level,
        help: record.description,
        grant: grantFor2014(ctx.content, record.key, "spells", choice.name),
        prereqs: [unknownSpellPrereq2014(record)],
        modifiers: buildInnateSpellModifiers2014(ctx.sourceKey, choice.name, [
          {
            spell: record.key,
            ability: pool.ability,
            atWill: pool.atWill ?? record.level === 0,
            ...(pool.ritualOnly ? { ritualOnly: true } : {}),
            ...(pool.uses ? { uses: pool.uses } : {}),
            ...(pool.castNote ? { castNote: pool.castNote } : {}),
          },
        ]),
      }),
    );
}

function buildOriginExplicitOption(
  ctx: OriginContext2014,
  choice: OriginChoiceSpec2014,
  opt: OriginOptionChoice2014,
  buildFeatOption: FeatOptionBuilder2014,
): Option<Built2014> {
  const optPath = [...(choice.ref ?? [...ctx.choicePath, choice.selectionKey]), opt.key];
  const optCtx: OriginContext2014 = { ...ctx, choicePath: optPath };
  const mods = applyOriginMechanics2014(optCtx, opt);
  if (opt.text !== undefined && !opt.features?.length && !opt.breathWeapon) {
    mods.push(
      m2014.push(
        "pendingFeatures",
        {
          id: `${ctx.idPrefix}/${choice.selectionKey}/${opt.key}`,
          name: opt.name,
          text: opt.text,
          source: ctx.sourceKey,
          pickGroup: choice.selectionKey,
          section: opt.section ?? "trait",
        } satisfies PendingFeature2014,
        { name: opt.name },
      ),
    );
  }
  const nested = (opt.choices ?? []).map((spec) => buildOriginChoiceSelection2014(nestedOriginContext2014(optCtx, opt), spec, buildFeatOption));
  // Such as the attack cantrips of a class that has none.
  const emptySpellPick = (opt.choices ?? []).some(
    ({ optionPool, min }, i) => optionPool?.kind === "innate-spells" && min > 0 && nested[i].options.length === 0,
  );
  return option<Built2014>({
    key: opt.key,
    name: opt.name,
    ...(opt.text ? { help: opt.text } : {}),
    modifiers: mods,
    selections: [...nested, ...originSlotSelections2014(optCtx, opt)],
    prereqs: emptySpellPick ? [{ label: "A spell to choose", canChoose: () => false }] : [],
  });
}

/** Compiles one `OriginChoiceSpec2014` into a Contract C3 `Selection<Built2014>`. */
export function buildOriginChoiceSelection2014(
  ctx: OriginContext2014,
  choice: OriginChoiceSpec2014,
  buildFeatOption: FeatOptionBuilder2014,
): Selection<Built2014> {
  const pool = choice.optionPool;
  const built = pool ? buildOriginPoolOptions(ctx, choice, pool, buildFeatOption) : [];
  // The feats are the one lazy pool, and feats have no slots.
  const slots = choiceSlotScope2014(ctx, choice, typeof built === "function" ? [] : built);
  const pooled = typeof built === "function" ? built : originPoolOptions2014(ctx, choice, built, slots);
  const explicit = (choice.options ?? []).map((opt) => buildOriginExplicitOption({ ...ctx, slots }, choice, opt, buildFeatOption));
  const options = typeof pooled === "function" ? () => [...explicit, ...pooled()] : [...explicit, ...pooled];
  const kind = choice.kind ?? (pool ? ORIGIN_POOL_KIND_DEFAULTS[pool.kind] : undefined);
  const tags = choice.tags ?? (kind ? [kind] : []);
  return selection<Built2014>({
    key: choice.selectionKey,
    name: choice.name,
    ...(kind ? { kind } : {}),
    tags,
    min: choice.min,
    max: choice.max,
    multiselect: choice.multiselect ?? (choice.max === null || choice.max > 1),
    ...(choice.allowDuplicates ? { allowDuplicates: true } : {}),
    ...(choice.ref ? { ref: choice.ref } : {}),
    options,
  });
}
