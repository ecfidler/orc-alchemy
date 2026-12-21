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
 * Applies `apply` as one sheet change: it saves at once. Returns the text of
 * the status toast that `apply` gives, its concentration note, and its undo.
 */
export function changeWithStatus(apply: (entity: StrictEntity) => { entity: StrictEntity } & Said): Said {
  let said: Said = { status: "" };
  useCharacter.getState().sheetChange((entity) => {
    const { entity: next, ...rest } = apply(entity);
    said = rest;
    return next;
  });
  return said;
}
