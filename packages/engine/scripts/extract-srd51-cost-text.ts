// Extracts from the SRD 5.1 text the tables that give the costs of weapons, armor and gear (ORC-554). The cost test
// compares the srd51 pack with these lines. It writes src/rules2014/fixtures/srd-5.1-cost-text.json.
//
// Usage: bun scripts/extract-srd51-cost-text.ts <SRD-OGL_V5.1.txt>
//
// The text is not in the repository. It is the plain-text copy of the SRD 5.1 (OGL edition) whose SHA-256 is below.

import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { PACK_LINE } from "./srd51-costs.ts";

const TEXT_SHA256 = "3475f63ac567333b15f3323836fa9bab1a27e7df8a788cff8bd4e28dfed516ed";
const OUTPUT = resolve(import.meta.dirname, "../src/rules2014/fixtures/srd-5.1-cost-text.json");
const ATTRIBUTION =
  'This work includes material taken from the System Reference Document 5.1 ("SRD 5.1") by Wizards of the Coast LLC and available at https://dnd.wizards.com/resources/systems-reference-document. The SRD 5.1 is licensed under the Creative Commons Attribution 4.0 International License available at https://creativecommons.org/licenses/by/4.0/legalcode.';
/** The Equipment Packs table is prose. The fixture keeps only the name and the cost of each pack. */

/** Each table: the line where it starts, and the first line after it. The search goes down the text in this order. */
const TABLES: readonly { name: string; start: string; end: string }[] = [
  { name: "Armor", start: "Armor Cost Armor Class (AC) Strength Stealth Weight", end: "Getting Into and Out of Armor" },
  { name: "Weapons", start: "Name Cost Damage Weight Properties", end: "Adventuring Gear" },
  { name: "Adventuring Gear", start: "Item Cost Weight", end: "Container Capacity" },
  { name: "Equipment Packs", start: "Equipment Packs", end: "Tools" },
  { name: "Tools", start: "Item Cost Weight", end: "Artisan’s Tools. These special tools include the" },
  { name: "Mounts and Other Animals", start: "Item Cost Speed", end: "Tack, Harness, and Drawn Vehicles" },
  { name: "Tack, Harness, and Drawn Vehicles", start: "Item Cost Weight", end: "Waterborne Vehicles" },
  { name: "Waterborne Vehicles", start: "Item Cost Speed", end: "Trade Goods" },
];

/** The text separates words with tabs, carriage returns and no-break spaces. Each page has a footer. */
function normalize(line: string): string {
  return line.replace(/[\t\r\u00a0 ]+/g, " ").trim();
}

function extract(lines: string[]): Record<string, string[]> {
  const tables: Record<string, string[]> = {};
  let at = 0;
  for (const table of TABLES) {
    const start = lines.indexOf(table.start, at);
    if (start < 0) throw new Error(`No start line for the table ${table.name}`);
    const end = lines.indexOf(table.end, start + 1);
    if (end < 0) throw new Error(`No end line for the table ${table.name}`);
    const rows = lines.slice(start + 1, end).filter((line) => line !== "" && !line.startsWith("Not for resale."));
    tables[table.name] = table.name === "Equipment Packs" ? rows.flatMap((line) => PACK_LINE.exec(line)?.[0] ?? []) : rows;
    at = end;
  }
  return tables;
}

function main(): void {
  const path = process.argv[2];
  if (!path) throw new Error("Usage: bun scripts/extract-srd51-cost-text.ts <SRD-OGL_V5.1.txt>");
  const raw = readFileSync(path);
  const sha256 = createHash("sha256").update(raw).digest("hex");
  if (sha256 !== TEXT_SHA256) throw new Error(`The text is not the SRD 5.1 copy that this script names: SHA-256 ${sha256}`);
  const tables = extract(raw.toString("utf8").split("\n").map(normalize));
  mkdirSync(dirname(OUTPUT), { recursive: true });
  writeFileSync(OUTPUT, `${JSON.stringify({ source: "SRD-OGL_V5.1.txt", sha256, attribution: ATTRIBUTION, tables }, null, 2)}\n`);
  console.log(`Wrote ${OUTPUT}: ${Object.values(tables).reduce((n, t) => n + t.length, 0)} lines`);
}

main();
