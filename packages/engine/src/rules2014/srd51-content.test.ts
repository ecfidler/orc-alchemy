// Content, Contract C3 key-preservation, ORC-527 item-uses, and ORC-528 weight tests
// for packages/engine/content/srd51.json.

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import {
  CONSUMED_EQUIPMENT,
  CONSUMED_MAGIC_ITEMS,
  EQUIPMENT_USES,
  EXCLUDED_NON_SRD_MAGIC_ITEMS,
  MAGIC_ITEM_USES,
  REPLACED_ENGINE_FEATURES,
  SRD51_TABLE_CITATIONS,
  TEXT_ONLY_MAGIC_ITEMS,
} from "../../scripts/srd51-magic-item-uses.ts";
import { SRD51_SPELL_CLASSES } from "../../scripts/srd51-spell-classes.ts";
import { REWRITTEN_SRD51_SPELLS, SRD51_CANTRIP_ATTACKS } from "../../scripts/srd51-spells.ts";
import { SRD51_ARTISANS_TOOL_WEIGHTS, SRD51_MISC_TOOL_WEIGHTS, SRD51_MUSICAL_INSTRUMENT_WEIGHTS } from "../../scripts/srd51-weights.ts";
import { getRecord, listRecords } from "../facade.ts";
import { loadPack2014 } from "../format/srd51-load.ts";
import { DMV_KEY_PATTERN, type ItemUseOption, type ItemUses, type Pack2014, SPELL_SCHOOLS_2014 } from "../format/srd51-schema.ts";
import { recordedOracle } from "../orcbrew/recorded-oracle.ts";
import { SPELLCASTER_CLASSES_2014 } from "./constants.ts";
import { suggestItemUses } from "./item-uses-suggestions.ts";

const answer = recordedOracle("counted-item-features");
const ENGINE_DIR = resolve(import.meta.dirname, "../..");
const REPO_ROOT = resolve(ENGINE_DIR, "../..");
const RAW_SRD51 = JSON.parse(readFileSync(resolve(ENGINE_DIR, "content/srd51.json"), "utf8")) as unknown;
const LOADED = loadPack2014(RAW_SRD51);
const SRD51 = LOADED.pack as Pack2014;

interface BaselineSection {
  key: string;
  options: { key: string; name: string }[];
}

function loadBaselineSections(): Map<string, string[]> {
  const gz = readFileSync(resolve(REPO_ROOT, "fixtures/orcbrew/_srd-baseline.template.json.gz"));
  const tpl = JSON.parse(gunzipSync(gz).toString("utf8")) as { shape: BaselineSection[] };
  return new Map(tpl.shape.map((s) => [s.key, s.options.map((o) => o.key)]));
}

const NUMBER_WORDS: Readonly<Record<number, string>> = {
  1: "one",
  2: "two",
  3: "three",
  4: "four",
  5: "five",
  6: "six",
  7: "seven",
  8: "eight",
  9: "nine",
  10: "ten",
  12: "twelve",
  15: "fifteen",
  20: "twenty",
  30: "thirty",
  50: "fifty",
};

function normalizeProse(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\u2018\u2019\u02bc]/g, "'")
    .replace(/[\u2013\u2014\u2212]/g, "-")
    .replace(/\s+/g, " ");
}

/** Extract all dice rolls in prose and compute their max values (`3d4` -> 12, `1d8 + 1` -> 9). */
function maxRollValuesIn(normalizedText: string): Set<number> {
  const values = new Set<number>();
  const re = /(\d+)d(\d+)(?:\s*([+-])\s*(\d+))?/g;
  for (const match of normalizedText.matchAll(re)) {
    const count = Number(match[1]);
    const sides = Number(match[2]);
    const sign = match[3];
    const mod = match[4] ? Number(match[4]) : 0;
    values.add(count * sides + (sign === "-" ? -mod : mod));
  }
  return values;
}

function numberAppearsInText(n: number, normalizedText: string, rollMaxes: ReadonlySet<number>): boolean {
  if (n === 1) return true;
  if (new RegExp(`\\b${n}\\b`).test(normalizedText)) return true;
  const word = NUMBER_WORDS[n];
  if (word && new RegExp(`\\b${word}\\b`).test(normalizedText)) return true;
  return rollMaxes.has(n);
}

function verifyOptionMatchesText(key: string, opt: ItemUseOption, combined: string, rollMaxes: ReadonlySet<number>): string[] {
  const errors: string[] = [];
  if (!combined.includes(normalizeProse(opt.name))) {
    errors.push(`${key}: option "${opt.name}" not found in SRD text`);
  }
  if (typeof opt.cost === "number" && opt.cost > 0 && !numberAppearsInText(opt.cost, combined, rollMaxes)) {
    errors.push(`${key}: option "${opt.name}" cost ${opt.cost} not found`);
  }
  if (typeof opt.cost === "object") {
    if (!numberAppearsInText(opt.cost.min, combined, rollMaxes)) errors.push(`${key}: option min ${opt.cost.min} not found`);
    if (opt.cost.max !== undefined && !numberAppearsInText(opt.cost.max, combined, rollMaxes)) {
      errors.push(`${key}: option max ${opt.cost.max} not found`);
    }
  }
  if (opt.uses && !numberAppearsInText(opt.uses.amount, combined, rollMaxes)) {
    errors.push(`${key}: option "${opt.name}" uses amount ${opt.uses.amount} not found`);
  }
  return errors;
}

function verifyUsesMatchesText(key: string, uses: ItemUses, description: string): string[] {
  const citation = SRD51_TABLE_CITATIONS[key];
  const combined = normalizeProse(citation ? `${description} ${citation.expectedText}` : description);
  const rollMaxes = maxRollValuesIn(combined);
  const errors: string[] = [];

  if (!numberAppearsInText(uses.amount ?? 0, combined, rollMaxes)) {
    errors.push(`${key}: amount ${uses.amount} not found in SRD text`);
  }
  if (typeof uses.recover === "string" && uses.recover !== "all") {
    const roll = uses.recover.toLowerCase().replace(/\s+/g, " ");
    const normCombined = combined.replace(/\s*([+-])\s*/g, " $1 ");
    if (!normCombined.includes(roll)) errors.push(`${key}: recover roll "${uses.recover}" not found in SRD text`);
  }
  if (typeof uses.recharge === "string" && /^\d+\s+days?$/i.test(uses.recharge)) {
    const days = Number(uses.recharge.split(/\s+/)[0]);
    if (!numberAppearsInText(days, combined, rollMaxes)) errors.push(`${key}: recharge "${uses.recharge}" not found`);
  }
  for (const opt of uses.options ?? []) {
    errors.push(...verifyOptionMatchesText(key, opt, combined, rollMaxes));
  }
  return errors;
}

describe("loadPack2014 and srd51.json schema", () => {
  it("loads srd51.json with zero issues", () => {
    expect(LOADED.pack).not.toBeNull();
    expect(LOADED.issues).toEqual([]);
    expect(SRD51.rules).toBe("2014");
    expect(SRD51.pack.id).toBe("srd51");
  });

  it("rejects a 2024 pack cleanly", () => {
    const result = loadPack2014({
      format: "alchemy-content",
      version: 1,
      rules: "2024",
      pack: { id: "srd52", name: "SRD 5.2" },
    });
    expect(result.pack).toBeNull();
    expect(result.issues).toHaveLength(1);
    expect(result.issues[0].path).toEqual(["rules"]);
    expect(result.issues[0].dropped).toBe("pack");
  });

  it("rejects non-object, bad format, newer version, and duplicate keys", () => {
    expect(loadPack2014("bad").pack).toBeNull();
    expect(loadPack2014({ format: "other", version: 1, rules: "2014" }).issues[0].path).toEqual(["format"]);
    expect(loadPack2014({ format: "alchemy-content", version: 99, rules: "2014" }).issues[0].path).toEqual(["version"]);
    const dup = loadPack2014({
      format: "alchemy-content",
      version: 1,
      rules: "2014",
      pack: { id: "test", name: "Test" },
      damageTypes: [
        { key: "fire", name: "Fire" },
        { key: "fire", name: "Fire 2" },
      ],
    });
    expect(dup.pack?.damageTypes).toHaveLength(1);
    expect(dup.issues.some((i) => i.message.includes('key "fire"'))).toBe(true);
  });

  it("accepts Contract C3 bare keys with trailing hyphens", () => {
    for (const key of ["rations-1-day-", "ladder-10-foot-", "ioun-stone-absorption-", "ring-of-resistance-acid-"]) {
      expect(DMV_KEY_PATTERN.test(key)).toBe(true);
    }
  });
});

describe("Contract C3 key preservation against _srd-baseline.template.json.gz", () => {
  const baseline = loadBaselineSections();

  it("matches every weapon, armor, equipment, treasure, and character alignment key exactly", () => {
    const sortKeys = (xs: readonly string[]) => [...xs].sort();
    expect(sortKeys(SRD51.weapons.map((w) => w.key))).toEqual(sortKeys(baseline.get("weapons") ?? []));
    expect(SRD51.weapons).toHaveLength(40);

    expect(sortKeys(SRD51.armor.map((a) => a.key))).toEqual(sortKeys(baseline.get("armor") ?? []));
    expect(SRD51.armor).toHaveLength(14);

    expect(sortKeys(SRD51.equipment.map((e) => e.key))).toEqual(sortKeys(baseline.get("equipment") ?? []));
    expect(SRD51.equipment).toHaveLength(162);

    expect(sortKeys(SRD51.treasure.map((t) => t.key))).toEqual(sortKeys(baseline.get("treasure") ?? []));
    expect(SRD51.treasure).toHaveLength(11);

    const charAlignments = SRD51.alignments.filter((a) => a.kind === "character").map((a) => a.key);
    expect(sortKeys(charAlignments)).toEqual(sortKeys(baseline.get("alignment") ?? []));
    expect(charAlignments).toHaveLength(9);
  });

  it("matches all 799 SRD magic-item keys across the three lists minus the 6 excluded non-SRD keys", () => {
    const excluded = new Set<string>(EXCLUDED_NON_SRD_MAGIC_ITEMS);
    const sortKeys = (xs: readonly string[]) => [...xs].sort();

    for (const list of ["magic-weapons", "magic-armor", "other-magic-items"] as const) {
      const expected = (baseline.get(list) ?? []).filter((k) => !excluded.has(k));
      const actual = SRD51.magicItems.filter((m) => m.list === list).map((m) => m.key);
      expect(sortKeys(actual)).toEqual(sortKeys(expected));
    }

    // An item with more than one base has its own name for each base.
    const nameOf = (key: string) => SRD51.magicItems.find((m) => m.key === key)?.name;
    expect(["longsword-1", "sun-blade-longsword"].map(nameOf)).toEqual(["Longsword +1", "Sun Blade, Longsword"]);
    expect(new Set(SRD51.magicItems.map((m) => m.name)).size).toBeGreaterThan(790);
    expect(SRD51.magicItems).toHaveLength(799);
    for (const key of EXCLUDED_NON_SRD_MAGIC_ITEMS) {
      expect(SRD51.magicItems.some((m) => m.key === key)).toBe(false);
    }
  });
});

describe("ORC-527 magic-item and gear uses data checks", () => {
  const magicByKey = new Map(SRD51.magicItems.map((m) => [m.key, m]));
  const equipByKey = new Map(SRD51.equipment.map((e) => [e.key, e]));

  it("Check 1: every uses, consumed, text-only, and replaced-feature key matches an existing SRD item", () => {
    for (const key of Object.keys(MAGIC_ITEM_USES)) {
      expect(magicByKey.has(key), `MAGIC_ITEM_USES key "${key}" missing from srd51.json`).toBe(true);
    }
    for (const key of CONSUMED_MAGIC_ITEMS) {
      expect(magicByKey.has(key), `CONSUMED_MAGIC_ITEMS key "${key}" missing from srd51.json`).toBe(true);
      expect(MAGIC_ITEM_USES[key], `"${key}" cannot have both uses and consumed`).toBeUndefined();
    }
    for (const [key, reason] of Object.entries(TEXT_ONLY_MAGIC_ITEMS)) {
      expect(magicByKey.has(key), `TEXT_ONLY_MAGIC_ITEMS key "${key}" missing from srd51.json`).toBe(true);
      expect(reason.trim().length).toBeGreaterThan(10);
      expect(MAGIC_ITEM_USES[key], `text-only "${key}" should not have uses`).toBeUndefined();
    }
    for (const key of CONSUMED_EQUIPMENT) {
      expect(equipByKey.get(key)?.consumed).toBe(true);
    }
    expect(CONSUMED_EQUIPMENT).toHaveLength(17);
    expect(equipByKey.get("healer-s-kit")?.uses).toEqual(EQUIPMENT_USES["healer-s-kit"]);

    // Each replaced feature is one that the old engine counts for the item. It has the name of the item, but the old
    // engine leaves out the color of Dragon Scale Mail, and writes "Arachnidia".
    for (const [key, ids] of Object.entries(REPLACED_ENGINE_FEATURES)) {
      const item = magicByKey.get(key);
      expect(item?.replacesEngineFeatures).toEqual(ids);
      const counted = answer<string[]>(key);
      expect(counted, key).toEqual([key.startsWith("dragon-scale-mail") ? "Dragon Scale Mail" : item?.name.replace("Arachnida", "Arachnidia")]);
    }
  });

  it("Check 2: every number, roll, and option name in uses matches the item SRD description (or SRD 5.1 table citation)", () => {
    const errors: string[] = [];
    for (const item of SRD51.magicItems) {
      if (!item.uses) continue;
      errors.push(...verifyUsesMatchesText(item.key, item.uses, item.description ?? ""));
    }
    expect(errors).toEqual([]);
  });

  it("gives a form only with the Cloak of the Bat, of a creature that the monsters have (ORC-666)", () => {
    const forms = SRD51.magicItems.flatMap(({ key, uses }) => (uses?.options ?? []).flatMap(({ form }) => (form ? [{ key, form }] : [])));
    expect(forms).toEqual([{ key: "cloak-of-the-bat", form: { creature: "bat", spell: "polymorph", keeps: ["int", "wis", "cha"] } }]);
    expect(getRecord("monsters", "bat")?.name).toBe("Bat");
  });

  it("Check 3: every SRD magic item indicating uses, charges, or consumption is accounted for", () => {
    const signal =
      /\bcharges\b|until the next dawn|days? have passed|once per turn|once per hour|can be used ten times|for 1d\d+ hours|for 24 hours|crumbles|turns to dust|becomes a nonmagical|becomes nonmagical|no longer magical|single-?use|enough of it for one use|consumed in eldritch|loses its magic|regains? it in a century|total of 10 minutes|up to 4 hours|burn time|levels? of spells?|levels? of energy|1d\d+\s*\+\s*\d+\s*(?:beads|pinches|doses|ounces|charges)|3d4 dry beans|1d4 pots|4d4 other patches|1d10 diamonds/i;

    const unaccounted: string[] = [];
    for (const item of SRD51.magicItems) {
      const text = `${item.description ?? ""} ${item.summary ?? ""}`;
      const needsAccounting = item.type === "potion" || item.type === "scroll" || signal.test(text);
      if (!needsAccounting) continue;
      const handled = item.uses !== undefined || item.consumed === true || item.key in TEXT_ONLY_MAGIC_ITEMS;
      if (!handled) unaccounted.push(item.key);
    }
    expect(unaccounted).toEqual([]);

    const usesCount = SRD51.magicItems.filter((m) => m.uses !== undefined).length;
    const consumedCount = SRD51.magicItems.filter((m) => m.consumed === true).length;
    const textOnlyCount = Object.keys(TEXT_ONLY_MAGIC_ITEMS).length;
    expect(usesCount).toBeGreaterThanOrEqual(118);
    expect(consumedCount).toBeGreaterThanOrEqual(49);
    expect(usesCount + consumedCount + textOnlyCount).toBeGreaterThanOrEqual(161);

    const gearWithUses = SRD51.equipment.filter((e) => e.uses !== undefined).length;
    const gearConsumed = SRD51.equipment.filter((e) => e.consumed === true).length;
    expect(gearWithUses).toBe(1);
    expect(gearConsumed).toBe(17);
  });

  it("Check 4: suggestItemUses agrees with stored uses for every matching SRD magic item", () => {
    const mismatches: string[] = [];
    let matchedCount = 0;

    for (const item of SRD51.magicItems) {
      const suggested = suggestItemUses(item.description ?? "");
      if (!suggested) continue;
      matchedCount += 1;
      if (!item.uses) {
        mismatches.push(`${item.key}: suggested ${JSON.stringify(suggested)}, but stored uses is missing`);
        continue;
      }
      const stored = {
        unit: item.uses.unit,
        amount: item.uses.amount,
        recharge: item.uses.recharge,
        recover: item.uses.recover,
      };
      if (JSON.stringify(suggested) !== JSON.stringify(stored)) {
        mismatches.push(`${item.key}: suggested ${JSON.stringify(suggested)} !== stored ${JSON.stringify(stored)}`);
      }
    }

    expect(matchedCount).toBeGreaterThanOrEqual(70);
    expect(mismatches).toEqual([]);

    // Text-only items must not false-positive in suggestItemUses
    expect(suggestItemUses(magicByKey.get("boots-of-speed")?.description ?? "")).toBeNull();
    expect(suggestItemUses(magicByKey.get("ring-of-x-ray-vision")?.description ?? "")).toBeNull();

    // Synthetic pattern coverage
    expect(suggestItemUses("This relic has 5 charges and regains 1d4 + 1 expended charges daily at dawn.")).toEqual({
      unit: "charge",
      amount: 5,
      recharge: "dawn",
      recover: "1d4 + 1",
    });
    expect(suggestItemUses("Once used, it can't be used again until you finish a short rest.")).toEqual({
      unit: "use",
      amount: 1,
      recharge: "short-rest",
      recover: "all",
    });
    expect(suggestItemUses("Once used, it can't be used again until seven days have passed.")).toEqual({
      unit: "use",
      amount: 1,
      recharge: "7 days",
      recover: "all",
    });
  });
});

describe("ORC-527 all 7 @pubdoor/dmv item data fixes", () => {
  const magicByKey = new Map(SRD51.magicItems.map((m) => [m.key, m]));

  it("fixes Eyes of Charming, Staff of the Magi, Boots of Speed, Wand of the War Mage, Cloak of Arachnida, Staff of Charming, and Dragon Scale Mails", () => {
    // 1. Eyes of Charming: 3 charges, all back at dawn
    const eyes = magicByKey.get("eyes-of-charming");
    expect(eyes?.uses?.amount).toBe(3);
    expect(eyes?.uses?.recharge).toBe("dawn");
    expect(eyes?.uses?.recover).toBe("all");
    expect(eyes?.replacesEngineFeatures).toEqual(["eyes-of-charming/eyes-of-charming"]);

    // 2. Staff of the Magi: Spell Absorption uncounted in traits, 50 charges in uses
    const magi = magicByKey.get("staff-of-the-magi");
    expect(magi?.uses?.amount).toBe(50);
    expect(magi?.uses?.recover).toBe("4d6 + 2");
    expect(magi?.traits?.some((t) => t.name === "Spell Absorption" && t.section === "reaction")).toBe(true);

    // 3. Boots of Speed: uncounted in traits, no uses
    const boots = magicByKey.get("boots-of-speed");
    expect(boots?.uses).toBeUndefined();
    expect(boots?.traits?.some((t) => t.name === "Boots of Speed" && t.section === "bonus-action")).toBe(true);

    // 4. Wand of the War Mage +1/+2/+3: description populated (fixing `decription` typo)
    for (const tier of [1, 2, 3]) {
      const wand = magicByKey.get(`wand-of-the-war-mage-${tier}`);
      expect(wand?.description).toContain(`+${tier} bonus to spell attack rolls`);
      expect(wand?.modifiers).toEqual([{ kind: "spell-attack-bonus", value: tier }]);
    }

    // 5. Cloak of Arachnida spelling fixed everywhere
    const cloak = magicByKey.get("cloak-of-arachnida");
    expect(cloak?.name).toBe("Cloak of Arachnida");
    expect(JSON.stringify(SRD51)).not.toContain("Arachnidia");

    // 6. Staff of Charming typo fixed
    const charming = magicByKey.get("staff-of-charming");
    expect(charming?.description).toContain("1 of its 10 charges");
    expect(charming?.description).not.toContain("pits 10 charges");

    // 7. 10 Dragon Scale Mails have 10 distinct feature IDs
    const dragonIds = new Set(SRD51.magicItems.filter((m) => m.key.startsWith("dragon-scale-mail-")).flatMap((m) => m.replacesEngineFeatures ?? []));
    expect(dragonIds.size).toBe(10);
  });
});

describe("ORC-528 missing SRD 5.1 weights and per-unit ammunition weights", () => {
  const armorByKey = new Map(SRD51.armor.map((a) => [a.key, a]));
  const equipByKey = new Map(SRD51.equipment.map((e) => [e.key, e]));
  const magicByKey = new Map(SRD51.magicItems.map((m) => [m.key, m]));

  it("assigns Shield 6 lb. and propagates 6 lb. to all 7 magic shields", () => {
    expect(armorByKey.get("shield")?.weight).toBe(6);
    const magicShields = SRD51.magicItems.filter((m) => m.baseArmor === "shield");
    expect(magicShields).toHaveLength(7);
    for (const shield of magicShields) {
      expect(shield.weight, `magic shield "${shield.key}" weight`).toBe(6);
    }
  });

  it("assigns numeric SRD weights to all 23 tools/kits and 10 musical instruments", () => {
    const toolEntries = Object.entries({ ...SRD51_ARTISANS_TOOL_WEIGHTS, ...SRD51_MISC_TOOL_WEIGHTS });
    expect(toolEntries).toHaveLength(23);
    for (const [key, expected] of toolEntries) {
      expect(equipByKey.get(key)?.weight, `tool "${key}"`).toBe(expected);
    }

    const instrEntries = Object.entries(SRD51_MUSICAL_INSTRUMENT_WEIGHTS);
    expect(instrEntries).toHaveLength(10);
    for (const [key, expected] of instrEntries) {
      expect(equipByKey.get(key)?.weight, `instrument "${key}"`).toBe(expected);
    }
  });

  it("stores per-unit ammunition weights and pack contents", () => {
    expect(equipByKey.get("arrow")?.weight).toBe(0.05);
    expect(equipByKey.get("blowgun-needle")?.weight).toBe(0.02);
    expect(equipByKey.get("crossbow-bolt")?.weight).toBe(0.075);
    expect(equipByKey.get("firearm-bullet")?.weight).toBe(0.075);
    expect(equipByKey.get("sling-bullet")?.weight).toBe(0.075);
    expect(magicByKey.get("arrow-1")?.weight).toBe(0.05);
    expect(magicByKey.get("crossbow-bolt-1")?.weight).toBe(0.075);
    expect(magicByKey.get("arrow-of-slaying")?.weight).toBe(0.05);

    const packs = SRD51.equipment.filter((e) => e.category === "pack");
    expect(packs).toHaveLength(8);
    for (const pack of packs) {
      expect(pack.contents).toBeDefined();
      for (const contentKey of Object.keys(pack.contents ?? {})) {
        expect(equipByKey.has(contentKey), `pack "${pack.key}" references unknown "${contentKey}"`).toBe(true);
      }
    }
  });
});

describe("SRD 5.1 reference catalogs completeness", () => {
  it("includes every required reference catalog and prose catalog", () => {
    expect(SRD51.abilities).toHaveLength(6);
    expect(SRD51.skills).toHaveLength(18);
    expect(SRD51.damageTypes).toHaveLength(13);
    expect(SRD51.conditions).toHaveLength(14);
    for (const c of SRD51.conditions) expect(c.rules.length).toBeGreaterThanOrEqual(1);
    expect(SRD51.exhaustionLevels).toHaveLength(6);
    expect(SRD51.exhaustionLevels.map((e) => e.level)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(SRD51.deathSaveRules).toHaveLength(5);
    expect(SRD51.languages).toHaveLength(16);
    expect(SRD51.tools).toHaveLength(39);
    expect(SRD51.weaponProperties).toHaveLength(11);
    expect(SRD51.sizes).toHaveLength(6);
    expect(SRD51.sizes.map((s) => s.carryFactor)).toEqual([0.5, 1, 1, 2, 4, 8]);
    expect(SRD51.creatureTypes).toHaveLength(15);
    expect(SRD51.alignments.filter((a) => a.kind === "character")).toHaveLength(9);
    expect(SRD51.alignments.filter((a) => a.kind === "monster")).toHaveLength(7);
    expect(SRD51.challengeRatings).toHaveLength(34);
    expect(SRD51.magicItemTypes).toHaveLength(9);
    expect(SRD51.magicItemRarities).toHaveLength(7);
    expect(SRD51.featPrerequisites).toHaveLength(10);
    expect(SRD51.equipment.filter((e) => e.category === "clothes")).toHaveLength(4);
    expect(SRD51.equipment.filter((e) => e.category === "holy-symbol")).toHaveLength(3);
  });
});

describe("ORC-540 / ORC-277 all 319 SRD 5.1 spells", () => {
  const spellsByKey = new Map(SRD51.spells.map((s) => [s.key, s]));
  const casterClasses = new Set<string>(SPELLCASTER_CLASSES_2014);
  const dmvSpells = JSON.parse(readFileSync(resolve(ENGINE_DIR, "scripts/srd51-source/spells.json"), "utf8")) as { key: string }[];

  it("contains all 319 SRD 5.1 spells matching the Contract C3 keys of @pubdoor/dmv 1-to-1 and omits tsunami", () => {
    expect(SRD51.spells).toHaveLength(319);
    const sortKeys = (xs: readonly string[]) => [...xs].sort();
    expect(sortKeys(SRD51.spells.map((s) => s.key))).toEqual(sortKeys(dmvSpells.map((s) => s.key)));
    expect(spellsByKey.has("tsunami")).toBe(false);
    expect("tsunami" in SRD51_SPELL_CLASSES).toBe(false);
  });

  it("resolves every spell across all 8 SRD 5.1 class lists via listRecords and getRecord with bare keys", () => {
    const listed = listRecords("spells", { rules: "2014" });
    expect(listed).toHaveLength(319);
    const listedKeys = new Set(listed.map((entry) => entry.key));
    const seenClasses = new Set<string>();

    for (const [key, expectedClasses] of Object.entries(SRD51_SPELL_CLASSES)) {
      expect(listedKeys.has(key), `missing "${key}" from listRecords`).toBe(true);
      const record = getRecord("spells", key, { rules: "2014" });
      expect(record?.key).toBe(key);
      expect(record?.classes).toEqual(expectedClasses);
      for (const cls of expectedClasses) seenClasses.add(cls);
    }

    expect([...seenClasses].sort()).toEqual([...SPELLCASTER_CLASSES_2014].sort());
  });

  it("applies all 10 ORC-277 SRD 5.1 fixes (heroes-feast + 9 rewritten spells)", () => {
    const feast = spellsByKey.get("heroes-feast");
    expect(feast?.duration).toBe("Instantaneous");
    expect(feast?.description.startsWith("You bring forth a great feast")).toBe(true);
    expect(feast?.description).toContain("A creature that partakes of the feast gains several benefits.");

    expect(Object.keys(REWRITTEN_SRD51_SPELLS)).toHaveLength(9);
    expect(spellsByKey.get("animal-friendship")?.description).toContain("This spell lets you convince a beast that you mean it no harm.");
    expect(spellsByKey.get("animal-friendship")?.higherLevels).toContain("affect one additional beast");
    expect(spellsByKey.get("branding-smite")?.description).toContain("gleams with astral radiance");
    expect(spellsByKey.get("branding-smite")?.higherLevels).toContain("extra damage increases by 1d6");
    expect(spellsByKey.get("compulsion")?.description).toContain("obviously deadly hazard, such as a fire or a pit");
    expect(spellsByKey.get("counterspell")?.castingTime).toContain("which you take when you see a creature within 60 feet");
    expect(spellsByKey.get("counterspell")?.description).toContain("interrupt a creature in the process of casting a spell");
    expect(spellsByKey.get("find-familiar")?.description).not.toContain("case this spell");
    expect(spellsByKey.get("find-familiar")?.description).not.toContain("see though");
    expect(spellsByKey.get("find-familiar")?.description).toContain("use your attack modifier for the roll");
    expect(spellsByKey.get("goodberry")?.description).toContain("infused with magic for the duration");
    expect(spellsByKey.get("guardian-of-faith")?.description).toContain("gleaming sword and shield emblazoned");
    expect(spellsByKey.get("hunters-mark")?.description).toContain("mystically mark it as your quarry");
    expect(spellsByKey.get("vicious-mockery")?.description).toContain("string of insults laced with subtle enchantments");
  });

  it("validates spell metadata and attaches structured attack data to all 10 damage cantrips only", () => {
    const validSchools = new Set<string>(SPELL_SCHOOLS_2014);
    for (const spell of SRD51.spells) {
      expect(spell.level).toBeGreaterThanOrEqual(0);
      expect(spell.level).toBeLessThanOrEqual(9);
      expect(validSchools.has(spell.school)).toBe(true);
      expect(typeof spell.concentration).toBe("boolean");
      expect(typeof spell.ritual).toBe("boolean");
      expect(spell.classes.length).toBeGreaterThan(0);
      for (const cls of spell.classes) expect(casterClasses.has(cls)).toBe(true);
    }

    const cantrips = SRD51.spells.filter((s) => s.level === 0);
    expect(cantrips).toHaveLength(24);
    const attackCantrips = cantrips.filter((s) => s.attack !== undefined);
    expect(attackCantrips.map((s) => s.key).sort()).toEqual(Object.keys(SRD51_CANTRIP_ATTACKS).sort());
    expect(attackCantrips).toHaveLength(10);

    for (const nonAttack of ["light", "mage-hand", "true-strike", "dancing-lights", "thaumaturgy", "shillelagh"]) {
      expect(spellsByKey.get(nonAttack)?.attack).toBeUndefined();
    }
  });
});

describe("ORC-240 all 12 SRD 5.1 classes and 12 subclasses prose and 1-20 tables", () => {
  const EXPECTED_CLASSES = ["barbarian", "bard", "cleric", "druid", "fighter", "monk", "paladin", "ranger", "rogue", "sorcerer", "warlock", "wizard"];
  const EXPECTED_SUBCLASSES = [
    "champion",
    "circle-of-the-land",
    "college-of-lore",
    "draconic-bloodline",
    "hunter",
    "life-domain",
    "oath-of-devotion",
    "path-of-the-berserker",
    "school-of-evocation",
    "the-fiend",
    "thief",
    "way-of-the-open-hand",
  ];

  it("exposes all 12 classes and 12 subclasses via listRecords and getRecord with full prose and 20-row tables", () => {
    const classes = listRecords("classes", { rules: "2014" });
    const subclasses = listRecords("subclasses", { rules: "2014" });
    expect(classes.map((c) => c.key).sort()).toEqual(EXPECTED_CLASSES);
    expect(subclasses.map((s) => s.key).sort()).toEqual(EXPECTED_SUBCLASSES);

    for (const key of EXPECTED_CLASSES) {
      const rec = getRecord("classes", key, { rules: "2014" });
      expect(rec?.key).toBe(key);
      expect(rec?.description?.length).toBeGreaterThan(20);
      expect(rec?.facts?.hitDie).toMatch(/^d(6|8|10|12)$/);
      expect(rec?.proficiencies?.savingThrows.length).toBeGreaterThan(0);
      expect(rec?.table?.rows).toHaveLength(20);
      expect(rec?.subclassTitle?.length).toBeGreaterThan(0);
      expect(rec?.features?.length).toBeGreaterThan(0);
    }

    for (const key of EXPECTED_SUBCLASSES) {
      const rec = getRecord("subclasses", key, { rules: "2014" });
      expect(rec?.key).toBe(key);
      expect(EXPECTED_CLASSES).toContain(rec?.classKey);
      expect(rec?.description?.length).toBeGreaterThan(20);
      expect(rec?.features?.length).toBeGreaterThan(0);
    }
  });
});
