// The rows of the list to add from (ORC-559), for the Inventory popup: the model of item-adds.ts with the template of
// the content of the open character and the SRD magic item records, which load when the list opens. Null until they
// load.
import { useEffect, useMemo, useState } from "react";
import { templateShape } from "../engine/builder.ts";
import { isMap } from "../engine/content.ts";
import { srdList } from "../engine/srd-lists.ts";
import { useCharacterContent } from "../state/character.ts";
import { type AddRow, addRows } from "./item-adds.ts";
import type { Rec } from "./item-lines.ts";

/** The rows of the list to add from; null until the magic item records load. */
export function useAddRows(): AddRow[] | null {
  const content = useCharacterContent();
  const [magic, setMagic] = useState<Rec[] | null>(null);
  useEffect(() => {
    let live = true;
    srdList("magic-items").then(
      (records) => live && setMagic(records as Rec[]),
      (error) => console.error(error),
    );
    return () => {
      live = false;
    };
  }, []);
  const { homebrew, magicItems } = content;
  return useMemo(() => {
    if (magic === null) return null;
    const own = (Array.isArray(magicItems) ? magicItems : []).filter(isMap) as Rec[];
    return addRows(templateShape({ homebrew, magicItems }), magic, own);
  }, [magic, homebrew, magicItems]);
}
