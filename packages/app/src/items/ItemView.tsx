// The item view (ORC-555, docs/design/inventory.md "The item view"): one part draws the facts and the text of an item
// of each type. The panel of the Inventory popup (ORC-556) and the Compendium entry (ORC-566) put it in their
// frame: they draw the name, and the panel adds the parts of the character (the quantity, Equip or Attune, the uses,
// the notes, Remove and the link).
//
// The facts and the text of an SRD item come from its record of the 2014 engine, and those of a homebrew magic item from
// its stored record (homebrew-magic-items.ts). The engine is loaded: the app loads it before the sheet, and the index of
// the Compendium before an entry.

import type { ReactNode } from "react";
import { Link } from "react-router";
import { EntryText, gearLink } from "../compendium/EntryText.tsx";
import { type FactRow, Part, PlainText } from "../compendium/entry-parts.tsx";
import type { CompendiumIndex } from "../compendium/index.ts";
import { type Block, MARKED_LINK } from "../compendium/markdown-blocks.ts";
import { useCompendium } from "../compendium/use-compendium.ts";
import { Fact } from "../components/SpellView.tsx";
import { srdCatalogs } from "../engine/catalogs.ts";
import { type ArmorRecord2014, type EquipmentRecord2014, engine2014, type MagicItemRecord2014, type WeaponRecord2014 } from "../engine/engine-2014.ts";
import type { ItemFacts } from "./facts.ts";
import { homebrewBaseItems, homebrewBonus, homebrewFacts, homebrewText, newWeaponOf, type Rec } from "./homebrew-magic-items.ts";
import type { ItemList } from "./identity.ts";
import {
  armorClassText,
  armorLine,
  baseItemsList,
  baseItemsText,
  costText,
  damageText,
  gearCategoryName,
  magicFacts,
  magicItemLine,
  magicItemOptions,
  propertiesText,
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
export type ViewedItem = ListItem | { custom: "gear" | "treasure"; facts: ItemFacts };

type ListItem = { list: ItemList; key: string; record?: Rec; ofName?: boolean };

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
  /** Leaves out the line: the panel of the Inventory draws the type line under its heading (itemLine). */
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

/** The paragraphs of an SRD text, with the name as the lead of the first: "**Reach.** This weapon adds…". */
const withLead = (name: string, text: readonly Block[]): Block[] => {
  const [first, ...rest] = text;
  return typeof first === "string" ? [{ lead: name, text: first }, ...rest] : [...text];
};

/** The rows Weight and Cost. */
function weightAndCostRows(record: Parameters<typeof weightAndCost>[0]): [string, string][] {
  const { weight, cost } = weightAndCost(record);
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

/** The rows Weight and Cost of a magic item name: a value that is the same for each option of the name. */
function rowsOfName(record: MagicItemRecord2014): [string, string][] {
  const each = magicItemOptions(record).map((option) => weightAndCost(option.record));
  const shared = (name: "weight" | "cost") => (each.every((facts) => facts[name] === each[0][name]) ? each[0]?.[name] : undefined);
  return [...fact("Weight", shared("weight")), ...fact("Cost", shared("cost"))];
}

function weaponViewModel(record: WeaponRecord2014): ItemViewModel {
  const texts = srdCatalogs().weaponProperties;
  const properties = weaponProperties(record).flatMap((key) => {
    const property = texts.find((text) => text.key === key);
    return property?.text ? withLead(property.name, property.text) : [];
  });
  if (record.text) properties.push(...withLead(record.name, record.text));
  return {
    line: weaponLine(record),
    facts: [...fact("Damage", damageText(record)), ...fact("Properties", propertiesText(record)), ...weightAndCostRows(record)],
    ...(properties.length > 0 && { properties: withoutOwnMark(properties, "weapons", record.key) }),
  };
}

const armorViewModel = (record: ArmorRecord2014): ItemViewModel => ({
  line: armorLine(record),
  facts: [
    ...fact("Armor Class", armorClassText(record)),
    ...fact("Strength", strengthText(record)),
    ...fact("Stealth", stealthText(record)),
    ...weightAndCostRows(record),
  ],
  ...(record.text && { blocks: record.text }),
});

/** The text of a gear item: its own, or else that of its group, such as the arcane focuses. */
function gearBlocks({ key, text, textGroup }: EquipmentRecord2014): Block[] | undefined {
  if (text || textGroup === undefined) return text;
  const group = srdCatalogs().equipmentGroups.find((g) => g.key === textGroup);
  return group && withoutOwnMark(withLead(group.name, group.text), "gear", key);
}

function gearViewModel(record: EquipmentRecord2014): ItemViewModel {
  const nameOf = (key: string) => engine2014().getRecord("equipment", key)?.name ?? key;
  const contents = Object.entries(record.contents ?? {}).map(([key, quantity]) => ({ key, name: nameOf(key), quantity }));
  const blocks = gearBlocks(record);
  return {
    line: gearCategoryName(record.category),
    facts: weightAndCostRows(record),
    ...(contents.length > 0 && { contents }),
    ...(blocks && { blocks }),
  };
}

const magicViewModel = (record: MagicItemRecord2014, ofName: boolean): ItemViewModel => ({
  line: magicItemLine(magicFacts(record)),
  facts: [...fact("Base items", baseItemsText(record)), ...(ofName ? rowsOfName(record) : weightAndCostRows(record))],
  ...(record.description && { plain: record.description }),
});

/**
 * The view of a homebrew magic item (compendium.md "The item types"): the line, the base items, or the damage and the
 * properties of a "New weapon", the bonuses with the labels of the form, and the description. The other modifiers give no
 * text. The record has no weight and no cost: `weight` is that of the row of a character, which has one base item, and the
 * Compendium entry gives none.
 */
function homebrewViewModel(record: Rec, weight: number | undefined): ItemViewModel {
  const names = homebrewBaseItems(record);
  const text = homebrewText(record);
  const facts = homebrewFacts(record);
  // The form gives the attack and damage bonuses only to a weapon; a record can keep them after a change of its type.
  const isWeapon = facts.type === "weapon";
  const newWeapon = newWeaponOf(record);
  return {
    line: magicItemLine(facts),
    facts: [
      ...fact(names.length === 1 ? "Base item" : "Base items", names.length === 0 ? undefined : baseItemsList(names)),
      ...(newWeapon ? [...fact("Damage", damageText(newWeapon)), ...fact("Properties", propertiesText(newWeapon))] : []),
      ...(isWeapon ? fact("Magical attack bonus", homebrewBonus(record, "magical-attack-bonus")) : []),
      ...(isWeapon ? fact("Magical damage bonus", homebrewBonus(record, "magical-damage-bonus")) : []),
      ...fact("Magical AC bonus", homebrewBonus(record, "magical-ac-bonus")),
      ...fact("Weight", weight === undefined ? undefined : weightText(weight)),
    ],
    ...(text && { plain: text }),
  };
}

/** The view of the SRD item with the key; undefined when the SRD has no such item. */
function srdViewModel(list: Exclude<ItemList, "treasure">, key: string, ofName: boolean): ItemViewModel | undefined {
  const { getRecord } = engine2014();
  if (list === "weapons") {
    const record = getRecord("weapons", key);
    return record && weaponViewModel(record);
  }
  if (list === "armor") {
    const record = getRecord("armor", key);
    return record && armorViewModel(record);
  }
  if (list === "equipment") {
    const record = getRecord("equipment", key);
    return record && gearViewModel(record);
  }
  const record = getRecord("magicItems", key);
  return record && magicViewModel(record, ofName);
}

/** The view of an SRD or homebrew item. An item that the SRD does not have has no line, no facts and no text. */
export function itemViewModel(
  { list, key, record, ofName = false }: ListItem,
  { quantity, notes, weight }: Pick<ItemViewProps, "quantity" | "notes" | "weight"> = {},
): ItemViewModel {
  if (list === "treasure") return { facts: quantity === undefined ? [] : [["Quantity", String(quantity)]], ...(notes?.trim() && { plain: notes }) };
  if (record !== undefined) return homebrewViewModel(record, weight);
  return srdViewModel(list, key, ofName) ?? { facts: [] };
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

/** The line of an item, as the view draws it: "Martial melee weapon", "Custom item, gear". Undefined for an item with no line, and with no item. */
export function itemLine(item: ViewedItem | undefined): string | undefined {
  if (item === undefined) return undefined;
  return ("custom" in item ? customItemViewModel(item.custom, item.facts) : itemViewModel(item)).line;
}

/**
 * The facts and the text of an item, for each item type. The name and the parts of a character are not a part of the
 * view. The top part is a column; the frame gives the width.
 */
export function ItemView({ item, quantity, notes, weight, ...parts }: ItemViewProps): ReactNode {
  const model = "custom" in item ? customItemViewModel(item.custom, item.facts, quantity) : itemViewModel(item, { quantity, notes, weight });
  return <ItemViewParts model={model} {...parts} />;
}
