// The item view (ORC-555, docs/design/inventory.md "The item view"): one part draws the facts and the text of an item
// of each type. The panel of the Inventory popup (ORC-556) and the Compendium entry (ORC-566, ORC-567) put it in their
// frame: they draw the name, and the panel adds the parts of the character (the quantity, Equip or Attune, the uses,
// the notes, Remove and the link).
//
// The view of an SRD or homebrew item loads its data when it opens: the item data of srd51.json (loadItemData), the
// engine list of the item, and the SRD text file of its type. Nothing shows until they load, so that no weight or cost
// shows first from the engine and then from the data. A custom item needs no load.

import { type ReactNode, useCallback } from "react";
import { Link } from "react-router";
import { EntryText } from "../compendium/EntryText.tsx";
import { type FactRow, LOAD_PROBLEM, Part, PlainText } from "../compendium/entry-parts.tsx";
import type { CompendiumIndex } from "../compendium/index.ts";
import { type Block, loadSrdText, type SrdGear, type SrdItemText, type SrdWeaponProperties } from "../compendium/srd-text.ts";
import { useLoaded } from "../compendium/use-loaded.ts";
import { Fact } from "../components/SpellView.tsx";
import { untag, WEAPON_NS } from "../engine/content.ts";
import { type SrdListName, srdList } from "../engine/srd-lists.ts";
import type { ItemFacts } from "./facts.ts";
import { type ItemList, itemIdentity, listType } from "./identity.ts";
import { itemCost, itemData, itemWeight, loadItemData } from "./item-data.ts";
import {
  armorClassText,
  armorLine,
  baseItemsText,
  costText,
  damageText,
  enginePounds,
  field,
  gearCategoryName,
  magicItemLine,
  magicItemText,
  propertiesText,
  type Rec,
  stealthText,
  strengthText,
  weaponLine,
  weaponProperties,
  weightText,
} from "./item-lines.ts";

/**
 * The item that the view draws. An SRD item or a homebrew magic item by its list and key; `record` is the record of a
 * homebrew magic item, which the SRD list does not have. A custom item by its type and its facts (facts.ts).
 */
export type ViewedItem = { list: ItemList; key: string; record?: Rec } | { custom: "gear" | "treasure"; facts: ItemFacts };

export interface ItemViewProps {
  item: ViewedItem;
  /** The quantity of the row of a character. Treasure shows it; the weight of a custom item counts it ("1.5 lb. in all"). */
  quantity?: number;
  /** The Notes of a gem, which Treasure shows. The text of a custom item is the notes of its facts. */
  notes?: string;
  /** The index of the Compendium, for the marked links of the SRD text. Without it, each mark shows its text. */
  index?: CompendiumIndex;
  /** The address of the entry of an item in the contents of a pack; undefined, or no function, gives the plain name. */
  itemLink?: (list: ItemList, key: string) => string | undefined;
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
  /** The engine list of the item. */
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
  const type = listType(list);
  const [records, gear, armor, weaponProperties] = await Promise.all([
    srdList(LIST_FILES[list]) as Promise<readonly Rec[]>,
    type === "gear" ? loadSrdText("gear") : undefined,
    type === "armor" ? loadSrdText("armor") : undefined,
    type === "weapon" ? loadSrdText("weapon-properties") : undefined,
    loadItemData(),
  ]);
  return { record: record ?? records.find((r) => r.key === key), records, gear, armor, weaponProperties };
}

/** The paragraphs of an SRD text, with the name as the lead of the first: "**Reach.** This weapon adds…". */
const withLead = (name: string, text: readonly Block[]): Block[] => {
  const [first, ...rest] = text;
  return typeof first === "string" ? [{ lead: name, text: first }, ...rest] : [...text];
};

/**
 * The weight and the cost of an item: the item data, else the engine fact. An item sold in a bundle (the engine
 * `sell-qty`) shows the cost of the bundle, as the SRD table gives it: "4 cp for 20". Ammunition shows the weight of one
 * piece, as the item data gives it; the engine gives the weight of the bundle. Other bundled gear, such as rope, shows
 * the weight of the bundle: "10 lb. for 50".
 */
function weightAndCost(list: ItemList, key: string, record: Rec | undefined): [string, string][] {
  const bundle = typeof record?.["sell-qty"] === "number" && record["sell-qty"] > 1 ? record["sell-qty"] : 1;
  // Magic ammunition, such as Arrow +1, has no category: its engine record has the weapon type.
  const ammunition = itemData(list, key)?.category === "ammunition" || (record !== undefined && untag(field(record, `${WEAPON_NS}type`)) === "ammunition");
  const forBundle = bundle > 1 ? ` for ${bundle.toLocaleString("en-US")}` : "";
  const enginePound = enginePounds(record?.weight);
  const weight = itemWeight(list, key, enginePound === undefined || !ammunition ? enginePound : enginePound / bundle);
  const cost = itemCost(list, key, record && field(record, "cost"));
  const rows: [string, string][] = [];
  // The weight of ammunition is for one piece. The view shows it for the bundle, as the cost and the SRD table do.
  if (weight !== undefined) rows.push(["Weight", `${weightText(ammunition ? weight * bundle : weight)}${forBundle}`]);
  if (cost !== undefined) rows.push(["Cost", `${costText(cost)}${forBundle}`]);
  return rows;
}

const fact = (label: string, value: string | undefined): [string, string][] => (value === undefined ? [] : [[label, value]]);

/** The view of an SRD or homebrew item, from its loaded data. */
export function itemViewModel(list: ItemList, key: string, data: ItemViewData, quantity?: number, notes?: string): ItemViewModel {
  const { record } = data;
  const type = listType(list);
  if (type === "treasure") {
    return { facts: quantity === undefined ? [] : [["Quantity", String(quantity)]], ...(notes?.trim() && { plain: notes }) };
  }
  if (record === undefined) return { facts: weightAndCost(list, key, undefined) };
  if (type === "weapon") {
    const special = data.weaponProperties?.special.find((item) => item.key === key);
    const properties = weaponProperties(record).flatMap((property) => {
      const srd = data.weaponProperties?.properties.find((item) => item.key === property);
      return srd ? withLead(srd.name, srd.text) : [];
    });
    if (special) properties.push(...withLead(special.name, special.text));
    return {
      line: weaponLine(record),
      facts: [...fact("Damage", damageText(record)), ...fact("Properties", propertiesText(record)), ...weightAndCost(list, key, record)],
      ...(properties.length > 0 && { properties }),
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
        ...weightAndCost(list, key, record),
      ],
      ...(text && { blocks: text }),
    };
  }
  if (type === "gear") {
    const srd = data.gear?.items.find((item) => item.key === key);
    const group = srd?.group === undefined ? undefined : data.gear?.groups.find((g) => g.key === srd.group);
    const blocks = srd?.text ?? (group && withLead(group.name, group.text));
    const items = record.items;
    const names = new Map(data.records.map((r) => [r.key as string, String(r.name ?? r.key)]));
    const contents =
      typeof items === "object" && items !== null
        ? Object.entries(items).map(([content, count]) => ({ key: content, name: names.get(content) ?? content, quantity: Number(count) }))
        : undefined;
    return {
      line: gearCategoryName(itemData(list, key)?.category),
      facts: weightAndCost(list, key, record),
      ...(contents && contents.length > 0 && { contents }),
      ...(blocks && { blocks }),
    };
  }
  // A magic item.
  const text = magicItemText(record);
  return {
    line: magicItemLine(record),
    facts: [...fact("Base items", baseItemsText(record, data.records)), ...weightAndCost(list, key, record)],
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

/** The weight of an item with none: a dash. */
export const NO_WEIGHT = "—";

/** The facts with "Weight —" when they have no weight: before the cost, else last. */
function withWeightDash(facts: ItemViewModel["facts"]): ItemViewModel["facts"] {
  if (facts.some(([label]) => label === "Weight")) return facts;
  const cost = facts.findIndex(([label]) => label === "Cost");
  const at = cost === -1 ? facts.length : cost;
  return [...facts.slice(0, at), ["Weight", NO_WEIGHT], ...facts.slice(at)];
}

/** What the parts draw besides the model. */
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

type PartsProps = Pick<ItemViewProps, "index" | "itemLink" | "withoutLine" | "weightDash">;

/** The parts of a view, in the order of the spec. */
function ItemViewParts({ model, index, itemLink, withoutLine, weightDash }: PartsProps & { model: ItemViewModel }) {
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
          const to = itemLink?.("equipment", line.key);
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
  return useLoaded(srd && itemIdentity(srd.list, srd.key), load);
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
function LoadedItemView({ item, quantity, notes, ...parts }: Omit<ItemViewProps, "item"> & { item: Extract<ViewedItem, { list: ItemList }> }) {
  const { value: data, failed } = useItemViewData(item);
  if (failed) return LOAD_PROBLEM;
  if (data === undefined) return null;
  return <ItemViewParts model={itemViewModel(item.list, item.key, data, quantity, notes)} {...parts} />;
}

/**
 * The facts and the text of an item, for each item type. The name and the parts of a character are not a part of the
 * view. The top part is a column; the frame gives the width.
 */
export function ItemView({ item, quantity, notes, ...parts }: ItemViewProps): ReactNode {
  if ("custom" in item) return <ItemViewParts model={customItemViewModel(item.custom, item.facts, quantity)} {...parts} />;
  return <LoadedItemView item={item} quantity={quantity} notes={notes} {...parts} />;
}
