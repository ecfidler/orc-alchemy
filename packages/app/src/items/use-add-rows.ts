// The rows of the list to add from (ORC-559), for the Inventory popup: the model of item-adds.ts with the content of the
// open character.
import { useMemo } from "react";
import { optionsOf } from "../engine/character-2014.ts";
import { engine2014 } from "../engine/engine-2014.ts";
import { useCharacterContent } from "../state/character.ts";
import { homebrewRecords } from "./inventory.ts";
import { type AddRow, addRows } from "./item-adds.ts";

export function useAddRows(): AddRow[] {
  const content = useCharacterContent();
  return useMemo(() => addRows(engine2014().contentFor2014(optionsOf(content)), homebrewRecords(content)), [content]);
}
