// The sheet change with the text of its status toast, which the handlers of the sheet page share. Out of routes.tsx so
// that the route file stays short (ORC-558).
import type { CastUndo } from "../engine/cast-apply.ts";
import type { ConcentrationNote } from "../engine/conditions.ts";
import type { StrictEntity } from "../engine/engine.ts";
import { useCharacter } from "../state/character.ts";

/** What an action gives the status toast: its text, the concentration note after Damage, and the undo of a cast (ORC-502). */
export interface Said {
  status: string;
  note?: ConcentrationNote;
  undo?: CastUndo;
}

/**
 * Applies `apply` as one sheet change: it saves at once. Returns what `apply` gave with the new entity, such as the undo
 * of a remove; null when the sheet change did not apply it.
 */
export function changeWith<R extends { entity: StrictEntity }>(apply: (entity: StrictEntity) => R): R | null {
  const results: R[] = [];
  useCharacter.getState().sheetChange((entity) => {
    const result = apply(entity);
    results.push(result);
    return result.entity;
  });
  return results.at(-1) ?? null;
}

/**
 * Applies `apply` as one sheet change: it saves at once. Returns the text of
 * the status toast that `apply` gives, its concentration note, and its undo.
 */
export function changeWithStatus(apply: (entity: StrictEntity) => { entity: StrictEntity } & Said): Said {
  const result = changeWith(apply);
  if (result === null) return { status: "" };
  const { entity: _entity, ...said } = result;
  return said;
}
