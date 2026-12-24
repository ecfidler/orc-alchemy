// Offline SRD 5.1 class and subclass prose, compendium descriptions, and 1-20 level tables
// for packages/engine/content/srd51.json (ORC-240). Self-contained CC-BY-4.0 SRD 5.1 text.

import type { ClassFacts2014, ClassProficiencyProse2014, ClassTable2014 } from "../src/format/srd51-class-schema.ts";
import { SRD51_CLASS_PROSE_1, SRD51_SUBCLASS_PROSE_1 } from "./srd51-classes-prose-1.ts";
import { SRD51_CLASS_PROSE_2, SRD51_SUBCLASS_PROSE_2 } from "./srd51-classes-prose-2.ts";
import { SRD51_CLASS_PROSE_3, SRD51_SUBCLASS_PROSE_3 } from "./srd51-classes-prose-3.ts";
import { SRD51_CLASS_PROSE_4, SRD51_SUBCLASS_PROSE_4 } from "./srd51-classes-prose-4.ts";

export interface Srd51FeatureProse {
  name: string;
  level: number;
  text: string;
}

export interface Srd51SubclassProse {
  key: string;
  classKey: string;
  name: string;
  description: string;
  features: Srd51FeatureProse[];
}

export interface Srd51ClassProse {
  key: string;
  name: string;
  description: string;
  facts: ClassFacts2014;
  proficiencies: ClassProficiencyProse2014;
  table: ClassTable2014;
  subclassTitle: string;
  subclassesText: string;
  features: Srd51FeatureProse[];
}

export const SRD51_CLASS_PROSE: Readonly<Record<string, Srd51ClassProse>> = {
  ...SRD51_CLASS_PROSE_1,
  ...SRD51_CLASS_PROSE_2,
  ...SRD51_CLASS_PROSE_3,
  ...SRD51_CLASS_PROSE_4,
};

export const SRD51_SUBCLASS_PROSE: Readonly<Record<string, Srd51SubclassProse>> = {
  ...SRD51_SUBCLASS_PROSE_1,
  ...SRD51_SUBCLASS_PROSE_2,
  ...SRD51_SUBCLASS_PROSE_3,
  ...SRD51_SUBCLASS_PROSE_4,
};
