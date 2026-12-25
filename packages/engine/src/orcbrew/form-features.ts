// The features and the resources of one stored item as a form holds it: its
// records, and their values for an example character. The forms of the app
// preview an item with them, thus a preview has the rules of the sheet without
// the build of a character.
// Spec: docs/design/homebrew-forms.md ("Preview" and "The preview of a
// resource").

import { nameToKey } from "../core/template.ts";
import type { ClassResourceSpec2014 } from "../format/srd51-schema.ts";
import {
  type AmountNumbers2014,
  type PendingFeature2014,
  type ResolvedFeaturesAndResources2014,
  resolveFeaturesAndResources2014,
} from "../rules2014/resources.ts";
import type { PackItem } from "./convert/item.ts";
import { type FeaturesAndResources, readFeaturesAndResources } from "./convert/resources.ts";
import type { StoredMap } from "./stored.ts";

/** An item with no pack. The issues of its values are not kept, because the form shows its own problems. */
const formItem = (data: StoredMap): PackItem => ({
  pack: "",
  packName: "",
  type: "orcpub.dnd.e5/classes",
  storedKey: "",
  key: "",
  name: "",
  data,
  issues: [],
});

/** The features, the resources and the costs of a stored item, as the converter reads them. A value that it cannot read is left out. */
export const readStoredFeatures = (item: StoredMap): FeaturesAndResources => readFeaturesAndResources(formItem(item));

/** The example character of a stored item, and what it has from other records. */
export interface StoredFeaturesExample {
  /** The level is the class level and the character level. */
  numbers: AmountNumbers2014;
  /** The class of the features. Absent for a feature of another item, such as a race or a feat. */
  classKey?: string;
  subclassKey?: string;
  /** The resources of the class, without those of the item. */
  resources?: readonly ClassResourceSpec2014[];
  /** The picks of the character from the selections of the class. */
  picks?: readonly { selectionKey: string; name: string; text: string }[];
}

/** The features and the resources of a stored item for an example character, which has each feature at any level. */
export function evaluateStoredFeatures(item: StoredMap, example: StoredFeaturesExample): ResolvedFeaturesAndResources2014 {
  const { numbers, classKey, subclassKey, resources: ofClass = [], picks = [] } = example;
  const { features = [], resources = [], resourceOptions = [] } = readStoredFeatures(item);
  const owner = classKey === undefined ? "other" : subclassKey === undefined ? `class/${classKey}` : `subclass/${classKey}/${subclassKey}`;
  const source = subclassKey ?? classKey ?? "";
  const place = { source, ...(classKey === undefined ? {} : { classKey }), ...(subclassKey === undefined ? {} : { subclassKey }) };
  const pending = [
    ...picks.map(
      ({ selectionKey, name, text }): PendingFeature2014 => ({
        ...place,
        id: `${owner}/${selectionKey}/${nameToKey(name)}`,
        name,
        text,
        pickGroup: selectionKey,
        section: "trait",
      }),
    ),
    ...features.map(
      ({ key, name, text, level, section = "trait", uses, cost }): PendingFeature2014 => ({
        ...place,
        id: `${owner}/${key ?? nameToKey(name)}`,
        name,
        text,
        level,
        section,
        ...(uses && { uses }),
        ...(cost && { cost }),
      }),
    ),
  ];
  const inClass = classKey === undefined ? [] : [{ ...place, classKey }];
  return resolveFeaturesAndResources2014({
    existingFeatures: [],
    pendingFeatures: pending,
    pendingResources: inClass.flatMap((of) => [...ofClass, ...resources].map((spec) => ({ ...of, spec }))),
    pendingResourceOptions: inClass.flatMap((of) => resourceOptions.map((option) => ({ ...option, classKey: of.classKey }))),
    slotCostTags: [],
    classLevels: classKey === undefined ? {} : { [classKey]: numbers.level },
    totalLevel: numbers.level,
    proficiencyBonus: numbers.proficiencyBonus,
    abilityModifiers: numbers.abilityModifiers,
  });
}
