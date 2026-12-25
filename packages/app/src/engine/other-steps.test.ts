// The block of the main pick of the Background step (ORC-347, docs/design/character-builder.md "After the pick"): the
// lines of the other-steps list, and the left mark of the step.
import { beforeAll, expect, test } from "vitest";
import { type BuilderSelection, builderSteps } from "./builder.ts";
import { evaluationOf } from "./character-2014.ts";
import { type Homebrew, loadEngine } from "./engine.ts";
import type { Entity2014 } from "./engine-2014.ts";
import { lineKind, otherStepLines, stepMark } from "./other-steps.ts";
import { ARTISAN, SAGE_PACKS } from "./test-backgrounds.ts";
import { buildCharacter, withPicks } from "./test-characters.ts";

beforeAll(() => loadEngine());

/** The steps of the entity, and its top-level background selection. */
function build(entity: Entity2014, homebrew?: Homebrew) {
  const steps = builderSteps(evaluationOf(entity, { homebrew }).selections);
  const background = steps.find((s) => s.name === "Background")!.selections.find((s) => s.key === "background")!;
  return { steps, background };
}

const fighter = () => buildCharacter([["fighter", 1]]).entity;
const select = (entity: Entity2014, path: string[], key: string, homebrew?: Homebrew) => withPicks({ entity }, [[path, key]], { homebrew }).entity;

test("Acolyte gives two languages on Proficiencies and its two equipment choices on Equipment; its step has no pick left", () => {
  const { steps, background } = build(select(fighter(), ["background"], "acolyte"));
  expect(otherStepLines(background, steps)).toEqual([
    { kind: "Languages", step: "Proficiencies", picks: [] },
    { kind: "Starting equipment", step: "Equipment", picks: [] },
  ]);
  expect(stepMark([background])).toBe(0);
});

test("a picked language shows on its line", () => {
  let entity = select(fighter(), ["background"], "acolyte");
  const { background } = build(entity);
  const languages = background.moved.find((s) => lineKind(s) === "Languages")!;
  entity = select(entity, languages.actualPath, "elvish");
  const { steps, background: after } = build(entity);
  expect(otherStepLines(after, steps)[0]).toEqual({ kind: "Languages", step: "Proficiencies", picks: ["Elvish"] });
});

test("the pack background Sage gives a language and an artisan's tool; after the tool pick, the tool line has it", () => {
  let entity = select(fighter(), ["background"], "sage", SAGE_PACKS);
  let { steps, background } = build(entity, SAGE_PACKS);
  expect(otherStepLines(background, steps).map(({ kind, step }) => [kind, step])).toEqual([
    ["Languages", "Proficiencies"],
    ["Tools", "Proficiencies"],
  ]);
  entity = select(entity, ARTISAN, "smiths-tools", SAGE_PACKS);
  ({ steps, background } = build(entity, SAGE_PACKS));
  expect(otherStepLines(background, steps)[1]).toEqual({ kind: "Tools", step: "Proficiencies", picks: ["Smith's Tools"] });
});

test("with no background, the list is empty and the step has 1 left", () => {
  const { steps, background } = build(fighter());
  expect(otherStepLines(background, steps)).toEqual([]);
  expect(stepMark([background])).toBe(1);
});

test("the kind of a line comes from the tags of its selection, else its name", () => {
  const node = (key: string, name: string, tags: string[]) => ({ key, name, tags }) as BuilderSelection;
  expect(lineKind(node("asi", "Ability Score Increase", ["ability-scores"]))).toBe("Ability scores");
  expect(lineKind(node("skill-expertise", "Expertise", ["skill-profs"]))).toBe("Expertise");
  expect(lineKind(node("high-elf-cantrip", "Cantrip", ["spells"]))).toBe("Cantrip");
  expect(lineKind(node("spells-known", "Spells Known", ["spells"]))).toBe("Spells");
  expect(lineKind(node("feats", "Feat", ["feats"]))).toBe("Feat");
  expect(lineKind(node("armor-profs", "Armor", ["armor-profs"]))).toBe("Other proficiencies");
  expect(lineKind(node("x", "Draconic Ancestry", []))).toBe("Draconic Ancestry");
});

test("a line kind of a proficiency is the group of the Proficiencies step", () => {
  const node = (key: string, name: string, tags: string[]) => ({ key, name, tags }) as BuilderSelection;
  expect(lineKind(node("bonus", "Bonus", ["expertise"]))).toBe("Expertise");
});
