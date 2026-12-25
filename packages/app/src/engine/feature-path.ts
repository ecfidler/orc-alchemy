// The ids that the app makes for a feature and for a pick group (features-and-traits.md, "The id of a feature" and
// "Groups"; ORC-466). The ids of a 2014 character come from its engine (sheet-features-2014.ts); the 2024 sheet and the
// previews of the homebrew forms make theirs here.
import type { FeatureSource, SheetFeatureGroup } from "./feature-identity.ts";

/** The selection of a pick. */
export interface FeaturePick {
  /** The selection key, for example "eldritch-invocations". */
  key: string;
  /** The selection name, for example "Eldritch Invocations". */
  name: string;
}

/**
 * The id of a feature: `class/<class key>/<name>`, `feat/<feat key>/<name>`, `race/<name>`, `background/<name>` or
 * `other/<name>`. `name` is the full name that the engine gives.
 */
export function featureId(source: FeatureSource, name: string): string {
  switch (source.kind) {
    case "class":
      return `class/${source.key}/${name}`;
    case "feat":
      return `feat/${source.key}/${name}`;
    case "item":
      return `other/${name}`;
    default:
      return `${source.kind}/${name}`;
  }
}

/** The pick group of a pick (features-and-traits.md, "Groups"): `pick/<class key>/<selection key>`, with the selection name as its heading. */
export function pickGroup(classKey: string, pick: FeaturePick): SheetFeatureGroup {
  return { kind: "pick", id: `pick/${classKey}/${pick.key}`, key: pick.key, name: pick.name };
}
