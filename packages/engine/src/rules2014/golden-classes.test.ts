// Golden character verification suite for all 14 fixtures/characters/*.strict.json
// against fixtures/characters/*.expected.json on packages/engine rules: "2014" (ORC-240).

import { readdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type { OptionValue, StrictOption, StrictSelection } from "../core/entity.ts";
import { evaluate } from "../facade.ts";
import { ABILITIES_2014, type Built2014, type Entity2014, type EntityValues2014 } from "./built.ts";

const HERE = dirname(fileURLToPath(import.meta.url));
const CHAR_DIR = resolve(HERE, "../../../../fixtures/characters");
const OPTS = { rules: "2014" } as const;
const ABILITY_SET = new Set<string>(ABILITIES_2014);
const EQUIP_KEYS = new Set(["armor", "weapons", "equipment", "treasure", "magic-armor", "magic-weapons", "other-magic-items"]);

// Minimal self-contained Transit-JSON (.strict.json) -> Entity2014 converter
// matching ORC-239's diff-transit.ts without calling @pubdoor/dmv.

function stripKw(raw: string): string {
  const s = raw.startsWith("~:") ? raw.slice(2) : raw;
  const idx = s.lastIndexOf("/");
  return idx >= 0 ? s.slice(idx + 1) : s;
}

function asArray(v: unknown): unknown[] | undefined {
  if (Array.isArray(v)) return v;
  if (v && typeof v === "object" && Array.isArray((v as Record<string, unknown>)["~#set"])) {
    return (v as Record<string, unknown>)["~#set"] as unknown[];
  }
  return undefined;
}

function normObj(raw: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (k !== "~:db/id" && k !== "db/id") out[stripKw(k)] = v;
  }
  return out;
}

function toInt(v: unknown): number | undefined {
  if (typeof v === "number" && Number.isFinite(v)) return Math.trunc(v);
  if (typeof v === "string" && /^-?\d+$/.test(v.trim())) return Number.parseInt(v.trim(), 10);
  return undefined;
}

function decodeMapValue(rec: Record<string, unknown>, selKey: string): OptionValue | undefined {
  if (selKey === "ability-scores") {
    const scores: Record<string, number> = {};
    for (const [k, v] of Object.entries(rec)) {
      const ab = stripKw(k);
      const n = toInt(v);
      if (ABILITY_SET.has(ab) && n !== undefined) scores[ab] = n;
    }
    return scores;
  }
  if (EQUIP_KEYS.has(selKey)) {
    for (const [k, v] of Object.entries(rec)) {
      if (stripKw(k) === "quantity") return Math.max(1, toInt(v) ?? 1);
    }
    return 1;
  }
  return undefined;
}

function decodeOptValue(norm: Record<string, unknown>, selKey: string): OptionValue | undefined {
  const mapVal = norm["map-value"];
  if (mapVal && typeof mapVal === "object" && !Array.isArray(mapVal)) {
    const decoded = decodeMapValue(mapVal as Record<string, unknown>, selKey);
    if (decoded !== undefined) return decoded;
  }
  const intVal = toInt(norm["int-value"]);
  if (intVal !== undefined) return intVal;
  if (typeof norm["string-value"] === "string") {
    const s = norm["string-value"];
    return s.startsWith("~:") ? stripKw(s) : s;
  }
  return undefined;
}

function decodeOption(raw: unknown, selKey: string): StrictOption {
  const norm = normObj(raw as Record<string, unknown>);
  const opt: StrictOption = { key: stripKw(String(norm.key)) };
  const val = decodeOptValue(norm, selKey);
  if (val !== undefined) opt.value = val;
  const nested = asArray(norm.selections)?.map(decodeSelection);
  if (nested?.length) opt.selections = nested;
  return opt;
}

function decodeSelection(raw: unknown): StrictSelection {
  const norm = normObj(raw as Record<string, unknown>);
  const key = stripKw(String(norm.key));
  const opts = asArray(norm.options);
  if (opts) return { key, options: opts.map((o) => decodeOption(o, key)) };
  if (norm.option) return { key, option: decodeOption(norm.option, key) };
  return { key };
}

function decodeSlot(v: unknown): string | null | undefined {
  if (v === null) return null;
  return typeof v === "string" ? stripKw(v) : undefined;
}

function decodeTransitEntity(raw: Record<string, unknown>): Entity2014 {
  const norm = normObj(raw);
  const selections = (asArray(norm.selections) ?? []).map(decodeSelection);
  const rawVals = norm.values && typeof norm.values === "object" ? normObj(norm.values as Record<string, unknown>) : undefined;
  if (!rawVals) return { selections };
  const values: Partial<EntityValues2014> = {};
  if (typeof rawVals["character-name"] === "string") values.name = rawVals["character-name"];
  const armor = decodeSlot(rawVals["worn-armor"]);
  if (armor !== undefined) values.wornArmor = armor;
  const shield = decodeSlot(rawVals["wielded-shield"]);
  if (shield !== undefined) values.wieldedShield = shield;
  const main = decodeSlot(rawVals["main-hand-weapon"]);
  if (main !== undefined) values.mainHandWeapon = main;
  const off = decodeSlot(rawVals["off-hand-weapon"]);
  if (off !== undefined) values.offHandWeapon = off;
  const attuned = asArray(rawVals["attuned-magic-items"]);
  if (attuned) values.attunedItems = attuned.filter((x): x is string => typeof x === "string").map(stripKw);
  return Object.keys(values).length > 0 ? { selections, values } : { selections };
}

interface ExpectedGolden {
  race: string;
  subrace: string | null;
  background: string;
  feats: string[] | null;
  abilities: Record<string, number>;
  "class-level": Record<string, number>;
  "total-levels": number;
  "proficiency-bonus": number;
  "max-hit-points": number;
  "number-of-attacks": number;
  "saving-throws": string[];
  "ability-bonuses": Record<string, number>;
  "base-land-speed": number;
  "speed-with-armor"?: { armor: string | null; speed: number }[] | null;
  darkvision: number | null;
  resistances?: ({ qualifier: string | null; value: string } | string)[] | null;
  "skill-profs": string[] | Record<string, unknown>;
  languages: string[];
  levels: Record<string, { "hit-die": number; "class-level": number; "subclass-name"?: string }>;
  "spell-slots"?: Record<string, number>;
  "spell-modifiers"?: Record<string, { ability: string; "spell-save-dc": number; "spell-attack-modifier": number }>;
  "weapon-modifiers"?: Record<string, { "best-attack": number; "best-damage": number; "has-prof?": boolean }>;
}

function loadGolden(name: string): { entity: Entity2014; expected: ExpectedGolden } {
  const raw = JSON.parse(readFileSync(resolve(CHAR_DIR, `${name}.strict.json`), "utf8")) as Record<string, unknown>;
  const expected = JSON.parse(readFileSync(resolve(CHAR_DIR, `${name}.expected.json`), "utf8")) as ExpectedGolden;
  return { entity: decodeTransitEntity(raw), expected };
}

function expectedHitDice(exp: ExpectedGolden): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const info of Object.values(exp.levels ?? {})) {
    counts[`d${info["hit-die"]}`] = (counts[`d${info["hit-die"]}`] ?? 0) + info["class-level"];
  }
  return counts;
}

function expectedSpellSlots(exp: ExpectedGolden): number[] {
  const slots = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  for (const [lvl, count] of Object.entries(exp["spell-slots"] ?? {})) {
    const idx = Number.parseInt(lvl, 10) - 1;
    if (idx >= 0 && idx < 9) slots[idx] = count;
  }
  return slots;
}

function expectedSkills(exp: ExpectedGolden): string[] {
  const raw = exp["skill-profs"];
  const list = Array.isArray(raw) ? raw : Object.keys(raw ?? {});
  return list.map(stripKw).sort();
}

function expectedResistances(exp: ExpectedGolden): string[] {
  return (exp.resistances ?? []).map((entry) => (typeof entry === "string" ? stripKw(entry) : entry.value)).sort();
}

function expectedKeyFromLabel(label: string | null): string | null {
  return label
    ? label
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
    : null;
}

interface SrdGoldenCase {
  name: string;
  subclasses: Record<string, string>;
  /** Homebrew magic items in `fighter-5-custom-magic-items` add +2 WIS, +10 speed, and fire resistance outside SRD 5.1. */
  hasCustomMagicItems?: boolean;
  /** `wizard-11` has base INT 17 + Tiefling +1 + 3 ASI = 21 in DMV, capped to 20 per 5e ASI cap (same +5 modifier). */
  cappedAbilities?: readonly (keyof Built2014["abilities"])[];
  expectedFeatures: string[];
  expectedResources?: { name: string; max: number | "unlimited"; recharge: string }[];
  expectedFeatureUses?: { name: string; amount: number; recharge: string }[];
}

const SRD_GOLDEN_CASES: readonly SrdGoldenCase[] = [
  {
    name: "barbarian-5",
    subclasses: { barbarian: "path-of-the-berserker" },
    expectedFeatures: ["Rage", "Unarmored Defense", "Reckless Attack", "Danger Sense", "Frenzy", "Extra Attack", "Fast Movement", "Shelter of the Faithful"],
    expectedResources: [{ name: "Rage", max: 3, recharge: "long-rest" }],
  },
  {
    name: "fighter-1",
    subclasses: {},
    expectedFeatures: ["Second Wind", "Defense", "Shelter of the Faithful"],
    expectedFeatureUses: [{ name: "Second Wind", amount: 1, recharge: "short-rest" }],
  },
  {
    name: "fighter-5",
    subclasses: { fighter: "champion" },
    expectedFeatures: [
      "Second Wind",
      "Action Surge",
      "Dueling",
      "Improved Critical",
      "Extra Attack",
      "Dwarven Resilience",
      "Dwarven Toughness",
      "Shelter of the Faithful",
    ],
    expectedFeatureUses: [
      { name: "Second Wind", amount: 1, recharge: "short-rest" },
      { name: "Action Surge", amount: 1, recharge: "short-rest" },
    ],
  },
  {
    name: "fighter-5-custom-magic-items",
    subclasses: { fighter: "champion" },
    hasCustomMagicItems: true,
    expectedFeatures: [
      "Second Wind",
      "Action Surge",
      "Dueling",
      "Improved Critical",
      "Extra Attack",
      "Dwarven Resilience",
      "Dwarven Toughness",
      "Shelter of the Faithful",
    ],
    expectedFeatureUses: [
      { name: "Second Wind", amount: 1, recharge: "short-rest" },
      { name: "Action Surge", amount: 1, recharge: "short-rest" },
    ],
  },
  {
    name: "fighter-11",
    subclasses: { fighter: "champion" },
    expectedFeatures: [
      "Second Wind",
      "Action Surge",
      "Great Weapon Fighting",
      "Improved Critical",
      "Remarkable Athlete",
      "Indomitable",
      "Extra Attack",
      "Relentless Endurance",
      "Savage Attacks",
      "Shelter of the Faithful",
    ],
    expectedFeatureUses: [
      { name: "Second Wind", amount: 1, recharge: "short-rest" },
      { name: "Action Surge", amount: 1, recharge: "short-rest" },
      { name: "Indomitable", amount: 1, recharge: "long-rest" },
    ],
  },
  {
    name: "fighter-20",
    subclasses: { fighter: "champion" },
    expectedFeatures: [
      "Second Wind",
      "Action Surge",
      "Protection",
      "Improved Critical",
      "Remarkable Athlete",
      "Superior Critical",
      "Survivor",
      "Indomitable",
      "Extra Attack",
      "Grappler",
      "Grappler: Pin",
      "Shelter of the Faithful",
    ],
    expectedFeatureUses: [
      { name: "Second Wind", amount: 1, recharge: "short-rest" },
      { name: "Action Surge", amount: 2, recharge: "short-rest" },
      { name: "Indomitable", amount: 3, recharge: "long-rest" },
    ],
  },
  {
    name: "fighter-3-wizard-2",
    subclasses: { fighter: "champion", wizard: "school-of-evocation" },
    expectedFeatures: [
      "Second Wind",
      "Action Surge",
      "Defense",
      "Improved Critical",
      "Arcane Recovery",
      "Evocation Savant",
      "Sculpt Spells",
      "Fey Ancestry",
      "Shelter of the Faithful",
    ],
    expectedFeatureUses: [
      { name: "Second Wind", amount: 1, recharge: "short-rest" },
      { name: "Action Surge", amount: 1, recharge: "short-rest" },
      { name: "Arcane Recovery", amount: 1, recharge: "long-rest" },
    ],
  },
  {
    name: "wizard-1",
    subclasses: {},
    expectedFeatures: ["Arcane Recovery", "Keen Senses", "Fey Ancestry", "Trance", "Shelter of the Faithful"],
    expectedFeatureUses: [{ name: "Arcane Recovery", amount: 1, recharge: "long-rest" }],
  },
  {
    name: "wizard-5",
    subclasses: { wizard: "school-of-evocation" },
    expectedFeatures: ["Arcane Recovery", "Evocation Savant", "Sculpt Spells", "Gnome Cunning", "Artificer's Lore", "Tinker", "Shelter of the Faithful"],
    expectedFeatureUses: [{ name: "Arcane Recovery", amount: 1, recharge: "long-rest" }],
  },
  {
    name: "wizard-11",
    subclasses: { wizard: "school-of-evocation" },
    cappedAbilities: ["int"],
    expectedFeatures: [
      "Arcane Recovery",
      "Evocation Savant",
      "Sculpt Spells",
      "Potent Cantrip",
      "Empowered Evocation",
      "Hellish Resistance",
      "Infernal Legacy",
      "Shelter of the Faithful",
    ],
    expectedFeatureUses: [{ name: "Arcane Recovery", amount: 1, recharge: "long-rest" }],
  },
  {
    name: "wizard-20",
    subclasses: { wizard: "school-of-evocation" },
    expectedFeatures: [
      "Arcane Recovery",
      "Evocation Savant",
      "Sculpt Spells",
      "Potent Cantrip",
      "Empowered Evocation",
      "Overchannel",
      "Spell Mastery",
      "Signature Spells",
      "Shelter of the Faithful",
    ],
    expectedFeatureUses: [{ name: "Arcane Recovery", amount: 1, recharge: "long-rest" }],
  },
];

function verifyWizardSpellModifiers(built: Built2014, expected: ExpectedGolden): void {
  const dmvWiz = expected["spell-modifiers"]?.Wizard;
  if (!dmvWiz) return;
  const engWiz = built.spellcasting.find((s) => s.classKey === "wizard");
  expect(engWiz).toBeDefined();
  expect(engWiz?.ability).toBe("int");
  expect(engWiz?.saveDc).toBe(dmvWiz["spell-save-dc"]);
  expect(engWiz?.attackBonus).toBe(dmvWiz["spell-attack-modifier"]);
}

function verifyOriginAndDefenses(built: Built2014, expected: ExpectedGolden, spec: SrdGoldenCase): void {
  expect(built.race).toBe(expectedKeyFromLabel(expected.race));
  expect(built.subrace).toBe(expectedKeyFromLabel(expected.subrace));
  expect(built.background).toBe(expectedKeyFromLabel(expected.background));
  expect(built.darkvision).toBe(expected.darkvision ?? 0);
  expect([...built.skillProficiencies].sort()).toEqual(expectedSkills(expected));
  expect([...built.languages].sort()).toEqual([...expected.languages].map(stripKw).sort());

  const capped = new Set<string>(spec.cappedAbilities ?? []);
  for (const ability of ABILITIES_2014) {
    if (spec.hasCustomMagicItems && ability === "wis") continue;
    const dmvScore = expected.abilities[`orcpub.dnd.e5.character/${ability}`];
    const dmvMod = expected["ability-bonuses"][`orcpub.dnd.e5.character/${ability}`];
    expect(built.abilities[ability]).toBe(capped.has(ability) ? Math.min(20, dmvScore) : dmvScore);
    expect(built.abilityModifiers[ability]).toBe(dmvMod);
  }

  if (spec.hasCustomMagicItems) {
    expect(built.speed).toBe(25);
    expect(built.resistances).toContain("poison");
    return;
  }
  const dmvUnarmored = expected["speed-with-armor"]?.find((s) => s.armor === null)?.speed;
  expect(built.speed).toBe(dmvUnarmored ?? expected["base-land-speed"]);
  expect([...built.resistances].sort()).toEqual(expectedResistances(expected));
}

describe("14 golden characters against fixtures/characters/*.expected.json", () => {
  it("evaluates all 14 golden strict entities cleanly without throwing", () => {
    const strictFiles = readdirSync(CHAR_DIR)
      .filter((f) => f.endsWith(".strict.json"))
      .sort();
    expect(strictFiles).toHaveLength(14);

    for (const file of strictFiles) {
      const name = file.replace(".strict.json", "");
      const { entity } = loadGolden(name);
      const result = evaluate(entity, OPTS);
      expect(result.built).toBeDefined();
      const asiProblems = result.problems.filter((p) => p.path.includes("asi") || p.path.includes("asi-or-feat"));
      expect(asiProblems, `${name} had ASI problems`).toEqual([]);
    }
  });

  for (const spec of SRD_GOLDEN_CASES) {
    it(`matches race, subrace, background, abilities, defenses, classes, HP, saves, attacks, spellcasting, features, and resources on ${spec.name}`, () => {
      const { entity, expected } = loadGolden(spec.name);
      const { built, problems } = evaluate(entity, OPTS);

      // Zero class, race, background, or feat problems on SRD options
      const srdProblems = problems.filter((p) => ["class", "race", "background", "feats"].includes(p.path[0]));
      expect(srdProblems).toEqual([]);

      // Race, subrace, background, abilities, speed, darkvision, resistances, skills, languages
      verifyOriginAndDefenses(built, expected, spec);

      // Class levels, subclasses, proficiency bonus, hit dice, and native max HP (including Hill Dwarf +1/level)
      expect(built.classLevels).toEqual(expected["class-level"]);
      expect(built.totalLevel).toBe(expected["total-levels"]);
      expect(built.proficiencyBonus).toBe(expected["proficiency-bonus"]);
      expect(built.subclasses).toEqual(spec.subclasses);
      expect(built.hitPointDice).toEqual(expectedHitDice(expected));
      expect(built.maxHitPoints).toBe(expected["max-hit-points"]);

      // Saving throw proficiencies & attacks per action
      expect([...built.savingThrowProficiencies].sort()).toEqual(expected["saving-throws"].map(stripKw).sort());
      expect(built.attacksPerAction).toBe(expected["number-of-attacks"]);

      // Spell slots & native Wizard spell modifiers (save DC / attack bonus)
      expect(built.spellSlots).toEqual(expectedSpellSlots(expected));
      verifyWizardSpellModifiers(built, expected);

      // Class, subclass, race, background, and feat features
      const featureNames = new Set(built.features.map((f) => f.name));
      for (const expectedName of spec.expectedFeatures) {
        expect(featureNames.has(expectedName), `${spec.name} missing feature "${expectedName}"`).toBe(true);
      }

      // Class resources & scaled feature uses
      for (const expectedRes of spec.expectedResources ?? []) {
        const res = built.resources.find((r) => r.name === expectedRes.name);
        expect(res, `${spec.name} missing resource "${expectedRes.name}"`).toMatchObject(expectedRes);
      }
      for (const expectedUse of spec.expectedFeatureUses ?? []) {
        const feat = built.features.find((f) => f.name === expectedUse.name);
        expect(feat?.uses, `${spec.name} feature "${expectedUse.name}" uses`).toEqual({
          amount: expectedUse.amount,
          recharge: expectedUse.recharge,
        });
      }
    });
  }

  it("matches racial innate spells (Tiefling Infernal Legacy on wizard-11, High Elf cantrip on wizard-1) and Dueling/weapon attacks", () => {
    const wiz11 = loadGolden("wizard-11");
    const w11Built = evaluate(wiz11.entity, OPTS).built;
    const dmvTief = wiz11.expected["spell-modifiers"]?.Tiefling;
    expect(w11Built.innateSpells.map((s) => s.spell)).toEqual(["thaumaturgy", "hellish-rebuke", "darkness"]);
    for (const innate of w11Built.innateSpells) {
      expect(innate.saveDc).toBe(dmvTief?.["spell-save-dc"]);
      expect(innate.attackBonus).toBe(dmvTief?.["spell-attack-modifier"]);
    }

    const wiz1Built = evaluate(loadGolden("wizard-1").entity, OPTS).built;
    expect(wiz1Built.innateSpells).toHaveLength(1);
    expect(wiz1Built.innateSpells[0].ability).toBe("int");

    const f5 = loadGolden("fighter-5");
    const f5Built = evaluate(f5.entity, OPTS).built;
    expect(f5Built.weaponAttacks.find((w) => w.key === "longsword")?.damageModifier).toBe(f5.expected["weapon-modifiers"]?.longsword["best-damage"]);
    expect(f5Built.weaponAttacks.find((w) => w.key === "handaxe")?.damageModifier).toBe(f5.expected["weapon-modifiers"]?.handaxe["best-damage"]);

    const b5 = evaluate(loadGolden("barbarian-5").entity, OPTS).built;
    const keys = b5.weaponAttacks.map((w) => w.key);
    expect(keys.length).toBe(new Set(keys).size);
  });

  it("evaluates warlock-10-drow, ironwrought-artificer-3, and scaled-uses-fighter-6-barbarian-1 cleanly with SRD origins and classes intact", () => {
    // warlock-10-drow: SRD Elf race + Warlock 10 + Pact of the Tome alongside non-SRD Drow/Spy/Keen Mind/Archfey
    const warlock = loadGolden("warlock-10-drow");
    const wBuilt = evaluate(warlock.entity, OPTS).built;
    expect(wBuilt.race).toBe("elf");
    expect(wBuilt.darkvision).toBe(60);
    expect(wBuilt.skillProficiencies).toContain("perception");
    expect(wBuilt.languages).toEqual(expect.arrayContaining(["common", "elvish"]));
    expect(wBuilt.pactBoon).toBe("pact-of-the-tome");
    expect(wBuilt.classLevels).toEqual({ warlock: 10 });
    expect(wBuilt.hitPointDice).toEqual({ d8: 10 });
    expect(wBuilt.maxHitPoints).toBe(warlock.expected["max-hit-points"]);
    expect(wBuilt.pactSlots).toEqual({ count: 2, level: 5 });
    expect(wBuilt.spellSlots).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0]);
    expect(wBuilt.features.some((f) => f.name === "Pact Magic")).toBe(true);

    // ironwrought-artificer-3: homebrew race/class evaluates cleanly while SRD Acolyte background applies
    const arti = evaluate(loadGolden("ironwrought-artificer-3").entity, OPTS);
    expect(arti.built.totalLevel).toBe(0);
    expect(arti.built.background).toBe("acolyte");
    expect(arti.built.skillProficiencies).toEqual(expect.arrayContaining(["insight", "religion"]));
    expect(arti.built.features.some((f) => f.name === "Shelter of the Faithful")).toBe(true);
    expect(arti.problems.some((p) => p.kind === "unknown-choice" && p.path.includes("artificer"))).toBe(true);

    // scaled-uses-fighter-6-barbarian-1: SRD Acolyte + Fighter 6 + Barbarian 1 features, abilities, skills, HP 61, AC 19, Rage 2
    const scaled = loadGolden("scaled-uses-fighter-6-barbarian-1");
    const sBuilt = evaluate(scaled.entity, OPTS).built;
    expect(sBuilt.background).toBe("acolyte");
    expect([...sBuilt.skillProficiencies].sort()).toEqual(expectedSkills(scaled.expected));
    expect([...sBuilt.languages].sort()).toEqual([...scaled.expected.languages].map(stripKw).sort());
    expect(sBuilt.classLevels).toEqual({ fighter: 6, barbarian: 1 });
    expect(sBuilt.hitPointDice).toEqual({ d10: 6, d12: 1 });
    expect(sBuilt.maxHitPoints).toBe(scaled.expected["max-hit-points"]);
    expect(sBuilt.attacksPerAction).toBe(2);
    expect(sBuilt.armorClass).toBe(19);
    expect(sBuilt.features.map((f) => f.name)).toEqual(expect.arrayContaining(["Second Wind", "Action Surge", "Rage", "Shelter of the Faithful"]));
    expect(sBuilt.resources.find((r) => r.name === "Rage")).toMatchObject({ max: 2, recharge: "long-rest" });
  });
});
