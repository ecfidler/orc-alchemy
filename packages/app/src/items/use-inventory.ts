// The Inventory of the open character (ORC-556), for the sheet page and the Equipment step of the builder.
import { useMemo } from "react";
import { characterOf } from "../engine/character-2014.ts";
import { useCharacter, useCharacterContent } from "../state/character.ts";
import { type Inventory, inventoryOf } from "./inventory.ts";

/** The Inventory of the open character; null with no character. */
export function useInventory(): Inventory | null {
  const entity = useCharacter((state) => state.entity);
  const play = useCharacter((state) => state.play);
  const content = useCharacterContent();
  return useMemo(() => (entity === null ? null : inventoryOf(characterOf({ entity, ...(play && { play }) }, content), content)), [entity, play, content]);
}
