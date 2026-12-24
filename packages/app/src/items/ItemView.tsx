// The item view (ORC-555, docs/design/inventory.md "The item view"): one part draws the facts and the text of an item
// of each type. The panel of the Inventory popup (ORC-556) and the Compendium entry (ORC-566) put it in their
// frame: they draw the name, and the panel adds the parts of the character (the quantity, Equip or Attune, the uses,
// the notes, Remove and the link).
//
// The view of an SRD or homebrew item loads its data when it opens: the item data of srd51.json (loadItemData), the
// engine list of the item, and the SRD text file of its type. Nothing shows until they load, so that no weight or cost
// shows first from the engine and then from the data. A custom item needs no load.

import { type ReactNode, useCallback } from "react";
import { Link } from "react-router";
import { EntryText, gearLink } from "../compendium/EntryText.tsx";
import { type FactRow, LOAD_PROBLEM, Part, PlainText } from "../compendium/entry-parts.tsx";
import type { CompendiumIndex } from "../compendium/index.ts";
import { type Block, loadSrdText, MARKED_LINK, type SrdGear, type SrdItemText, type SrdWeaponProperties } from "../compendium/srd-text.ts";
import { useCompendium } from "../compendium/use-compendium.ts";
import { useLoaded } from "../compendium/use-loaded.ts";
import { Fact } from "../components/SpellView.tsx";
import { type SrdListName, srdList } from "../engine/srd-lists.ts";
import { loadBaseRecords } from "./base-records.ts";
import type { ItemFacts } from "./facts.ts";
import { type ItemList, itemIdentity, listType } from "./identity.ts";
import { itemData, loadItemData } from "./item-data.ts";
import {
  armorClassText,
  armorLine,
  baseItemsList,
  baseItemsText,
  costText,
  damageText,
  gearCategoryName,
  homebrewBaseItems,
  magicBonusText,
  magicItemLine,
  magicItemOptions,
  magicItemText,
  magicItemType,
  newWeaponOf,
  propertiesText,
  type Rec,
  stealthText,
  strengthText,
  weaponLine,
  weaponProperties,
  weightText,
} from "./item-lines.ts";
import { NO_VALUE, weightAndCost } from "./weight-cost.ts";

/**
 * The item that the view draws. An SRD item or a homebrew magic item by its list and key; `record` is the record of a
 * homebrew magic item, which the SRD list does not have. With `ofName`, the view is of the name of an SRD magic item,
 * and not of the one engine option of the key, as the Compendium entry of "Weapon, +1". A custom item by its type and
 * its facts (facts.ts).
 */
export type ViewedItem = { list: ItemList; key: string; record?: Rec; ofName?: boolean } | { custom: "gear" | "treasure"; facts: ItemFacts };

export interface ItemViewProps {
  item: ViewedItem;
  /** The quantity of the row of a character. Treasure shows it; the weight of a custom item counts it ("1.5 lb. in all"). */
  quantity?: number;
  /** The Notes of a gem, which Treasure shows. The text of a custom item is the notes of its facts. */
  notes?: string;
  /** The weight of the row of a character in lb., for a homebrew magic item, whose record has no weight. */
  weight?: number;
  /** The index of the Compendium, for the links of the SRD text and of the contents of a pack. Without it, they are plain text. */
  index?: CompendiumIndex;
  /**
   * Loads the index for an item that has such links, as the Inventory does. The index is large, so no other item loads
   * it. The links are plain text until it is there, and when it cannot load.
   */
  loadIndex?: boolean;
  /** Leaves out the line: the panel of the Inventory draws the type line under its heading (useItemLine). */
  withoutLine?: boolean;
  /** An item with no weight shows "Weight —", as the panel of the Inventory does. Without it, the item has no Weight line. */
  weightDash?: boolean;
}

/** One line of a pack's contents. */
interface PackLine {
  key: string;
  name: string;
  quantity: number;
}

/** What the view shows, from the top. Each part that an item does not have is absent. */
export interface ItemViewModel {
  line?: string;
  /** Each fact, with its value: one line, or more lines such as "0.5 lb. each" and "1.5 lb. in all". */
  facts: [label: string, value: string | string[]][];
  /** The contents of a pack. */
  contents?: PackLine[];
  /** The SRD text of gear and armor. */
  blocks?: Block[];
  /** A plain text: the text of a magic item from the engine, the notes of a custom item or of a gem. */
  plain?: string;
  /** The part Properties of a weapon: each property with its SRD text, and the special text of the Lance or the Net. */
  properties?: Block[];
}

/** The data that the view of an SRD or homebrew item loads. */
export interface ItemViewData {
  /** The record of the item, or undefined when the list has no such key. */
  record?: Rec;
  /** The record is that of a homebrew magic item. */
  homebrew?: true;
  /** The engine list of the item; for a homebrew magic item, the SRD base items of its type. */
  records: readonly Rec[];
  gear?: SrdGear;
  armor?: SrdItemText[];
  weaponProperties?: SrdWeaponProperties;
}

/** The engine content list of each item list. */
const LIST_FILES: Record<ItemList, SrdListName> = {
  weapons: "weapons",
  armor: "armor",
  "magic-weapons": "magic-items",
  "magic-armor": "magic-items",
  "other-magic-items": "magic-items",
  equipment: "equipment",
  treasure: "treasure",
};

/** Loads the data of the view of an SRD or homebrew item: the item data, the engine list and the SRD text file of its type. */
export async function loadItemViewData(list: ItemList, key: string, record?: Rec): Promise<ItemViewData> {
  if (record !== undefined) return { record, homebrew: true, records: await loadBaseRecords(list) };
  const type = listType(list);
  const [records, gear, armor, weaponProperties] = await Promise.all([
    srdList(LIST_FILES[list]) as Promise<readonly Rec[]>,
    type === "gear" ? loadSrdText("gear") : undefined,
    type === "armor" ? loadSrdText("armor") : undefined,
    type === "weapon" ? loadSrdText("weapon-properties") : undefined,
    loadItemData(),
  ]);
  return { record: records.find((r) => r.key === key), records, gear, armor, weaponProperties };
}

/** The paragraphs of an SRD text, with the name as the lead of the first: "**Reach.** This weapon adds…". */
const withLead = (name: string, text: readonly Block[]): Block[] => {
  const [first, ...rest] = text;
  return typeof first === "string" ? [{ lead: name, text: first }, ...rest] : [...text];
};

/** The rows Weight and Cost. */
function weightAndCostRows(list: ItemList, key: string, record: Rec | undefined): [string, string][] {
  const { weight, cost } = weightAndCost(list, key, record);
  return [...fact("Weight", weight), ...fact("Cost", cost)];
}

const fact = (label: string, value: string | undefined): [string, string][] => (value === undefined ? [] : [[label, value]]);

/**
 * A text that more than one item shows, the weapon properties or the text of a gear group, without the mark of the item
 * itself: a name has no link in the entry of its own item (compendium.md "A marked link"). The text has only paragraphs.
 */
function withoutOwnMark(blocks: readonly Block[], type: "weapons" | "gear", own: string): Block[] {
  const plain = (text: string) => text.replace(MARKED_LINK, (mark, word, key, shown) => (word === type && key === own ? shown : mark));
  return blocks.map((block) => {
    if (typeof block === "string") return plain(block);
    return "lead" in block ? { ...block, text: plain(block.text) } : block;
  });
}

/** The rows Weight and Cost of a magic item name: a value that is the same for each engine option of the name. */
function rowsOfName(list: ItemList, options: readonly Rec[]): [string, string][] {
  const each = options.map((option) => weightAndCost(list, String(option.key), option));
  const shared = (name: "weight" | "cost") => (each.every((facts) => facts[name] === each[0]![name]) ? each[0]?.[name] : undefined);
  return [...fact("Weight", shared("weight")), ...fact("Cost", shared("cost"))];
}

/**
 * The view of a homebrew magic item (compendium.md "The item types"): the line, the base items, or the damage and the
 * properties of a "New weapon", the bonuses with the labels of the form, and the description. The other modifiers give no text. The record has no weight and no cost:
 * `weight` is that of the row of a character, which has one base item, and the Compendium entry gives none.
 */
function homebrewViewModel(record: Rec, bases: readonly Rec[], weight: number | undefined): ItemViewModel {
  const names = homebrewBaseItems(record, bases);
  const text = magicItemText(record);
  // The form gives the attack and damage bonuses only to a weapon; a record can keep them after a change of its type.
  const weapon = magicItemType(record) === "weapon";
  const newWeapon = newWeaponOf(record);
  return {
    line: magicItemLine(record),
    facts: [
      ...fact(names.length === 1 ? "Base item" : "Base items", names.length === 0 ? undefined : baseItemsList(names)),
      ...(newWeapon ? [...fact("Damage", damageText(newWeapon)), ...fact("Properties", propertiesText(newWeapon))] : []),
      ...(weapon ? fact("Magical attack bonus", magicBonusText(record, "magical-attack-bonus")) : []),
      ...(weapon ? fact("Magical damage bonus", magicBonusText(record, "magical-damage-bonus")) : []),
      ...fact("Magical AC bonus", magicBonusText(record, "magical-ac-bonus")),
      ...fact("Weight", weight === undefined ? undefined : weightText(weight)),
    ],
    ...(text && { plain: text }),
  };
}

/** What the view of an item takes from the row of a character (ItemViewProps), and `ofName` of ViewedItem. */
type ItemViewOptions = Pick<ItemViewProps, "quantity" | "notes" | "weight"> & { ofName?: boolean };

/** The view of an SRD or homebrew item, from its loaded data. */
export function itemViewModel(
  list: ItemList,
  key: string,
  data: ItemViewData,
  { quantity, notes, weight, ofName = false }: ItemViewOptions = {},
): ItemViewModel {
  const { record } = data;
  const type = listType(list);
  if (type === "treasure") {
    return { facts: quantity === undefined ? [] : [["Quantity", String(quantity)]], ...(notes?.trim() && { plain: notes }) };
  }
  if (record === undefined) return { facts: weightAndCostRows(list, key, undefined) };
  if (type === "weapon") {
    const special = data.weaponProperties?.special.find((item) => item.key === key);
    const properties = weaponProperties(record).flatMap((property) => {
      const srd = data.weaponProperties?.properties.find((item) => item.key === property);
      return srd ? withLead(srd.name, srd.text) : [];
    });
    if (special) properties.push(...withLead(special.name, special.text));
    return {
      line: weaponLine(record),
      facts: [...fact("Damage", damageText(record)), ...fact("Properties", propertiesText(record)), ...weightAndCostRows(list, key, record)],
      ...(properties.length > 0 && { properties: withoutOwnMark(properties, "weapons", key) }),
    };
  }
  if (type === "armor") {
    const text = data.armor?.find((item) => item.key === key)?.text;
    return {
      line: armorLine(record),
      facts: [
        ...fact("Armor Class", armorClassText(record)),
        ...fact("Strength", strengthText(record)),
        ...fact("Stealth", stealthText(record)),
        ...weightAndCostRows(list, key, record),
      ],
      ...(text && { blocks: text }),
    };
  }
  if (type === "gear") {
    const srd = data.gear?.items.find((item) => item.key === key);
    const group = srd?.group === undefined ? undefined : data.gear?.groups.find((g) => g.key === srd.group);
    const blocks = srd?.text ?? (group && withoutOwnMark(withLead(group.name, group.text), "gear", key));
    const items = record.items;
    const names = new Map(data.records.map((r) => [r.key as string, String(r.name ?? r.key)]));
    const contents =
      typeof items === "object" && items !== null
        ? Object.entries(items).map(([content, count]) => ({ key: content, name: names.get(content) ?? content, quantity: Number(count) }))
        : undefined;
    return {
      line: gearCategoryName(itemData(list, key)?.category),
      facts: weightAndCostRows(list, key, record),
      ...(contents && contents.length > 0 && { contents }),
      ...(blocks && { blocks }),
    };
  }
  if (data.homebrew) return homebrewViewModel(record, data.records, weight);
  // An SRD magic item.
  const text = magicItemText(record);
  return {
    line: magicItemLine(record),
    facts: [
      ...fact("Base items", baseItemsText(record, data.records)),
      ...(ofName ? rowsOfName(list, magicItemOptions(record, data.records)) : weightAndCostRows(list, key, record)),
    ],
    ...(text && { plain: text }),
  };
}

/** The view of a custom item, from its facts: "Custom item, gear", the weight of one and in all, the cost, and its notes. */
export function customItemViewModel(type: "gear" | "treasure", facts: ItemFacts, quantity?: number): ItemViewModel {
  const weight = facts.weight === undefined ? [] : [`${weightText(facts.weight)} each`];
  if (facts.weight !== undefined && quantity !== undefined) weight.push(`${weightText(facts.weight * Math.max(0, quantity))} in all`);
  return {
    line: `Custom item, ${type}`,
    facts: [
      ...(weight.length > 0 ? [["Weight", weight] as [string, string[]]] : []),
      ...fact("Cost", facts.cost === undefined ? undefined : costText(facts.cost)),
    ],
    ...(facts.notes?.trim() && { plain: facts.notes }),
  };
}

/** The text of a contents line: "Torch × 10" for more than one. */
const contentsText = (line: PackLine) => (line.quantity > 1 ? `${line.name} × ${line.quantity}` : line.name);

/** The facts with "Weight —" when they have no weight: before the cost, else last. */
function withWeightDash(facts: ItemViewModel["facts"]): ItemViewModel["facts"] {
  if (facts.some(([label]) => label === "Weight")) return facts;
  const cost = facts.findIndex(([label]) => label === "Cost");
  const at = cost === -1 ? facts.length : cost;
  return [...facts.slice(0, at), ["Weight", NO_VALUE], ...facts.slice(at)];
}

/** The facts that take the full width of the grid: a list can be long. */
const WIDE_FACTS: ReadonlySet<string> = new Set(["Contents", "Base items"]);

/** The facts in a grid of two columns, as the facts of a spell (SpellFacts). A list fact has a row of its own. */
function FactGrid({ rows }: { rows: FactRow[] }) {
  if (rows.length === 0) return null;
  return (
    <dl className="my-3 grid grid-cols-2 gap-x-[18px] gap-y-2 border-y border-rule-strong py-2.5">
      {rows.map(([label, value]) => (
        <Fact key={label} label={label} wide={WIDE_FACTS.has(label)}>
          {value}
        </Fact>
      ))}
    </dl>
  );
}

/** True for a view with links to the entries of the Compendium: the contents of a pack, or a text with a marked link. */
const hasLinks = ({ contents, blocks, properties }: ItemViewModel) => contents !== undefined || JSON.stringify([blocks, properties]).search(MARKED_LINK) !== -1;

type PartsProps = Pick<ItemViewProps, "index" | "loadIndex" | "withoutLine" | "weightDash">;

/** The parts of a view, in the order of the spec. */
function ItemViewParts({ model, index: given, loadIndex = false, withoutLine, weightDash }: PartsProps & { model: ItemViewModel }) {
  const loaded = useCompendium(loadIndex && hasLinks(model)).index;
  const index = given ?? loaded;
  const facts = weightDash ? withWeightDash(model.facts) : model.facts;
  const rows: FactRow[] = facts.map(([label, value]) => [
    label,
    Array.isArray(value) ? (
      <span key={label} className="flex flex-col">
        {value.map((line) => (
          <span key={line}>{line}</span>
        ))}
      </span>
    ) : (
      value
    ),
  ]);
  if (model.contents) {
    rows.push([
      "Contents",
      <ul key="contents" className="flex flex-col">
        {model.contents.map((line) => {
          const to = gearLink(index, line.key);
          const text = contentsText(line);
          return (
            <li key={line.key}>
              {to === undefined ? (
                text
              ) : (
                <Link to={to} className="underline">
                  {text}
                </Link>
              )}
            </li>
          );
        })}
      </ul>,
    ]);
  }
  return (
    <>
      {model.line && !withoutLine && <p className="mb-3 italic">{model.line}</p>}
      <FactGrid rows={rows} />
      {model.blocks && <EntryText blocks={model.blocks} index={index} />}
      {model.plain && <PlainText text={model.plain} />}
      {model.properties && (
        <Part heading="Properties">
          <EntryText blocks={model.properties} index={index} />
        </Part>
      )}
    </>
  );
}

/** The loaded data of the view of an SRD or homebrew item; nothing for a custom item or with no item. */
function useItemViewData(item: ViewedItem | undefined) {
  const srd = item === undefined || "custom" in item ? undefined : item;
  const load = useCallback(() => (srd === undefined ? Promise.reject() : loadItemViewData(srd.list, srd.key, srd.record)), [srd]);
  // A homebrew item can have the identity of an SRD item: a change from one to the other loads again.
  return useLoaded(srd && `${srd.record ? "homebrew/" : ""}${itemIdentity(srd.list, srd.key)}`, load);
}

/**
 * The line of an item, as the view draws it: "Martial melee weapon", "Custom item, gear". Undefined while the data of
 * an SRD or homebrew item loads, for an item with no line, and with no item.
 */
export function useItemLine(item: ViewedItem | undefined): string | undefined {
  const { value: data } = useItemViewData(item);
  if (item === undefined) return undefined;
  if ("custom" in item) return customItemViewModel(item.custom, item.facts).line;
  return data && itemViewModel(item.list, item.key, data).line;
}

/** The view of an SRD or homebrew item: nothing until its data loads, and the load problem when it does not. */
function LoadedItemView({ item, quantity, notes, weight, ...parts }: Omit<ItemViewProps, "item"> & { item: Extract<ViewedItem, { list: ItemList }> }) {
  const { value: data, failed } = useItemViewData(item);
  if (failed) return LOAD_PROBLEM;
  if (data === undefined) return null;
  return <ItemViewParts model={itemViewModel(item.list, item.key, data, { quantity, notes, weight, ofName: item.ofName })} {...parts} />;
}

/**
 * The facts and the text of an item, for each item type. The name and the parts of a character are not a part of the
 * view. The top part is a column; the frame gives the width.
 */
export function ItemView({ item, quantity, notes, weight, ...parts }: ItemViewProps): ReactNode {
  if ("custom" in item) return <ItemViewParts model={customItemViewModel(item.custom, item.facts, quantity)} {...parts} />;
  return <LoadedItemView item={item} quantity={quantity} notes={notes} weight={weight} {...parts} />;
}
