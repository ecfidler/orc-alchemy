// The clean-up after a change removes only what the change itself made invalid (docs/design/2014-engine.md § Cascade-safe
// mutations and previewChange). Both editions use it.
import { describe, expect, it } from "vitest";
import { optionsAt, removedPicks, type StrictEntity, topPicks } from "./entity.ts";
import { modifiersFor } from "./modifiers.ts";
import { clearChoice, deselect, previewChange, select } from "./mutations.ts";
import { option, type Selection, selection, type Template } from "./template.ts";

interface Hero {
  languages: readonly string[];
  skills: readonly string[];
}
const m = modifiersFor<Hero>();

const language = (name: string, grantMode: "fixed" | "picked") =>
  m.push("languages", name, { grant: { layer: "built-in", grantKey: `language:${name}`, grantMode } });
const pool = (max: number, keys = ["dwarvish", "elvish", "orc", "giant"]): Selection<Hero> =>
  selection({
    name: "Languages",
    ref: ["languages"],
    min: max,
    max,
    multiselect: max > 1,
    options: keys.map((key) => option({ name: key, modifiers: [language(key, "picked")] })),
  });
const skill = (name: string, grantMode: "fixed" | "picked") => m.push("skills", name, { grant: { layer: "built-in", grantKey: `skill:${name}`, grantMode } });

const template: Template<Hero> = {
  base: { languages: [], skills: [] },
  selections: [
    selection({ name: "Alignment", options: [option({ name: "Good" }), option({ name: "Evil" })] }),
    selection({
      name: "Race",
      options: [
        option({ name: "Human", selections: [pool(1)] }),
        option({ name: "Scholar", selections: [pool(2)] }),
        option({ name: "Goblin", selections: [pool(1, ["orc"])] }),
        option({ name: "Elf", modifiers: [language("elvish", "fixed")], selections: [pool(1)] }),
        option({ name: "Orc", modifiers: [skill("stealth", "fixed")] }),
      ],
    }),
    selection({
      name: "Background",
      options: [option({ name: "Acolyte", selections: [pool(2)] }), option({ name: "Sage", selections: [pool(1)] }), option({ name: "Spy" })],
    }),
    selection({
      name: "Skills",
      multiselect: true,
      max: 2,
      options: ["stealth", "arcana"].map((name) => option({ name, modifiers: [skill(name, "picked")] })),
    }),
  ],
};

/** The hero with these picks: one key in each selection of `picks`, and the languages and the skills. */
const hero = (picks: Record<string, string>, languages: string[] = [], skills: string[] = []): StrictEntity<Hero> => ({
  selections: [
    ...Object.entries(picks).map(([key, value]) => ({ key, option: { key: value } })),
    ...(languages.length > 0 ? [{ key: "languages", options: languages.map((key) => ({ key })) }] : []),
    ...(skills.length > 0 ? [{ key: "skills", options: skills.map((key) => ({ key })) }] : []),
  ],
});
const keys = (entity: StrictEntity<Hero>, key = "languages") => optionsAt(entity, [key]).map((o) => o.key);
const pick = (entity: StrictEntity<Hero>, path: string, key: string) => select(template, entity, [path], key);

describe("a pick that was invalid before the change", () => {
  it("stays in a pool that does not offer it", () => {
    expect(keys(pick(hero({ alignment: "good", race: "scholar" }, ["elvish", "lost-tongue"]), "alignment", "evil"))).toEqual(["elvish", "lost-tongue"]);
  });

  it("stays in a pool that no source of the character opens", () => {
    const entity = hero({ alignment: "good", race: "lost-race" }, ["elvish", "lost-tongue"]);
    expect(keys(pick(entity, "alignment", "evil"))).toEqual(["elvish", "lost-tongue"]);
    // Also when the change opens the pool with fewer places than the character has picks.
    expect(keys(pick(entity, "race", "human"))).toEqual(["elvish", "lost-tongue"]);
  });

  it("stays when it repeats a fixed value, and goes when the change makes the repeat", () => {
    expect(keys(pick(hero({ alignment: "good", race: "orc" }, [], ["stealth"]), "alignment", "evil"), "skills")).toEqual(["stealth"]);
    expect(keys(pick(hero({ race: "human" }, [], ["stealth", "arcana"]), "race", "orc"), "skills")).toEqual(["arcana"]);
  });

  it("goes with a pool that the change closes", () => {
    expect(keys(pick(hero({ race: "human" }, ["elvish", "lost-tongue"]), "race", "orc"))).toEqual([]);
  });
});

describe("the picks over the maximum", () => {
  it("go first when they repeat a fixed value that the character had before", () => {
    const entity = hero({ race: "elf", background: "acolyte" }, ["elvish", "orc", "giant"]);
    expect(keys(pick(entity, "background", "spy"))).toEqual(["orc"]);
    expect(keys(pick(entity, "background", "sage"))).toEqual(["orc", "giant"]);
  });

  it("stay when the change does not touch the pool", () => {
    const entity = hero({ alignment: "good", race: "scholar" }, ["dwarvish", "elvish", "orc"]);
    expect(keys(pick(entity, "alignment", "evil"))).toEqual(["dwarvish", "elvish", "orc"]);
    expect(keys(deselect(template, entity, ["languages"], "elvish"))).toEqual(["dwarvish", "orc"]);
  });

  it("go from the last one, as many as the change adds", () => {
    // 4 picks with a maximum of 4, then 3.
    const full = hero({ race: "scholar", background: "acolyte" }, ["dwarvish", "elvish", "orc", "giant"]);
    expect(keys(pick(full, "race", "human"))).toEqual(["dwarvish", "elvish", "orc"]);
    // 4 picks with a maximum of 3, then 2: one of the two over the maximum was there.
    const over = hero({ race: "human", background: "acolyte" }, ["dwarvish", "elvish", "orc", "giant"]);
    expect(keys(pick(over, "background", "spy"))).toEqual(["dwarvish", "elvish"]);
    expect(keys(clearChoice(template, over, ["race"], "human"))).toEqual(["dwarvish", "elvish", "orc"]);
  });

  it("stay when another pick takes the place of the pick in a pool of one", () => {
    expect(keys(pick(hero({ race: "human" }, ["dwarvish", "elvish"]), "languages", "orc"))).toEqual(["orc", "elvish"]);
    expect(keys(pick(hero({ race: "human" }, ["dwarvish"]), "languages", "orc"))).toEqual(["orc"]);
  });

  it("count without the picks that the new pool does not offer", () => {
    expect(keys(pick(hero({ race: "scholar" }, ["elvish", "orc"]), "race", "goblin"))).toEqual(["orc"]);
  });
});

describe("removedPicks", () => {
  const before: StrictEntity = {
    selections: [
      { key: "race", option: { key: "elf", selections: [{ key: "subrace", option: { key: "drow" } }] } },
      { key: "asi", options: [{ key: "str" }, { key: "str" }] },
    ],
  };

  it("counts a pick that the character has two times", () => {
    expect(removedPicks(before, { selections: [{ key: "asi", options: [{ key: "str" }] }] })).toEqual([
      ["race", "elf"],
      ["race", "elf", "subrace", "drow"],
      ["asi", "str"],
    ]);
    expect(removedPicks(before, before)).toEqual([]);
  });

  it("topPicks leaves out a pick under a listed pick", () => {
    expect(topPicks(removedPicks(before, { selections: [] }))).toEqual([
      ["race", "elf"],
      ["asi", "str"],
      ["asi", "str"],
    ]);
  });

  it("gives the picks of previewChange", () => {
    const entity = hero({ race: "scholar" }, ["elvish", "orc"]);
    const { removedPicks: listed, nextEntity } = previewChange(template, entity, (current) => pick(current, "race", "human"));
    expect(listed.map(({ path }) => path)).toEqual(removedPicks(entity, nextEntity));
  });
});
