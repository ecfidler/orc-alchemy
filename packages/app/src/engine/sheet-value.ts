// The values that the app keeps of its sheet in the entity, in `values.other`: the closed entries (closed.ts) and the
// organization (organization.ts) of "Features & traits", the style of the sheet (sheet-style.ts), and the seen forms
// (forms/seen-forms.ts). The engine keeps `other` as it is, and no rule reads it.
import { type Entity2014, engine2014 } from "./engine-2014.ts";

export const sheetValue = (entity: Entity2014, key: string): unknown => entity.values?.other?.[key];

/** The entity with the value; undefined removes it. */
export function withSheetValue(entity: Entity2014, key: string, value: unknown): Entity2014 {
  const { [key]: _, ...others } = entity.values?.other ?? {};
  const other = value === undefined ? others : { ...others, [key]: value };
  return engine2014().setValue(entity, "other", Object.keys(other).length > 0 ? other : undefined);
}
