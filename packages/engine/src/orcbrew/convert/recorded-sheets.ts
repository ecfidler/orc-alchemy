// The sheet of a character on the old engine, as recorded, next to its sheet on this one.

import type { Built2014 } from "../../rules2014/built.ts";
import { type ProjectedSheet, projectSheet } from "../../rules2014/sheet-projection.ts";

/**
 * The recorded sheet of the old engine. `accepted` names the fields where this engine differs on purpose, each with a
 * code for the reason (golden/README.md gives the codes): there, the recorded value is the one of this engine. The tests
 * do not read it. It tells a person who changes a rule which values can change.
 */
export interface RecordedSheet {
  sheet: Partial<ProjectedSheet>;
  accepted: Readonly<Record<string, string>>;
}

/** The recorded fields that have another value on this engine. */
export function differentFields({ sheet }: RecordedSheet, built: Built2014): string[] {
  const ours = projectSheet(built);
  return Object.entries(sheet).flatMap(([field, value]) => (JSON.stringify(value) === JSON.stringify(ours[field as keyof ProjectedSheet]) ? [] : [field]));
}
