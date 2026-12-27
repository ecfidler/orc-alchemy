// Contract C3 key-preservation and SRD 5.1 race, subrace, background, and feat
// tests (ORC-541, ORC-495).

import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import type { Option, Selection } from "../core/template.ts";
import { addClass, emptyCharacter, evaluate, getRecord, listRecords, select, setClassLevel } from "../facade.ts";
import { CURRENT_VERSION, FORMAT } from "../format/schema.ts";
import { type Pack2014, RECORD_TYPES_2014 } from "../format/srd51-schema.ts";
import type { AbilityScores2014, Built2014, Entity2014 } from "./built.ts";
import { CUSTOM_ORIGIN_TAG_2014 } from "./custom-origin.ts";
import { templateFor2014 } from "./options.ts";
import { breathWeaponOf2014 } from "./origin-choices.ts";
import { setAbilityScores } from "./template.ts";

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(HERE, "../../../..");
const OPTS = { rules: "2014" } as const;

const SRD_RACES = ["dragonborn", "dwarf", "elf", "gnome", "half-elf", "half-orc", "halfling", "human", "tiefling"] as const;

interface BaselineOption {
  key: string;
  selections?: BaselineSelection[];
}
interface BaselineSelection {
  key: string;
  ref?: string[];
  options?: BaselineOption[];
}

function normalizeKey(key: string): string {
  const slash = key.lastIndexOf("/");
  return slash >= 0 ? key.slice(slash + 1) : key;
}

const UNORDERED_BASELINE_POOLS = new Set(["languages", "asi"]);

// Intentional divergence from DMV baseline (docs/design/2014-engine.md § Merged
// self-describing selections): Variant Human keeps its racial feat at its own
// tree path for separate feat-source attribution instead of ref: ["feats"].
const ALLOWED_REF_DIVERGENCES = new Set(["/race/human/variant/variant-human/feats"]);

function compareOptionTrees(dSel: BaselineSelection, eSel: Selection<Built2014>, path: string, diffs: string[], seenRefDivergences: Set<string>): void {
  const dOpts = (dSel.options ?? []).filter((o) => o.key !== "custom");
  const eOpts = eSel.options;
  const dKeys = dOpts.map((o) => normalizeKey(o.key));
  const eKeys = eOpts.map((o) => o.key);
  if (UNORDERED_BASELINE_POOLS.has(dSel.key)) {
    const dSorted = [...dKeys].sort();
    const eSorted = [...eKeys].sort();
    if (dSorted.length !== eSorted.length || dSorted.some((k, i) => k !== eSorted[i])) {
      diffs.push(`option set mismatch at ${path}: dmv=[${dSorted.join(",")}] eng=[${eSorted.join(",")}]`);
    }
  } else if (dKeys.length !== eKeys.length || dKeys.some((k, i) => k !== eKeys[i])) {
    diffs.push(`option order mismatch at ${path}: dmv=[${dKeys.join(",")}] eng=[${eKeys.join(",")}]`);
  }
  const eMap = new Map<string, Option<Built2014>>(eOpts.map((o) => [o.key, o]));
  for (const dOpt of dOpts) {
    const k = normalizeKey(dOpt.key);
    const eOpt = eMap.get(k);
    if (eOpt && ((dOpt.selections?.length ?? 0) > 0 || eOpt.selections.length > 0)) {
      compareSelectionTrees(dOpt.selections ?? [], eOpt.selections, `${path}/${k}`, diffs, seenRefDivergences);
    }
  }
}

// The Custom Origin slots (ORC-139) are not in the DMV template, so the comparison leaves them out.
function compareSelectionTrees(
  dmvSels: readonly BaselineSelection[],
  allEngSels: readonly Selection<Built2014>[],
  path: string,
  diffs: string[],
  seenRefDivergences: Set<string>,
): void {
  const dKeys = dmvSels.map((s) => s.key);
  const engSels = allEngSels.filter((s) => !s.tags.includes(CUSTOM_ORIGIN_TAG_2014));
  const eKeys = engSels.map((s) => s.key);
  if (dKeys.length !== eKeys.length || dKeys.some((k, i) => k !== eKeys[i])) {
    diffs.push(`selection order mismatch at ${path || "/"}: dmv=[${dKeys.join(",")}] eng=[${eKeys.join(",")}]`);
    return;
  }
  for (let i = 0; i < dmvSels.length; i += 1) {
    const dSel = dmvSels[i];
    const eSel = engSels[i];
    const fullPath = `${path}/${dSel.key}`;
    const treeSegments = fullPath.slice(1).split("/");
    // Compare effective storage path (`ref ?? treePath`) so self-refs match their own tree path.
    const dRef = (dSel.ref ?? treeSegments).join("/");
    const eRef = (eSel.ref ?? treeSegments).join("/");
    if (dRef !== eRef) {
      if (ALLOWED_REF_DIVERGENCES.has(fullPath)) seenRefDivergences.add(fullPath);
      else diffs.push(`ref mismatch at ${fullPath}: dmv=[${dRef}] eng=[${eRef}]`);
    }
    compareOptionTrees(dSel, eSel, fullPath, diffs, seenRefDivergences);
  }
}

function makeTestPack(id: string, overrides: Partial<Pack2014> = {}): Pack2014 {
  const emptyLists = Object.fromEntries(RECORD_TYPES_2014.map((type) => [type, []]));
  return {
    format: FORMAT,
    version: CURRENT_VERSION,
    rules: "2014",
    pack: { id, name: `Test Pack ${id}`, version: "1.0.0" },
    ...emptyLists,
    exhaustionLevels: [],
    deathSaveRules: [],
    ...overrides,
  } as Pack2014;
}

function makeHero(scores: Partial<AbilityScores2014> = {}): Entity2014 {
  const base: AbilityScores2014 = { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10, ...scores };
  return setAbilityScores(emptyCharacter("2014"), base, "manual-entry");
}

function withClassAt(entity: Entity2014, classKey: string, level: number): Entity2014 {
  let next = addClass(entity, classKey, OPTS);
  if (level > 1) next = setClassLevel(next, classKey, level, OPTS);
  return next;
}

describe("Contract C3 key and order preservation for races, subraces, backgrounds, feats, invocations, and boons", () => {
  it("matches every SRD 5.1 race, subrace, background, feat, invocation, boon, and nested choice against _srd-baseline.template.json.gz", () => {
    const gz = readFileSync(resolve(REPO_ROOT, "fixtures/orcbrew/_srd-baseline.template.json.gz"));
    const baseline = JSON.parse(gunzipSync(gz).toString("utf8")) as { shape: BaselineSelection[] };
    const tpl = templateFor2014(OPTS);

    const diffs: string[] = [];
    const seenRefDivergences = new Set<string>();
    for (const rootKey of ["race", "background", "feats"] as const) {
      const dSel = baseline.shape.find((s) => s.key === rootKey);
      const eSel = tpl.selections.find((s) => s.key === rootKey);
      expect(dSel, `baseline missing ${rootKey}`).toBeDefined();
      expect(eSel, `engine missing ${rootKey}`).toBeDefined();
      compareSelectionTrees([dSel!], [eSel!], "", diffs, seenRefDivergences);
    }

    // Warlock eldritch-invocations (32) and pact-boon (3) option keys, order, and nested selections
    const dWar = baseline.shape.find((s) => s.key === "class")?.options?.find((o) => o.key === "warlock");
    const eWar = tpl.selections.find((s) => s.key === "class")?.options.find((o) => o.key === "warlock");
    const dL2 = dWar?.selections?.find((s) => s.key === "levels")?.options?.find((o) => o.key === "level-2");
    const eL2 = eWar?.selections.find((s) => s.key === "levels")?.options.find((o) => o.key === "level-2");
    const dL3 = dWar?.selections?.find((s) => s.key === "levels")?.options?.find((o) => o.key === "level-3");
    const eL3 = eWar?.selections.find((s) => s.key === "levels")?.options.find((o) => o.key === "level-3");
    compareSelectionTrees(
      [dL2!.selections!.find((s) => s.key === "eldritch-invocations")!],
      [eL2!.selections.find((s) => s.key === "eldritch-invocations")!],
      "/class/warlock/levels/level-2",
      diffs,
      seenRefDivergences,
    );
    compareSelectionTrees(
      [dL3!.selections!.find((s) => s.key === "pact-boon")!],
      [eL3!.selections.find((s) => s.key === "pact-boon")!],
      "/class/warlock/levels/level-3",
      diffs,
      seenRefDivergences,
    );

    expect(diffs).toEqual([]);
    expect([...seenRefDivergences]).toEqual([...ALLOWED_REF_DIVERGENCES]);
    expect(listRecords("races", OPTS).map((r) => r.key)).toEqual([...SRD_RACES]);
    expect(listRecords("subraces", OPTS)).toHaveLength(13);
    expect(listRecords("backgrounds", OPTS).map((r) => r.key)).toEqual(["acolyte"]);
    expect(listRecords("feats", OPTS).map((r) => r.key)).toEqual(["grappler"]);
    expect(listRecords("invocations", OPTS)).toHaveLength(32);
    expect(listRecords("boons", OPTS).map((r) => r.key)).toEqual(["pact-of-the-chain", "pact-of-the-blade", "pact-of-the-tome"]);
  });

  it("resolves a legacy 2014 character with bare spell key acid-arrow and martial-archetype with zero unknown-choice problems", () => {
    const legacy: Entity2014 = {
      selections: [
        { key: "ability-scores", option: { key: "manual-entry", value: { str: 14, dex: 12, con: 14, int: 16, wis: 10, cha: 10 } } },
        {
          key: "class",
          options: [
            {
              key: "fighter",
              selections: [
                {
                  key: "levels",
                  options: [
                    { key: "level-1" },
                    { key: "level-2" },
                    { key: "level-3", selections: [{ key: "martial-archetype", option: { key: "champion" } }] },
                  ],
                },
              ],
            },
            {
              key: "wizard",
              selections: [
                { key: "levels", options: [{ key: "level-1" }, { key: "level-2" }, { key: "level-3" }] },
                { key: "wizard-spells-known", options: [{ key: "acid-arrow" }] },
              ],
            },
          ],
        },
      ],
    };
    const ev = evaluate(legacy, OPTS);
    expect(ev.problems.filter((p) => p.kind === "unknown-choice")).toEqual([]);
    expect(ev.built.subclasses.fighter).toBe("champion");
    expect(ev.built.spellcasting.find((s) => s.classKey === "wizard")?.spells).toContain("acid-arrow");
  });
});

describe("SRD 5.1 races and subraces (2014-engine.md spec scenarios & ORC-495)", () => {
  it("computes Dragonborn Breath Weapon damage tiers, save DC, recharge, geometry, and resistance (ORC-495)", () => {
    // Spec scenario: level 11 Red Dragonborn with CON 14 -> 4d6 fire, DC 14, short-rest, 15 ft cone DEX
    let red11 = withClassAt(makeHero({ str: 14, con: 14, cha: 12 }), "fighter", 11);
    red11 = select(red11, ["race"], "dragonborn", OPTS);
    red11 = select(red11, ["race", "dragonborn", "draconic-ancestry"], "red", OPTS);
    const { built } = evaluate(red11, OPTS);

    expect(built.abilities.str).toBe(16);
    expect(built.abilities.cha).toBe(13);
    expect(built.resistances).toContain("fire");
    expect(built.languages).toEqual(expect.arrayContaining(["common", "draconic"]));
    expect(built.specialAttacks).toContainEqual(
      expect.objectContaining({
        key: "breath-weapon",
        source: "dragonborn",
        kind: "area",
        damage: "4d6",
        damageType: "fire",
        save: "dex",
        saveDc: 14, // 8 + 2 CON + 4 PB
        halfOnSave: true,
        area: { shape: "cone", size: 15 },
      }),
    );
    expect(built.features.find((f) => f.id === "race/dragonborn/breath-weapon")).toMatchObject({
      id: "race/dragonborn/breath-weapon",
      name: "Breath Weapon",
      section: "action",
      uses: { amount: 1, recharge: "short-rest" },
    });

    // All 4 damage tiers: L1 2d6, L6 3d6, L11 4d6, L16 5d6
    for (const [level, damage, expectedDc] of [
      [1, "2d6", 12],
      [6, "3d6", 13],
      [11, "4d6", 14],
      [16, "5d6", 15],
    ] as const) {
      let c = withClassAt(makeHero({ con: 14 }), "fighter", level);
      c = select(select(c, ["race"], "dragonborn", OPTS), ["race", "dragonborn", "draconic-ancestry"], "red", OPTS);
      const bw = evaluate(c, OPTS).built.specialAttacks.find((a) => a.key === "breath-weapon");
      expect(bw).toMatchObject({ damage, saveDc: expectedDc });
    }

    // Line ancestry (Blue: 5x30 ft line lightning DEX save) & CON-save ancestry (Green: poison cone)
    let blue = select(withClassAt(makeHero({ con: 16 }), "fighter", 1), ["race"], "dragonborn", OPTS);
    blue = select(blue, ["race", "dragonborn", "draconic-ancestry"], "blue", OPTS);
    const blueBuilt = evaluate(blue, OPTS).built;
    expect(blueBuilt.resistances).toContain("lightning");
    expect(blueBuilt.specialAttacks.find((a) => a.key === "breath-weapon")).toMatchObject({
      damage: "2d6",
      damageType: "lightning",
      save: "dex",
      saveDc: 13,
      area: { shape: "line", size: 30, width: 5 },
    });

    let green = select(withClassAt(makeHero({ con: 14 }), "fighter", 1), ["race"], "dragonborn", OPTS);
    green = select(green, ["race", "dragonborn", "draconic-ancestry"], "green", OPTS);
    const greenBuilt = evaluate(green, OPTS).built;
    expect(greenBuilt.resistances).toContain("poison");
    expect(greenBuilt.specialAttacks.find((a) => a.key === "breath-weapon")).toMatchObject({
      damageType: "poison",
      save: "con",
      area: { shape: "cone", size: 15 },
    });

    // ORC-495: characterCustom overriding "dragonborn" produces the exact same feature id and short-rest uses as SRD
    const srdDragonborn = getRecord("races", "dragonborn", OPTS)!;
    const customPack = makeTestPack("custom-dragonborn", {
      races: [
        { ...srdDragonborn, name: "Custom Dragonborn" },
        {
          key: "radiant-kin",
          name: "Radiant Kin",
          size: "medium",
          speed: 30,
          breathWeapon: { damageType: "radiant", save: "dex", dcAbility: "cha", area: { shape: "cone", size: 15 } },
        },
      ],
    });
    const customEval = evaluate(red11, { ...OPTS, characterCustom: customPack }).built;
    expect(customEval.features.find((f) => f.id === "race/dragonborn/breath-weapon")).toMatchObject({
      id: "race/dragonborn/breath-weapon",
      name: "Breath Weapon",
      section: "action",
      uses: { amount: 1, recharge: "short-rest" },
    });
    // Non-CON dcAbility interpolates into fallback Breath Weapon text
    const radiant = select(withClassAt(makeHero({ cha: 16 }), "fighter", 1), ["race"], "radiant-kin", { ...OPTS, characterCustom: customPack });
    const radiantBreath = evaluate(radiant, { ...OPTS, characterCustom: customPack }).built.specialAttacks.find((a) => a.key === "breath-weapon");
    expect(radiantBreath?.saveDc).toBe(13);
    expect(radiantBreath?.text).toContain("DC 8 + CHA modifier + proficiency bonus");
  });

  it("applies Standard Human (+1 to all six abilities) and Variant Human (+1/+1, skill, feat, separate attribution, cascade)", () => {
    // Spec scenario: Standard Human with base [10, 10, 10, 10, 10, 10] -> every final score is 11
    let std = select(makeHero(), ["race"], "human", OPTS);
    std = select(std, ["race", "human", "subrace"], "tethyrian", OPTS);
    std = select(std, ["race", "human", "variant"], "standard-human", OPTS);
    std = select(std, ["languages"], "elvish", OPTS);
    const stdBuilt = evaluate(std, OPTS).built;
    expect(stdBuilt.race).toBe("human");
    expect(stdBuilt.subrace).toBe("tethyrian");
    expect(stdBuilt.abilities).toEqual({ str: 11, dex: 11, con: 11, int: 11, wis: 11, cha: 11 });
    expect(stdBuilt.languages).toEqual(expect.arrayContaining(["common", "elvish"]));

    // Variant Human: +1 STR, +1 CON, Athletics, Grappler feat at its own path (max === 1), ethnic subrace
    const varFeatPath = ["race", "human", "variant", "variant-human", "feats"] as const;
    let variant = select(makeHero({ str: 14, con: 14 }), ["race"], "human", OPTS);
    variant = select(variant, ["race", "human", "subrace"], "illuskan", OPTS);
    variant = select(variant, ["race", "human", "variant"], "variant-human", OPTS);
    const varFeatSel = evaluate(variant, OPTS).selections.find((s) => s.path.join("/") === varFeatPath.join("/"));
    expect(varFeatSel).toMatchObject({ key: "feats", min: 1, max: 1 });
    variant = select(variant, ["race", "human", "variant", "variant-human", "asi"], "str", OPTS);
    variant = select(variant, ["race", "human", "variant", "variant-human", "asi"], "con", OPTS);
    variant = select(variant, ["race", "human", "variant", "variant-human", "skill-proficiency"], "athletics", OPTS);
    variant = select(variant, [...varFeatPath], "grappler", OPTS);
    variant = select(variant, ["languages"], "dwarvish", OPTS);
    const varEval = evaluate(variant, OPTS);
    expect(varEval.problems).toEqual([]);
    expect(varEval.built.subrace).toBe("illuskan");
    expect(varEval.built.abilities).toEqual({ str: 15, dex: 10, con: 15, int: 10, wis: 10, cha: 10 });
    expect(varEval.built.skillProficiencies).toContain("athletics");
    expect(varEval.built.features.some((f) => f.name === "Grappler")).toBe(true);
    expect(varEval.built.features.some((f) => f.name === "Grappler: Pin" && f.section === "action")).toBe(true);

    // Switching from variant-human to standard-human cascades and drops the racial feat
    const switched = select(variant, ["race", "human", "variant"], "standard-human", OPTS);
    const switchedEval = evaluate(switched, OPTS);
    expect(switchedEval.problems).toEqual([]);
    expect(switchedEval.built.features.some((f) => f.name === "Grappler")).toBe(false);
    expect(switchedEval.built.abilities).toEqual({ str: 15, dex: 11, con: 15, int: 11, wis: 11, cha: 11 });

    // Variant Human Fighter 4 keeps distinct feat sources for racial feat vs level-4 ASI feat
    const bonusFeatsPack = makeTestPack("bonus-feats", {
      feats: [
        {
          key: "athlete",
          name: "Athlete",
          abilityIncreases: [{ ability: "dex", amount: 1 }],
          features: [{ key: "athlete", name: "Athlete", section: "trait", text: "You have undergone extensive physical training." }],
        },
      ],
    });
    const packOpts = { ...OPTS, packs: [bonusFeatsPack] };
    const asiFeatPath = ["class", "fighter", "levels", "level-4", "asi-or-feat", "feat", "feats"] as const;
    let vhFighter = withClassAt(variant, "fighter", 4);
    vhFighter = select(vhFighter, ["class", "fighter", "levels", "level-4", "asi-or-feat"], "feat", packOpts);
    vhFighter = select(vhFighter, [...asiFeatPath], "athlete", packOpts);
    const vhEval = evaluate(vhFighter, packOpts);
    const racialFeatSel = vhEval.selections.find((s) => s.path.join("/") === varFeatPath.join("/"));
    const classFeatSel = vhEval.selections.find((s) => s.path.join("/") === asiFeatPath.join("/"));
    expect(racialFeatSel).toMatchObject({ selected: ["grappler"], max: 1, sources: [{ path: [...varFeatPath], name: "Feats", min: 1, max: 1 }] });
    expect(classFeatSel).toMatchObject({
      selected: ["athlete"],
      max: 1,
      sources: [{ path: [...asiFeatPath], name: "Fighter Level 4 Feat", min: 1, max: 1 }],
    });
    expect(vhEval.built.abilities.dex).toBe(11);
    const athleteInc = vhEval.built.abilityIncreases.find((inc) => inc.source === "athlete");
    expect(athleteInc?.grant?.choicePath).toEqual([...asiFeatPath, "athlete"]);
  });

  it("applies Dwarf + Hill Dwarf, Elf + High Elf, Gnome + Rock Gnome, Half-Elf, Half-Orc, Halfling + Lightfoot, and Tiefling mechanics", () => {
    // Dwarf + Hill Dwarf
    let dwarf = withClassAt(makeHero({ con: 12, wis: 13 }), "fighter", 5);
    dwarf = select(dwarf, ["race"], "dwarf", OPTS);
    dwarf = select(dwarf, ["race", "dwarf", "subrace"], "hill-dwarf", OPTS);
    dwarf = select(dwarf, ["race", "dwarf", "tool-proficiency"], "smiths-tools", OPTS);
    const dBuilt = evaluate(dwarf, OPTS).built;
    expect(dBuilt.abilities).toMatchObject({ con: 14, wis: 14 });
    expect(dBuilt.speed).toBe(25);
    expect(dBuilt.darkvision).toBe(60);
    expect(dBuilt.resistances).toContain("poison");
    expect(dBuilt.weaponProficiencies).toEqual(expect.arrayContaining(["battleaxe", "handaxe", "light-hammer", "warhammer"]));
    expect(dBuilt.toolProficiencies).toContain("smiths-tools");
    // Fighter 5 average HP: (10 + 4*6) + 5*(+2 CON) + 5*(+1 Dwarven Toughness) = 34 + 10 + 5 = 49
    expect(dBuilt.maxHitPoints).toBe(49);

    // Elf + High Elf
    let elf = withClassAt(makeHero({ dex: 14, int: 15 }), "fighter", 5);
    elf = select(elf, ["race"], "elf", OPTS);
    elf = select(elf, ["race", "elf", "subrace"], "high-elf", OPTS);
    elf = select(elf, ["race", "elf", "subrace", "high-elf", "high-elf-cantrips-known"], "fire-bolt", OPTS);
    elf = select(elf, ["languages"], "draconic", OPTS);
    const eBuilt = evaluate(elf, OPTS).built;
    expect(eBuilt.abilities).toMatchObject({ dex: 16, int: 16 });
    expect(eBuilt.skillProficiencies).toContain("perception");
    expect(eBuilt.weaponProficiencies).toEqual(expect.arrayContaining(["longsword", "shortsword", "shortbow", "longbow"]));
    expect(eBuilt.languages).toEqual(expect.arrayContaining(["common", "elvish", "draconic"]));
    expect(eBuilt.innateSpells).toContainEqual(expect.objectContaining({ spell: "fire-bolt", ability: "int", atWill: true, attackBonus: 6, saveDc: 14 }));
    expect(eBuilt.cantripAttacks).toContainEqual(expect.objectContaining({ key: "fire-bolt", attackBonus: 6, damage: "2d10", damageType: "fire" }));

    // Gnome + Rock Gnome
    let gnome = select(makeHero({ int: 14, con: 13 }), ["race"], "gnome", OPTS);
    gnome = select(gnome, ["race", "gnome", "subrace"], "rock-gnome", OPTS);
    const gBuilt = evaluate(gnome, OPTS).built;
    expect(gBuilt.size).toBe("small");
    expect(gBuilt.speed).toBe(25);
    expect(gBuilt.darkvision).toBe(60);
    expect(gBuilt.abilities).toMatchObject({ int: 16, con: 14 });
    expect(gBuilt.toolProficiencies).toContain("tinkers-tools");
    expect(gBuilt.features.map((f) => f.name)).toEqual(expect.arrayContaining(["Gnome Cunning", "Artificer's Lore", "Tinker"]));

    // Half-Elf (CHA +2, 2 non-CHA ASIs, 2 skills, 1 language, darkvision 60)
    let halfElf = select(makeHero({ cha: 14, dex: 13, con: 13 }), ["race"], "half-elf", OPTS);
    const halfElfAsiSel = evaluate(halfElf, OPTS).selections.find((s) => s.key === "asi");
    expect(halfElfAsiSel?.options.some((o) => o.key === "cha")).toBe(false);
    halfElf = select(halfElf, ["race", "half-elf", "asi"], "dex", OPTS);
    halfElf = select(halfElf, ["race", "half-elf", "asi"], "con", OPTS);
    halfElf = select(halfElf, ["race", "half-elf", "skill-proficiency"], "stealth", OPTS);
    halfElf = select(halfElf, ["race", "half-elf", "skill-proficiency"], "persuasion", OPTS);
    halfElf = select(halfElf, ["languages"], "sylvan", OPTS);
    const heBuilt = evaluate(halfElf, OPTS).built;
    expect(heBuilt.abilities).toMatchObject({ cha: 16, dex: 14, con: 14 });
    expect(heBuilt.darkvision).toBe(60);
    expect(heBuilt.skillProficiencies).toEqual(expect.arrayContaining(["stealth", "persuasion"]));
    expect(heBuilt.languages).toEqual(expect.arrayContaining(["common", "elvish", "sylvan"]));

    // Half-Orc
    const hoBuilt = evaluate(select(makeHero({ str: 14, con: 13 }), ["race"], "half-orc", OPTS), OPTS).built;
    expect(hoBuilt.abilities).toMatchObject({ str: 16, con: 14 });
    expect(hoBuilt.darkvision).toBe(60);
    expect(hoBuilt.skillProficiencies).toContain("intimidation");
    expect(hoBuilt.features.find((f) => f.name === "Relentless Endurance")?.uses).toEqual({ amount: 1, recharge: "long-rest" });
    expect(hoBuilt.features.some((f) => f.name === "Savage Attacks")).toBe(true);

    // Halfling + Lightfoot
    let halfling = select(makeHero({ dex: 14, cha: 13 }), ["race"], "halfling", OPTS);
    halfling = select(halfling, ["race", "halfling", "subrace"], "lightfoot", OPTS);
    const hfBuilt = evaluate(halfling, OPTS).built;
    expect(hfBuilt.size).toBe("small");
    expect(hfBuilt.speed).toBe(25);
    expect(hfBuilt.abilities).toMatchObject({ dex: 16, cha: 14 });
    expect(hfBuilt.features.map((f) => f.name)).toEqual(expect.arrayContaining(["Lucky", "Brave", "Halfling Nimbleness", "Naturally Stealthy"]));

    // Tiefling (L1 thaumaturgy, L3 hellish-rebuke castLevel 2, L5 darkness with CHA DC)
    const tief1 = evaluate(select(withClassAt(makeHero({ cha: 14 }), "fighter", 1), ["race"], "tiefling", OPTS), OPTS).built;
    expect(tief1.abilities).toMatchObject({ int: 11, cha: 16 });
    expect(tief1.darkvision).toBe(60);
    expect(tief1.resistances).toContain("fire");
    expect(tief1.innateSpells.map((s) => s.spell)).toEqual(["thaumaturgy"]);

    const tief3 = evaluate(select(withClassAt(makeHero({ cha: 14 }), "fighter", 3), ["race"], "tiefling", OPTS), OPTS).built;
    expect(tief3.innateSpells.map((s) => s.spell)).toEqual(["thaumaturgy", "hellish-rebuke"]);
    expect(tief3.innateSpells.find((s) => s.spell === "hellish-rebuke")).toMatchObject({
      castLevel: 2,
      saveDc: 13, // 8 + 3 CHA + 2 PB
      uses: { amount: 1, recharge: "long-rest" },
    });

    const tief5 = evaluate(select(withClassAt(makeHero({ cha: 14 }), "fighter", 5), ["race"], "tiefling", OPTS), OPTS).built;
    expect(tief5.innateSpells.map((s) => s.spell)).toEqual(["thaumaturgy", "hellish-rebuke", "darkness"]);
    expect(tief5.innateSpells.find((s) => s.spell === "darkness")).toMatchObject({ saveDc: 14, uses: { amount: 1, recharge: "long-rest" } });
  });
});

describe("Acolyte background and Grappler feat", () => {
  it("grants Acolyte skills, duplicate-skill replacement, merged ref languages, equipment choices, fixed gear, 15 gp, and Shelter of the Faithful", () => {
    // 1) Interactive builder: picking Acolyte after Cleric Insight/Religion cleans colliding picked class skills
    let c = withClassAt(makeHero(), "cleric", 1);
    c = select(c, ["class", "cleric", "skill-proficiency"], "insight", OPTS);
    c = select(c, ["class", "cleric", "skill-proficiency"], "religion", OPTS);
    c = select(c, ["race"], "half-elf", OPTS);
    c = select(c, ["background"], "acolyte", OPTS);

    const afterBg = evaluate(c, OPTS);
    expect(afterBg.selections.find((s) => s.path.join("/") === "class/cleric/skill-proficiency")?.selected).toEqual([]);
    // Half-Elf (1) + Acolyte (2) merge into a single ref: ["languages"] selection of min/max 3
    expect(afterBg.selections.find((s) => s.key === "languages")).toMatchObject({ min: 3, max: 3 });

    // Complete Acolyte equipment choices (and verify `none` is offered), plus 3 merged languages
    const holySel = afterBg.selections.find((s) => s.key === "starting-equipment-holy-symbol" && s.path[0] === "background");
    expect(holySel?.options.map((o) => o.key)).toEqual(["none", "amulet", "emblem", "reliquary"]);
    const prayerSel = afterBg.selections.find((s) => s.key === "starting-equipment-prayer-book-wheel");
    expect(prayerSel?.options.map((o) => o.key)).toEqual(["none", "prayer-book", "prayer-wheel"]);

    c = select(c, ["background", "acolyte", "starting-equipment-holy-symbol"], "amulet", OPTS);
    c = select(c, ["background", "acolyte", "starting-equipment-prayer-book-wheel"], "prayer-wheel", OPTS);
    c = select(c, ["languages"], "celestial", OPTS);
    c = select(c, ["languages"], "abyssal", OPTS);
    c = select(c, ["languages"], "draconic", OPTS);

    const { built } = evaluate(c, OPTS);
    expect(built.background).toBe("acolyte");
    expect(built.skillProficiencies).toEqual(expect.arrayContaining(["insight", "religion"]));
    expect(built.languages).toEqual(expect.arrayContaining(["common", "elvish", "celestial", "abyssal", "draconic"]));
    expect(built.coins.gp).toBe(15);
    expect(built.features.some((f) => f.name === "Shelter of the Faithful")).toBe(true);
    const invKeys = built.inventory.map((i) => i.key);
    expect(invKeys).toEqual(expect.arrayContaining(["clothes-common", "pouch", "incense", "vestements", "amulet", "prayer-wheel"]));
    expect(built.inventory.find((i) => i.key === "incense")?.quantity).toBe(5);

    // 2) Duplicate-skill replacement opens on background/acolyte/skill-proficiency when class + Acolyte both grant Insight & Religion
    const dupEntity: Entity2014 = {
      selections: [
        {
          key: "class",
          options: [
            {
              key: "cleric",
              selections: [
                { key: "levels", options: [{ key: "level-1" }] },
                { key: "skill-proficiency", options: [{ key: "insight" }, { key: "religion" }] },
              ],
            },
          ],
        },
        {
          key: "background",
          option: {
            key: "acolyte",
            selections: [{ key: "skill-proficiency", options: [{ key: "history" }, { key: "medicine" }] }],
          },
        },
      ],
    };
    const dupEval = evaluate(dupEntity, OPTS);
    const replSel = dupEval.selections.find((s) => s.actualPath.join("/") === "background/acolyte/skill-proficiency");
    expect(replSel).toMatchObject({ min: 2, max: 2, remaining: 0, selected: ["history", "medicine"] });
    expect(replSel?.options.find((o) => o.key === "insight")?.available).toBe(false);
    expect(replSel?.options.find((o) => o.key === "religion")?.available).toBe(false);
    expect(dupEval.built.skillProficiencies).toEqual(expect.arrayContaining(["insight", "religion", "history", "medicine"]));
    expect(dupEval.problems).toEqual([]);
  });

  it("enforces Grappler STR 13 prerequisite (canChoose & stillValid) and non-repeatability", () => {
    const str12 = makeHero({ str: 12 });
    const grappler12 = evaluate(str12, OPTS)
      .selections.find((s) => s.key === "feats")
      ?.options.find((o) => o.key === "grappler");
    expect(grappler12?.available).toBe(false);
    expect(grappler12?.unmetPrereqs).toContainEqual(expect.objectContaining({ code: "ability-minimum", ability: "str", minimum: 13 }));
    expect(() => select(str12, ["feats"], "grappler", OPTS)).toThrow();

    // STR 13 passes and grants Grappler + Grappler: Pin
    let str13 = makeHero({ str: 13 });
    expect(
      evaluate(str13, OPTS)
        .selections.find((s) => s.key === "feats")
        ?.options.find((o) => o.key === "grappler")?.available,
    ).toBe(true);
    str13 = select(str13, ["feats"], "grappler", OPTS);
    const ev13 = evaluate(str13, OPTS);
    expect(ev13.problems).toEqual([]);
    expect(ev13.built.features.map((f) => f.name)).toEqual(expect.arrayContaining(["Grappler", "Grappler: Pin"]));

    // Non-repeatable: cannot take Grappler a second time and its template canChoose prereq fails with already-taken
    expect(() => select(str13, ["feats"], "grappler", OPTS)).toThrow();
    const grapplerOpt = templateFor2014(OPTS)
      .selections.find((s) => s.key === "feats")
      ?.options.find((o) => o.key === "grappler");
    expect(grapplerOpt?.prereqs.some((p) => !p.canChoose(ev13.built) && (p.failure as { code?: string } | undefined)?.code === "already-taken")).toBe(true);

    // Dropping STR below 13 after taking Grappler fails stillValid with a prerequisite problem
    const dropped = setAbilityScores(str13, { str: 12, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }, "manual-entry");
    expect(evaluate(dropped, OPTS).problems.some((p) => p.kind === "prerequisite" && p.path.includes("grappler"))).toBe(true);

    // A feat whose key matches a class key (for example "fighter") is not falsely marked already-taken by class features
    const collidingFeatPack = makeTestPack("colliding-feat", {
      feats: [{ key: "fighter", name: "Fighter Initiate", description: "Custom feat sharing a bare key with class fighter." }],
    });
    const fighterHero = withClassAt(makeHero({ str: 14 }), "fighter", 1);
    const collidingOpt = evaluate(fighterHero, { ...OPTS, packs: [collidingFeatPack] })
      .selections.find((s) => s.key === "feats")
      ?.options.find((o) => o.key === "fighter");
    expect(collidingOpt?.available).toBe(true);
  });
});

it("gives the defaults of a breath weapon", () => {
  expect(breathWeaponOf2014()).toMatchObject({ name: "Breath Weapon", dcAbility: "con", die: 6, recharge: "short-rest" });
  expect(breathWeaponOf2014().tiers.map(({ from, value }) => [from, value])).toEqual([
    [1, 2],
    [6, 3],
    [11, 4],
    [16, 5],
  ]);
  expect(breathWeaponOf2014({ name: "Frost", die: 8, dcAbility: "cha" })).toMatchObject({ name: "Frost", dcAbility: "cha", die: 8 });
});
