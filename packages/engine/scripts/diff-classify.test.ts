// The differences of the item decisions of ORC-571 in the difference report: the values that the app stores, and Dueling.

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { evaluate as evaluateDmv, importCharacter as importDmvCharacter } from "@pubdoor/dmv";
import { describe, expect, it } from "vitest";
import { evaluate } from "../src/facade.ts";
import { transitToEntity2014 } from "../src/orcbrew/strict-entity.ts";
import { classifyKnownDifference, KNOWN_DIFFERENCE_DESCRIPTIONS, type KnownDiffContext } from "./diff-classify.ts";
import { compareBuiltSheets, type FieldDiff } from "./diff-compare.ts";
import { REPO_ROOT } from "./generate-corpus.ts";

const STRICT = "~:orcpub.entity.strict/";
const CHARACTER = "~:orcpub.dnd.e5.character/";
const EQUIPMENT = "~:orcpub.dnd.e5.character.equipment/";
type Strict = Record<string, unknown>;

const fighter = (): Strict => JSON.parse(readFileSync(resolve(REPO_ROOT, "fixtures/characters/fighter-20.strict.json"), "utf8")) as Strict;

const compare = (strict: Strict): FieldDiff[] =>
  compareBuiltSheets(evaluateDmv(importDmvCharacter(strict).entity).built, evaluate(transitToEntity2014(strict), { rules: "2014" }).built);

/** The fighter with 4 attuned items, a custom item with facts, and the other values that the app stores of the items. */
function fighterWithItems(): Strict {
  const strict = fighter();
  const keys = ["amulet-of-health", "cloak-of-protection", "ring-of-protection", "ioun-stone-protection-"];
  const magic = (strict[`${STRICT}selections`] as Strict[]).find((selection) => selection[`${STRICT}key`] === "~:other-magic-items");
  if (!magic) throw new Error("fighter-20 has no other-magic-items");
  magic[`${STRICT}options`] = keys.map((key) => ({
    [`${STRICT}key`]: `~:${key}`,
    [`${STRICT}map-value`]: { [`${EQUIPMENT}quantity`]: 1, [`${EQUIPMENT}equipped?`]: true },
  }));
  Object.assign(strict[`${STRICT}values`] as object, {
    [`${CHARACTER}attuned-magic-items`]: keys.map((key) => `~:${key}`),
    [`${CHARACTER}custom-equipment`]: [{ [`${EQUIPMENT}name`]: "Idol", [`${EQUIPMENT}quantity`]: 2, "~:orc-alchemy.items/id": "k3f9x2ab" }],
    "~:orc-alchemy.items/facts": { "custom/k3f9x2ab": { "~:notes": "Cold", "~:weight": 1.5, "~:uses": { "~:amount": 3 } } },
    "~:orc-alchemy.items/variant-encumbrance": true,
    "~:orc-alchemy.play/ac-pick": { "~:armor": "~:chain-mail", "~:shield": null },
  });
  return strict;
}

const CONTEXT: KnownDiffContext = {
  missingWeightItems: [],
  expectedMissingWeightDelta: 0,
  customWeightDelta: 0,
  duelingWeapons: [],
  isDragonborn: false,
  mysticArcanumSpells: [],
  innateSources: [],
};

describe("the item values of the app", () => {
  it("adds no untagged difference to a fighter with a 4th attuned item and a custom item with facts", () => {
    const untagged = (diffs: FieldDiff[]) => diffs.filter((diff) => !diff.intentional).map((diff) => diff.field);
    const [plain, changed] = [compare(fighter()), compare(fighterWithItems())];
    expect(untagged(changed)).toEqual(untagged(plain));
    // In the fields that differ for the plain fighter too, the items add nothing but the 3 lb. of the custom item.
    const field = (diffs: FieldDiff[], name: string) => diffs.find((diff) => diff.field === name);
    const missing = (diffs: FieldDiff[]) => {
      const { dmv, engine } = field(diffs, "features") as { dmv: string[]; engine: string[] };
      return [dmv.filter((name) => !engine.includes(name)), engine.filter((name) => !dmv.includes(name))];
    };
    expect(missing(changed)).toEqual(missing(plain));
    expect(field(changed, "weaponProficiencies")).toEqual(field(plain, "weaponProficiencies"));
    const delta = (diffs: FieldDiff[]) => {
      const weight = field(diffs, "totalWeight") as { dmv: number; engine: number };
      return weight.engine - weight.dmv;
    };
    expect(delta(changed) - delta(plain)).toBeCloseTo(3);
  });

  it("tags the weight of the facts, also together with a weight that DMV has not", () => {
    const tag = (engine: number, context: Partial<KnownDiffContext>) =>
      classifyKnownDifference({ group: "carryingCapacity", field: "totalWeight", dmv: 10, engine }, { ...CONTEXT, ...context })?.code;
    expect(tag(13, { customWeightDelta: 3 })).toBe("ORC-571");
    expect(tag(19, { customWeightDelta: 3, expectedMissingWeightDelta: 6, missingWeightItems: ["shield (6 lb.)"] })).toBe("ORC-571");
    expect(tag(14, { customWeightDelta: 3 })).toBeUndefined();
    expect(tag(13, {})).toBeUndefined();
    expect(KNOWN_DIFFERENCE_DESCRIPTIONS["ORC-571"]).toBeTruthy();
  });
});

describe("Dueling", () => {
  const row = (key: string, damageModifier: number, attackBonus = 5) => ({ key, attackBonus, damageModifier, proficient: true });
  const tag = (dmv: unknown[], engine: unknown[], duelingWeapons = ["mace", "sickle"]) =>
    classifyKnownDifference({ group: "attacks", field: "weaponAttacks", dmv, engine }, { ...CONTEXT, duelingWeapons })?.code;

  it("tags only a +2 on the weapons that Dueling reaches", () => {
    expect(tag([row("longbow", 3), row("mace", 2)], [row("longbow", 3), row("mace", 4)])).toBe("ORC-571");
    expect(tag([row("mace", 2)], [row("mace", 3)])).toBeUndefined();
    expect(tag([row("mace", 2)], [row("mace", 4, 6)])).toBeUndefined();
    expect(tag([row("greatsword", 2)], [row("greatsword", 4)])).toBeUndefined();
    expect(tag([row("mace", 2)], [row("mace", 4), row("sickle", 4)])).toBeUndefined();
    expect(tag([row("mace", 2)], [row("mace", 4)], [])).toBeUndefined();
  });

  it("tags the Paladin of the corpus", () => {
    const strict = JSON.parse(readFileSync(resolve(REPO_ROOT, "fixtures/corpus/srd-paladin-11-tiefling.strict.json"), "utf8")) as Strict;
    expect(compare(strict).find((diff) => diff.field === "weaponAttacks")?.intentional?.code).toBe("ORC-571");
  });
});
