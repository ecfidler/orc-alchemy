// The rows of the list to add from (ORC-559), for the Inventory popup: the model of item-adds.ts with the template of
// the content of the open character, and the SRD magic item records and the weights, which load when the list opens.
// Null until they load.
import { useEffect, useMemo, useState } from "react";
import { templateShape } from "../engine/builder.ts";
import { isMap } from "../engine/content.ts";
import { itemWeights } from "../engine/equipment.ts";
import { srdList } from "../engine/srd-lists.ts";
import { useCharacterContent } from "../state/character.ts";
import { type AddRow, addRows } from "./item-adds.ts";
import type { Rec } from "./item-lines.ts";

/** The rows of the list to add from; null until the records and the weights load. */
export function useAddRows(): AddRow[] | null {
  const content = useCharacterContent();
  const [loaded, setLoaded] = useState<{ magic: Rec[]; weights: Map<string, number> } | null>(null);
  useEffect(() => {
    let live = true;
    Promise.all([srdList("magic-items"), itemWeights(false)]).then(
      ([records, weights]) => live && setLoaded({ magic: records as Rec[], weights }),
      (error) => console.error(error),
    );
    return () => {
      live = false;
    };
  }, []);
  const { homebrew, magicItems } = content;
  return useMemo(() => {
    if (loaded === null) return null;
    const own = (Array.isArray(magicItems) ? magicItems : []).filter(isMap) as Rec[];
    return addRows(templateShape({ homebrew, magicItems }), loaded.magic, own, loaded.weights);
  }, [loaded, homebrew, magicItems]);
}
