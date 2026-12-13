// The SRD resource data of the app (features-and-traits.md, "The SRD resources"; ORC-466). The file holds only the
// levels of the SRD selections for now. ORC-468 adds the resources and the features with a slot cost beside them.
import data from "./srd-resources.json";

/** The class level at which a selection of an SRD class or subclass gives its picks. The keys are those of the engine. */
export interface SelectionLevel {
  /** The class key, for example "ranger". */
  class: string;
  /** The subclass key, for a selection of a subclass, for example "hunter". */
  subclass?: string;
  /** The selection key, for example "fighting-style". */
  selection: string;
  level: number;
}

/** The SRD resource data file. */
export interface SrdResources {
  selectionLevels: SelectionLevel[];
}

export const SRD_RESOURCES: SrdResources = data;

/**
 * The level of the picks of a selection in the SRD data, or undefined when the data has no level for it. A selection
 * of a subclass matches only that subclass.
 */
export function selectionLevel(classKey: string, selectionKey: string, subclass?: string): number | undefined {
  return SRD_RESOURCES.selectionLevels.find(
    (s) => s.class === classKey && s.selection === selectionKey && (s.subclass === undefined || s.subclass === subclass),
  )?.level;
}
