// Proposes the marked links of an SRD text file (ORC-392, docs/design/compendium.md "A marked link"). It is not part of
// the app. It reads a file of src/compendium/srd/, finds the names of the SRD items of the nine types in each string,
// and writes one line for each name that has no mark. A person or an agent accepts each mark by hand, because the rule
// "the sentence is about that item" needs a reader.
//
// Run it from packages/app:  bun scripts/propose-marks.ts src/compendium/srd/races.json

import { readFileSync } from "node:fs";
import index from "../src/compendium/srd/index.json";
import { MARKED_LINK } from "../src/compendium/srd-text.ts";
import { srdList } from "../src/engine/srd-lists.ts";

const file = process.argv[2];
if (file === undefined) {
  console.error("Give the path of an SRD text file, such as src/compendium/srd/races.json.");
  process.exit(1);
}

/** Each SRD item of the nine types as a mark, by its name. */
const names = [
  ...Object.entries(index).flatMap(([word, items]) => items.map((item) => ({ word, key: item.key, name: item.name }))),
  ...(await srdList("spells")).map((spell) => ({ word: "spells", key: spell.key, name: spell.name })),
];
const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The marks to propose for a string of the item with the key: each name with no mark that is not the name of the item. */
function propose(text: string, own: string, path: string) {
  // The text with each mark taken out, so that a marked name is not proposed again.
  const free = text.replace(MARKED_LINK, (mark) => " ".repeat(mark.length));
  for (const { word, key, name } of names) {
    if (key === own) continue;
    for (const match of free.matchAll(new RegExp(`\\b${escaped(name)}\\b`, "gi"))) {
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
