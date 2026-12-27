// The feats of an old strict entity, which are at the root, go under the
// source that opens each one.

import { describe, expect, it } from "vitest";
import type { StrictOption } from "../core/entity.ts";
import { optionsAt } from "../core/entity.ts";
import { addClass2014, type Entity2014, emptyCharacter2014, evaluate2014, select2014, setClassLevel2014 } from "../rules2014/index.ts";
import { importCharacter } from "./import-character.ts";
import { placeMarkedFeats, placeRootFeats, UNPLACED_FEATS } from "./strict-feats.ts";
import { readStrict } from "./testing.ts";

const OPTS = { rules: "2014" } as const;
const LEVEL_4 = ["class", "fighter", "levels", "level-4", "asi-or-feat"];
const LEVEL_6 = ["class", "fighter", "levels", "level-6", "asi-or-feat"];

/** A Fighter 6 with a feat to pick at the levels, and with these feats at the root. */
function fighter(featLevels: readonly string[][], feats: readonly StrictOption[]): Entity2014 {
  const leveled = setClassLevel2014(addClass2014(emptyCharacter2014(), "fighter", OPTS), "fighter", 6, OPTS);
  return withRootFeats(
    featLevels.reduce((entity, path) => select2014(entity, path, "feat", OPTS), leveled),
    feats,
  );
}

const withRootFeats = (entity: Entity2014, feats: readonly StrictOption[]): Entity2014 => ({
  ...entity,
  selections: [...entity.selections, { key: "feats", options: [...feats] }],
});

const featsAt = (entity: Entity2014, path: readonly string[]) => optionsAt(entity, [...path, "feat", "feats"]).map(({ key }) => key);
const rootFeats = (entity: Entity2014) => optionsAt(entity, ["feats"]).map(({ key }) => key);

describe("placeRootFeats", () => {
  it("puts the feats in the open selections of the levels, first to last, with an unknown feat too", () => {
    const placed = placeRootFeats(fighter([LEVEL_4, LEVEL_6], [{ key: "grappler" }, { key: "lost-feat" }]), OPTS).entity;
    expect(featsAt(placed, LEVEL_4)).toEqual(["grappler"]);
    expect(featsAt(placed, LEVEL_6)).toEqual(["lost-feat"]);
    expect(rootFeats(placed)).toEqual([]);
  });

  it("keeps the picks under a feat", () => {
    const feat = { key: "lost-feat", selections: [{ key: "ability", option: { key: "wis" } }] };
    const placed = placeRootFeats(fighter([LEVEL_4], [feat]), OPTS).entity;
    expect(optionsAt(placed, [...LEVEL_4, "feat", "feats"])).toEqual([feat]);
  });

  it("leaves a feat at the root when no selection is open", () => {
    const placed = placeRootFeats(fighter([LEVEL_4], [{ key: "grappler" }, { key: "lost-feat" }]), OPTS).entity;
    expect(featsAt(placed, LEVEL_4)).toEqual(["grappler"]);
    expect(rootFeats(placed)).toEqual(["lost-feat"]);
    const none = fighter([], [{ key: "grappler" }]);
    expect(placeRootFeats(none, OPTS).entity).toEqual(none);
  });

  it("fills the levels before the Variant Human", () => {
    const variant = ["race", "human", "variant"];
    const human = (entity: Entity2014) => select2014(select2014(entity, ["race"], "human", OPTS), variant, "variant-human", OPTS);
    const feats = (entity: Entity2014) => optionsAt(entity, [...variant, "variant-human", "feats"]).map(({ key }) => key);
    const withLevel = placeRootFeats(human(fighter([LEVEL_4], [{ key: "grappler" }, { key: "lost-feat" }])), OPTS).entity;
    expect(featsAt(withLevel, LEVEL_4)).toEqual(["grappler"]);
    expect(feats(withLevel)).toEqual(["lost-feat"]);
    expect(feats(placeRootFeats(human(fighter([], [{ key: "grappler" }])), OPTS).entity)).toEqual(["grappler"]);
  });
});

describe("placeMarkedFeats", () => {
  // The levels of a class that no content has give no selection, thus the feats stay at the root.
  const lostClass = (entity: Entity2014): Entity2014 => JSON.parse(JSON.stringify(entity).replace('"key":"fighter"', '"key":"lost-class"'));
  const backAgain = (entity: Entity2014): Entity2014 => JSON.parse(JSON.stringify(entity).replace('"key":"lost-class"', '"key":"fighter"'));
  const FEATS = [{ key: "grappler" }, { key: "lost-feat" }];

  it("places the marked feats when each class has a record again, and takes the mark away", () => {
    const source = fighter([LEVEL_4], FEATS);
    const converted = placeRootFeats({ ...lostClass(source), values: { ...source.values, other: { "orc-alchemy.sheet/closed": ["a"] } } }, OPTS).entity;
    expect(rootFeats(converted)).toEqual(["grappler", "lost-feat"]);
    expect(converted.values?.other).toEqual({ "orc-alchemy.sheet/closed": ["a"], [UNPLACED_FEATS]: ["grappler", "lost-feat"] });
    expect(placeMarkedFeats(converted, OPTS)).toBe(converted);

    const placed = placeMarkedFeats(backAgain(converted), OPTS);
    expect(featsAt(placed, LEVEL_4)).toEqual(["grappler"]);
    expect(rootFeats(placed)).toEqual(["lost-feat"]);
    expect(placed.values?.other).toEqual({ "orc-alchemy.sheet/closed": ["a"] });
    expect(placeMarkedFeats(placed, OPTS)).toBe(placed);
  });

  it("places only the marked feats", () => {
    const entity = fighter([LEVEL_4, LEVEL_6], FEATS);
    const placed = placeMarkedFeats({ ...entity, values: { ...entity.values, other: { [UNPLACED_FEATS]: ["lost-feat"] } } }, OPTS);
    expect(featsAt(placed, LEVEL_4)).toEqual(["lost-feat"]);
    expect(featsAt(placed, LEVEL_6)).toEqual([]);
    expect(rootFeats(placed)).toEqual(["grappler"]);
    expect(placed.values).toEqual(entity.values);
  });

  it("leaves a feat at the root with no mark, also with an open selection", () => {
    // The conversion of a character with each class puts no mark on the feat that the player had beyond the rules.
    const converted = placeRootFeats(fighter([], [{ key: "grappler" }]), OPTS).entity;
    expect(converted.values?.other).toBeUndefined();
    const opened = select2014(converted, LEVEL_4, "feat", OPTS);
    expect(placeMarkedFeats(opened, OPTS)).toBe(opened);
  });
});

describe("a fixture with a feat", () => {
  it.each([
    ["fighter-20", "class/fighter/levels/level-6/asi-or-feat/feat/feats", "grappler"],
    ["warlock-10-drow", "class/warlock/levels/level-4/asi-or-feat/feat/feats", "keen-mind"],
  ])("%s has it under the level", (name, path, feat) => {
    const { entity } = importCharacter(readStrict("characters", name));
    const chosen = evaluate2014(entity, OPTS).selections.filter(({ tags, selected }) => tags.includes("feats") && selected.length > 0);
    expect(chosen.map(({ actualPath, selected, remaining }) => [actualPath.join("/"), selected, remaining])).toEqual([[path, [feat], 0]]);
  });
});
