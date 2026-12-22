// The Inventory of the open character (ORC-556), for the sheet page and the Equipment step of the builder: the model of
// inventory.ts with the data that it needs, loaded one time. Null until the character and the data are there. Also the
// size of a race, which the Race step of the builder reads too (ORC-565).
import { useEffect, useMemo, useState } from "react";
import { isMap, magicItemKey, tag, untag } from "../engine/content.ts";
import { packItemByOptionKey } from "../engine/custom.ts";
import { RACE_TYPE } from "../engine/custom-origin.ts";
import { type Content, useEvaluation } from "../engine/engine.ts";
import { itemWeights } from "../engine/equipment.ts";
import { useSheetContent } from "../engine/sheet-content.ts";
import { keyToName } from "../engine/sheet-text.ts";
import { srdList } from "../engine/srd-lists.ts";
import { loadWeightRules, type WeightRules } from "../engine/weight-rules.ts";
import { useCharacter, useCharacterContent } from "../state/character.ts";
import { itemInfoOf } from "./equipped.ts";
import { SIZES, type Size } from "./facts.ts";
import { DEFAULT_SIZE, hasMagicItems, type Inventory, inventoryOf } from "./inventory.ts";
import { loadItemData } from "./item-data.ts";
import { engineMagicIds, magicItemBaseName, type Rec } from "./item-lines.ts";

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
    load = Promise.all([
      srdList("armor"),
      withMagic ? srdList("magic-items") : [],
      srdList("races"),
      itemWeights(withMagic),
      loadWeightRules(),
      loadItemData(),
    ]).then(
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

/** The size of a race by its key; undefined for a race whose record has none, or that has no record. */
type RaceSizeOf = (raceKey: string) => Size | undefined;

/** The size of a race from its record: a pack race, or a custom race of the character, wins over the SRD race with the same key. */
const raceSizeOf =
  (srdRaces: readonly Rec[], homebrew: Content["homebrew"]): RaceSizeOf =>
  (raceKey) => {
    const pack = packItemByOptionKey(homebrew, RACE_TYPE, raceKey);
    const size = pack ? untag(pack[tag("size")]) : String(srdRaces.find((race) => race.key === raceKey)?.size ?? "");
    return (SIZES as readonly string[]).includes(size) ? (size as Size) : undefined;
  };

/**
 * The size of a race for the open character; the size Medium for a race whose record has none. "loading" until the SRD races
 * load, and "unknown" when that load failed. A race of a pack does not wait for the load.
 */
export function useRaceSize(raceKey: string): Size | "loading" | "unknown" {
  const { homebrew } = useCharacterContent();
  const [races, setRaces] = useState<Rec[] | "loading" | "unknown">("loading");
  useEffect(() => {
    let live = true;
    srdList("races").then(
      (loaded) => live && setRaces(loaded),
      (error) => {
        console.error(error);
        if (live) setRaces("unknown");
      },
    );
    return () => {
      live = false;
    };
  }, []);
  return useMemo(() => {
    if (typeof races === "string" && !packItemByOptionKey(homebrew, RACE_TYPE, raceKey)) return races;
    return raceSizeOf(typeof races === "string" ? [] : races, homebrew)(raceKey) ?? DEFAULT_SIZE;
  }, [races, homebrew, raceKey]);
}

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
      // The data with the magic items serves a character with none too.
      (loaded) => live && setData((last) => (last?.withMagic ? last : { withMagic, loaded })),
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
  // With its first magic item, a character keeps the data that it has until the magic item list loads: the Inventory
  // does not go away for that time, and the open part of it keeps its state (ORC-565).
  const loaded = data?.loaded ?? null;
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
      // The last record of a key wins: the engine's own item wins over a homebrew item with its key.
      info: itemInfoOf(loaded.armor, [...homebrew.values(), ...loaded.magicItems]),
      engineMagic: engineMagicIds(loaded.magicItems),
      entryNames,
      engineWeights: loaded.engineWeights,
      rules: loaded.rules,
    };
  }, [loaded, homebrew]);
  const raceSize = useMemo(() => raceSizeOf(loaded?.races ?? [], content.homebrew), [loaded, content.homebrew]);
  return useMemo(() => {
    if (entity === null || built === null || fixed === null) return null;
    return inventoryOf(entity, built, {
      ...fixed,
      itemName: (key) => sheetContent?.itemNames.get(key) ?? keyToName(key),
      homebrew,
      raceSize,
    });
  }, [entity, built, fixed, homebrew, sheetContent, raceSize]);
}
