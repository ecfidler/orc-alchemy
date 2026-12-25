// The Race step (ORC-348, docs/design/character-builder.md "The Background and Race steps"): the subrace rule, the
// section Choices of the block of a race, and the lines to other steps. origin-detail.test.ts has the detail panel.
import { flattenOptions } from "@orc-alchemy/engine/2014";
import { beforeAll, expect, test } from "vitest";
import { type BuilderSelection, builderSteps, treeNodes } from "./builder.ts";
import { evaluationOf, optionsOf } from "./character-2014.ts";
import { type Homebrew, loadEngine } from "./engine.ts";
import type { Entity2014 } from "./engine-2014.ts";
import { lineKind, otherStepLines } from "./other-steps.ts";
import { choiceSelections, isSubraceFact, soleSubraceOf, subracesOf } from "./race-step.ts";
import { planChange } from "./removed-picks.ts";
import { buildCharacter, withPicks } from "./test-characters.ts";
import { ASH_DWARF_PACKS } from "./test-races.ts";

beforeAll(() => loadEngine());

const fighter = () => buildCharacter([["fighter", 1]]).entity;
/** The entity with one more pick. */
const select = (entity: Entity2014, path: string[], key: string) => withPicks({ entity }, [[path, key]]).entity;
/** The paths of the picks under the race. */
const picksOf = (entity: Entity2014, race: string) =>
  flattenOptions(entity)
    .map(({ path }) => [...path])
    .filter((path) => path.length > 2 && path[0] === "race" && path[1] === race);

/** The fighter with the race picked as the Race step picks it: through the plan of the change. */
const withRace = (race: string, homebrew?: Homebrew) =>
  planChange({ entity: fighter(), content: { homebrew } }, { kind: "pick", path: ["race"], to: race }).apply().entity;

/** The steps of the entity, and its top-level race selection. */
function build(entity: Entity2014, homebrew?: Homebrew) {
  const steps = builderSteps(evaluationOf(entity, { homebrew }).selections);
  const race = steps.find((s) => s.name === "Race")!.selections.find((s) => s.key === "race")!;
  return { steps, race, picked: race.options.find((o) => o.selected)! };
}

const keys = (selections: BuilderSelection[]) => selections.map((s) => s.key);

test("Dragonborn: Draconic Ancestry is in Choices, with its ten dragons; the race has no subrace and no line to another step", () => {
  const { steps, race, picked } = build(withRace("dragonborn"));
  const choices = choiceSelections(picked);
  expect(keys(choices)).toEqual(["draconic-ancestry"]);
  expect(choices[0].options).toHaveLength(10);
  expect(choices[0].remaining).toBe(1);
  expect(otherStepLines(race, steps)).toEqual([]);
});

test("Dwarf with one subrace: the pick picks Hill Dwarf too, Choices has no Subrace row, and the tool is a line to Proficiencies", () => {
  expect(soleSubraceOf("dwarf", optionsOf())).toEqual({ key: "hill-dwarf", name: "Hill Dwarf" });
  const entity = withRace("dwarf");
  expect(picksOf(entity, "dwarf")).toContainEqual(["race", "dwarf", "subrace", "hill-dwarf"]);
  const { steps, race, picked } = build(entity);
  expect(isSubraceFact(picked.selections.find((s) => s.key === "subrace")!)).toBe(true);
  expect(choiceSelections(picked)).toEqual([]);
  expect(race.remaining).toBe(0);
  expect(otherStepLines(race, steps)).toEqual([{ kind: "Tools", step: "Proficiencies", picks: [] }]);
});

test("Dwarf with two subraces (a pack subrace): the pick picks no subrace, and Choices has the Subrace row", () => {
  const entity = withRace("dwarf", ASH_DWARF_PACKS);
  expect(picksOf(entity, "dwarf").filter((pick) => pick[2] === "subrace")).toEqual([]);
  const { picked } = build(entity, ASH_DWARF_PACKS);
  const choices = choiceSelections(picked);
  expect(keys(choices)).toEqual(["subrace"]);
  expect(isSubraceFact(choices[0])).toBe(false);
  expect(subracesOf("dwarf", optionsOf({ homebrew: ASH_DWARF_PACKS })).map((s) => s.name)).toEqual(["Hill Dwarf", "Ash Dwarf"]);
});

test("a Dwarf from before ORC-348, with no subrace, keeps its Subrace row so that the player can pick Hill Dwarf", () => {
  const { picked } = build(select(fighter(), ["race"], "dwarf"));
  expect(keys(choiceSelections(picked))).toEqual(["subrace"]);
});

test("the change question of a pick that keeps a subrace asks nothing more: Dwarf in the place of Half-Elf picks Hill Dwarf", () => {
  const halfElf = withRace("half-elf");
  const plan = planChange({ entity: halfElf, content: { homebrew: undefined } }, { kind: "pick", path: ["race"], to: "dwarf" });
  expect(plan.question).toBeNull();
  expect(picksOf(plan.apply().entity, "dwarf")).toContainEqual(["race", "dwarf", "subrace", "hill-dwarf"]);
});

test("a change from a race with one subrace asks nothing for that subrace: Elf in the place of Dwarf, and Dwarf in the place of Elf", () => {
  const plan = (entity: Entity2014, to: string) => planChange({ entity, content: { homebrew: undefined } }, { kind: "pick", path: ["race"], to });
  expect(plan(withRace("dwarf"), "elf").question).toBeNull();
  const elf = plan(withRace("dwarf"), "elf").apply().entity;
  expect(picksOf(elf, "elf")).toContainEqual(["race", "elf", "subrace", "high-elf"]);
  expect(plan(elf, "dwarf").question).toBeNull();
});

test("Half-Elf: no choice on the Race step, and three lines to other steps, Ability scores, Skills and Languages", () => {
  const { steps, race, picked } = build(withRace("half-elf"));
  expect(choiceSelections(picked)).toEqual([]);
  expect(otherStepLines(race, steps)).toEqual([
    { kind: "Ability scores", step: "Ability scores", picks: [] },
    { kind: "Skills", step: "Proficiencies", picks: [] },
    { kind: "Languages", step: "Proficiencies", picks: [] },
  ]);
});

/** The selection that the race opens on another step whose line in the other-steps list has the kind. */
const movedNode = (race: BuilderSelection, kind: string) =>
  treeNodes(treeNodes([race], { picked: true }).flatMap((node) => node.moved)).find((node) => lineKind(node) === kind)!;

test("High Elf: the cantrip is a Cantrip line to Spells, and after the pick the line has the cantrip", () => {
  let entity = withRace("elf");
  let { steps, race } = build(entity);
  expect(otherStepLines(race, steps)).toEqual([
    { kind: "Languages", step: "Proficiencies", picks: [] },
    { kind: "Cantrip", step: "Spells", picks: [] },
  ]);
  const cantrip = movedNode(race, "Cantrip");
  const fireBolt = cantrip.options.find((o) => o.name === "Fire Bolt")!;
  entity = select(entity, cantrip.actualPath, fireBolt.key);
  ({ steps, race } = build(entity));
  expect(otherStepLines(race, steps)[1]).toEqual({ kind: "Cantrip", step: "Spells", picks: ["Fire Bolt"] });
});

test("Variant Human: after the pick of the variant, the feat is a Feat line to Feats, and after the pick the line has the feat", () => {
  let entity = select(withRace("human"), ["race", "human", "variant"], "variant-human");
  let { steps, race } = build(entity);
  expect(otherStepLines(race, steps).map(({ kind, step }) => [kind, step])).toEqual([
    ["Ability scores", "Ability scores"],
    ["Skills", "Proficiencies"],
    ["Languages", "Proficiencies"],
    ["Feat", "Feats"],
  ]);
  const feat = movedNode(race, "Feat");
  // Grappler is the one feat of the SRD.
  const grappler = feat.options.find((o) => o.name === "Grappler")!;
  entity = select(entity, feat.actualPath, grappler.key);
  ({ steps, race } = build(entity));
  expect(otherStepLines(race, steps).at(-1)).toEqual({ kind: "Feat", step: "Feats", picks: ["Grappler"] });
});
