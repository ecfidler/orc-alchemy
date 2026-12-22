// The Inventory of the open character (ORC-556), for the sheet page: the model of inventory.ts with the data that it
// needs, loaded one time. Null until the character and the data are there.
import { useEffect, useMemo, useState } from "react";
import { TYPES } from "../compendium/index.ts";
import { isMap, magicItemKey, tag, untag } from "../engine/content.ts";
import { packItemByOptionKey } from "../engine/custom.ts";
import { RACE_TYPE } from "../engine/custom-origin.ts";
import { useEvaluation } from "../engine/engine.ts";
import { itemWeights } from "../engine/equipment.ts";
import { useSheetContent } from "../engine/sheet-content.ts";
import { keyToName } from "../engine/sheet-text.ts";
import { srdList } from "../engine/srd-lists.ts";
import { loadWeightRules, type WeightRules } from "../engine/weight-rules.ts";
import { useCharacter, useCharacterContent } from "../state/character.ts";
import { itemInfoOf } from "./equipped.ts";
import { SIZES, type Size } from "./facts.ts";
import { hasMagicItems, type Inventory, inventoryOf } from "./inventory.ts";
import { loadItemData } from "./item-data.ts";
import { magicItemBaseName, type Rec } from "./item-lines.ts";

/** The loaded SRD data of the Inventory, and the weight rules of the port. */
interface LoadedData {
  armor: Rec[];
  magicItems: Rec[];
  races: Rec[];
  engineWeights: Map<string, number>;
  rules: WeightRules;
}

const loads = new Map<boolean, Promise<LoadedData>>();

/**
 * Loads the data, one time for each kind. The magic item list is large, so it loads only for a character with a magic
 * item. The weight rules of the port load in the same load, in their own chunk.
 */
function loadData(withMagic: boolean): Promise<LoadedData> {
  let load = loads.get(withMagic);
  if (load === undefined) {
    load = Promise.all([srdList("armor"), withMagic ? srdList("magic-items") : [], srdList("races"), itemWeights(), loadWeightRules(), loadItemData()]).then(
      ([armor, magicItems, races, engineWeights, rules]) => ({ armor, magicItems, races, engineWeights, rules }),
      (error) => {
        loads.delete(withMagic);
        throw error;
      },
    );
    loads.set(withMagic, load);
  }
  return load;
}

/** The type words of the Compendium today. */
const ENTRY_WORDS: readonly string[] = TYPES.map((type) => type.word);

/** The Inventory of the open character; null until it and its data are there. */
export function useInventory(): Inventory | null {
  const entity = useCharacter((state) => state.entity);
  const content = useCharacterContent();
  const built = useEvaluation(entity, content)?.built ?? null;
  const sheetContent = useSheetContent(built, content);
  const withMagic = built !== null && hasMagicItems(built);
  const [data, setData] = useState<{ withMagic: boolean; loaded: LoadedData } | null>(null);
  useEffect(() => {
    let live = true;
    loadData(withMagic).then(
      (loaded) => live && setData({ withMagic, loaded }),
      (error) => console.error(error),
    );
    return () => {
      live = false;
    };
  }, [withMagic]);
  const homebrew = useMemo(
    () => new Map((Array.isArray(content.magicItems) ? content.magicItems : []).filter(isMap).map((item) => [magicItemKey(item), item as Rec])),
    [content.magicItems],
  );
  const loaded = data?.withMagic === withMagic ? data.loaded : null;
  // The info and the entry names change only with the data, not with each change of the character.
  const fixed = useMemo(() => {
    if (loaded === null) return null;
    const entryNames = new Map(
      loaded.magicItems.flatMap((record) => {
        const base = magicItemBaseName(record);
        return base !== "" && base !== record.name ? [[String(record.key), base] as const] : [];
      }),
    );
    return {
      info: itemInfoOf(loaded.armor, [...loaded.magicItems, ...homebrew.values()]),
      entryNames,
      engineWeights: loaded.engineWeights,
      rules: loaded.rules,
    };
  }, [loaded, homebrew]);
  // The size of a race from its record: a pack race wins over the SRD race with the same key.
  const raceSize = useMemo(() => {
    const srdRaces = loaded?.races ?? [];
    return (raceKey: string): Size | undefined => {
      const pack = packItemByOptionKey(content.homebrew, RACE_TYPE, raceKey);
      const size = pack ? untag(pack[tag("size")]) : String(srdRaces.find((race) => race.key === raceKey)?.size ?? "");
      return (SIZES as readonly string[]).includes(size) ? (size as Size) : undefined;
    };
  }, [loaded, content.homebrew]);
  return useMemo(() => {
    if (entity === null || built === null || fixed === null) return null;
    return inventoryOf(entity, built, {
      ...fixed,
      itemName: (key) => sheetContent?.itemNames.get(key) ?? keyToName(key),
      homebrew,
      compendiumWords: ENTRY_WORDS,
      raceSize,
    });
  }, [entity, built, fixed, homebrew, sheetContent, raceSize]);
}
