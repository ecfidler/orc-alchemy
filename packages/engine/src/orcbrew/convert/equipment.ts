// The starting equipment and the tool choices of a stored background or class.
// Spec: docs/design/2014-engine.md ("`.orcbrew` pipeline, conflict
// settlement, and static validation"). Port of class-weapon-options,
// class-armor-options, class-equipment-options and tool-prof-selection of
// options.cljc.

import { nameToKey } from "../../core/template.ts";
import type {
  EquipmentGrant2014,
  EquipmentList2014,
  EquipmentRecord2014,
  OriginChoiceSpec2014,
  StartingEquipmentChoice2014,
  StartingEquipmentOption2014,
} from "../../format/srd51-schema.ts";
import { isCoinKey } from "../../rules2014/constants.ts";
import { type Content2014, findRecord2014, recordsOf2014 } from "../../rules2014/content.ts";
import { isNothing, type StoredMap, type StoredValue } from "../stored.ts";
import { isToolGroup, toolChoice } from "./choices.ts";
import { asKey, asText, intFrom, mapAt, mapsAt, type PackItem, readValue, report } from "./item.ts";

/** The groups of an equipment choice, each with the name of its nested choice. */
const EQUIPMENT_GROUPS: Readonly<Record<string, { name: string; category: EquipmentRecord2014["category"] }>> = {
  "druidic-focus": { name: "Druidic Focus", category: "druidic-focus" },
  "arcane-focus": { name: "Arcane Focus", category: "arcane-focus" },
  pack: { name: "Equipment Packs", category: "pack" },
  "musical-instrument": { name: "Musical Instruments", category: "musical-instrument" },
};

const NONE: StartingEquipmentOption2014 = { key: "none", name: "<none>", none: true };

const quantified = (name: string, count: number) => (count > 1 ? `${name} (${count})` : name);

/** One item as an option, whose key is the key of its name with the count (Contract C3). */
function itemOption(list: EquipmentList2014, key: string, name: string, count: number): StartingEquipmentOption2014 {
  return { key: nameToKey(name), name, items: [{ list, key, ...(count > 1 ? { quantity: count } : {}) }] };
}

type OptionOf = (srd: Content2014, key: string, count: number) => StartingEquipmentOption2014 | undefined;

function weaponOption(srd: Content2014, key: string, count: number): StartingEquipmentOption2014 | undefined {
  if (key !== "simple" && key !== "martial") {
    const weapon = findRecord2014(srd, "weapons", key);
    return weapon && itemOption("weapons", key, quantified(weapon.name, count), count);
  }
  const kind = key === "simple" ? "Simple" : "Martial";
  const name = `Starting Equipment: ${kind} Weapon`;
  const choice: StartingEquipmentChoice2014 = { selectionKey: nameToKey(name), name, min: count, max: count, pool: `${key}-weapons`, includeNone: true };
  return { key: `any-${key}-weapon`, name: `Any ${kind} Weapon`, choices: [choice] };
}

function armorOption(srd: Content2014, key: string, count: number): StartingEquipmentOption2014 | undefined {
  const armor = findRecord2014(srd, "armor", key);
  return armor && itemOption("armor", key, armor.name, count);
}

function equipmentOption(srd: Content2014, key: string, count: number): StartingEquipmentOption2014 | undefined {
  // The key "holy-symbol" is an item, and not the group of holy symbols, as in the old engine.
  const equipment = findRecord2014(srd, "equipment", key);
  if (equipment) return itemOption("equipment", key, quantified(equipment.name, count), count);
  if (!Object.hasOwn(EQUIPMENT_GROUPS, key)) return undefined;
  const { name, category } = EQUIPMENT_GROUPS[key];
  const options = recordsOf2014(srd, "equipment")
    .filter(({ record }) => record.category === category)
    .map(({ record }) => itemOption("equipment", record.key, quantified(record.name, count), count));
  return { key: nameToKey(name), name, choices: [{ selectionKey: nameToKey(name), name, options }] };
}

/** A count of an item: a number of 1 or more, and 1 for true. */
const asCount = (value: StoredValue): number | undefined => (value === true ? 1 : intFrom(1)(value));

/** The counted keys of a map, without those with the count 0. */
function countsOf(item: PackItem, path: readonly (string | number)[], map: StoredMap): { key: string; count: number }[] {
  return Object.entries(map).flatMap(([stored, value]) => {
    if (value === 0 || isNothing(value)) return [];
    const key = readValue(item, [...path, stored], stored, "a key", asKey);
    const count = key && readValue(item, [...path, stored], value, "a count", asCount);
    return key && count ? [{ key, count }] : [];
  });
}

const unknownItem = (item: PackItem, path: readonly (string | number)[], key: string) =>
  report(item, [...path, `~:${key}`], `names the item "${key}", and no loaded content has it`, { reference: key });

/** The choices of one field, each a map with a name and its options. */
function equipmentChoices(item: PackItem, srd: Content2014, field: string, optionOf: OptionOf): StartingEquipmentChoice2014[] {
  return mapsAt(item, [field]).flatMap(({ value: choice, path }, i) => {
    const map = choice["~:options"];
    if (typeof map !== "object" || map === null || Array.isArray(map)) return [];
    const place = [...path, "~:options"];
    const options = countsOf(item, place, map).flatMap(({ key, count }) => {
      const option = optionOf(srd, key, count);
      if (option === undefined) unknownItem(item, place, key);
      return option ?? [];
    });
    if (options.length === 0) return [];
    const name = `Starting Equipment: ${asText(choice["~:name"]) ?? `Option ${i + 1}`}`;
    return { selectionKey: nameToKey(name), name, options: [NONE, ...options] };
  });
}

/** The equipment choices of an item: weapons, armor, then other equipment. */
export const startingChoices = (item: PackItem, srd: Content2014): StartingEquipmentChoice2014[] => [
  ...equipmentChoices(item, srd, "~:weapon-choices", weaponOption),
  ...equipmentChoices(item, srd, "~:armor-choices", armorOption),
  ...equipmentChoices(item, srd, "~:equipment-choices", equipmentOption),
];

/** The fixed items of one field, which the old app puts in the inventory. */
function fixedEquipment(item: PackItem, srd: Content2014, field: string, list: EquipmentList2014): EquipmentGrant2014[] {
  return countsOf(item, [field], mapAt(item, [field])).flatMap(({ key, count }) => {
    if (list === "treasure" && isCoinKey(key)) return [];
    if (findRecord2014(srd, list, key) === undefined) {
      unknownItem(item, [field], key);
      return [];
    }
    return { list, key, quantity: count };
  });
}

/** The fixed starting equipment of an item. */
export const startingItems = (item: PackItem, srd: Content2014): EquipmentGrant2014[] => [
  ...fixedEquipment(item, srd, "~:weapons", "weapons"),
  ...fixedEquipment(item, srd, "~:armor", "armor"),
  ...fixedEquipment(item, srd, "~:equipment", "equipment"),
  ...fixedEquipment(item, srd, "~:treasure", "treasure"),
];

/** The tool choice at a field of `~:profs`, or none. `key` is the selection key that a class gives it. */
export function toolChoices(item: PackItem, srd: Content2014, field = "~:tool-options", key?: string): OriginChoiceSpec2014[] {
  const path = ["~:profs", field];
  const tools = countsOf(item, path, mapAt(item, path)).flatMap(({ key: tool, count }) => {
    const name = isToolGroup(tool) ? tool : findRecord2014(srd, "tools", tool)?.name;
    if (name === undefined) unknownItem(item, path, tool);
    return name === undefined ? [] : [{ key: tool, name, count }];
  });
  return tools.length > 0 ? [toolChoice(tools, key)] : [];
}
