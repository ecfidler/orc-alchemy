// The random fill of a 2014 character (ORC-242, docs/design/2014-engine.md "Legacy DMV character and magic-item
// import/export").

import { describe, expect, it } from "vitest";
import { flattenOptions, optionsAt } from "../core/entity.ts";
import { addClass, autofill, type Entity2014, emptyCharacter, evaluate, select, setAbilityScores, setClassLevel } from "../index.ts";
import { packsOf } from "../orcbrew/convert/testing.ts";
import { importCharacter, parseOrcbrew } from "../orcbrew/index.ts";
import { characterNames, read, readStrict } from "../orcbrew/testing.ts";

const OPTIONS = { rules: "2014" } as const;
const EMPTY = emptyCharacter("2014");
const SEEDS = Array.from({ length: 6 }, (_, i) => i + 1);

const open = (entity: Entity2014) =>
  evaluate(entity, OPTIONS)
    .selections.filter((selection) => selection.remaining !== 0)
    .map((selection) => selection.path.join("/"));
const keys = (entity: Entity2014, key: string) => optionsAt(entity, [key]).map((option) => option.key);
const picks = (entity: Entity2014) => flattenOptions(entity).map(({ path, value }) => `${path.join("/")}=${JSON.stringify(value ?? null)}`);

describe("autofill for the 2014 rules", () => {
  it.each(SEEDS)("completes an empty character with seed %i, the same way each time", (seed) => {
    const filled = autofill(EMPTY, { ...OPTIONS, seed });
    expect(open(filled)).toEqual([]);
    expect(evaluate(filled, OPTIONS).problems).toEqual([]);
    for (const key of ["race", "class", "background", "alignment"]) expect(keys(filled, key)).toHaveLength(1);
    expect(autofill(EMPTY, { ...OPTIONS, seed })).toEqual(filled);
  });

  it("gives other characters for other seeds", () => {
    expect(new Set(SEEDS.map((seed) => JSON.stringify(autofill(EMPTY, { ...OPTIONS, seed })))).size).toBe(SEEDS.length);
  });

  it("keeps each choice of the character, and stores no fixed item again", () => {
    let entity = setAbilityScores(EMPTY, { str: 8, dex: 14, con: 13, int: 15, wis: 12, cha: 10 });
    entity = select(entity, ["race"], "dwarf", OPTIONS);
    entity = setClassLevel(addClass(entity, "wizard", OPTIONS), "wizard", 5, OPTIONS);
    const filled = autofill(entity, { ...OPTIONS, seed: 7 });
    expect(picks(filled)).toEqual(expect.arrayContaining(picks(entity)));
    expect(open(filled)).toEqual([]);
    expect(keys(filled, "class")).toEqual(["wizard"]);
    // The background is new, so its fixed items and coins come.
    expect(evaluate(filled, OPTIONS).built.coins.gp).toBeGreaterThan(0);
    expect(autofill(filled, { ...OPTIONS, seed: 8 })).toEqual(filled);
  });

  it.each(["wizard", "warlock", "sorcerer", "fighter"])("completes a %s of level 20", (key) => {
    const entity = setClassLevel(addClass(EMPTY, key, OPTIONS), key, 20, OPTIONS);
    expect(open(autofill(entity, { ...OPTIONS, seed: 3 }))).toEqual([]);
  });

  it("fills with the options of packs too", () => {
    const packs = packsOf(parseOrcbrew(read("community-gmbinder-homebrew.orcbrew")).data ?? {});
    const options = { ...OPTIONS, packs };
    const filled = SEEDS.map((seed) => autofill(EMPTY, { ...options, seed })).map((character) => {
      expect(evaluate(character, options).selections.filter((selection) => selection.remaining !== 0)).toEqual([]);
      return JSON.stringify(character);
    });
    expect(filled).toEqual(SEEDS.map((seed) => JSON.stringify(autofill(EMPTY, { ...options, seed }))));
    expect(filled).not.toEqual(SEEDS.map((seed) => JSON.stringify(autofill(EMPTY, { ...OPTIONS, seed }))));
  });

  it.each([
    ...characterNames("legacy").map((name) => ["legacy", name] as const),
    ...["srd-wizard-5-gnome", "srd-cleric-5-gnome"].map((name) => ["corpus", name] as const),
  ])("keeps each choice of the saved character %s/%s", (folder, name) => {
    const { entity } = importCharacter(readStrict(folder, name));
    const filled = autofill(entity, { ...OPTIONS, seed: 5 });
    expect(picks(filled)).toEqual(expect.arrayContaining(picks(entity)));
  });

  // Grappler needs Strength 13. With 15, each feat selection alone could take it.
  it.each([8, 15])("leaves a second feat open when the content has one feat, and fills the rest (Strength %i)", (str) => {
    const scores = setAbilityScores(EMPTY, { str, dex: 14, con: 13, int: 12, wis: 10, cha: 10 });
    let entity = setClassLevel(addClass(scores, "fighter", OPTIONS), "fighter", 8, OPTIONS);
    for (const level of ["level-4", "level-6"]) entity = select(entity, ["class", "fighter", "levels", level, "asi-or-feat"], "feat", OPTIONS);
    const filled = autofill(entity, { ...OPTIONS, seed: 1 });
    const feats = open(filled);
    expect(feats.length).toBeGreaterThan(0);
    for (const path of feats) expect(path).toMatch(/asi-or-feat\/feat\/feats$/);
  });
});
