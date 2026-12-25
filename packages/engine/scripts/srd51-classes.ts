// Offline assembly of all 12 SRD 5.1 (2014) classes and 12 subclasses by merging
// mechanical definitions with full Compendium prose and 1-20 level tables (ORC-240).

import type { ClassFeatureSpec2014, ClassRecord2014, SplitFeature2014, SubclassRecord2014 } from "../src/format/srd51-class-schema.ts";
import { BARBARIAN_CLASS, BARD_CLASS, BERSERKER_SUBCLASS, LORE_SUBCLASS } from "./srd51-classes-a1.ts";
import { CLERIC_CLASS, DRUID_CLASS, LAND_SUBCLASS, LIFE_DOMAIN_SUBCLASS } from "./srd51-classes-a2.ts";
import { CHAMPION_SUBCLASS, FIGHTER_CLASS, MONK_CLASS, OPEN_HAND_SUBCLASS } from "./srd51-classes-b1.ts";
import { DEVOTION_SUBCLASS, PALADIN_CLASS } from "./srd51-classes-b2.ts";
import { HUNTER_SUBCLASS, RANGER_CLASS } from "./srd51-classes-b3.ts";
import { DRACONIC_SUBCLASS, ROGUE_CLASS, SORCERER_CLASS, THIEF_SUBCLASS } from "./srd51-classes-c1.ts";
import { EVOCATION_SUBCLASS, FIEND_SUBCLASS, WARLOCK_CLASS, WIZARD_CLASS } from "./srd51-classes-c2.ts";
import { SRD51_CLASS_PROSE, SRD51_SUBCLASS_PROSE, type Srd51ClassProse, type Srd51FeatureProse, type Srd51SubclassProse } from "./srd51-classes-prose.ts";
import { withFeatureFacts } from "./srd51-feature-facts.ts";

function normalizeApostrophe(text: string): string {
  return text.replace(/[\u2018\u2019\u02bc]/g, "'");
}

function featureLookupKey(level: number, name: string): string {
  return `${level}:${normalizeApostrophe(name).trim().toLowerCase()}`;
}

function mergeFeatures(
  mechanics: readonly ClassFeatureSpec2014[] | undefined,
  proseFeatures: readonly Srd51FeatureProse[],
  keepReplacedNames: ReadonlySet<string>,
): Pick<ClassRecord2014, "features" | "splitFeatures"> {
  const mechList = mechanics ?? [];
  const mechByKey = new Map<string, ClassFeatureSpec2014>();
  for (const feature of mechList) {
    const key = featureLookupKey(feature.level, feature.name);
    if (!mechByKey.has(key)) mechByKey.set(key, feature);
  }

  const matchedMech = new Set<ClassFeatureSpec2014>();
  const merged: ClassFeatureSpec2014[] = [];
  const split: SplitFeature2014[] = [];

  for (const pf of proseFeatures) {
    const key = featureLookupKey(pf.level, pf.name);
    const mech = mechByKey.get(key);
    if (mech) {
      matchedMech.add(mech);
      merged.push({ ...mech, text: pf.text });
    } else {
      const normalized = normalizeApostrophe(pf.name).trim();
      const isSplit = !keepReplacedNames.has(normalized.toLowerCase()) && mechList.some((m) => m.level === pf.level && m.partOf === normalized);
      if (isSplit) {
        split.push({ name: normalized, level: pf.level, text: pf.text });
      } else {
        merged.push({
          name: normalized,
          level: pf.level,
          text: pf.text,
          section: "trait",
        });
      }
    }
  }

  for (const mech of mechList) {
    if (!matchedMech.has(mech)) {
      if (!proseFeatures.some(({ name, level }) => name === mech.partOf && level === mech.level)) {
        throw new Error(`The class text has no feature "${mech.name}" at level ${mech.level}, and "partOf" names none`);
      }
      merged.push(mech);
    }
  }

  return { features: merged.sort((a, b) => a.level - b.level), ...(split.length > 0 ? { splitFeatures: split } : {}) };
}

function mergeClassRecord(cls: ClassRecord2014, prose: Srd51ClassProse | undefined, replacedNames: ReadonlySet<string>): ClassRecord2014 {
  if (!prose) {
    throw new Error(`Missing SRD 5.1 prose record for class "${cls.key}"`);
  }
  const merged: ClassRecord2014 = {
    ...cls,
    description: prose.description,
    facts: prose.facts,
    proficiencies: prose.proficiencies,
    table: prose.table,
    subclassTitle: prose.subclassTitle || cls.subclassTitle,
    ...mergeFeatures(cls.features, prose.features, replacedNames),
  };
  if (prose.subclassesText !== undefined) {
    merged.subclassesText = prose.subclassesText;
  }
  return merged;
}

function mergeSubclassRecord(sub: SubclassRecord2014, prose: Srd51SubclassProse | undefined, replacedNames: ReadonlySet<string>): SubclassRecord2014 {
  if (!prose) {
    throw new Error(`Missing SRD 5.1 prose record for subclass "${sub.key}"`);
  }
  if (prose.classKey !== sub.classKey) {
    throw new Error(`Subclass "${sub.key}" classKey mismatch: mechanics="${sub.classKey}" vs prose="${prose.classKey}"`);
  }
  return {
    ...sub,
    description: prose.description,
    ...mergeFeatures(sub.features, prose.features, replacedNames),
  };
}

/**
 * Assembles all 12 SRD 5.1 classes and 12 subclasses with full mechanics,
 * Compendium prose, and 1-20 level tables for `packages/engine/content/srd51.json`.
 */
export function buildSrd51ClassesAndSubclasses(): {
  classes: ClassRecord2014[];
  subclasses: SubclassRecord2014[];
} {
  const rawClasses = [
    BARBARIAN_CLASS,
    BARD_CLASS,
    CLERIC_CLASS,
    DRUID_CLASS,
    FIGHTER_CLASS,
    MONK_CLASS,
    PALADIN_CLASS,
    RANGER_CLASS,
    ROGUE_CLASS,
    SORCERER_CLASS,
    WARLOCK_CLASS,
    WIZARD_CLASS,
  ];
  const rawSubclasses = [
    BERSERKER_SUBCLASS,
    LORE_SUBCLASS,
    LIFE_DOMAIN_SUBCLASS,
    LAND_SUBCLASS,
    CHAMPION_SUBCLASS,
    OPEN_HAND_SUBCLASS,
    DEVOTION_SUBCLASS,
    HUNTER_SUBCLASS,
    THIEF_SUBCLASS,
    DRACONIC_SUBCLASS,
    FIEND_SUBCLASS,
    EVOCATION_SUBCLASS,
  ];

  const replacedByClass = new Map<string, Set<string>>();
  for (const cls of rawClasses) {
    const names = new Set((cls.resources ?? []).flatMap((r) => (r.replaces ? [r.replaces.toLowerCase()] : [])));
    replacedByClass.set(cls.key, names);
  }
  for (const sub of rawSubclasses) {
    const names = replacedByClass.get(sub.classKey) ?? new Set<string>();
    for (const r of sub.resources ?? []) if (r.replaces) names.add(r.replaces.toLowerCase());
    replacedByClass.set(sub.classKey, names);
  }

  const classes = rawClasses.map((cls) => withFeatureFacts(mergeClassRecord(cls, SRD51_CLASS_PROSE[cls.key], replacedByClass.get(cls.key) ?? new Set())));
  const subclasses = rawSubclasses.map((sub) =>
    withFeatureFacts(mergeSubclassRecord(sub, SRD51_SUBCLASS_PROSE[sub.key], replacedByClass.get(sub.classKey) ?? new Set())),
  );

  return { classes, subclasses };
}
