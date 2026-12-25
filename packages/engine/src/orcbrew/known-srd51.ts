// The SRD 5.1 content as the reference check of homebrew reads it.
// Spec: docs/design/2014-engine.md ("`.orcbrew` pipeline, conflict
// settlement, and static validation").

import { getBuiltIn2014 } from "../rules2014/built-in.ts";
import { type Content2014, findRecord2014 } from "../rules2014/content.ts";
import type { KnownContent } from "./references.ts";

/**
 * The records of some content, for checkHomebrew. A magic weapon has a
 * record for each of its base weapons, such as "defender-longsword", and
 * counts as a weapon.
 */
export function knownContent(content: Content2014): KnownContent {
  return {
    hasWeapon: (key) => findRecord2014(content, "weapons", key) !== undefined || findRecord2014(content, "magicItems", key)?.type === "weapon",
    // The content has no selections of its own: only a stored pack can define one.
    hasRecord: (type, key) => type !== "selections" && findRecord2014(content, type, key) !== undefined,
  };
}

/** The SRD 5.1 content, for parseOrcbrew and checkHomebrew. In the browser, await loadSrd51() before the call. */
export const knownSrd51 = (): KnownContent => knownContent(getBuiltIn2014());
