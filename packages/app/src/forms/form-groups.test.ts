// The list of the popup of the forms (docs/design/wild-shape.md "The list of forms", "Choose forms" and "Seen forms").
import { beforeAll, expect, test } from "vitest";
import { LANTERN_MOTH } from "../components/stat-block-gallery.tsx";
import { type Creature, creaturesOf, loadMonsters } from "../engine/monsters.ts";
import { type FormGroup, type FormQuery, formGroups, movementsOf, NO_QUERY, rowsIn, startOfList } from "./form-groups.ts";
import type { SeenForm } from "./seen-forms.ts";
import { wildShapeSource } from "./wild-shape.ts";

let srd: Creature[];
beforeAll(async () => {
  await loadMonsters();
  srd = creaturesOf({ homebrew: undefined }, {});
});

const sourceAt = (level: number) => wildShapeSource({ level, uses: { left: 2, max: 2 }, facts: {}, circle: null });
const seenOf = (...names: string[]): SeenForm[] => names.map((name) => ({ key: name.toLowerCase().replaceAll(" ", "-"), name }));
/** The groups of the check mode at a druid level. */
const all = (level: number, query: FormQuery = NO_QUERY, creatures = srd) =>
  formGroups({ source: sourceAt(level), creatures, seen: [], checking: true }, query);
/** The groups outside the check mode at druid level 5. */
const only = (seen: SeenForm[], query: FormQuery = NO_QUERY, creatures = srd) => formGroups({ source: sourceAt(5), creatures, seen, checking: false }, query);
const names = (groups: FormGroup[]) => groups.flatMap(rowsIn).map(({ name }) => name);
const outline = (groups: FormGroup[]) => groups.map((group) => [group.heading.text, ...rowsIn(group).map(({ name }) => name)]);

test("the check mode has each beast that a level allows, by challenge rating, and no swarm", () => {
  const groups = all(2);
  expect(groups.map(({ heading, closes }) => [heading.text, closes])).toEqual([
    ["CR 1/4", false],
    ["CR 1/8", false],
    ["CR 0", false],
    [`Forms available at higher levels (${rowsIn(groups[3]!).length})`, true],
  ]);
  expect(groups[3]!.parts.map(({ heading }) => heading?.text)).toEqual(["CR 1", "CR 1/2", "CR 1/4", "CR 1/8", "CR 0"]);
  expect(names([groups[3]!])).toContain("Brown Bear");
  expect(names([groups[3]!])).toContain("Owl");
  expect(names(groups)).not.toContain("Polar Bear");
  expect(names(groups).filter((name) => /swarm|dragon/i.test(name))).toEqual([]);
  const first = names([groups[0]!]);
  expect(first).toEqual([...first].sort());
  // Each beast with a challenge rating of 1 or less is there at each level.
  expect(names(all(8)).length).toBe(names(groups).length);
  expect(all(8).some(({ closes }) => closes)).toBe(false);
});

test("a creature with no challenge rating is under a heading with a name, after the forms of higher levels", () => {
  const moth: Creature = { record: { ...LANTERN_MOTH, speed: "10 ft." } };
  const groups = all(2, NO_QUERY, [...srd, moth]);
  expect(groups.at(-2)?.id).toBe("later");
  expect(groups.at(-1)?.heading).toEqual({ text: "--", name: "No challenge rating" });
  expect(names([groups.at(-1)!])).toEqual(["Lantern Moth"]);
  // One that flies is a form of a higher level.
  expect(
    all(2, NO_QUERY, [...srd, { record: LANTERN_MOTH }])
      .at(-1)
      ?.parts.at(-1)?.heading?.text,
  ).toBe("--");
});

test("outside the check mode only the seen forms that Wild Shape gives show, and a creature that is not in the content is last", () => {
  const seen = seenOf("Wolf", "Adult Red Dragon", "Polar Bear", "Ash Elk", "Giant Eagle", "Cat");
  expect(outline(only(seen))).toEqual([
    ["CR 1/4", "Wolf"],
    ["CR 0", "Cat"],
    ["Forms available at higher levels (1)", "Giant Eagle"],
    ["--", "Ash Elk"],
  ]);
  expect(only(seen).at(-1)?.parts[0]?.rows[0]).not.toHaveProperty("creature");
  // The rows of the check mode have it too, so that the user can uncheck it.
  const content = { source: sourceAt(5), creatures: srd, seen, checking: true };
  expect(outline(formGroups(content, NO_QUERY)).at(-1)).toEqual(["--", "Ash Elk"]);
  // It shares the heading with the creatures that have no challenge rating.
  const moth: Creature = { record: { ...LANTERN_MOTH, speed: "10 ft." } };
  expect(outline(formGroups({ ...content, creatures: [...srd, moth] }, NO_QUERY)).at(-1)).toEqual(["--", "Lantern Moth", "Ash Elk"]);
});

test("a search finds a name, and two movements show only the forms that do both", () => {
  const seen = seenOf("Wolf", "Ash Elk");
  expect(names(all(5, { text: " WOLF ", movements: [], type: null }))).toEqual(["Giant Wolf Spider", "Wolf", "Dire Wolf"]);
  expect(names(only(seen, { text: "elk", movements: [], type: null }))).toEqual(["Ash Elk"]);
  expect(names(only(seen, { text: "", movements: ["Climbs"], type: null }))).toEqual([]);
  expect(only(seen, { text: "zzz", movements: [], type: null })).toEqual([]);
  const both = all(5, { text: "", movements: ["Flies", "Swims"], type: null }).flatMap(rowsIn);
  expect(both.map(({ name }) => name)).toEqual(["Flying Snake"]);
  expect(movementsOf(both[0]!.creature!.record)).toEqual(["Flies", "Swims"]);
});

test("the popup opens in the check mode with no form to show, and else at the current form or at the first one", () => {
  const start = (seen: SeenForm[], current?: string, level = 5) => {
    const { selected, ...others } = startOfList({ source: sourceAt(level), creatures: srd, seen }, current);
    return { ...others, selected: selected?.name };
  };
  const seen = seenOf("Wolf", "Cat", "Giant Eagle");
  expect(start([])).toEqual({ checking: true, opened: [], selected: "Ape" });
  expect(start(seenOf("Adult Red Dragon"))).toMatchObject({ checking: true });
  expect(start(seen)).toEqual({ checking: false, opened: [], selected: "Wolf" });
  expect(start(seen, "cat")).toEqual({ checking: false, opened: [], selected: "Cat" });
  expect(start(seen, "brown-bear").selected).toBe("Wolf");
  expect(start(seen, "giant-eagle")).toEqual({ checking: false, opened: ["later"], selected: "Giant Eagle" });
  // Only a closed heading: nothing is selected.
  expect(start(seenOf("Giant Eagle"))).toEqual({ checking: false, opened: [], selected: undefined });
});
