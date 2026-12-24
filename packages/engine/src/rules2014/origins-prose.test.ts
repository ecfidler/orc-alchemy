// SRD 5.1 Compendium display prose, facts, structured traits, and
// `[[type:key|text]]` cross-link tests via `listRecords` / `getRecord` (ORC-541).

import { describe, expect, it } from "vitest";
import { getRecord, listRecords } from "../facade.ts";

const OPTS = { rules: "2014" } as const;

const SRD_RACES = ["dragonborn", "dwarf", "elf", "gnome", "half-elf", "half-orc", "halfling", "human", "tiefling"] as const;
const SRD_SUBRACES = [
  "hill-dwarf",
  "high-elf",
  "rock-gnome",
  "lightfoot",
  "calishite",
  "chondathan",
  "damaran",
  "illuskan",
  "mulan",
  "rashemi",
  "shou",
  "tethyrian",
  "turami",
] as const;

describe("SRD 5.1 Compendium prose, facts, traits, and cross-links via listRecords / getRecord", () => {
  it("returns full display prose, facts, structured traits, and [[type:key|text]] cross-links directly from srd51.json", () => {
    for (const key of SRD_RACES) {
      const rec = getRecord("races", key, OPTS);
      expect(rec?.key).toBe(key);
      expect(rec?.blocks?.length).toBeGreaterThan(0);
      expect(rec?.facts?.abilityScores.length).toBeGreaterThan(0);
      expect(rec?.facts?.speed.length).toBeGreaterThan(0);
      expect(rec?.traits?.length).toBeGreaterThan(0);
    }

    for (const key of SRD_SUBRACES) {
      expect(getRecord("subraces", key, OPTS)?.key).toBe(key);
    }
    for (const key of ["hill-dwarf", "high-elf", "rock-gnome", "lightfoot"] as const) {
      const rec = getRecord("subraces", key, OPTS);
      expect(rec?.blocks?.length).toBeGreaterThan(0);
      expect(rec?.traits?.length).toBeGreaterThan(0);
    }

    const acolyte = getRecord("backgrounds", "acolyte", OPTS);
    expect(acolyte?.blocks?.some((b) => typeof b === "string" && b.includes("[[classes:cleric|cleric]]"))).toBe(true);
    expect(acolyte?.facts?.skills).toContain("Insight");
    expect(acolyte?.feature?.name).toBe("Shelter of the Faithful");
    expect(acolyte?.characteristics?.length).toBeGreaterThan(0);

    const grappler = getRecord("feats", "grappler", OPTS);
    expect(grappler?.prerequisiteText).toBe("Strength 13 or higher");
    expect(grappler?.blocks?.length).toBeGreaterThan(0);

    for (const { key, record } of listRecords("invocations", OPTS)) {
      expect(getRecord("invocations", key, OPTS)?.blocks?.length).toBeGreaterThan(0);
      if (record.prerequisites) expect(record.prerequisiteText?.length).toBeGreaterThan(0);
    }
    expect(JSON.stringify(getRecord("invocations", "armor-of-shadows", OPTS)?.blocks)).toContain("[[spells:mage-armor|mage armor]]");

    for (const { key } of listRecords("boons", OPTS)) {
      expect(getRecord("boons", key, OPTS)?.blocks?.length).toBeGreaterThan(0);
    }
    expect(JSON.stringify(getRecord("boons", "pact-of-the-chain", OPTS)?.blocks)).toContain("[[spells:find-familiar|find familiar]]");
  });
});
