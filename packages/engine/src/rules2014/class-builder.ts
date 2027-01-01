// 2014 (SRD 5.1) class & subclass template builder: translates `ClassRecord2014`
// and `SubclassRecord2014` into Contract C3 `Option<Built2014>` trees, effects,
// choices, level tables, features, resources, and spellcasting (ORC-240).

import type { Modifier, ModifierOptions, OptionModifier, Reader } from "../core/modifiers.ts";
import { nameToKey, type Option, option, type Prereq, type Selection, selection } from "../core/template.ts";
import type {
  ClassChoiceSpec2014,
  ClassFeatureSpec2014,
  ClassOptionChoice2014,
  ClassOptionPool2014,
  ClassRecord2014,
  SkillChoice2014,
  SubclassRecord2014,
} from "../format/srd51-schema.ts";
import { type Built2014, MAX_CHARACTER_LEVEL_2014, m2014 } from "./built.ts";
import { applyClassEffects2014, type EffectContext2014 } from "./class-effects.ts";
import { levelMechanicsModifiers2014, pooledChoices2014, resourceOptionModifiers2014 } from "./class-mechanics.ts";
import {
  asiOrFeatSelection2014,
  buildChoicePoolOptions2014,
  buildStartingEquipmentSelections2014,
  classMulticlassPrereqs2014,
  type FeatOptionBuilder2014,
  hitPointsSelection2014,
  levelHitPointsModifier2014,
  maxTotalLevelPrereq2014,
  type PoolContext2014,
} from "./class-selections.ts";
import { withoutLinks2014 } from "./class-text.ts";
import { type Content2014, findRecord2014, grantFor2014, recordsOf2014 } from "./content.ts";
import { buildBoonOption2014, buildInvocationOption2014 } from "./invocation-builder.ts";
import { addUnique2014, grantToolModifiers2014, orderSelectionsByKeys2014, titleFromKey2014 } from "./pool-helpers.ts";
import type { PendingFeature2014, PendingResource2014, SlotCostTag2014 } from "./resources.ts";
import type { SpellProgression2014 } from "./spell-slots.ts";
import {
  alwaysPreparedSpellsModifier2014,
  buildClassSpellcastingParts2014,
  type ClassSpellcastingSpec2014,
  expandedSpellsSelection2014,
} from "./spellcasting.ts";

export { applyClassEffects2014, type EffectContext2014 };

const POOL_KIND_DEFAULTS: Readonly<Record<ClassOptionPool2014["kind"], string>> = {
  spells: "spell",
  skills: "skill",
  tools: "tool",
  languages: "language",
  expertise: "expertise",
  invocations: "invocation",
  boons: "boon",
  asi: "ability",
};

function buildExpandedSpellSelections(
  content: Content2014,
  classKey: string,
  className: string,
  spellKeys: readonly string[],
  minClassLevel: number,
  spellSelectionKey?: string,
  progression?: SpellProgression2014,
): Selection<Built2014>[] {
  const byLevel = new Map<number, string[]>();
  for (const key of spellKeys) {
    const level = findRecord2014(content, "spells", key)?.level ?? 0;
    const list = byLevel.get(level);
    if (list) list.push(key);
    else byLevel.set(level, [key]);
  }
  return [...byLevel.entries()]
    .sort(([a], [b]) => a - b)
    .map(([, keys]) => expandedSpellsSelection2014(content, classKey, className, keys, minClassLevel, spellSelectionKey, progression));
}

// Generic class & subclass choice builder (`ClassChoiceSpec2014`).

interface ChoiceCtx extends PoolContext2014 {
  sourceName: string;
  spellSelectionKey?: string;
  progression?: SpellProgression2014;
}

function buildExplicitPrereqs(ctx: ChoiceCtx, opt: ClassOptionChoice2014): Prereq<Built2014>[] {
  const prereqs: Prereq<Built2014>[] = [];
  if (opt.prereqLevel !== undefined) {
    const req = opt.prereqLevel;
    prereqs.push({
      label: `${ctx.sourceName} level ${req}`,
      canChoose: (b) => (b.classLevels[ctx.classKey] ?? 0) >= req,
      failure: { code: "class-level", required: ctx.classKey, names: [ctx.sourceName], minimum: req },
    });
  }
  if (opt.prereqClass !== undefined) {
    const req = opt.prereqClass;
    prereqs.push({
      label: `Class ${titleFromKey2014(req)}`,
      canChoose: (b) => b.classes.includes(req),
      failure: { code: "class", required: req, names: [titleFromKey2014(req)] },
    });
  }
  if (opt.prereqSubclass !== undefined) {
    const req = opt.prereqSubclass;
    prereqs.push({
      label: `Subclass ${titleFromKey2014(req)}`,
      canChoose: (b) => Object.values(b.subclasses).includes(req),
      failure: { code: "subclass", required: req, names: [titleFromKey2014(req)] },
    });
  }
  return prereqs;
}

function classFeatureId(classKey: string, subclassKey: string | undefined, key: string): string {
  return subclassKey ? `subclass/${classKey}/${subclassKey}/${key}` : `class/${classKey}/${key}`;
}

function buildExplicitOption(ctx: ChoiceCtx, opt: ClassOptionChoice2014, minClassLevel?: number): Option<Built2014> {
  const mods: Modifier<Built2014>[] = [];
  const source = ctx.subclassKey ? `${ctx.classKey}/${ctx.subclassKey}` : ctx.classKey;
  const effLevel = opt.prereqLevel ?? ctx.choice.level;
  const featureId = classFeatureId(ctx.classKey, ctx.subclassKey, opt.key);
  if (opt.text !== undefined || ctx.choice.pickGroup !== undefined || opt.uses !== undefined || opt.cost !== undefined) {
    const feature: PendingFeature2014 = {
      id: featureId,
      name: opt.name,
      text: opt.text ?? "",
      source,
      classKey: ctx.classKey,
      ...(ctx.subclassKey ? { subclassKey: ctx.subclassKey } : {}),
      level: effLevel,
      ...(ctx.choice.pickGroup ? { pickGroup: ctx.choice.pickGroup } : {}),
      section: opt.section ?? "trait",
      ...(opt.uses ? { uses: opt.uses } : {}),
      ...(opt.facts ? { facts: opt.facts } : {}),
      ...(opt.cost ? { cost: opt.cost } : {}),
    };
    mods.push(m2014.push("pendingFeatures", feature, { ...ctx.gate, name: opt.name }));
  }
  const { pickFact } = ctx.choice;
  if (pickFact) {
    mods.push(
      m2014.push(
        "pendingPickFacts",
        { featureId: classFeatureId(ctx.classKey, ctx.subclassKey, pickFact.feature), label: pickFact.label, name: opt.name },
        { ...ctx.gate, name: opt.name },
      ),
    );
  }
  if (opt.effects) {
    mods.push(
      ...applyClassEffects2014(ctx.content, ctx.classKey, opt.name, opt.effects, ["class", ctx.classKey, ctx.choice.selectionKey, opt.key], {
        gate: ctx.gate,
        recordKey: ctx.recordKey,
        recordType: ctx.recordType,
        grantMode: "picked",
        featureId,
      }),
    );
  }
  const selections: Selection<Built2014>[] = (opt.choices ?? []).map((nested) =>
    buildClassChoiceSelection2014(ctx.content, ctx.classKey, ctx.sourceName, nested, {
      subclassKey: ctx.subclassKey,
      minClassLevel,
      spellSelectionKey: ctx.spellSelectionKey,
      progression: ctx.progression,
    }),
  );
  if (opt.effects?.expandedSpells?.length) {
    selections.push(
      ...buildExpandedSpellSelections(ctx.content, ctx.classKey, ctx.sourceName, opt.effects.expandedSpells, effLevel, ctx.spellSelectionKey, ctx.progression),
    );
  }
  return option<Built2014>({
    key: opt.key,
    name: opt.name,
    ...(opt.text ? { help: withoutLinks2014(opt.text) } : {}),
    grant: grantFor2014(ctx.content, ctx.recordKey, ctx.recordType, undefined, { parentKey: ctx.subclassKey && ctx.classKey }),
    modifiers: mods,
    selections,
    prereqs: buildExplicitPrereqs(ctx, opt),
  });
}

function buildChoiceGate(
  classKey: string,
  choice: ClassChoiceSpec2014,
  minClassLevel?: number,
): { gate: ModifierOptions<Built2014>; prereq?: (built: Built2014) => boolean } {
  const needsLevel = minClassLevel !== undefined && minClassLevel > 1;
  const checkClass = (classes: readonly string[]) => (!choice.onlyFirstClass || classes[0] === classKey) && (!choice.onlyMulticlass || classes[0] !== classKey);
  const checkLevel = (levels: Readonly<Record<string, number>>) => !needsLevel || (levels[classKey] ?? 0) >= minClassLevel;
  const hasClassCheck = Boolean(choice.onlyFirstClass || choice.onlyMulticlass);
  // Ref-pooled selections share option paths in `templateOptions`; gating modifiers on a higher-level pool
  // member would clobber an earlier member's ungated option (e.g., Champion L10 overriding Fighter L1 Fighting Style).
  const gateLevelOnMod = needsLevel && !choice.ref;
  const deps: ("classes" | "classLevels")[] = [...(hasClassCheck ? (["classes"] as const) : []), ...(gateLevelOnMod ? (["classLevels"] as const) : [])];
  const gate: ModifierOptions<Built2014> =
    deps.length === 0
      ? {}
      : { deps, when: (q: Reader<Built2014>) => (!hasClassCheck || checkClass(q("classes"))) && (!gateLevelOnMod || checkLevel(q("classLevels"))) };
  const prereq = hasClassCheck || needsLevel ? (b: Built2014) => checkClass(b.classes) && checkLevel(b.classLevels) : undefined;
  return { gate, prereq };
}

function buildRecordPoolOptions(ctx: ChoiceCtx, type: "invocations" | "boons", minClassLevel?: number): Option<Built2014>[] {
  const buildNested = (nested: ClassChoiceSpec2014) =>
    buildClassChoiceSelection2014(ctx.content, ctx.classKey, ctx.sourceName, nested, {
      subclassKey: ctx.subclassKey,
      minClassLevel,
      spellSelectionKey: ctx.spellSelectionKey,
      progression: ctx.progression,
    });
  if (type === "invocations") {
    return recordsOf2014(ctx.content, "invocations").map(({ record }) => buildInvocationOption2014(ctx, record, buildNested));
  }
  return recordsOf2014(ctx.content, "boons").map(({ record }) => buildBoonOption2014(ctx, record, buildNested));
}

/** Builds a `Selection<Built2014>` for any `ClassChoiceSpec2014` on a class or subclass. */
export function buildClassChoiceSelection2014(
  content: Content2014,
  classKey: string,
  sourceName: string,
  choice: ClassChoiceSpec2014,
  opts?: { subclassKey?: string; minClassLevel?: number; spellSelectionKey?: string; progression?: SpellProgression2014 },
): Selection<Built2014> {
  const { gate, prereq } = buildChoiceGate(classKey, choice, opts?.minClassLevel);
  const ctx: ChoiceCtx = {
    content,
    classKey,
    sourceName,
    choice,
    subclassKey: opts?.subclassKey,
    gate,
    recordKey: opts?.subclassKey ?? classKey,
    recordType: opts?.subclassKey ? "subclasses" : "classes",
    spellSelectionKey: opts?.spellSelectionKey,
    progression: opts?.progression,
  };
  const explicit = (choice.options ?? []).map((opt) => buildExplicitOption(ctx, opt, opts?.minClassLevel));
  const pool = choice.optionPool;
  const pooled = !pool
    ? []
    : pool.kind === "invocations" || pool.kind === "boons"
      ? buildRecordPoolOptions(ctx, pool.kind, opts?.minClassLevel)
      : buildChoicePoolOptions2014(ctx, pool);
  const kind = choice.kind ?? (pool ? POOL_KIND_DEFAULTS[pool.kind] : undefined);
  const baseTags = choice.tags ?? [classKey, ...(choice.level > 1 ? ["level", `level-${choice.level}`] : [])];
  const tags = pool?.kind === "spells" && !baseTags.includes("spell") ? [...baseTags, "spell"] : baseTags;
  return selection<Built2014>({
    key: choice.selectionKey,
    name: choice.name,
    ...(kind ? { kind } : {}),
    tags,
    min: choice.min,
    max: choice.max,
    multiselect: choice.multiselect,
    ...(choice.ref ? { ref: choice.ref } : {}),
    ...(prereq ? { prereq } : {}),
    options: [...explicit, ...pooled],
  });
}

// Subclass & Class builders.

function featureModifiers2014(
  content: Content2014,
  classKey: string,
  feature: ClassFeatureSpec2014,
  opts: { subclassKey?: string; gate?: ModifierOptions<Built2014>; choicePath: readonly string[] },
): Modifier<Built2014>[] {
  const slug = feature.key ?? nameToKey(feature.name);
  const id = classFeatureId(classKey, opts.subclassKey, slug);
  const source = opts.subclassKey ? `${classKey}/${opts.subclassKey}` : classKey;
  const pending: PendingFeature2014 = {
    id,
    name: feature.name,
    text: feature.text,
    source,
    classKey,
    ...(opts.subclassKey ? { subclassKey: opts.subclassKey } : {}),
    level: feature.level,
    ...(feature.pickGroup ? { pickGroup: feature.pickGroup } : {}),
    section: feature.section,
    ...(feature.uses ? { uses: feature.uses } : {}),
    ...(feature.facts ? { facts: feature.facts } : {}),
    ...(feature.cost ? { cost: feature.cost } : {}),
  };
  const mods: Modifier<Built2014>[] = [m2014.push("pendingFeatures", pending, { ...opts.gate, name: feature.name })];
  if (feature.effects) {
    mods.push(
      ...applyClassEffects2014(content, classKey, feature.name, feature.effects, opts.choicePath, {
        gate: opts.gate,
        recordKey: opts.subclassKey ?? classKey,
        recordType: opts.subclassKey ? "subclasses" : "classes",
        grantMode: "fixed",
        featureId: id,
      }),
    );
  }
  return mods;
}

function subclassSpellcastingParts(
  content: Content2014,
  classKey: string,
  subclass: SubclassRecord2014,
  subclassLevel: number,
): { modifiers: Modifier<Built2014>[]; selections: Selection<Built2014>[] } {
  const sc = subclass.spellcasting;
  if (!sc) return { modifiers: [], selections: [] };
  if (sc.ability && sc.progression && sc.knownMode) {
    const parts = buildClassSpellcastingParts2014(content, classKey, subclass.name, sc as ClassSpellcastingSpec2014);
    const selections: Selection<Built2014>[] = [];
    for (const [lvl, sels] of parts.levelSelections) {
      for (const sel of sels) selections.push(lvl > subclassLevel ? { ...sel, prereq: (b) => (b.classLevels[classKey] ?? 0) >= lvl } : sel);
    }
    return { modifiers: parts.modifiers, selections };
  }
  const modifiers = sc.alwaysPrepared?.length ? [alwaysPreparedSpellsModifier2014(content, classKey, sc.alwaysPrepared, subclass.name)] : [];
  return { modifiers, selections: [] };
}

function buildSubclassOption(content: Content2014, classRecord: ClassRecord2014, subclass: SubclassRecord2014, subclassLevel: number): Option<Built2014> {
  const classKey = classRecord.key;
  const spellSelKey = classRecord.spellcasting?.spellSelectionKey;
  const progression = classRecord.spellcasting?.progression;
  const gateForLevel = (level: number): ModifierOptions<Built2014> =>
    level > subclassLevel ? { deps: ["classLevels"], when: (q) => (q("classLevels")[classKey] ?? 0) >= level } : {};
  const subPath = ["class", classKey, "levels", `level-${subclassLevel}`, classRecord.subclassSelectionKey ?? "subclass", subclass.key];
  const scParts = subclassSpellcastingParts(content, classKey, subclass, subclassLevel);

  const mods: Modifier<Built2014>[] = [
    m2014.put("subclasses", classKey, subclass.key, { name: subclass.name }),
    ...(subclass.features ?? []).flatMap((f) =>
      featureModifiers2014(content, classKey, f, { subclassKey: subclass.key, gate: gateForLevel(f.level), choicePath: subPath }),
    ),
    ...(subclass.levelEffects ?? []).flatMap((entry) =>
      applyClassEffects2014(content, classKey, subclass.name, entry.effects, subPath, {
        gate: gateForLevel(entry.level),
        recordKey: subclass.key,
        recordType: "subclasses",
        grantMode: "fixed",
      }),
    ),
    ...levelMechanicsModifiers2014(content, subclass, { classKey, choicePath: subPath, gateFor: gateForLevel }),
    ...resourceOptionModifiers2014(classKey, subclass),
    ...(subclass.resources ?? []).map((spec) =>
      m2014.push("pendingResources", { classKey, subclassKey: subclass.key, source: subclass.name, spec } satisfies PendingResource2014, {
        ...gateForLevel(spec.level),
        name: spec.name,
      }),
    ),
    ...(subclass.slotCostFeatures ?? []).map((featureName) =>
      m2014.push("slotCostTags", { classKey, subclassKey: subclass.key, featureName } satisfies SlotCostTag2014, { name: featureName }),
    ),
    ...scParts.modifiers,
  ];
  const selections: Selection<Built2014>[] = [
    ...[...(subclass.features ?? []), ...(subclass.levelEffects ?? [])]
      .filter((f) => Boolean(f.effects?.expandedSpells?.length))
      .flatMap((f) => buildExpandedSpellSelections(content, classKey, classRecord.name, f.effects?.expandedSpells ?? [], f.level, spellSelKey, progression)),
    ...scParts.selections,
    ...pooledChoices2014(subclass.choices ?? [], subPath).map(({ choice, pickLevel }) => {
      const joinsClassPool = choice.ref?.length === 3 && choice.ref[0] === "class" && choice.ref[1] === classKey;
      const baseChoice = joinsClassPool ? classRecord.choices?.find((c) => c.selectionKey === choice.selectionKey) : undefined;
      const effectiveChoice = { ...choice, level: baseChoice?.level ?? pickLevel };
      return buildClassChoiceSelection2014(content, classKey, baseChoice ? classRecord.name : subclass.name, effectiveChoice, {
        subclassKey: baseChoice ? undefined : subclass.key,
        minClassLevel: choice.level > subclassLevel ? choice.level : undefined,
        spellSelectionKey: spellSelKey,
        progression,
      });
    }),
  ];
  return option<Built2014>({
    key: subclass.key,
    name: subclass.name,
    ...(subclass.description ? { help: withoutLinks2014(subclass.description) } : {}),
    grant: grantFor2014(content, subclass.key, "subclasses", undefined, { parentKey: classKey }),
    modifiers: mods,
    selections,
  });
}

/** Builds the Contract C3 subclass selection at `classRecord.subclassLevel`, or `undefined` when no subclasses are loaded. */
export function buildSubclassSelection2014(content: Content2014, classRecord: ClassRecord2014): Selection<Built2014> | undefined {
  const subclassLevel = classRecord.subclassLevel;
  const selectionKey = classRecord.subclassSelectionKey;
  if (subclassLevel === undefined || !selectionKey) return undefined;
  const matching = recordsOf2014(content, "subclasses").filter(({ record }) => record.classKey === classRecord.key);
  if (matching.length === 0) return undefined;
  return selection<Built2014>({
    key: selectionKey,
    name: classRecord.subclassTitle ?? `${classRecord.name} Subclass`,
    kind: "subclass",
    tags: ["level", `level-${subclassLevel}`, "subclass"],
    min: 1,
    max: 1,
    options: matching.map(({ record }) => buildSubclassOption(content, classRecord, record, subclassLevel)),
  });
}

function classSkillSelection(
  content: Content2014,
  classKey: string,
  selectionKey: string,
  name: string,
  skills: SkillChoice2014,
  onlyFirstClass: boolean,
): Selection<Built2014> {
  return buildClassChoiceSelection2014(content, classKey, name, {
    selectionKey,
    name,
    level: 1,
    min: skills.choose,
    max: skills.choose,
    multiselect: true,
    kind: "skill",
    tags: [classKey, "profs", "skill-profs", "skill", "proficiency"],
    onlyFirstClass,
    onlyMulticlass: !onlyFirstClass,
    optionPool: { kind: "skills", from: skills.from },
  });
}

function classProficiencyParts2014(
  content: Content2014,
  record: ClassRecord2014,
): { modifiers: Modifier<Built2014>[]; toolSelections: Selection<Built2014>[]; skillSelections: Selection<Built2014>[] } {
  const firstGate: ModifierOptions<Built2014> = { deps: ["classes"], when: (q) => q("classes")[0] === record.key };
  const multiGate: ModifierOptions<Built2014> = { deps: ["classes"], when: (q) => q("classes")[0] !== record.key };
  const fixedGrant = (featureName: string, grantKey: string) => grantFor2014(content, record.key, "classes", featureName, { grantKey, grantMode: "fixed" });

  const modifiers: Modifier<Built2014>[] = [
    ...(record.savingThrowProficiencies ?? []).map((save) =>
      addUnique2014("savingThrowProficiencies", save, { ...firstGate, name: `${record.name} Saving Throws` }),
    ),
    ...(record.armorProficiencies ?? []).map((a) =>
      addUnique2014("armorProficiencies", a, { ...firstGate, name: `${record.name} Armor`, grant: fixedGrant("Armor Proficiencies", `armor:${a}`) }),
    ),
    ...(record.weaponProficiencies ?? []).map((w) =>
      addUnique2014("weaponProficiencies", w, { ...firstGate, name: `${record.name} Weapons`, grant: fixedGrant("Weapon Proficiencies", `weapon:${w}`) }),
    ),
    ...(record.toolProficiencies ?? []).flatMap((t) =>
      grantToolModifiers2014(t, { ...firstGate, name: `${record.name} Tools`, grant: fixedGrant("Tool Proficiencies", `tool:${t}`) }),
    ),
    ...(record.multiclassProficiencies?.armor ?? []).map((a) =>
      addUnique2014("armorProficiencies", a, { ...multiGate, name: `${record.name} Multiclass Armor`, grant: fixedGrant("Multiclass Armor", `armor:${a}`) }),
    ),
    ...(record.multiclassProficiencies?.weapons ?? []).map((w) =>
      addUnique2014("weaponProficiencies", w, {
        ...multiGate,
        name: `${record.name} Multiclass Weapons`,
        grant: fixedGrant("Multiclass Weapons", `weapon:${w}`),
      }),
    ),
    ...(record.multiclassProficiencies?.tools ?? []).flatMap((t) =>
      grantToolModifiers2014(t, { ...multiGate, name: `${record.name} Multiclass Tools`, grant: fixedGrant("Multiclass Tools", `tool:${t}`) }),
    ),
  ];

  const toolSelections: Selection<Built2014>[] = (record.multiclassProficiencies?.toolChoices ?? []).map((choice) =>
    buildClassChoiceSelection2014(content, record.key, record.name, { ...choice, onlyMulticlass: true }),
  );
  const skillSelections: Selection<Built2014>[] = [
    ...(record.skillChoices ? [classSkillSelection(content, record.key, "skill-proficiency", "Skill Proficiency", record.skillChoices, true)] : []),
    ...(record.multiclassProficiencies?.skills
      ? [classSkillSelection(content, record.key, "multiclass-skill-proficiency", "Multiclass Skill Proficiency", record.multiclassProficiencies.skills, false)]
      : []),
  ];
  return { modifiers, toolSelections, skillSelections };
}

/** Builds the complete Contract C3 `Option<Built2014>` for a 2014 class record (levels 1..20, subclasses, choices, resources, equipment, spellcasting). */
export function buildClassOption2014(content: Content2014, record: ClassRecord2014, buildFeatOption: FeatOptionBuilder2014): Option<Built2014> {
  const profs = classProficiencyParts2014(content, record);
  const spellParts = record.spellcasting ? buildClassSpellcastingParts2014(content, record.key, record.name, record.spellcasting) : undefined;
  const subclassSel = buildSubclassSelection2014(content, record);
  const totalLevelCap = maxTotalLevelPrereq2014();
  const asiSet = new Set(record.asiLevels ?? []);
  const choiceOpts = { spellSelectionKey: record.spellcasting?.spellSelectionKey, progression: record.spellcasting?.progression };

  const choicesAt = (level: number, place: readonly string[]) =>
    pooledChoices2014(
      (record.choices ?? []).filter((choice) => choice.level === level && (level > 1 || choice.inLevel)),
      place,
    ).map(({ choice }) => buildClassChoiceSelection2014(content, record.key, record.name, choice, choiceOpts));

  const levelOptions: Option<Built2014>[] = Array.from({ length: MAX_CHARACTER_LEVEL_2014 }, (_, idx) => {
    const level = idx + 1;
    const levelPath = ["class", record.key, "levels", `level-${level}`];
    const levelMods: OptionModifier<Built2014>[] = [
      m2014.put("classLevels", record.key, level, { name: `${record.name} ${level}` }),
      levelHitPointsModifier2014(record.key, record.name, level, record.hitDie),
      ...(record.features ?? []).filter((f) => f.level === level).flatMap((f) => featureModifiers2014(content, record.key, f, { choicePath: levelPath })),
      ...(record.levelEffects ?? [])
        .filter((entry) => entry.level === level)
        .flatMap((entry) =>
          applyClassEffects2014(content, record.key, record.name, entry.effects, levelPath, {
            recordKey: record.key,
            recordType: "classes",
            grantMode: "fixed",
          }),
        ),
      ...levelMechanicsModifiers2014(content, record, { classKey: record.key, choicePath: levelPath }, level),
      ...(record.resources ?? [])
        .filter((r) => r.level === level)
        .map((spec) => m2014.push("pendingResources", { classKey: record.key, source: record.name, spec } satisfies PendingResource2014, { name: spec.name })),
    ];
    const levelChoices = choicesAt(level, levelPath);
    const choiceKeys = new Set(levelChoices.map((c) => c.key));
    const levelSelections: Selection<Built2014>[] = [
      ...levelChoices,
      ...(spellParts?.levelSelections.get(level) ?? []).filter((sel) => !choiceKeys.has(sel.key)),
      ...(subclassSel && record.subclassLevel === level ? [subclassSel] : []),
      ...(asiSet.has(level) ? [asiOrFeatSelection2014(content, record.key, record.name, level, buildFeatOption)] : []),
      hitPointsSelection2014(record.key, record.name, level, record.hitDie),
    ];
    return option<Built2014>({
      key: `level-${level}`,
      name: `Level ${level}`,
      // The build in a form tells the features of the class from a feat at one of its levels by this record type.
      grant: grantFor2014(content, record.key, "classes"),
      modifiers: levelMods,
      selections: levelSelections,
      prereqs: [totalLevelCap],
    });
  });

  const level1Choices = (record.choices ?? [])
    .filter((c) => c.level === 1 && !c.inLevel)
    .map((c) => buildClassChoiceSelection2014(content, record.key, record.name, c, choiceOpts));

  const topSelections: Selection<Built2014>[] = [
    ...level1Choices,
    ...profs.toolSelections,
    ...(record.startingEquipmentChoices ? buildStartingEquipmentSelections2014(content, record.key, record.startingEquipmentChoices) : []),
    ...profs.skillSelections,
    selection<Built2014>({
      key: "levels",
      name: "Levels",
      min: 1,
      max: MAX_CHARACTER_LEVEL_2014,
      multiselect: true,
      sequential: true,
      options: levelOptions,
    }),
    ...(spellParts?.selections ?? []),
  ];

  return option<Built2014>({
    key: record.key,
    name: record.name,
    ...(record.description ? { help: withoutLinks2014(record.description) } : {}),
    grant: grantFor2014(content, record.key, "classes"),
    prereqs: classMulticlassPrereqs2014(content, record.key, record),
    modifiers: [
      m2014.push("classes", record.key, { name: record.name }),
      m2014.put("hitDice", record.key, record.hitDie, { name: record.name }),
      ...profs.modifiers,
      ...resourceOptionModifiers2014(record.key, record),
      ...(record.slotCostFeatures ?? []).map((featureName) =>
        m2014.push("slotCostTags", { classKey: record.key, featureName } satisfies SlotCostTag2014, { name: featureName }),
      ),
      ...(spellParts?.modifiers ?? []),
    ],
    selections: orderSelectionsByKeys2014(topSelections, record.selectionOrder),
  });
}
