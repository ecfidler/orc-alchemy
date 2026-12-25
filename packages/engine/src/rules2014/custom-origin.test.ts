// Custom Origin slots on 2014 races and subraces (ORC-139,
// docs/design/2014-engine.md § Custom Origin and editable built-in records).

import { describe, expect, it } from "vitest";
import {
  addClass,
  deselect,
  type EvaluateOptions,
  editableRecord,
  emptyCharacter,
  evaluate as evaluateFacade,
  listRecords,
  previewChange,
  select,
  setClassLevel,
} from "../facade.ts";
import { CURRENT_VERSION, FORMAT } from "../format/schema.ts";
import { type Pack2014, type RaceRecord2014, RECORD_TYPES_2014 } from "../format/srd51-schema.ts";
import type { AbilityScores2014, Entity2014 } from "./built.ts";
import { pruneCharacterCustom2014 } from "./content.ts";
import { isOriginSlotKey2014, originValueOf2014 } from "./custom-origin.ts";
import { clearChoice2014 } from "./lifecycle.ts";
import { setAbilityScores } from "./template.ts";

type Options2014 = Extract<EvaluateOptions, { rules: "2014" }>;
const OPTS: Options2014 = { rules: "2014" };

function testPack(overrides: Partial<Pack2014>, id = "test-pack"): Pack2014 {
  return {
    format: FORMAT,
    version: CURRENT_VERSION,
    rules: "2014",
    pack: { id, name: id },
    ...Object.fromEntries(RECORD_TYPES_2014.map((type) => [type, []])),
    exhaustionLevels: [],
    deathSaveRules: [],
    ...overrides,
  } as Pack2014;
}

const withRace = (record: Partial<RaceRecord2014>, rest: Partial<Pack2014> = {}): Options2014 => ({
  rules: "2014",
  packs: [testPack({ races: [{ key: "own-race", name: "Own Race", ...record }], ...rest })],
});

const evaluate = (entity: Entity2014, options = OPTS) => evaluateFacade(entity, options);

/** Chooses each `path/to/selection/option` in order, on a character with 10 in each ability. */
function hero(picks: string[], options = OPTS): Entity2014 {
  const tens: AbilityScores2014 = { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 };
  return picks.reduce(
    (entity, pick) => {
      const path = pick.split("/");
      return select(entity, path.slice(0, -1), path[path.length - 1], options);
    },
    setAbilityScores(emptyCharacter("2014"), tens, "manual-entry"),
  );
}

const slotsOf = (entity: Entity2014, options = OPTS) => evaluate(entity, options).selections.filter((s) => s.tags.includes("custom-origin"));
const slotKeys = (entity: Entity2014, options = OPTS) => slotsOf(entity, options).map((s) => s.key.replace("custom-origin-", ""));

function optionAt(entity: Entity2014, path: string, key: string, options = OPTS) {
  const found = evaluate(entity, options)
    .selections.find((s) => s.actualPath.join("/") === path)
    ?.options.find((o) => o.key === key);
  if (!found) throw new Error(`No option "${key}" at ${path}`);
  return found;
}

const swapsOf = (entity: Entity2014, options = OPTS) => evaluate(entity, options).built.originSwaps.map((s) => `${s.from}>${s.to}`);

describe("the slots of a race", () => {
  it("are optional selections with a tag, a name and options with their availability, after the other selections", () => {
    const elf = hero(["race/elf"]);
    expect(slotKeys(elf)).toEqual(["ability-dex", "language-common", "language-elvish", "skill-perception"]);
    const slot = slotsOf(elf)[0];
    expect(slot).toMatchObject({
      key: "custom-origin-ability-dex",
      name: "Dexterity +2",
      kind: "custom-origin",
      tags: ["custom-origin"],
      slot: { kind: "ability", value: "dex", amount: 2 },
      actualPath: ["race", "elf", "custom-origin-ability-dex"],
      min: 0,
      max: 1,
      remaining: 0,
      selected: [],
    });
    expect(slot.multiselect).toBeUndefined();
    expect(slot.options.map((o) => [o.key, o.available])).toEqual([
      ["str", true],
      ["con", true],
      ["int", true],
      ["wis", true],
      ["cha", true],
    ]);
    const under = evaluate(elf).selections.filter((s) => s.actualPath[0] === "race" && s.actualPath.length === 3);
    expect(under.map((s) => s.key).slice(0, 2)).toEqual(["subrace", "custom-origin-ability-dex"]);
  });

  it("are not there for the fixed +1 on each ability of the standard Human", () => {
    expect(slotKeys(hero(["race/human", "race/human/variant/standard-human"]))).toEqual(["language-common"]);
  });

  it("are not there for a background, a feat, a save, a resistance or armor", () => {
    const own = withRace({ armorProficiencies: ["light"], savingThrowProficiencies: ["con"], resistances: ["fire"], conditionImmunities: ["charmed"] });
    expect(slotKeys(hero(["race/own-race", "background/acolyte"], own), own)).toEqual([]);
  });

  it("make a problem for no pick", () => {
    expect(evaluate(hero(["race/elf"])).problems).toEqual([]);
  });
});

describe("ability increases", () => {
  it("moves the High Elf's +2 from Dexterity to Constitution and keeps the subrace, cantrip and language", () => {
    const before = hero(["race/elf", "race/elf/subrace/high-elf", "race/elf/subrace/high-elf/high-elf-cantrips-known/fire-bolt", "languages/draconic"]);
    const after = select(before, ["race", "elf", "custom-origin-ability-dex"], "con", OPTS);
    const { built, problems, contributions } = evaluate(after);
    expect(built.abilities).toMatchObject({ dex: 10, con: 12, int: 11 });
    expect(built.subrace).toBe("high-elf");
    expect(built.innateSpells.map((s) => s.spell)).toEqual(["fire-bolt"]);
    expect(built.languages).toEqual(["common", "elvish", "draconic"]);
    expect(problems).toEqual([]);
    expect(built.originSwaps).toEqual([{ slot: "race/elf/custom-origin-ability-dex", kind: "ability", from: "dex", toKind: "ability", to: "con", amount: 2 }]);
    const moved = contributions.abilityIncreases?.find((c) => c.name === "Constitution +2");
    expect(moved?.grant).toMatchObject({ layer: "built-in", recordType: "races", recordKey: "elf", grantMode: "picked", grantKey: "race-ability:con" });
    expect(contributions.abilityIncreases).toHaveLength(2);

    const back = deselect(after, ["race", "elf", "custom-origin-ability-dex"], "con", OPTS);
    expect(back).toEqual(before);
  });

  it("does not stack two increases, and says why", () => {
    const orc = hero(["race/half-orc"]);
    const path = ["race", "half-orc", "custom-origin-ability-str"];
    const option = optionAt(orc, path.join("/"), "con");
    expect(option.available).toBe(false);
    expect(option.unmetPrereqs).toEqual([{ code: "ability-already-increased", ability: "con", label: "No other increase from the race on Constitution" }]);
    expect(() => select(orc, path, "con", OPTS)).toThrow("Constitution");
    const moved = select(orc, path, "dex", OPTS);
    expect(optionAt(moved, "race/half-orc/custom-origin-ability-con", "dex").available).toBe(false);
    expect(optionAt(moved, "race/half-orc/custom-origin-ability-con", "str").available).toBe(true);
  });

  it("drops the pick that holds the ability when an increase goes back to it", () => {
    const orc = hero(["race/half-orc", "race/half-orc/custom-origin-ability-str/dex", "race/half-orc/custom-origin-ability-con/str"]);
    expect(evaluate(orc).built.abilities).toMatchObject({ str: 11, dex: 12, con: 10 });
    const { nextEntity, removedPicks } = previewChange(
      orc,
      { type: "deselect", path: ["race", "half-orc", "custom-origin-ability-str"], optionKey: "dex" },
      OPTS,
    );
    expect(removedPicks.map((p) => p.path.join("/"))).toContain("race/half-orc/custom-origin-ability-con/str");
    expect(evaluate(nextEntity).built.abilities).toMatchObject({ str: 12, dex: 10, con: 11 });
    expect(evaluate(nextEntity).problems).toEqual([]);
  });

  it("does not move a penalty and does not offer its ability", () => {
    const own = withRace({
      abilityIncreases: [
        { ability: "str", amount: 2 },
        { ability: "int", amount: -2 },
        { ability: "wis", amount: 0 },
      ],
    });
    const entity = hero(["race/own-race"], own);
    expect(slotKeys(entity, own)).toEqual(["ability-str"]);
    const path = "race/own-race/custom-origin-ability-str";
    expect(optionAt(entity, path, "int", own).available).toBe(false);
    expect(optionAt(entity, path, "wis", own).available).toBe(true);
    const moved = select(entity, path.split("/"), "wis", own);
    expect(evaluate(moved, own).built.abilities).toMatchObject({ str: 10, int: 8, wis: 12 });
  });

  it("moves the increase of a subrace, and not onto an increase of the race", () => {
    const dwarf = hero(["race/dwarf", "race/dwarf/subrace/hill-dwarf"]);
    const path = "race/dwarf/subrace/hill-dwarf/custom-origin-ability-wis";
    expect(optionAt(dwarf, path, "con").available).toBe(false);
    const { built, contributions } = evaluate(select(dwarf, path.split("/"), "str", OPTS));
    expect(built.abilities).toMatchObject({ str: 11, con: 12, wis: 10 });
    expect(contributions.abilityIncreases?.at(-1)?.grant).toMatchObject({ recordType: "subraces", recordKey: "hill-dwarf" });
  });

  it("does not count class increases, and the cleanup keeps them", () => {
    let entity = setClassLevel(addClass(hero(["race/half-orc"]), "fighter", OPTS), "fighter", 4, OPTS);
    const level = ["class", "fighter", "levels", "level-4", "asi-or-feat"];
    entity = select(entity, level, "ability-score-improvement", OPTS);
    const asi = [...level, "ability-score-improvement", "asi"];
    for (const ability of ["str", "dex"]) entity = select(entity, asi, ability, OPTS);
    const slot = ["race", "half-orc", "custom-origin-ability-str"];
    entity = select(entity, slot, "dex", OPTS);
    expect(evaluate(entity).built.abilities).toMatchObject({ str: 11, dex: 13, con: 11 });
    entity = deselect(entity, slot, "dex", OPTS);
    expect(evaluate(entity).built.abilities).toMatchObject({ str: 13, dex: 11, con: 11 });
  });

  it("reports two race increases on one ability in a stored character", () => {
    const stored = hero(["race/half-orc"]);
    const race = stored.selections.find((s) => s.key === "race");
    if (race?.option) race.option.selections = [{ key: "custom-origin-ability-str", option: { key: "con" } }];
    const { built, problems } = evaluate(stored);
    expect(built.abilities.con).toBe(13);
    expect(problems).toEqual([
      {
        kind: "prerequisite",
        path: ["race", "half-orc", "custom-origin-ability-str", "con"],
        reason: '"Constitution" needs: No other increase from the race on Constitution',
      },
    ]);
  });

  it("gives two increases of one record on the same ability a slot each", () => {
    const own = withRace({
      abilityIncreases: [
        { ability: "str", amount: 2 },
        { ability: "str", amount: 1 },
      ],
    });
    const entity = hero(["race/own-race", "race/own-race/custom-origin-ability-str-2/dex"], own);
    expect(slotKeys(entity, own)).toEqual(["ability-str", "ability-str-2"]);
    expect(evaluate(entity, own).built.abilities).toMatchObject({ str: 12, dex: 11 });
  });
});

describe("the ability pool of a race", () => {
  const half = "race/half-elf";

  it("does not offer an ability that a moved increase holds, and the other way round", () => {
    const moved = hero([half, `${half}/custom-origin-ability-cha/str`]);
    expect(optionAt(moved, `${half}/asi`, "str").available).toBe(false);
    expect(optionAt(moved, `${half}/asi`, "dex").available).toBe(true);
    const picked = hero([half, `${half}/asi/str`]);
    expect(optionAt(picked, `${half}/custom-origin-ability-cha`, "str").available).toBe(false);
  });

  it("lets a Half-Elf pick go to Charisma only after the +2 moved away, and gives it back", () => {
    const picked = hero([half, `${half}/asi/dex`, `${half}/asi/con`]);
    const slot = `${half}/asi/dex/custom-origin-ability-dex`;
    expect(optionAt(picked, slot, "cha").available).toBe(false);
    const cha = [...half.split("/"), "custom-origin-ability-cha"];
    const moved = select(select(picked, cha, "wis", OPTS), slot.split("/"), "cha", OPTS);
    expect(evaluate(moved).built.abilities).toMatchObject({ dex: 10, con: 11, wis: 12, cha: 11 });
    expect(evaluate(moved).problems).toEqual([]);
    const back = deselect(moved, cha, "wis", OPTS);
    expect(back).toEqual(picked);
  });

  it("drops the fixed increase's pick when a pool pick goes back to its own ability", () => {
    const slot = `${half}/asi/dex/custom-origin-ability-dex`;
    const entity = hero([half, `${half}/asi/dex`, `${half}/asi/con`, `${slot}/int`, `${half}/custom-origin-ability-cha/dex`]);
    expect(evaluate(entity).built.abilities).toMatchObject({ dex: 12, con: 11, int: 11, cha: 10 });
    expect(evaluate(entity).problems).toEqual([]);
    const back = evaluate(deselect(entity, slot.split("/"), "int", OPTS));
    expect(back.built.abilities).toMatchObject({ dex: 11, con: 11, int: 10, cha: 12 });
    expect(back.problems).toEqual([]);
  });

  it("has no slots under a pool with each ability (Variant Human)", () => {
    const variant = "race/human/variant/variant-human";
    const entity = hero(["race/human", variant, `${variant}/asi/str`, `${variant}/asi/dex`, `${variant}/skill-proficiency/arcana`]);
    expect(slotKeys(entity)).toEqual(["language-common"]);
  });
});

describe("languages, skills, tools and weapons", () => {
  it("swaps a language and a skill, and names the race in the contribution", () => {
    const entity = hero(["race/elf", "race/elf/custom-origin-language-elvish/abyssal", "race/elf/custom-origin-skill-perception/stealth"]);
    const { built, contributions, problems } = evaluate(entity);
    expect(built.languages).toEqual(["common", "abyssal"]);
    expect(built.skillProficiencies).toEqual(["stealth"]);
    expect(built.skillGrants).toEqual(["stealth"]);
    expect(contributions.skillProficiencies).toHaveLength(1);
    expect(contributions.skillProficiencies?.[0]).toMatchObject({
      name: "Elf",
      grant: { recordType: "races", recordKey: "elf", grantKey: "skill:stealth", grantMode: "picked" },
    });
    expect(problems).toEqual([]);
  });

  it("swaps a tool for a tool", () => {
    const gnome = ["race/gnome", "race/gnome/subrace/rock-gnome"];
    const slot = "race/gnome/subrace/rock-gnome/custom-origin-tool-tinkers-tools";
    expect(evaluate(hero([...gnome, `${slot}/thieves-tools`])).built.toolProficiencies).toEqual(["thieves-tools"]);
  });

  it("swaps a weapon for a weapon or a tool", () => {
    const entity = hero(["race/dwarf", "race/dwarf/custom-origin-weapon-battleaxe/longbow", "race/dwarf/custom-origin-weapon-handaxe/tool:lute"]);
    const { built, problems } = evaluate(entity);
    expect(built.weaponProficiencies).toEqual(["light-hammer", "warhammer", "longbow"]);
    expect(built.toolProficiencies).toEqual(["lute"]);
    expect(built.originSwaps[1]).toEqual({ slot: "race/dwarf/custom-origin-weapon-handaxe", kind: "weapon", from: "handaxe", toKind: "tool", to: "lute" });
    expect(problems).toEqual([]);
  });

  it("does not offer a value that the character has from its class, background or race", () => {
    let entity = addClass(hero(["race/half-orc", "background/acolyte"]), "rogue", OPTS);
    const skills = evaluate(entity).selections.find((s) => s.kind === "skill" && s.actualPath[0] === "class");
    if (!skills) throw new Error("The Rogue has no skill choice");
    entity = select(entity, skills.actualPath, "stealth", OPTS);
    const slot = "race/half-orc/custom-origin-skill-intimidation";
    for (const held of ["stealth", "insight", "religion"]) {
      expect(optionAt(entity, slot, held).unmetPrereqs[0]).toMatchObject({ code: "already-proficient", required: held });
    }
    expect(optionAt(entity, slot, "arcana").available).toBe(true);
    expect(optionAt(entity, "race/half-orc/custom-origin-language-orc", "common").unmetPrereqs[0].code).toBe("already-known");
    const dwarf = addClass(hero(["race/dwarf"]), "rogue", OPTS);
    expect(optionAt(dwarf, "race/dwarf/custom-origin-weapon-battleaxe", "tool:thieves-tools").available).toBe(false);
  });

  it("gives the race's value back when the character later gets the picked one as a fixed grant", () => {
    const entity = hero(["race/elf", "race/elf/custom-origin-skill-perception/insight", "background/acolyte"]);
    expect(evaluate(entity).built.originSwaps).toEqual([]);
    expect(evaluate(entity).built.skillProficiencies).toEqual(["perception", "insight", "religion"]);
  });

  it("drops the pick of another slot when its value goes back to the race", () => {
    const slot = (value: string) => `race/own-race/custom-origin-${value}`;
    const own = withRace({ skillProficiencies: ["arcana", "nature"], languages: ["common", "orc"] });
    const entity = hero(
      [
        "race/own-race",
        `${slot("skill-arcana")}/stealth`,
        `${slot("skill-nature")}/arcana`,
        `${slot("language-common")}/elvish`,
        `${slot("language-orc")}/common`,
      ],
      own,
    );
    const back = deselect(deselect(entity, slot("skill-arcana").split("/"), "stealth", own), slot("language-common").split("/"), "elvish", own);
    const { built } = evaluate(back, own);
    expect(built.originSwaps).toEqual([]);
    expect(built.skillProficiencies).toEqual(["arcana", "nature"]);
    expect(built.languages).toEqual(["common", "orc"]);
  });

  it("offers the Dwarf's tool pick every other tool, but not one that the character has", () => {
    const entity = hero(["race/dwarf", "race/dwarf/tool-proficiency/smiths-tools"]);
    const slot = "race/dwarf/tool-proficiency/smiths-tools/custom-origin-tool-smiths-tools";
    const offered = (from: Entity2014) => slotsOf(from).find((s) => s.actualPath.join("/") === slot)?.options ?? [];
    const tools = listRecords("tools", OPTS).map((t) => t.key);
    expect(offered(entity).map((o) => o.key)).toEqual(tools.filter((key) => key !== "smiths-tools"));
    expect(offered(entity).filter((o) => !o.available)).toEqual([]);
    const rogue = addClass(entity, "rogue", OPTS);
    expect(
      offered(rogue)
        .filter((o) => !o.available)
        .map((o) => o.key),
    ).toEqual(["thieves-tools"]);
  });

  it("makes a language or tool that a slot holds unavailable in the pools of the race and the class", () => {
    const elf = hero(["race/half-elf", "race/half-elf/custom-origin-language-elvish/draconic"]);
    expect(optionAt(elf, "languages", "draconic").unmetPrereqs).toEqual([
      { code: "already-known", required: "draconic", label: "Does not know Draconic already" },
    ]);
    expect(optionAt(elf, "languages", "elvish").available).toBe(true);
    expect(() => select(elf, ["languages"], "draconic", OPTS)).toThrow("Draconic");

    const bard = addClass(hero(["race/dwarf", "race/dwarf/custom-origin-weapon-battleaxe/tool:lute"]), "bard", OPTS);
    const pool = evaluate(bard).selections.find((s) => s.actualPath[0] === "class" && s.options.some((o) => o.key === "lute"));
    if (!pool) throw new Error("The Bard has no instrument choice");
    expect(pool.options.find((o) => o.key === "lute")?.unmetPrereqs).toMatchObject([{ code: "already-proficient", required: "lute" }]);
    expect(pool.options.filter((o) => !o.available).map((o) => o.key)).toEqual(["lute"]);
  });

  it("lets the Dwarf's tool pick become any tool, and trades with a weapon slot", () => {
    const pick = "race/dwarf/tool-proficiency/smiths-tools";
    const slot = `${pick}/custom-origin-tool-smiths-tools`;
    const entity = hero(["race/dwarf", pick, `${slot}/lute`, "race/dwarf/custom-origin-weapon-battleaxe/tool:smiths-tools"]);
    expect(evaluate(entity).built.toolProficiencies).toEqual(["lute", "smiths-tools"]);
    const back = evaluate(deselect(entity, slot.split("/"), "lute", OPTS));
    expect(back.built.toolProficiencies).toEqual(["smiths-tools"]);
    expect(back.built.weaponProficiencies).toContain("battleaxe");
    expect(back.problems).toEqual([]);
  });

  it("gives an option of a choice slots, but not when the list has each value or a pool is shared", () => {
    const skill = (key: "arcana" | "nature") => ({ key, name: key, skillProficiencies: [key] });
    const own = withRace({
      choices: [
        { selectionKey: "gift", name: "Gift", min: 1, max: 1, options: [skill("arcana"), skill("nature")] },
        { selectionKey: "tongue", name: "Tongue", min: 1, max: 1, ref: ["languages"], optionPool: { kind: "languages", includeExotic: false } },
        { selectionKey: "speech", name: "Speech", min: 1, max: 1, optionPool: { kind: "languages", includeExotic: false } },
        {
          selectionKey: "talent",
          name: "Talent",
          min: 1,
          max: 1,
          options: (["str", "dex", "con", "int", "wis", "cha"] as const).map((ability) => ({
            key: ability,
            name: ability,
            abilityIncreases: [{ ability, amount: 1 }],
          })),
        },
      ],
    });
    const base = ["race/own-race", "race/own-race/gift/arcana", "languages/orc", "race/own-race/speech/giant", "race/own-race/talent/str"];
    expect(slotKeys(hero(base, own), own)).toEqual(["skill-arcana", "language-giant"]);
    const swapped = hero([...base, "race/own-race/gift/arcana/custom-origin-skill-arcana/stealth"], own);
    expect(evaluate(swapped, own).built.skillProficiencies).toEqual(["stealth"]);
  });
});

describe("the rest of the character", () => {
  it("keeps the Dragonborn's ancestry and Breath Weapon", () => {
    const base = ["race/dragonborn", "race/dragonborn/draconic-ancestry/red"];
    const before = evaluate(hero(base)).built;
    const after = evaluate(hero([...base, "race/dragonborn/custom-origin-ability-str/con", "race/dragonborn/custom-origin-language-draconic/elvish"])).built;
    expect(after.resistances).toEqual(["fire"]);
    expect(after.features).toEqual(before.features);
    expect(after.specialAttacks[0]).toMatchObject({ damageType: "fire", saveDc: 11 });
  });

  it("drops the picks of the old race and the old subrace", () => {
    const entity = hero([
      "race/dwarf",
      "race/dwarf/custom-origin-ability-con/str",
      "race/dwarf/subrace/hill-dwarf",
      "race/dwarf/subrace/hill-dwarf/custom-origin-ability-wis/dex",
    ]);
    expect(swapsOf(entity)).toEqual(["con>str", "wis>dex"]);
    const elf = select(entity, ["race"], "elf", OPTS);
    expect(swapsOf(elf)).toEqual([]);
    expect(evaluate(elf).problems).toEqual([]);
    expect(evaluate(elf).built.abilities).toMatchObject({ str: 10, dex: 12, con: 10 });
  });

  it("drops the pick that the new race gives already, and then no pick that has a place", () => {
    // The standard Human gives Common and one pick, and the Acolyte two. The Half-Orc gives Common and Orc, and no pick.
    const human = hero(["race/human", "background/acolyte", "languages/elvish", "languages/orc", "languages/draconic"]);
    const { built } = evaluate(select(human, ["race"], "half-orc", OPTS));
    expect([...built.languages].sort()).toEqual(["common", "draconic", "elvish", "orc"]);
  });

  it("clears a subrace, which needs a choice, with its language, and keeps the swap of the race", () => {
    const entity = hero(["race/elf", "race/elf/custom-origin-ability-dex/str", "race/elf/subrace/high-elf", "languages/orc"]);
    expect(() => deselect(entity, ["race", "elf", "subrace"], "high-elf", OPTS)).toThrow('"Subrace" needs a choice');
    const cleared = clearChoice2014(entity, ["race", "elf", "subrace"], "high-elf", OPTS);
    const { built } = evaluate(cleared);
    expect(built.subrace).toBeNull();
    expect(built.languages).not.toContain("orc");
    expect(swapsOf(cleared)).toEqual(["dex>str"]);
  });

  it("works on a copy in the character's custom layer, which the prune keeps", () => {
    const race = editableRecord("races", "elf", OPTS);
    if (!race) throw new Error("No elf");
    const characterCustom = testPack({ races: [race] }, "custom");
    const options: Options2014 = { rules: "2014", characterCustom };
    const entity = hero(["race/elf", "race/elf/custom-origin-ability-dex/con"], options);
    const { built, contributions } = evaluate(entity, options);
    expect(built.abilities).toMatchObject({ dex: 10, con: 12 });
    expect(contributions.abilityIncreases?.[0].grant).toMatchObject({ layer: "characterCustom", recordKey: "elf" });
    expect(pruneCharacterCustom2014(entity, characterCustom as never)).toBe(characterCustom);
  });
});

it("reads the value of an option of a slot: a weapon slot also takes a tool", () => {
  expect([originValueOf2014("weapon", "longsword"), originValueOf2014("weapon", "tool:smiths-tools"), originValueOf2014("language", "orc")]).toEqual([
    { kind: "weapon", value: "longsword" },
    { kind: "tool", value: "smiths-tools" },
    { kind: "language", value: "orc" },
  ]);
  expect(["custom-origin-language-orc", "subrace"].map(isOriginSlotKey2014)).toEqual([true, false]);
});
