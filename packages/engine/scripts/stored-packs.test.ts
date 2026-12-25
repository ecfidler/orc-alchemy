// The packs of the fixtures on the side of this engine in the differential
// report (ORC-241).

import { describe, expect, it } from "vitest";
import { evaluate } from "../src/facade.ts";
import { runDiffReport } from "./diff-report.ts";
import { loadStoredPacks, type StoredPackCache } from "./stored-packs.ts";

describe("loadStoredPacks", () => {
  it("gives the packs in the order of the files, and the same packs from the cache", () => {
    const cache: StoredPackCache = new Map();
    const files = ["scaled-uses.orcbrew", "drift-08-multi-plugin.orcbrew"];
    const packs = loadStoredPacks(files, undefined, cache);
    expect(packs[0]).toMatchObject({ format: "orcbrew", name: "scaled-uses" });
    expect(packs.length).toBeGreaterThan(2);
    expect(loadStoredPacks(files, undefined, cache)).toBe(packs);
    expect(loadStoredPacks([])).toEqual([]);
  });
});

it("the report gives each character its packs", () => {
  const packsOf: Record<string, string[]> = {};
  const report = runDiffReport({
    suite: "golden",
    evaluateEngine: (entity, { name }, packs) => {
      packsOf[name] = packs.map((pack) => pack.name);
      return evaluate(entity, { rules: "2014", packs });
    },
  });
  expect(packsOf).toMatchObject({ "barbarian-5": [], "ironwrought-artificer-3": ["duplicate-external-b"], "warlock-10-drow": ["warlock-test-content"] });
  expect(report.errors).toEqual([]);
});
