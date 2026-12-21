// The converter from records of the content format to the options,
// selections and modifiers of the core (docs/design/2024-content-format.md).
// The engine gets the declared dependencies of each effect from its reads,
// so a pack does not write them.
//
// This file converts classes, subclasses, species, backgrounds and feats.
// The loaded records are in content.ts, and the equipment options are in
// equipment.ts. The values and conditions of the records are in
// record-values.ts.

import type { Key, Modifier, OptionModifier, Reader } from "../core/modifiers.ts";
import { mapSelectionOptions, type Option, type OptionParts, option, type Selection, selection } from "../core/template.ts";
import { featDescriptionKey, featDisplayTraits, type IssuePath } from "../format/load.ts";
import type {
  BackgroundRecord,
  ClassRecord,
  Effect,
  FeatRecord,
  InvocationRecord,
  SelectionOption,
  SpeciesRecord,
  SubclassRecord,
  Trait,
} from "../format/schema.ts";
import { backgroundAbilitySelection, notTakenAlready } from "./abilities.ts";
import { ADD_ORDER, type Built2024, type FeatCategory, type Feature, m, type Size } from "./built.ts";
import { classLevelModifiers, classMulticlassPrereqs, classProficiencyParts, MAX_CHARACTER_LEVEL, maxTotalLevelPrereq, toolParts } from "./class-frame.ts";
import { type Content, findRecord, grantFor, recordsOf } from "./content.ts";
import { startingEquipmentSelection } from "./equipment.ts";
import { buildInvocationOption } from "./hooks/eldritch-invocations.ts";
import { HOOKS } from "./hooks/index.ts";
import {
  type Compiled,
  compileCondition,
  compileNumber,
  compileValue,
  fromReader,
  prerequisite,
  RecordError,
  sheetValue,
  unique,
  type ValueKind,
} from "./record-values.ts";
import { SHEET_VALUES, type SheetValueKind } from "./sheet-values.ts";

/** Where a conversion is: the record, its traits, and the content. */
export interface Context {
  record: string;
  recordType?: string;
  content: Content;
  traits: readonly (Trait & { level?: number })[];
  /** The uses that `uses` effects give to traits, by trait key. */
  uses: Map<string, Compiled<NonNullable<Feature["uses"]>>>;
  /** The feats that grant this record, through `grantFeat`. A feat that grants one of them makes a loop. */
  via: readonly string[];
  /** The spell list that a background gives to its feat, for Magic Initiate. */
  featSpellList?: string;
  /** True in the effects of an option of a `selection` effect. */
  inOption?: true;
  /** The name of the enclosing `selection` effect, used as default featureName on option grants. */
  selectionName?: string;
  /** The class level of the `levels` entry being converted, when inside `levels`. */
  atLevel?: number;
}

// Effects.

export type Parts = OptionParts<Built2024>;

const EMPTY: Parts = { modifiers: [], selections: [] };

function merge(...parts: Parts[]): Parts {
  return { modifiers: parts.flatMap((p) => p.modifiers), selections: parts.flatMap((p) => p.selections) };
}

const GRANT_CATEGORIES: Partial<Record<string, string>> = {
  skillProficiencies: "skill",
  toolProficiencies: "tool",
  weaponProficiencies: "weapon",
  armorTraining: "armor",
  languages: "language",
};

function grantForPush(context: Context, target: string, effect: Extract<Effect, { set: string } | { add: string } | { push: string }>) {
  const grantCategory = GRANT_CATEGORIES[target];
  if (grantCategory === undefined && target !== "abilityIncreases") return undefined;
  const grantKey = grantCategory && typeof effect.value === "string" ? `${grantCategory}:${effect.value}` : undefined;
  return grantFor(context.content, context.record, context.recordType ?? "record", effect.name ?? context.selectionName, {
    grantMode: context.inOption ? "picked" : "fixed",
    ...(grantKey !== undefined ? { grantKey } : {}),
  });
}

function changeModifier(context: Context, effect: Extract<Effect, { set: string } | { add: string } | { push: string }>, path: IssuePath): Modifier<Built2024> {
  const [word, name] = "set" in effect ? (["set", effect.set] as const) : "add" in effect ? (["add", effect.add] as const) : (["push", effect.push] as const);
  const target = sheetValue(context, [...path, word], name);
  const kind = SHEET_VALUES[target];
  if (word === "add" && kind !== "number") throw new RecordError(context.record, [...path, "add"], `"${target}" is not a number`);
  if (word === "push" && kind !== "list") throw new RecordError(context.record, [...path, "push"], `"${target}" is not a list`);
  const value = word === "add" ? compileNumber(context, effect.value, [...path, "value"]) : compileValue(context, effect.value, [...path, "value"]);
  if (word === "set" && !fits(kind, value.kind))
    throw new RecordError(context.record, [...path, "value"], `"${target}" is a ${kind}, and the value is a ${value.kind}`);
  const when = effect.when ? compileCondition(context, effect.when, [...path, "when"]) : undefined;
  const deps = unique([...value.deps, ...(when?.deps ?? [])]) as Key<Built2024>[];
  const grant = word === "push" ? grantForPush(context, target, effect) : undefined;
  const options = { deps, name: effect.name, when: when && ((q: Reader<Built2024>) => when.get(fromReader(q))), ...(grant ? { grant } : {}) };
  const get = (q: Reader<Built2024>) => value.get(fromReader(q));
  const key = target as never;
  if (word === "set") {
    // Extra Attack from multiple classes does not stack, and a lower value cannot overwrite a higher one (SRD 5.2.1 p25).
    if (target === "attacksPerAction") {
      return m.update("attacksPerAction", (current, q) => Math.max(current, value.get(fromReader(q)) as number), options);
    }
    // Setting Darkvision never lowers an existing longer Darkvision range.
    if (target === "darkvision") {
      return m.update("darkvision", (current, q) => Math.max(current, value.get(fromReader(q)) as number), options);
    }
    return m.set(key, get as never, options);
  }
  // An `add` applies after the other changes of its value, so a later `set`, such as the Speed of a species, does not hide it.
  if (word === "add") return m.add(key, get as (q: Reader<Built2024>) => number, { ...options, order: ADD_ORDER });
  return m.push(key, get as never, options);
}

/** Whether a value of kind `value` can be the value of a sheet value of kind `target`. */
function fits(target: SheetValueKind, value: ValueKind): boolean {
  return value === "unknown" || value === target || (target === "nullable" && value === "string");
}

function selectionOption(context: Context, from: SelectionOption, path: IssuePath): Option<Built2024> {
  const parts = effectParts({ ...context, inOption: true }, from.effects ?? [], [...path, "effects"]);
  return option({
    key: from.key,
    name: from.name,
    ...parts,
    prereqs: (from.prerequisites ?? []).map((p, i) => prerequisite(context, p, [...path, "prerequisites", i])),
  });
}

function usesEffect(context: Context, effect: Extract<Effect, { uses: unknown }>, at: IssuePath): Parts {
  const { trait, amount, recover } = effect.uses;
  // The uses of a trait apply whatever the character chooses, so an option cannot give them.
  if (context.inOption) throw new RecordError(context.record, [...at, "uses"], "an option of a selection cannot give uses to a trait");
  const traitRecord = context.traits.find((t) => t.key === trait);
  if (!traitRecord) throw new RecordError(context.record, [...at, "uses", "trait"], `the record has no trait "${trait}"`);
  const value = compileNumber(context, amount, [...at, "uses", "amount"]);
  // A `uses` effect at a later level (such as Font of Inspiration at Bard level 5) replaces the trait's uses from that level on.
  if (context.uses.has(trait) || (context.atLevel !== undefined && context.atLevel > (traitRecord.level ?? 1))) {
    const key = `${context.record}/${trait}`;
    return {
      modifiers: [
        m.update(
          "features",
          (features, q) => {
            const updated = { amount: value.get(fromReader(q)), recover };
            return features.map((f) => (f.key === key ? { ...f, uses: updated } : f));
          },
          { deps: value.deps as Key<Built2024>[], order: ADD_ORDER, name: effect.name },
        ),
      ],
      selections: [],
    };
  }
  context.uses.set(trait, { kind: "record", deps: value.deps, get: (read) => ({ amount: value.get(read), recover }) });
  return EMPTY;
}

function grantFeatEffect(context: Context, grantFeat: string, at: IssuePath): Parts {
  const feat = findRecord(context.content, "feats", grantFeat);
  if (!feat) throw new RecordError(context.record, [...at, "grantFeat"], `no feat "${grantFeat}" is loaded`);
  const chain = [...context.via, context.record];
  if (chain.includes(grantFeat)) {
    throw new RecordError(context.record, [...at, "grantFeat"], `the feats grant each other in a loop: ${[...chain, grantFeat].join(" > ")}`);
  }
  return featParts(context.content, grantFeat, feat, { via: chain });
}

function hookEffect(context: Context, effect: Extract<Effect, { hook: string }>, at: IssuePath): Parts {
  const hooks = context.content.hooks ?? HOOKS;
  const hook = hooks.get(effect.hook);
  if (!hook) throw new RecordError(context.record, [...at, "hook"], `the engine has no hook "${effect.hook}"`);
  const args = hook.args.safeParse(effect.args ?? {});
  if (!args.success) throw new RecordError(context.record, [...at, "args"], args.error.issues.map((issue) => issue.message).join("; "));
  return hook.apply(args.data, {
    record: context.record,
    content: context.content,
    featSpellList: context.featSpellList,
    featSelection: (name, categories) => {
      // A feat that offers a choice of feats is on the chain, like a granted feat. A loop is an error of this record.
      const chain = [...context.via, context.record];
      const loop = recordsOf(context.content, "feats").find(
        ({ reference, record }) => chain.includes(reference) && (!categories || categories.includes(record.category)),
      );
      if (loop) throw new RecordError(context.record, [...at, "args"], `the feats offer each other in a loop: ${[...chain, loop.reference].join(" > ")}`);
      return featSelection(context.content, name, categories, chain);
    },
    invocationOptions: (classRef) => {
      const chain = [...context.via, context.record];
      const loop = recordsOf(context.content, "invocations").find(({ reference }) => chain.includes(reference));
      if (loop) {
        throw new RecordError(context.record, [...at, "args"], `the invocations offer each other in a loop: ${[...chain, loop.reference].join(" > ")}`);
      }
      return recordsOf(context.content, "invocations").map(({ reference, record }) => invocationOption(context.content, reference, record, classRef, chain));
    },
  });
}

function singleEffect(context: Context, effect: Effect, at: IssuePath): Parts {
  if ("set" in effect || "add" in effect || "push" in effect) return { modifiers: [changeModifier(context, effect, at)], selections: [] };
  if ("uses" in effect) return usesEffect(context, effect, at);
  if ("grantFeat" in effect) return grantFeatEffect(context, effect.grantFeat, at);
  if ("selection" in effect) {
    const { key, name, choose, from } = effect.selection;
    const options = from.map((o, j) => selectionOption({ ...context, selectionName: name }, o, [...at, "selection", "from", j]));
    return { modifiers: [], selections: [selection({ key, name, min: choose, max: choose, multiselect: choose > 1, options })] };
  }
  return hookEffect(context, effect, at);
}

/** The modifiers and selections of a list of effects. */
export function effectParts(context: Context, effects: readonly Effect[], path: IssuePath): Parts {
  return merge(EMPTY, ...effects.map((effect, i) => singleEffect(context, effect, [...path, i])));
}

/**
 * A feature on the sheet for each trait of the record. A trait with uses
 * reads the sheet values of its amount. `level` gates a class feature.
 */
export function traitFeatures(context: Context, traits: readonly (Trait & { level?: number })[]): OptionModifier<Built2024>[] {
  return traits.map((trait) => {
    const feature: Feature = {
      key: `${context.record}/${trait.key}`,
      name: trait.name,
      summary: trait.text,
      source: context.record,
      ...(trait.level === undefined ? {} : { level: trait.level }),
    };
    const uses = context.uses.get(trait.key);
    if (!uses) return m.push("features", feature);
    return m.push("features", (q) => ({ ...feature, uses: uses.get(fromReader(q)) }), { deps: uses.deps as Key<Built2024>[] });
  });
}

/** The parts of a record: its effects, then a feature for each trait. */
function recordParts(
  content: Content,
  reference: string,
  record: FeatRecord | SpeciesRecord | BackgroundRecord,
  { via = [], featSpellList, recordType }: Pick<Partial<Context>, "via" | "featSpellList" | "recordType"> = {},
): Parts {
  const traits = record.traits ?? [];
  const context: Context = { record: reference, recordType, content, traits, uses: new Map(), via, featSpellList };
  const effects = effectParts(context, record.effects ?? [], ["effects"]);
  return merge(effects, { modifiers: traitFeatures(context, traits), selections: [] });
}

// Record types.

/**
 * What taking a feat gives: the feat on the sheet, its effects, and its
 * traits as features. A feat with no traits, such as Savage Attacker, is
 * one feature with its description, and so is a feat whose one trait is
 * Repeatable, such as Ability Score Improvement. `via` is the chain of feats that grant
 * it. `featSpellList` is the spell list that a background gives to it.
 */
export function featParts(
  content: Content,
  reference: string,
  feat: FeatRecord,
  { via = [], featSpellList }: Pick<Partial<Context>, "via" | "featSpellList"> = {},
): Parts {
  const traits = featDisplayTraits(feat);
  const shown: FeatRecord = traits.length === (feat.traits?.length ?? 0) ? feat : { ...feat, traits: [...traits] };
  const description: Parts = traits.length
    ? EMPTY
    : {
        modifiers: [
          m.push("features", { key: `${reference}/${featDescriptionKey(feat)}`, name: feat.name, summary: feat.description ?? "", source: reference }),
        ],
        selections: [],
      };
  return merge(
    { modifiers: [m.push("feats", { key: reference, name: feat.name, category: feat.category })], selections: [] },
    recordParts(content, reference, shown, { via, featSpellList, recordType: "feats" }),
    description,
  );
}

/** An Eldritch Invocation record as an option. `via` is the chain of records that offer the choice. */
export function invocationOption(content: Content, reference: string, record: InvocationRecord, classRef = "", via: readonly string[] = []): Option<Built2024> {
  const trait: Trait = { key: record.key, name: record.name, text: record.description ?? "" };
  const context: Context = { record: reference, recordType: "invocations", content, traits: [trait], uses: new Map(), via };
  const effects = effectParts(context, record.effects ?? [], ["effects"]);
  const built = buildInvocationOption(content, reference, record, classRef, effects, traitFeatures(context, [trait]));
  return record.description ? { ...built, help: record.description } : built;
}

/**
 * A feat as an option of a feat selection, with its prerequisites. A feat
 * that is not repeatable can be taken once (SRD 5.2.1 p87).
 */
export function featOption(content: Content, reference: string, feat: FeatRecord, via: readonly string[] = []): Option<Built2024> {
  const context: Context = { record: reference, recordType: "feats", content, traits: feat.traits ?? [], uses: new Map(), via };
  const prereqs = (feat.prerequisites ?? []).map((p, i) => prerequisite(context, p, ["prerequisites", i]));
  return option({
    key: reference,
    name: feat.name,
    ...(feat.description ? { help: feat.description } : {}),
    ...featParts(content, reference, feat, { via }),
    prereqs: feat.repeatable ? prereqs : [...prereqs, notTakenAlready(reference)],
  });
}

/**
 * A choice of one feat from the feat records of `categories`. Without
 * categories, every feat is an option: "If you're instructed to choose a
 * feat and no category is specified, you can choose from any category"
 * (SRD 5.2.1 p87). `via` is the chain of feats that offer the choice.
 */
export function featSelection(content: Content, name: string, categories?: readonly FeatCategory[], via: readonly string[] = []): Selection<Built2024> {
  return selection({
    name,
    kind: "feat",
    tags: ["feat"],
    options: recordsOf(content, "feats")
      .filter(({ record }) => !categories || categories.includes(record.category))
      .map(({ reference, record }) => featOption(content, reference, record, via)),
  });
}

/** A species as an option of the species selection. */
export function speciesOption(content: Content, reference: string, species: SpeciesRecord): Option<Built2024> {
  const size = species.size;
  const sizeParts: Parts =
    typeof size === "string"
      ? { modifiers: [m.set("size", size)], selections: [] }
      : {
          modifiers: [],
          selections: [
            selection({
              name: "Size",
              min: size.choose,
              max: size.choose,
              options: size.from.map((s) => option<Built2024>({ key: s, name: s[0].toUpperCase() + s.slice(1), modifiers: [m.set("size", s as Size)] })),
            }),
          ],
        };
  return option({
    key: reference,
    name: species.name,
    ...(species.description ? { help: species.description } : {}),
    ...merge(
      {
        modifiers: [m.set("species", reference), m.set("creatureType", species.creatureType), m.set("speed", species.speed)],
        selections: [],
      },
      sizeParts,
      recordParts(content, reference, species, { recordType: "species" }),
    ),
  });
}

/** The starting equipment choice of a record, when the record has one. */
function startingEquipmentParts(content: Content, reference: string, record: ClassRecord | BackgroundRecord, firstClass = false): Parts {
  if (!record.startingEquipment?.length) return EMPTY;
  return { modifiers: [], selections: [startingEquipmentSelection(content, reference, record.startingEquipment, { firstClass })] };
}

/**
 * A background as an option of the background selection. The engine makes
 * its rules from the typed fields: the ability score choice, the Origin
 * feat, the skills, the tool and the starting equipment.
 */
export function backgroundOption(content: Content, reference: string, background: BackgroundRecord): Option<Built2024> {
  const feat = findRecord(content, "feats", background.feat);
  if (!feat) throw new RecordError(reference, ["feat"], `no feat "${background.feat}" is loaded`);
  const bgGrant = grantFor(content, reference, "backgrounds", background.name);
  return option({
    key: reference,
    name: background.name,
    ...(background.description ? { help: background.description } : {}),
    ...merge(
      {
        modifiers: [
          m.set("background", reference),
          ...background.skills.map((skill) =>
            m.push("skillProficiencies", skill, {
              grant: grantFor(content, reference, "backgrounds", background.name, { grantKey: `skill:${skill}`, grantMode: "fixed" }),
            }),
          ),
        ],
        selections: [backgroundAbilitySelection(background.abilityScores, reference, bgGrant)],
      },
      toolParts(content, reference, "Tool", background.tool, { recordType: "backgrounds", featureName: background.name }),
      featParts(content, background.feat, feat, { featSpellList: background.featSpellList }),
      startingEquipmentParts(content, reference, background),
      recordParts(content, reference, background, { recordType: "backgrounds" }),
    ),
  });
}

/**
 * A subclass as an option of a subclass selection. Its features and the
 * effects of its levels apply from their class level, which the parts read
 * from `classLevels`. A choice at a level is offered from that class level,
 * and its options give nothing below it.
 */
export function subclassOption(content: Content, reference: string, subclass: SubclassRecord): Option<Built2024> {
  const classRef = subclass.class;
  const context: Context = { record: reference, recordType: "subclasses", content, traits: subclass.features ?? [], uses: new Map(), via: [] };
  const atLevel = (level: number) => (q: Reader<Built2024>) => (q("classLevels")[classRef] ?? 0) >= level;
  const gate = (level: number, modifier: OptionModifier<Built2024>): OptionModifier<Built2024> => {
    if ("deferred" in modifier) throw new RecordError(reference, ["levels"], "a level effect cannot need the value of its option");
    const own = modifier.when;
    return {
      ...modifier,
      deps: unique([...modifier.deps, "classLevels" as const]),
      when: (q) => atLevel(level)(q) && (!own || own(q)),
    };
  };
  // A choice at a subclass level: offered from that class level, and its options give nothing below it.
  const gateOption = (level: number, chosen: Option<Built2024>): Option<Built2024> => ({
    ...chosen,
    modifiers: chosen.modifiers.map((modifier) => gate(level, modifier)),
    selections: chosen.selections.map((inner) => gateSelection(level, inner)),
  });
  const gateSelection = (level: number, choice: Selection<Built2024>): Selection<Built2024> => {
    const own = choice.prereq;
    return mapSelectionOptions(choice, (chosen) => gateOption(level, chosen), {
      prereq: (built) => (built.classLevels[classRef] ?? 0) >= level && (!own || own(built)),
    });
  };
  const own = effectParts(context, subclass.effects ?? [], ["effects"]);
  const levelParts = (subclass.levels ?? []).map((entry, i) => {
    const parts = effectParts({ ...context, atLevel: entry.level }, entry.effects, ["levels", i, "effects"]);
    return {
      modifiers: parts.modifiers.map((modifier) => gate(entry.level, modifier)),
      selections: parts.selections.map((choice) => gateSelection(entry.level, choice)),
    };
  });
  const features = traitFeatures(context, subclass.features ?? []).map((modifier, i) => gate(subclass.features?.[i].level ?? 1, modifier));
  const help = subclass.summary ?? subclass.description;
  return option({
    key: reference,
    name: subclass.name,
    ...(help ? { help } : {}),
    modifiers: [
      m.update("subclasses", (current) => ({ ...current, [classRef]: reference })),
      ...own.modifiers,
      ...levelParts.flatMap((parts) => parts.modifiers),
      ...features,
    ],
    selections: [...own.selections, ...levelParts.flatMap((parts) => parts.selections)],
  });
}

/** The class columns of the table row at the class level, for example the Rage Damage of a Barbarian. */
function classColumnsModifier(reference: string, record: ClassRecord): OptionModifier<Built2024> {
  return m.update(
    "classColumns",
    (current, q) => {
      const level = q("classLevels")[reference] ?? 0;
      const columns = record.table?.find((row) => row.level === level)?.columns;
      return columns ? { ...current, [reference]: columns } : current;
    },
    { deps: ["classLevels"] },
  );
}

/**
 * A class as an option of the class selection. The engine makes the class
 * frame from the typed fields. The frame has the Hit Point Die, the saving
 * throws, the skill choice, the training, the starting equipment, and one
 * sequential `levels` selection. Each level option gives the class level,
 * its Hit Points, the features of that level, and the effects of `levels`
 * at that level. Level 3 opens the subclass choice (SRD 5.2.1 p19). The
 * skill name comes from the skill records. The saves, the full training and
 * the starting equipment apply to the first class; subsequent classes grant
 * only their multiclass proficiencies and check ability prerequisites (SRD
 * 5.2.1 p24).
 */
export function classOption(content: Content, reference: string, record: ClassRecord): Option<Built2024> {
  const context: Context = { record: reference, recordType: "classes", content, traits: record.features ?? [], uses: new Map(), via: [] };
  const own = effectParts(context, record.effects ?? [], ["effects"]);
  // The effects of each level first, so that `uses` effects reach the features of their traits.
  const levelEffects = (record.levels ?? []).map((entry, i) => ({
    level: entry.level,
    parts: effectParts({ ...context, atLevel: entry.level }, entry.effects, ["levels", i, "effects"]),
  }));
  const features = traitFeatures(context, record.features ?? []).map((modifier, i) => ({ level: record.features?.[i].level ?? 1, modifier }));
  const subclasses = recordsOf(content, "subclasses").filter(({ record: subclass }) => subclass.class === reference);
  const totalLevelCap = maxTotalLevelPrereq();

  const levels = Array.from({ length: MAX_CHARACTER_LEVEL }, (_, i) => {
    const level = i + 1;
    const parts = merge(EMPTY, ...levelEffects.filter((entry) => entry.level === level).map((entry) => entry.parts));
    const subclassChoice =
      level === 3 && subclasses.length > 0
        ? [
            selection<Built2024>({
              name: `${record.name} Subclass`,
              key: "subclass",
              options: subclasses.map(({ reference: ref, record: subclass }) => subclassOption(content, ref, subclass)),
            }),
          ]
        : [];
    return option<Built2024>({
      name: `Level ${level}`,
      modifiers: [
        ...classLevelModifiers(reference, record.hitDie, level),
        ...features.filter((feature) => feature.level === level).map((feature) => feature.modifier),
        ...parts.modifiers,
      ],
      selections: [...parts.selections, ...subclassChoice],
      prereqs: [totalLevelCap],
    });
  });

  return option({
    key: reference,
    name: record.name,
    ...(record.description ? { help: record.description } : {}),
    prereqs: classMulticlassPrereqs(content, reference, record),
    ...merge(
      {
        modifiers: [m.push("classes", reference), m.put("hitDice", reference, record.hitDie), classColumnsModifier(reference, record)],
        selections: [],
      },
      classProficiencyParts(content, reference, record),
      startingEquipmentParts(content, reference, record, true),
      own,
      { modifiers: [], selections: [selection({ name: "Levels", min: 1, max: null, multiselect: true, sequential: true, options: levels })] },
    ),
  });
}
