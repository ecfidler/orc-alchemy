// Monster data, on-demand loading of `srd52-monsters`, and the Druid Wild Shape
// forms hook (ORC-236; SRD 5.2.1 p42, p344 to p364).

import { beforeEach, describe, expect, it } from "vitest";
import { druidAt } from "../../golden/characters/druid.ts";
import { fighter } from "../../golden/characters/fighter.ts";
import { availableSelections, canChoose } from "../core/build.ts";
import { MutationError } from "../core/mutations.ts";
import { SRD_MONSTERS_PACK } from "../format/keys.ts";
import { SRD52 } from "./built-in.ts";
import { buildCharacter, deselect, type Entity2024, evaluate, getRecord, listRecords, needsMonsters, removeLevel, select } from "./evaluate.ts";
import { HOOKS } from "./hooks/index.ts";
import { isMonstersLoaded, loadMonsters, resetMonstersForTest } from "./monsters.ts";
import { loadContentPack } from "./packs.ts";
import { template2024 } from "./template.ts";
import { testClass, testPackFile } from "./testing.ts";

const FORMS_PATH = ["class", "srd52:druid", "wild-shape-forms"] as const;
const OPTIONS = { rules: "2024" as const };

/** Removes the preselected Wild Shape forms from an entity so tests can probe `select()` cleanly. */
function withoutForms(entity: Entity2024): Entity2024 {
  const copy = structuredClone(entity);
  const druid = copy.selections?.find((s) => s.key === "class")?.options?.find((o) => o.key === "srd52:druid");
  if (druid?.selections) {
    druid.selections = druid.selections.filter((s) => s.key !== "wild-shape-forms");
  }
  return copy;
}

/** Returns the active Wild Shape Forms selection with full option objects for a Druid entity. */
function formsSelection(entity: Entity2024) {
  const built = buildCharacter(entity, OPTIONS);
  const sel = availableSelections(entity, built, template2024).find((s) => s.key === "wild-shape-forms");
  if (!sel) throw new Error("Expected wild-shape-forms selection");
  return { built, sel };
}

beforeEach(() => {
  resetMonstersForTest();
});

describe("on-demand loading of srd52-monsters", () => {
  it("does not load monsters for a Fighter or a level 1 Druid, and loads them for a level 2 Druid", () => {
    expect(isMonstersLoaded()).toBe(false);
    for (const check of fighter.checks) {
      expect(needsMonsters(check.entity, OPTIONS)).toBe(false);
      expect(evaluate(check.entity, OPTIONS).problems).toEqual([]);
    }
    expect(isMonstersLoaded()).toBe(false);

    const level1Druid = druidAt(1);
    expect(needsMonsters(level1Druid, OPTIONS)).toBe(false);
    expect(evaluate(level1Druid, OPTIONS).problems).toEqual([]);
    expect(isMonstersLoaded()).toBe(false);

    const level2Druid = druidAt(2);
    // Checking needsMonsters walks the template without touching the lazy options getter.
    expect(needsMonsters(level2Druid, OPTIONS)).toBe(true);
    expect(isMonstersLoaded()).toBe(false);

    const evaluated = evaluate(level2Druid, OPTIONS);
    expect(evaluated.problems).toEqual([]);
    expect(isMonstersLoaded()).toBe(true);
  });

  it("loads monsters asynchronously and caches the pack", async () => {
    expect(isMonstersLoaded()).toBe(false);
    const first = await loadMonsters();
    expect(isMonstersLoaded()).toBe(true);
    expect(first.pack.id).toBe(SRD_MONSTERS_PACK);
    expect(first.monsters).toHaveLength(342);
    expect(await loadMonsters()).toBe(first);
  });

  it("loads monsters on demand only when listRecords or getRecord asks for monsters", () => {
    expect(listRecords("classes", OPTIONS).length).toBe(12);
    expect(getRecord("classes", "srd52:druid", OPTIONS)?.name).toBe("Druid");
    expect(isMonstersLoaded()).toBe(false);

    const monsters = listRecords("monsters", OPTIONS);
    expect(isMonstersLoaded()).toBe(true);
    expect(monsters).toHaveLength(342);

    resetMonstersForTest();
    expect(isMonstersLoaded()).toBe(false);
    expect(getRecord("monsters", "srd52-monsters:wolf", OPTIONS)).toMatchObject({ name: "Wolf", creatureType: "beast", challengeRating: 0.25 });
    expect(getRecord("monsters", "srd52-monsters:octopus", OPTIONS)).toMatchObject({ name: "Octopus", creatureType: "beast", challengeRating: 0 });
    expect(isMonstersLoaded()).toBe(true);
  });
});

describe("Druid Wild Shape forms (SRD 5.2.1 p42)", () => {
  it("at level 2 offers 4 forms up to CR 1/4 without a Fly Speed", () => {
    const base = withoutForms(druidAt(2));
    const { built, sel } = formsSelection(base);
    expect([sel.min, sel.max]).toEqual([4, 4]);
    expect(sel.options).toHaveLength(84);
    expect(sel.options.filter((o) => canChoose(o, built))).toHaveLength(39);

    const blackBear = sel.options.find((o) => o.key === "srd52-monsters:black-bear");
    const owl = sel.options.find((o) => o.key === "srd52-monsters:owl");
    expect(blackBear && canChoose(blackBear, built)).toBe(false);
    expect(blackBear?.prereqs.every((p) => p.hideIfFail)).toBe(true);
    expect(owl && canChoose(owl, built)).toBe(false);
    expect(owl?.prereqs.some((p) => p.label === "Wild Shape allows a Fly Speed" && p.hideIfFail)).toBe(true);

    expect(() => select(base, [...FORMS_PATH], "srd52-monsters:black-bear", OPTIONS)).toThrow(MutationError);
    expect(() => select(base, [...FORMS_PATH], "srd52-monsters:owl", OPTIONS)).toThrow(MutationError);

    const full = evaluate(druidAt(2), OPTIONS);
    expect(full.problems).toEqual([]);
    expect(full.selections.find((s) => s.key === "wild-shape-forms")).toMatchObject({ min: 4, max: 4, remaining: 0 });
    expect(full.built.wildShape?.forms).toHaveLength(4);
  });

  it("at level 4 offers 6 forms up to CR 1/2 without a Fly Speed", () => {
    const base = withoutForms(druidAt(4));
    const { built, sel } = formsSelection(base);
    expect([sel.min, sel.max]).toEqual([6, 6]);
    expect(sel.options.filter((o) => canChoose(o, built))).toHaveLength(46);

    const blackBear = sel.options.find((o) => o.key === "srd52-monsters:black-bear");
    const brownBear = sel.options.find((o) => o.key === "srd52-monsters:brown-bear");
    const owl = sel.options.find((o) => o.key === "srd52-monsters:owl");
    expect(blackBear && canChoose(blackBear, built)).toBe(true);
    expect(brownBear && canChoose(brownBear, built)).toBe(false);
    expect(owl && canChoose(owl, built)).toBe(false);

    expect(() => select(base, [...FORMS_PATH], "srd52-monsters:brown-bear", OPTIONS)).toThrow(MutationError);
    expect(() => select(base, [...FORMS_PATH], "srd52-monsters:owl", OPTIONS)).toThrow(MutationError);
    expect(evaluate(druidAt(4), OPTIONS).problems).toEqual([]);
  });

  it("at level 8 offers 8 forms up to CR 1 with Fly Speed, excluding CR 2 and non-Beasts", () => {
    const base = withoutForms(druidAt(8));
    const { built, sel } = formsSelection(base);
    expect([sel.min, sel.max]).toEqual([8, 8]);
    expect(sel.options.filter((o) => canChoose(o, built))).toHaveLength(64);

    const brownBear = sel.options.find((o) => o.key === "srd52-monsters:brown-bear");
    const owl = sel.options.find((o) => o.key === "srd52-monsters:owl");
    const polarBear = sel.options.find((o) => o.key === "srd52-monsters:polar-bear");
    expect(brownBear && canChoose(brownBear, built)).toBe(true);
    expect(owl && canChoose(owl, built)).toBe(true);
    expect(polarBear && canChoose(polarBear, built)).toBe(false);
    expect(() => select(base, [...FORMS_PATH], "srd52-monsters:polar-bear", OPTIONS)).toThrow(MutationError);

    // Non-Beasts in the Animals chapter (Celestial, Swarm of Tiny Beasts) are never Wild Shape options.
    expect(sel.options.find((o) => o.key === "srd52-monsters:giant-eagle")).toBeUndefined();
    expect(sel.options.find((o) => o.key === "srd52-monsters:swarm-of-bats")).toBeUndefined();
    expect(evaluate(druidAt(8), OPTIONS).problems).toEqual([]);
  });

  it("trims over-max wild-shape-forms on removeLevel and still flags CR 1 and Fly Speed forms on a level 4 Druid", () => {
    let entity = druidAt(8);
    for (let i = 0; i < 4; i++) {
      entity = removeLevel(entity, "srd52:druid", OPTIONS);
    }
    const { built, problems, selections } = evaluate(entity, OPTIONS);
    expect(built.wildShape).toMatchObject({ knownForms: 6, maxChallengeRating: 0.5, flySpeed: false });
    expect(selections.find((s) => s.key === "wild-shape-forms")?.remaining).toBe(0);
    expect(built.wildShape?.forms).toHaveLength(6);
    expect(problems).toEqual([]);

    // A constructed level-4 Druid holding CR 1 (Brown Bear) and Fly Speed (Owl) forms still flags both as prerequisite problems.
    const invalidLevel4 = structuredClone(withoutForms(druidAt(4)));
    const druidOption = invalidLevel4.selections.find((s) => s.key === "class")?.options?.find((o) => o.key === "srd52:druid");
    druidOption?.selections?.push({
      key: "wild-shape-forms",
      options: [
        { key: "srd52-monsters:riding-horse" },
        { key: "srd52-monsters:spider" },
        { key: "srd52-monsters:wolf" },
        { key: "srd52-monsters:rat" },
        { key: "srd52-monsters:brown-bear" },
        { key: "srd52-monsters:owl" },
      ],
    });
    const checked = evaluate(invalidLevel4, OPTIONS);
    expect(checked.problems).toContainEqual({
      kind: "prerequisite",
      path: [...FORMS_PATH, "srd52-monsters:brown-bear"],
      reason: '"Brown Bear" needs: Challenge Rating within your Wild Shape limit',
    });
    expect(checked.problems).toContainEqual({
      kind: "prerequisite",
      path: [...FORMS_PATH, "srd52-monsters:owl"],
      reason: '"Owl" needs: Wild Shape allows a Fly Speed',
    });
  });

  it("swaps a known form cleanly via deselect and select (Long Rest form change)", () => {
    const level2 = druidAt(2);
    const swapped = select(deselect(level2, [...FORMS_PATH], "srd52-monsters:rat", OPTIONS), [...FORMS_PATH], "srd52-monsters:octopus", OPTIONS);
    const { built, problems } = evaluate(swapped, OPTIONS);
    expect(problems).toEqual([]);
    expect(built.wildShape?.forms).toEqual(["srd52-monsters:riding-horse", "srd52-monsters:spider", "srd52-monsters:wolf", "srd52-monsters:octopus"]);
  });
});

describe("homebrew monsters and reserved pack ids", () => {
  it("offers a homebrew Beast monster as a Wild Shape form and includes it in listRecords/getRecord", () => {
    const loaded = loadContentPack(
      testPackFile({
        monsters: [
          {
            key: "dire-otter",
            name: "Dire Otter",
            size: "small",
            creatureType: "beast",
            challengeRating: 0.25,
            armorClass: 13,
            hitPoints: 9,
            speed: { walk: 25, swim: 40 },
            abilities: { str: 10, dex: 16, con: 12, int: 4, wis: 12, cha: 8 },
          },
          {
            key: "clockwork-hound",
            name: "Clockwork Hound",
            size: "medium",
            creatureType: "construct",
            challengeRating: 0.25,
            armorClass: 14,
            hitPoints: 12,
            speed: { walk: 40 },
            abilities: { str: 12, dex: 12, con: 12, int: 4, wis: 10, cha: 4 },
          },
        ],
      }),
    );
    expect(loaded.issues).toEqual([]);
    if (!loaded.pack) throw new Error("Homebrew pack did not load");
    const opts = { rules: "2024" as const, packs: [loaded.pack] };

    expect(listRecords("monsters", opts)).toHaveLength(344);
    expect(getRecord("monsters", "test:dire-otter", opts)?.name).toBe("Dire Otter");

    const level2 = deselect(druidAt(2), [...FORMS_PATH], "srd52-monsters:rat", opts);
    const chosen = select(level2, [...FORMS_PATH], "test:dire-otter", opts);
    const { built, problems } = evaluate(chosen, opts);
    expect(problems).toEqual([]);
    expect(built.wildShape?.forms).toContain("test:dire-otter");
    expect(() => select(level2, [...FORMS_PATH], "test:clockwork-hound", opts)).toThrow(MutationError);
  });

  it("refuses a homebrew pack that uses the reserved srd52-monsters pack id", () => {
    const loaded = loadContentPack({
      format: "alchemy-content",
      version: 1,
      rules: "2024",
      pack: { id: SRD_MONSTERS_PACK, name: "Fake Monsters" },
    });
    const fakePack = loaded.pack;
    if (!fakePack) throw new Error("Expected pack to parse");
    expect(() => evaluate(druidAt(1), { rules: "2024", packs: [fakePack] })).toThrow(`Homebrew pack cannot use reserved pack id "${SRD_MONSTERS_PACK}"`);
  });
});

describe("wild-shape-forms hook", () => {
  it("is registered in HOOKS", () => {
    expect(HOOKS.has("wild-shape-forms")).toBe(true);
  });

  it("drops effects on invalid hook arguments during loadContentPack", () => {
    const loaded = loadContentPack(
      testPackFile({
        classes: [
          testClass("zero-forms", {
            levels: [{ level: 1, effects: [{ hook: "wild-shape-forms", args: { count: 0 } }] }],
          }),
          testClass("bad-class-ref", {
            levels: [{ level: 1, effects: [{ hook: "wild-shape-forms", args: { count: 1, class: "not-a-ref" } }] }],
          }),
        ],
      }),
    );
    expect(loaded.issues).toHaveLength(2);
    expect(loaded.issues.every((issue) => issue.dropped === "effects")).toBe(true);
    expect(loaded.pack?.classes.every((c) => !c.levels?.length)).toBe(true);
  });

  it("pools explicit class args on a subclass levels entry and stays lazy until the subclass is chosen", () => {
    const loaded = loadContentPack(
      testPackFile({
        classes: [
          testClass("shifter", {
            effects: [{ hook: "wild-shape", args: { shapes: [{ level: 3, knownForms: 1, maxChallengeRating: 0.25, flySpeed: false }] } }],
          }),
        ],
        subclasses: [
          {
            key: "circle-of-the-pack",
            name: "Circle of the Pack",
            class: "srd52:druid",
            levels: [{ level: 3, effects: [{ hook: "wild-shape-forms", args: { count: 1, class: "srd52:druid" } }] }],
          },
          {
            key: "beast-aspect",
            name: "Beast Aspect",
            class: "test:shifter",
            levels: [{ level: 3, effects: [{ hook: "wild-shape-forms", args: { count: 1, class: "test:shifter" } }] }],
          },
        ],
      }),
      { packs: [SRD52] },
    );
    expect(loaded.issues).toEqual([]);
    if (!loaded.pack) throw new Error("Expected test pack to load");
    // Loading the pack converts every subclass via gateSelection without reading lazy options.
    expect(isMonstersLoaded()).toBe(false);

    const opts = { rules: "2024" as const, packs: [loaded.pack] };
    // Evaluating a character without the subclass never loads srd52-monsters.
    const shifterWithoutSubclass: Entity2024 = {
      selections: [
        {
          key: "class",
          options: [
            {
              key: "test:shifter",
              selections: [{ key: "levels", options: [{ key: "level-1" }, { key: "level-2" }, { key: "level-3" }] }],
            },
          ],
        },
      ],
    };
    expect(needsMonsters(shifterWithoutSubclass, opts)).toBe(false);
    evaluate(shifterWithoutSubclass, opts);
    expect(isMonstersLoaded()).toBe(false);

    // Choosing the subclass activates the lazy selection: needsMonsters stays lazy, evaluate loads it.
    const shifterWithSubclass: Entity2024 = {
      selections: [
        {
          key: "class",
          options: [
            {
              key: "test:shifter",
              selections: [
                {
                  key: "levels",
                  options: [
                    { key: "level-1" },
                    { key: "level-2" },
                    { key: "level-3", selections: [{ key: "subclass", option: { key: "test:beast-aspect" } }] },
                  ],
                },
              ],
            },
          ],
        },
      ],
    };
    expect(needsMonsters(shifterWithSubclass, opts)).toBe(true);
    expect(isMonstersLoaded()).toBe(false);
    const shifterEval = evaluate(shifterWithSubclass, opts);
    expect(isMonstersLoaded()).toBe(true);
    expect(shifterEval.selections.find((s) => s.key === "wild-shape-forms")).toMatchObject({
      actualPath: ["class", "test:shifter", "wild-shape-forms"],
      min: 1,
      max: 1,
    });

    // On Druid level 3, the subclass entry pools with Druid level 2's 4 forms for 5 total.
    const druidWithPackSubclass = select(druidAt(3), ["class", "srd52:druid", "levels", "level-3", "subclass"], "test:circle-of-the-pack", opts);
    const druidEval = evaluate(druidWithPackSubclass, opts);
    expect(druidEval.selections.find((s) => s.key === "wild-shape-forms")).toMatchObject({
      actualPath: [...FORMS_PATH],
      min: 5,
      max: 5,
      remaining: 1,
    });
    const withFifthForm = select(druidWithPackSubclass, [...FORMS_PATH], "srd52-monsters:octopus", opts);
    const finalEval = evaluate(withFifthForm, opts);
    expect(finalEval.problems).toEqual([]);
    expect(finalEval.built.wildShape?.forms).toHaveLength(5);
    expect(finalEval.built.wildShape?.forms).toContain("srd52-monsters:octopus");
  });
});
