// ORC-554: the costs of weapons, armor and gear in packages/engine/content/srd51.json agree with the SRD 5.1 tables.
// The tables come from src/rules2014/fixtures/srd-5.1-cost-text.json (scripts/extract-srd51-cost-text.ts).

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { DMV_COSTS_OUTSIDE_SRD51, PACK_LINE, SRD51_NO_COST_KEYS, SRD51_TOOL_COSTS } from "../../scripts/srd51-costs.ts";
import magicItems from "../../scripts/srd51-source/magic-items.json" with { type: "json" };
import { loadPack2014 } from "../format/srd51-load.ts";
import type { Pack2014 } from "../format/srd51-schema.ts";

const ENGINE_DIR = resolve(import.meta.dirname, "../..");
const SRD51 = loadPack2014(JSON.parse(readFileSync(resolve(ENGINE_DIR, "content/srd51.json"), "utf8"))).pack as Pack2014;
const SRD_TEXT = JSON.parse(readFileSync(resolve(import.meta.dirname, "fixtures/srd-5.1-cost-text.json"), "utf8")) as {
  attribution: string;
  tables: Record<string, string[]>;
};
const DMV_MAGIC_ITEMS = magicItems as unknown as { key: string; cost?: { num: number; type: string } }[];

// ATTRIBUTION and COIN_GP are the expected values, thus the test keeps its own copy and does not import the scripts'.
const ATTRIBUTION =
  'This work includes material taken from the System Reference Document 5.1 ("SRD 5.1") by Wizards of the Coast LLC and available at https://dnd.wizards.com/resources/systems-reference-document. The SRD 5.1 is licensed under the Creative Commons Attribution 4.0 International License available at https://creativecommons.org/licenses/by/4.0/legalcode.';
const COIN_GP: Readonly<Record<string, number>> = { gp: 1, sp: 0.1, cp: 0.01 };

/** The record names that are not the name of their SRD row (normalized). */
const SRD_ROW_NAME: Readonly<Record<string, string>> = {
  studded: "studded leather",
  arrow: "arrows",
  "blowgun-needle": "blowgun needles",
  "crossbow-bolt": "crossbow bolts",
  "sling-bullet": "sling bullets",
  mule: "donkey or mule",
  costume: "clothes, costume",
  "holy-symbol": "amulet",
  "prayer-book": "book",
};

function normalizeName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[-\u00ad\u2010\u2011]+/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

function toGp(amount: string, coin: string): number {
  return Math.round(Number(amount.replace(/,/g, "")) * (COIN_GP[coin] ?? Number.NaN) * 10000) / 10000;
}

/** Each priced row of the tables, by its normalized name, and by its name without a parenthesis at the end. */
function srdCosts(): Map<string, number> {
  const costs = new Map<string, number>();
  const add = (name: string, gp: number) => {
    const full = normalizeName(name);
    costs.set(full, gp);
    const short = full.replace(/\s*\([^)]*\)$/, "");
    if (!costs.has(short)) costs.set(short, gp);
  };
  for (const [table, lines] of Object.entries(SRD_TEXT.tables)) {
    for (const line of lines) {
      const pack = table === "Equipment Packs" ? PACK_LINE.exec(line) : null;
      const row = pack ?? /^(.+?) (\d[\d,]*) (gp|sp|cp)\b/.exec(line);
      if (row) add(row[1]!, toGp(row[2]!, row[3]!));
    }
  }
  return costs;
}

const SRD_COSTS = srdCosts();
const PRICED_LISTS = ["weapons", "armor", "equipment"] as const;

describe("ORC-554 SRD 5.1 costs", () => {
  it("the SRD tables give the expected number of priced rows", () => {
    expect(SRD_TEXT.tables.Weapons!.filter((l) => /\d (gp|sp|cp)\b/.test(l))).toHaveLength(37);
    expect(SRD_COSTS.get("burglar's pack")).toBe(16);
    expect(SRD_COSTS.get("plate")).toBe(1500);
    expect(SRD_COSTS.get("galley")).toBe(30000);
  });

  it("the fixture gives the SRD 5.1 attribution", () => {
    expect(SRD_TEXT.attribution).toBe(ATTRIBUTION);
  });

  it("each no-cost key names a record with no SRD row, and DMV_COSTS_OUTSIDE_SRD51 is not on the list", () => {
    const records = new Map(PRICED_LISTS.flatMap((list) => SRD51[list].map((r) => [r.key, r] as const)));
    for (const key of Object.keys(SRD51_NO_COST_KEYS)) {
      const record = records.get(key);
      expect(record, key).toBeDefined();
      expect(SRD_COSTS.has(SRD_ROW_NAME[key] ?? normalizeName(record!.name)), key).toBe(false);
    }
    for (const key of DMV_COSTS_OUTSIDE_SRD51) expect(key in SRD51_NO_COST_KEYS, key).toBe(false);
  });

  for (const list of PRICED_LISTS) {
    it(`every ${list} record has a cost, except the no-cost keys`, () => {
      for (const record of SRD51[list]) {
        if (record.key in SRD51_NO_COST_KEYS) expect(record.cost, record.key).toBeUndefined();
        else expect(record.cost, record.key).toBeTypeOf("number");
      }
    });

    it(`each ${list} cost equals the cost of its SRD 5.1 row`, () => {
      for (const record of SRD51[list]) {
        if (record.cost === undefined || DMV_COSTS_OUTSIDE_SRD51.includes(record.key)) continue;
        const row = SRD_ROW_NAME[record.key] ?? normalizeName(record.name);
        expect(SRD_COSTS.get(row), `${record.key} (${row})`).toBe(record.cost);
      }
    });
  }

  it("each record outside SRD 5.1 that keeps a DMV cost has no SRD row", () => {
    for (const key of DMV_COSTS_OUTSIDE_SRD51) {
      const record = SRD51.equipment.find((r) => r.key === key);
      expect(record?.cost, key).toBeTypeOf("number");
      expect(SRD_COSTS.has(normalizeName(record!.name)), key).toBe(false);
    }
  });

  it("the tools catalog gives the same cost as the equipment record of each tool", () => {
    const equipment = new Map(SRD51.equipment.map((r) => [r.key, r]));
    for (const tool of SRD51.tools) {
      expect(tool.cost, tool.key).toBe(equipment.get(tool.key)?.cost);
      expect(tool.cost, tool.key).toBe(SRD51_TOOL_COSTS[tool.key]);
    }
  });

  it("no magic item has a cost that DMV does not give", () => {
    const dmvCost = new Map(DMV_MAGIC_ITEMS.map((r) => [r.key, r.cost ? toGp(String(r.cost.num), r.cost.type) : undefined]));
    const priced = SRD51.magicItems.filter((r) => r.cost !== undefined);
    expect(priced).toHaveLength(16);
    for (const item of priced) expect(item.cost, item.key).toBe(dmvCost.get(item.key));
  });
});
