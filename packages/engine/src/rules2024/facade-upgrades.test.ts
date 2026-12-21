// Facade-level integration tests for ORC-538 shared core and facade upgrades
// (docs/design/2014-engine.md § Shared core and facade upgrades).

import { describe, expect, it } from "vitest";
import { optionsAt, picksUnder, remapOption, removeOption } from "../core/entity.ts";
import { MutationError } from "../core/mutations.ts";
import { deselect, type Entity2024, evaluate, select } from "./evaluate.ts";
import {
  addClass,
  averageHitPoints,
  emptyCharacter,
  MAX_CHARACTER_LEVEL,
  previewChange,
  removeClass,
  replaceClass,
  setClassLevel,
  setHitPointsMethod,
  setLevelHitPoints,
} from "./lifecycle.ts";
import { levelOptions, makePack, twoAndOne } from "./testing.ts";

const OPTS = { rules: "2024" as const };
const ref = (key: string) => `srd52:${key}`;
const ALL_14 = { str: 14, dex: 14, con: 14, int: 14, wis: 14, cha: 14 };

describe("per-option availability and structured prerequisites", () => {
  it("marks Barbarian unavailable with a structured Strength 13 failure for a Fighter with Strength 12", () => {
    const fighter: Entity2024 = {
      selections: [
        { key: "ability-scores", option: { key: "manual", value: { str: 12, dex: 14, con: 14, int: 10, wis: 10, cha: 10 } } },
        { key: "class", options: [{ key: ref("fighter"), selections: [{ key: "levels", options: levelOptions(1) }] }] },
      ],
    };
    const { selections } = evaluate(fighter, OPTS);
    const classSel = selections.find((s) => s.key === "class");
    const barbarian = classSel?.options.find((o) => o.key === ref("barbarian"));
    const rogue = classSel?.options.find((o) => o.key === ref("rogue"));

    expect(barbarian).toMatchObject({
      available: false,
      hidden: false,
      unmetPrereqs: [{ code: "ability-minimum", label: "Strength 13", ability: "str", minimum: 13 }],
    });
    expect(rogue).toMatchObject({ available: true, hidden: false, unmetPrereqs: [] });
  });

  it("marks every class available with no unmetPrereqs for a character with zero classes", () => {
    const empty = emptyCharacter("2024");
    const { selections, problems } = evaluate(empty, OPTS);
    expect(problems).toEqual([]);
    const classSel = selections.find((s) => s.key === "class");
    expect(classSel?.options.length).toBe(12);
    expect(classSel?.options.every((o) => o.available && !o.hidden && o.unmetPrereqs.length === 0)).toBe(true);
  });

  it("marks every new class unavailable with a structured max-level failure at total level 20", () => {
    const level20: Entity2024 = {
      selections: [
        { key: "ability-scores", option: { key: "manual", value: ALL_14 } },
        { key: "class", options: [{ key: ref("fighter"), selections: [{ key: "levels", options: levelOptions(20) }] }] },
      ],
    };
    const { selections } = evaluate(level20, OPTS);
    const classSel = selections.find((s) => s.key === "class");
    const newClasses = classSel?.options.filter((o) => o.key !== ref("fighter")) ?? [];
    expect(newClasses.length).toBe(11);
    for (const option of newClasses) {
      expect(option.available).toBe(false);
      expect(option.unmetPrereqs).toContainEqual({
        code: "max-level",
        label: "Total character level 20 or less",
        maxLevel: MAX_CHARACTER_LEVEL,
      });
    }
  });

  it("sets hidden: true for options with hideIfFail: true and populates option help text (ORC-117)", () => {
    const wizard1: Entity2024 = {
      selections: [
        { key: "ability-scores", option: { key: "manual", value: ALL_14 } },
        { key: "class", options: [{ key: ref("wizard"), selections: [{ key: "levels", options: levelOptions(3) }] }] },
      ],
    };
    const { selections } = evaluate(wizard1, OPTS);
    const spellbook = selections.find((s) => s.key === "spellbook");
    const fireball = spellbook?.options.find((o) => o.key === ref("fireball"));
    const alarm = spellbook?.options.find((o) => o.key === ref("alarm"));

    // Level 3 Wizard has up to 2nd-level spell slots, so 3rd-level Fireball fails slotLevelPrereq (hideIfFail: true).
    expect(fireball).toMatchObject({ available: false, hidden: true });
    expect(fireball?.unmetPrereqs.length).toBeGreaterThan(0);
    expect(alarm).toMatchObject({ available: true, hidden: false });
    expect(alarm?.help?.length).toBeGreaterThan(0);

    // Subclasses populate help from summary/description.
    const subclassSel = selections.find((s) => s.key === "subclass");
    const evoker = subclassSel?.options.find((o) => o.key === ref("evoker"));
    expect(evoker?.help?.length).toBeGreaterThan(0);

    // Magic Initiate (via Acolyte background) exposes numeric spellLevel, help, kind: "spell", and "spell" tag.
    const acolyte: Entity2024 = {
      selections: [
        { key: "background", option: { key: ref("acolyte") } },
        { key: "class", options: [{ key: ref("sorcerer"), selections: [{ key: "levels", options: levelOptions(2) }] }] },
      ],
    };
    const acolyteEval = evaluate(acolyte, OPTS);
    const miCantrips = acolyteEval.selections.find((s) => s.key === "cantrips" && s.actualPath[0] === "background");
    const miLevel1 = acolyteEval.selections.find((s) => s.key === "level-1-spell" && s.actualPath[0] === "background");
    expect(miCantrips?.kind).toBe("spell");
    expect(miCantrips?.tags).toContain("spell");
    expect(miCantrips?.options.find((o) => o.key === ref("guidance"))).toMatchObject({ spellLevel: 0, help: expect.stringMatching(/\S/) });
    expect(miLevel1?.kind).toBe("spell");
    expect(miLevel1?.tags).toContain("spell");
    expect(miLevel1?.options.find((o) => o.key === ref("bless"))).toMatchObject({ spellLevel: 1, help: expect.stringMatching(/\S/) });

    // Magic items, metamagic, and equipment options populate help text when the record has a description.
    const metamagicSel = acolyteEval.selections.find((s) => s.key === "metamagic");
    expect(metamagicSel?.options.some((o) => Boolean(o.help?.length))).toBe(true);
    const magicItemsSel = acolyteEval.selections.find((s) => s.key === "magic-items");
    expect(magicItemsSel?.options.some((o) => Boolean(o.help?.length))).toBe(true);
    const equipmentSel = acolyteEval.selections.find((s) => s.key === "equipment");
    expect(equipmentSel?.options.some((o) => Boolean(o.help?.length))).toBe(true);
  });
});

describe("full grant provenance in contributions", () => {
  it("records exact grant sources for species traits, class picks, languages, weapons, armor, and abilities", () => {
    const entity: Entity2024 = {
      selections: [
        { key: "ability-scores", option: { key: "manual", value: ALL_14 } },
        {
          key: "species",
          option: {
            key: ref("elf"),
            selections: [{ key: "keen-senses", option: { key: "perception" } }],
          },
        },
        {
          key: "class",
          options: [
            {
              key: ref("rogue"),
              selections: [
                { key: "levels", options: levelOptions(1) },
                { key: "skill-proficiencies", options: [{ key: "stealth" }] },
              ],
            },
          ],
        },
        {
          key: "background",
          option: {
            key: ref("soldier"),
            selections: [{ key: "ability-scores", option: twoAndOne("str", "con") }],
          },
        },
        { key: "languages", options: [{ key: ref("elvish") }, { key: ref("dwarvish") }] },
      ],
    };
    const { contributions, built } = evaluate(entity, OPTS);

    const skillGrants = contributions.skillProficiencies?.map((c) => c.grant);
    expect(skillGrants).toContainEqual({
      layer: "built-in",
      recordType: "species",
      recordKey: "elf",
      featureName: "Keen Senses",
      grantKey: "skill:perception",
      grantMode: "picked",
      choicePath: ["species", ref("elf"), "keen-senses", "perception"],
    });
    expect(skillGrants).toContainEqual({
      layer: "built-in",
      recordType: "classes",
      recordKey: "rogue",
      featureName: "Skill Proficiencies",
      grantKey: "skill:stealth",
      grantMode: "picked",
      choicePath: ["class", ref("rogue"), "skill-proficiencies", "stealth"],
    });
    expect(skillGrants).toContainEqual({
      layer: "built-in",
      recordType: "backgrounds",
      recordKey: "soldier",
      featureName: "Soldier",
      grantKey: "skill:athletics",
      grantMode: "fixed",
      choicePath: ["background", ref("soldier")],
    });

    // No Intelligence bonus -> no INT entry in abilityIncreases or its contributions.
    expect(built.abilityIncreases.some((i) => i.ability === "int")).toBe(false);
    const intIncreases = contributions.abilityIncreases?.filter((c) => {
      const added = c.to[c.to.length - 1];
      return added?.ability === "int";
    });
    expect(intIncreases).toEqual([]);
    expect(contributions.abilityIncreases?.every((c) => c.grant?.layer === "built-in" && c.grant.recordType === "backgrounds")).toBe(true);

    // Weapons, armor, and languages also carry structured grants.
    expect(contributions.weaponProficiencies?.some((c) => c.grant?.grantKey === "weapon:simple" && c.grant.grantMode === "fixed")).toBe(true);
    expect(contributions.armorTraining?.some((c) => c.grant?.grantKey === "armor:light" && c.grant.grantMode === "fixed")).toBe(true);
    expect(contributions.languages?.some((c) => c.grant?.grantKey === `language:${ref("elvish")}` && c.grant.grantMode === "picked")).toBe(true);
  });

  it("preserves both grant sources when Athletics comes from both a background and a class pick", () => {
    const duplicateAthletics: Entity2024 = {
      selections: [
        {
          key: "class",
          options: [
            {
              key: ref("fighter"),
              selections: [
                { key: "levels", options: levelOptions(1) },
                { key: "skill-proficiencies", options: [{ key: "athletics" }, { key: "perception" }] },
              ],
            },
          ],
        },
        { key: "background", option: { key: ref("soldier") } },
      ],
    };
    const { contributions } = evaluate(duplicateAthletics, OPTS);
    const athleticsGrants = contributions.skillProficiencies?.filter((c) => c.grant?.grantKey === "skill:athletics").map((c) => c.grant);
    expect(athleticsGrants).toHaveLength(2);
    expect(athleticsGrants).toContainEqual(expect.objectContaining({ recordType: "classes", recordKey: "fighter", grantMode: "picked" }));
    expect(athleticsGrants).toContainEqual(expect.objectContaining({ recordType: "backgrounds", recordKey: "soldier", grantMode: "fixed" }));
  });

  it("attributes a custom background in characterCustom to layer characterCustom with its record key", () => {
    const customPack = makePack("character-custom", {
      backgrounds: [
        {
          key: "archivist",
          name: "Archivist",
          description: "Keeper of forgotten chronicles.",
          abilityScores: ["int", "wis", "cha"],
          feat: ref("alert"),
          skills: ["history", "investigation"],
          tool: ref("calligraphers-supplies"),
        },
      ],
    });
    const entity: Entity2024 = {
      selections: [{ key: "background", option: { key: "character-custom:archivist" } }],
    };
    const { contributions, problems, selections } = evaluate(entity, { rules: "2024", characterCustom: customPack });
    expect(problems).toEqual([]);
    const historyGrant = contributions.skillProficiencies?.find((c) => c.grant?.grantKey === "skill:history")?.grant;
    expect(historyGrant).toEqual({
      layer: "characterCustom",
      recordType: "backgrounds",
      recordKey: "archivist",
      featureName: "Archivist",
      grantKey: "skill:history",
      grantMode: "fixed",
      choicePath: ["background", "character-custom:archivist"],
    });
    const bgOption = selections.find((s) => s.key === "background")?.options.find((o) => o.key === "character-custom:archivist");
    expect(bgOption?.help).toBe("Keeper of forgotten chronicles.");
  });
});

describe("merged self-describing selections", () => {
  it("gives Wizard spell options numeric spellLevel, plain name, and spell tag", () => {
    const wizard: Entity2024 = {
      selections: [{ key: "class", options: [{ key: ref("wizard"), selections: [{ key: "levels", options: levelOptions(1) }] }] }],
    };
    const { selections } = evaluate(wizard, OPTS);
    const cantrips = selections.find((s) => s.key === "cantrips");
    const spellbook = selections.find((s) => s.key === "spellbook");

    expect(cantrips?.kind).toBe("spell");
    expect(cantrips?.tags).toContain("spell");
    const fireBolt = cantrips?.options.find((o) => o.key === ref("fire-bolt"));
    expect(fireBolt).toMatchObject({ name: "Fire Bolt", spellLevel: 0 });

    expect(spellbook?.kind).toBe("spell");
    expect(spellbook?.tags).toContain("spell");
    const alarm = spellbook?.options.find((o) => o.key === ref("alarm"));
    expect(alarm).toMatchObject({ name: "Alarm", spellLevel: 1 });
  });

  it("exposes merged ref pool sources, keeps feat sources distinct, and emits no custom placeholder", () => {
    const multi: Entity2024 = {
      selections: [
        { key: "ability-scores", option: { key: "manual", value: ALL_14 } },
        { key: "species", option: { key: ref("human") } },
        {
          key: "class",
          options: [
            { key: ref("fighter"), selections: [{ key: "levels", options: levelOptions(4) }] },
            { key: ref("paladin"), selections: [{ key: "levels", options: levelOptions(1) }] },
          ],
        },
      ],
    };
    const { selections } = evaluate(multi, OPTS);

    // Weapon Mastery is a merged ref pool from Fighter L1 (3) + Fighter L4 (1) + Paladin L1 (2) = 6, with 3 sources.
    const mastery = selections.find((s) => s.key === "weapon-mastery");
    expect(mastery?.max).toBe(6);
    expect(mastery?.sources).toHaveLength(3);
    expect(mastery?.sources.reduce((sum, s) => sum + (s.max ?? 0), 0)).toBe(6);

    // Human Versatile Origin feat and Fighter L4 ASI feat remain separate selections (no shared ["feats"] bucket).
    const featSelections = selections.filter((s) => s.kind === "feat");
    expect(featSelections.length).toBeGreaterThanOrEqual(2);
    expect(featSelections.every((s) => s.ref === undefined && s.tags.includes("feat"))).toBe(true);
    expect(new Set(featSelections.map((s) => s.actualPath.join("/"))).size).toBe(featSelections.length);

    // No "custom" placeholder option appears in any selection on empty or populated characters.
    for (const candidate of [emptyCharacter("2024"), multi]) {
      const { selections: offered } = evaluate(candidate, OPTS);
      for (const sel of offered) {
        expect(sel.options.some((o) => o.key === "custom")).toBe(false);
      }
    }
  });
});

describe("cascade cleanup and previewChange", () => {
  it("clears redundant picked class skill when a background grants the same fixed skill and reopens the slot", () => {
    let entity = emptyCharacter("2024");
    entity = addClass(entity, ref("fighter"), OPTS);
    entity = select(entity, ["class", ref("fighter"), "skill-proficiencies"], "athletics", OPTS);
    entity = select(entity, ["class", ref("fighter"), "skill-proficiencies"], "perception", OPTS);
    expect(optionsAt(entity, ["class", ref("fighter"), "skill-proficiencies"]).map((o) => o.key)).toEqual(["athletics", "perception"]);

    // Selecting Soldier fixes Athletics -> Fighter's picked Athletics is cleared and 1 skill slot reopens.
    const withSoldier = select(entity, ["background"], ref("soldier"), OPTS);
    expect(optionsAt(withSoldier, ["class", ref("fighter"), "skill-proficiencies"]).map((o) => o.key)).toEqual(["perception"]);
    const evalAfter = evaluate(withSoldier, OPTS);
    const skillSel = evalAfter.selections.find((s) => s.key === "skill-proficiencies");
    expect(skillSel?.remaining).toBe(1);
    expect(evalAfter.built.skillProficiencies).toContain("athletics");
    expect(evalAfter.built.skillProficiencies).toContain("perception");
  });

  it("keeps multi-grant Cleric Divine Order Protector intact when multiclassing Fighter and across later mutations", () => {
    let entity: Entity2024 = {
      selections: [{ key: "ability-scores", option: { key: "manual", value: ALL_14 } }],
    };
    entity = addClass(entity, ref("cleric"), OPTS);
    entity = select(entity, ["class", ref("cleric"), "levels", "level-1", "divine-order"], "protector", OPTS);
    expect(evaluate(entity, OPTS).built.armorTraining).toContain("heavy");

    // Multiclassing Fighter grants fixed weapon:martial, which collides with Protector's weapon:martial,
    // but Protector also grants armor:heavy so cascadeCleanup must NOT wipe Protector.
    const clericFighter = addClass(entity, ref("fighter"), OPTS);
    expect(optionsAt(clericFighter, ["class", ref("cleric"), "levels", "level-1", "divine-order"]).map((o) => o.key)).toEqual(["protector"]);
    expect(evaluate(clericFighter, OPTS).built.armorTraining).toContain("heavy");

    // An unrelated mutation afterwards also keeps Protector intact.
    const withWeapon = select(clericFighter, ["weapons"], ref("longsword"), OPTS);
    expect(optionsAt(withWeapon, ["class", ref("cleric"), "levels", "level-1", "divine-order"]).map((o) => o.key)).toEqual(["protector"]);
    expect(evaluate(withWeapon, OPTS).built.armorTraining).toContain("heavy");
  });

  it("clears redundant picked class tool when a background grants the same fixed tool and reopens the slot", () => {
    let entity = emptyCharacter("2024");
    entity = addClass(entity, ref("monk"), OPTS);
    entity = select(entity, ["class", ref("monk"), "tool-proficiencies"], ref("calligraphers-supplies"), OPTS);
    expect(optionsAt(entity, ["class", ref("monk"), "tool-proficiencies"]).map((o) => o.key)).toEqual([ref("calligraphers-supplies")]);

    // Selecting Acolyte fixes Calligrapher's Supplies -> Monk's picked tool is cleared and the tool slot reopens.
    const withAcolyte = select(entity, ["background"], ref("acolyte"), OPTS);
    expect(optionsAt(withAcolyte, ["class", ref("monk"), "tool-proficiencies"])).toEqual([]);
    const evalAfter = evaluate(withAcolyte, OPTS);
    expect(evalAfter.selections.find((s) => s.key === "tool-proficiencies")?.remaining).toBe(1);
    expect(evalAfter.built.toolProficiencies).toContain(ref("calligraphers-supplies"));
  });

  it("previewChange reports Wizard picks when replacing level-5 Wizard with Fighter and returns empty on additive changes", () => {
    const wizard5: Entity2024 = {
      selections: [
        { key: "ability-scores", option: { key: "manual", value: ALL_14 } },
        {
          key: "class",
          options: [
            {
              key: ref("wizard"),
              selections: [
                {
                  key: "levels",
                  options: levelOptions(5, (n) => (n === 3 ? [{ key: "subclass", option: { key: ref("evoker") } }] : [])),
                },
                { key: "cantrips", options: [{ key: ref("fire-bolt") }] },
                { key: "spellbook", options: [{ key: ref("shield") }, { key: ref("fireball") }] },
                { key: "prepared-spells", options: [{ key: ref("shield") }] },
              ],
            },
          ],
        },
      ],
    };

    const preview = previewChange(wizard5, { type: "replaceClass", fromClassKey: ref("wizard"), toClassKey: ref("fighter") }, OPTS);
    const removedKeys = preview.removedPicks.map((p) => p.optionKey);
    expect(removedKeys).toContain(ref("wizard"));
    expect(removedKeys).toContain(ref("evoker"));
    expect(removedKeys).toContain(ref("fire-bolt"));
    expect(removedKeys).toContain(ref("fireball"));
    expect(preview.removedPicks.find((p) => p.optionKey === ref("evoker"))).toMatchObject({
      selectionName: "Wizard Subclass",
      optionName: "Evoker",
    });

    const nextEval = evaluate(preview.nextEntity, OPTS);
    expect(nextEval.built.classes).toEqual([ref("fighter")]);
    expect(nextEval.built.classLevels).toEqual({ [ref("fighter")]: 5 });
    // Original entity is untouched.
    expect(evaluate(wizard5, OPTS).built.classes).toEqual([ref("wizard")]);

    // An additive change removes zero picks and matches the applied entity.
    const additive = previewChange(wizard5, { type: "select", path: ["weapons"], optionKey: ref("dagger") }, OPTS);
    expect(additive.removedPicks).toEqual([]);
    expect(additive.nextEntity).toEqual(select(wizard5, ["weapons"], ref("dagger"), OPTS));
  });
});

describe("entity lifecycle mutations and tree helpers", () => {
  it("creates empty characters for 2014 and 2024 and rejects unknown rules", () => {
    const char2014 = emptyCharacter("2014");
    const char2024 = emptyCharacter("2024");
    expect(char2014).toEqual({ selections: [] });
    expect(char2024).toEqual({ selections: [] });
    expect(() => emptyCharacter("3.5e" as "2024")).toThrow(/Unsupported rules edition/);

    const evaluated = evaluate(char2024, OPTS);
    expect(evaluated.built.classes).toEqual([]);
    expect(evaluated.built.inventory).toEqual([]);
    expect(evaluated.built.gold).toBe(0);
    expect(evaluated.problems).toEqual([]);
  });

  it("enforces MAX_CHARACTER_LEVEL on addClass and setClassLevel increases while allowing over-20 decreases", () => {
    let fighter20: Entity2024 = {
      selections: [{ key: "ability-scores", option: { key: "manual", value: ALL_14 } }],
    };
    fighter20 = addClass(fighter20, ref("fighter"), OPTS);
    fighter20 = setClassLevel(fighter20, ref("fighter"), 20, OPTS);
    expect(evaluate(fighter20, OPTS).built.totalLevel).toBe(20);

    expect(() => addClass(fighter20, ref("wizard"), OPTS)).toThrow(MutationError);
    expect(() => setClassLevel(fighter20, ref("fighter"), 21, OPTS)).toThrow(MutationError);

    // Imported Fighter 15 / Wizard 10 (level 25) can lower Wizard to 8 and reach total level 23.
    const imported25: Entity2024 = {
      selections: [
        { key: "ability-scores", option: { key: "manual", value: ALL_14 } },
        {
          key: "class",
          options: [
            { key: ref("fighter"), selections: [{ key: "levels", options: levelOptions(15) }] },
            { key: ref("wizard"), selections: [{ key: "levels", options: levelOptions(10) }] },
          ],
        },
      ],
    };
    const lowered = setClassLevel(imported25, ref("wizard"), 8, OPTS);
    const loweredBuilt = evaluate(lowered, OPTS).built;
    expect(loweredBuilt.classLevels).toEqual({ [ref("fighter")]: 15, [ref("wizard")]: 8 });
    expect(loweredBuilt.totalLevel).toBe(23);
  });

  it("replaceClass and removeClass update first-class starting equipment while preserving other classes", () => {
    const fighter3Rogue2: Entity2024 = {
      values: { name: "Kael", hitPointsMethod: "rolled" },
      selections: [
        { key: "ability-scores", option: { key: "manual", value: ALL_14 } },
        {
          key: "class",
          options: [
            {
              key: ref("fighter"),
              selections: [
                { key: "levels", options: levelOptions(3) },
                { key: "starting-equipment", option: { key: "c" } },
                { key: "skill-proficiencies", options: [{ key: "athletics" }, { key: "perception" }] },
              ],
            },
            {
              key: ref("rogue"),
              selections: [
                { key: "levels", options: levelOptions(2) },
                { key: "multiclass-skill-proficiencies", option: { key: "stealth" } },
              ],
            },
          ],
        },
      ],
    };

    const replaced = replaceClass(fighter3Rogue2, ref("fighter"), ref("paladin"), OPTS);
    expect(replaced.values).toEqual({ name: "Kael", hitPointsMethod: "rolled" });
    const replacedEval = evaluate(replaced, OPTS);
    expect(replacedEval.built.classes).toEqual([ref("paladin"), ref("rogue")]);
    expect(replacedEval.built.classLevels).toEqual({ [ref("paladin")]: 3, [ref("rogue")]: 2 });
    expect(replacedEval.built.gold).toBe(0);
    expect(replacedEval.selections.some((s) => s.actualPath.join("/") === `class/${ref("paladin")}/starting-equipment`)).toBe(true);
    expect(optionsAt(replaced, ["class", ref("rogue"), "multiclass-skill-proficiencies"]).map((o) => o.key)).toEqual(["stealth"]);

    const removed = removeClass(fighter3Rogue2, ref("fighter"), OPTS);
    const removedEval = evaluate(removed, OPTS);
    expect(removedEval.built.classes).toEqual([ref("rogue")]);
    expect(removedEval.built.classLevels).toEqual({ [ref("rogue")]: 2 });
    expect(removedEval.built.gold).toBe(0);
    expect(picksUnder(removed, ["class", ref("fighter")])).toEqual([]);
  });

  it("manages per-level Hit Points and supports tree helpers remapOption, removeOption, and picksUnder", () => {
    expect(averageHitPoints(6)).toBe(4);
    expect(averageHitPoints(8)).toBe(5);
    expect(averageHitPoints(10)).toBe(6);
    expect(averageHitPoints(12)).toBe(7);

    let entity: Entity2024 = {
      selections: [{ key: "ability-scores", option: { key: "manual", value: { str: 14, dex: 10, con: 10, int: 10, wis: 10, cha: 10 } } }],
    };
    entity = addClass(entity, ref("fighter"), OPTS);
    entity = setClassLevel(entity, ref("fighter"), 3, OPTS);
    entity = setHitPointsMethod(entity, "rolled");
    entity = setLevelHitPoints(entity, ref("fighter"), 2, 9);
    entity = setLevelHitPoints(entity, ref("fighter"), 3, 8);
    expect(evaluate(entity, OPTS).built.hitPointsPerLevel).toEqual([10, 9, 8]);
    expect(evaluate(entity, OPTS).built.maxHitPoints).toBe(27);

    // Switching back to "average" clears manual rolls and restores average HP (10 + 6 + 6 = 22).
    const averaged = setHitPointsMethod(entity, "average");
    expect(averaged.values?.hitPointsMethod).toBe("average");
    expect(evaluate(averaged, OPTS).built.hitPointsPerLevel).toEqual([10, 6, 6]);
    expect(evaluate(averaged, OPTS).built.maxHitPoints).toBe(22);

    // Tree helpers: remapOption, picksUnder, removeOption.
    const remapped = remapOption(averaged, ["class"], ref("fighter"), ref("paladin"));
    expect(picksUnder(remapped, ["class", ref("paladin")]).map((p) => p.path)).toContainEqual(["class", ref("paladin"), "levels", "level-3"]);
    expect(picksUnder(remapped, ["class", ref("fighter")])).toEqual([]);
    const trimmed = removeOption(remapped, ["class", ref("paladin"), "levels"], "level-3");
    expect(optionsAt(trimmed, ["class", ref("paladin"), "levels"]).map((o) => o.key)).toEqual(["level-1", "level-2"]);

    // deselect still works cleanly on multiselects.
    const withWeapon = select(averaged, ["weapons"], ref("longsword"), OPTS);
    expect(deselect(withWeapon, ["weapons"], ref("longsword"), OPTS).selections.find((s) => s.key === "weapons")).toBeUndefined();
  });
});
