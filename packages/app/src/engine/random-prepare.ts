// The spells that a Random character prepares (ORC-504, docs/design/character-builder.md "The Spells and Equipment
// steps"): after autofill, each class that prepares spells prepares them up to its limit, or each spell that it can
// change when those are fewer. A spell is stored as the Spells panel stores it: in the prepared spells of its class
// (setPrepared).
import { characterOf, evaluationOf } from "./character-2014.ts";
import type { Content } from "./engine.ts";
import type { Entity2014 } from "./engine-2014.ts";
import type { Spellcasting } from "./sheet.ts";
import { toSpellcasting } from "./sheet-spellcasting.ts";
import { prepareSpells } from "./spell-prepare.ts";
import { setPrepared } from "./spells.ts";

/**
 * The keys of the spells to prepare of each class with a known limit and spells to prepare (the `left` of its prepare
 * count): the first spells that the user can change and that are not prepared, in level order.
 */
export function spellsToPrepare(spellcasting: Pick<Spellcasting, "prepareCounts" | "byLevel">): { className: string; keys: string[] }[] {
  return spellcasting.prepareCounts.flatMap(({ className, left }) => {
    if (left === null || left <= 0) return [];
    const open = prepareSpells(spellcasting, className).filter((spell) => spell.prepareKind === "can-change" && !spell.prepared);
    return [{ className, keys: open.slice(0, left).map((spell) => spell.key) }];
  });
}

/** The entity with the spells to prepare of each class prepared (spellsToPrepare). An entity with no spells does not change. */
export function prepareToLimit(entity: Entity2014, content?: Content): Entity2014 {
  const spellcasting = toSpellcasting(characterOf({ entity }, content));
  if (!spellcasting) return entity;
  return spellsToPrepare(spellcasting).reduce(
    (current, { className, keys }) =>
      keys.reduce((next, key) => setPrepared({ ...evaluationOf(entity, content), entity: next }, className, key, true), current),
    entity,
  );
}
