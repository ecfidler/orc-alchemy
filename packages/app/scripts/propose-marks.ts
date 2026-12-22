// Proposes the marked links of an SRD text file (ORC-392, docs/design/compendium.md "A marked link"). It is not part of
// the app. It reads a file of src/compendium/srd/, finds the names of the SRD items of each type in each string,
// and writes one line for each name that has no mark. A person or an agent accepts each mark by hand, because the rule
// "the sentence is about that item" needs a reader. The names of the item types (ORC-566) come in the forms of the SRD
// text: "Crossbow, light" is also "light crossbow", and a name can be in the plural.
//
// Run it from packages/app:  bun scripts/propose-marks.ts src/compendium/srd/races.json

import { readFileSync } from "node:fs";
import index from "../src/compendium/srd/index.json";
import { MARKED_LINK } from "../src/compendium/srd-text.ts";
import { nameToKw } from "../src/engine/content.ts";
import { srdList } from "../src/engine/srd-lists.ts";
import { type ItemWord, outsideSrd } from "../src/items/compendium-items.ts";
import { magicItemBaseName, type Rec } from "../src/items/item-lines.ts";

const file = process.argv[2];
if (file === undefined) {
  console.error("Give the path of an SRD text file, such as src/compendium/srd/races.json.");
  process.exit(1);
}

/**
 * The forms of an engine item name in a sentence: the name without the part in parentheses, "Crossbow, light" as "light
 * crossbow", and "20 bolts" for the ammunition "Crossbow bolt".
 */
function forms(name: string): string[] {
  const short = name.replace(/\s*\(.*\)$/, "");
  const [head, ...rest] = short.split(", ");
  const words = rest.length > 0 ? [short, `${rest.join(" ")} ${head}`, `${head} ${rest.join(" ")}`] : [short];
  return /^(crossbow bolt|sling bullet)$/i.test(short) ? [...words, short.split(" ")[1]!] : words;
}

const ITEM_LISTS = { weapons: "weapons", armor: "armor", gear: "equipment" } as const;

/** The names of an armor in a sentence: the name, and "leather armor" for "Leather". */
const armorForms = (name: string) => [name, `${name} armor`];

/** Each SRD item of each type as a mark, by its name. A magic item has the name and the key of its entry, one for all its engine options. */
const names: { word: string; key: string; name: string; item?: boolean }[] = [
  ...Object.entries(index).flatMap(([word, items]) => items.map((item) => ({ word, key: item.key, name: item.name }))),
  ...(await srdList("spells")).map((spell) => ({ word: "spells", key: spell.key, name: spell.name })),
  ...(
    await Promise.all(
      Object.entries(ITEM_LISTS).map(async ([word, list]) =>
        (
          await srdList(list)
        )
          .filter(({ key }) => !outsideSrd(word as ItemWord, key))
          .flatMap(({ key, name }) => (word === "armor" ? armorForms(name) : forms(name)).map((form) => ({ word, key, name: form, item: true }))),
      ),
    )
  ).flat(),
  ...[...new Set((await srdList("magic-items")).map((item) => magicItemBaseName(item as Rec)))]
    .filter((name) => !outsideSrd("magic-items", nameToKw(name)))
    .map((name) => ({ word: "magic-items", key: nameToKw(name), name, item: true })),
];
const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** The pattern of a name, with either apostrophe. The name of an item can be in the plural: "longswords", "torches". */
const pattern = (name: string, item = false) => new RegExp(`\\b${escaped(name).replace(/['’]/g, "['’]")}${item ? "(?:e?s)?" : ""}\\b`, "gi");

/** The marks to propose for a string of the item with the key: each name with no mark that is not the name of the item. */
function propose(text: string, own: string, path: string) {
  // The text with each mark taken out, so that a marked name is not proposed again.
  const free = text.replace(MARKED_LINK, (mark) => " ".repeat(mark.length));
  for (const { word, key, name, item } of names) {
    if (key === own) continue;
    for (const match of free.matchAll(pattern(name, item))) {
      const start = Math.max(0, match.index - 40);
      console.log(`${own} ${path}: ...${text.slice(start, match.index + match[0].length + 40)}...`);
      console.log(`    [[${word}:${key}|${match[0]}]]`);
    }
  }
}

/** Reads each string of the value. The nearest object with a `key` is the item whose text it is. */
function walk(value: unknown, own: string, path: string) {
  if (typeof value === "string") propose(value, own, path);
  else if (Array.isArray(value)) for (const [i, item] of value.entries()) walk(item, own, `${path}[${i}]`);
  else if (value !== null && typeof value === "object") {
    const record = value as Record<string, unknown>;
    const item = typeof record.key === "string" ? record.key : own;
    for (const [field, inner] of Object.entries(record)) if (field !== "key" && field !== "race" && field !== "class") walk(inner, item, `${path}.${field}`);
  }
}

walk(JSON.parse(readFileSync(file, "utf8")), "", "");
