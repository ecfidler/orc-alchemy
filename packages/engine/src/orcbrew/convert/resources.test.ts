// The resources and costs under the keys of the app (ORC-476), from the
// stored pack to the sheet.
// Spec: docs/design/2014-engine.md ("2014 homebrew format at rest") and
// docs/design/features-and-traits.md ("A resource in a pack").

import { describe, expect, it } from "vitest";
import { addClass, emptyCharacter, evaluate, select, setClassLevel } from "../../facade.ts";
import { type Homebrew, isStoredMap, type StoredMap } from "../stored.ts";
import { classPack, subclassPack, TRICKS } from "./class-testing.ts";
import { convert, packsOf, type Step } from "./testing.ts";

const APP = "~:orc-alchemy.content";
const number = (value: number): StoredMap => ({ "~:kind": "~:number", "~:value": value });

const STEAM: StoredMap = {
  "~:key": "~:steam",
  "~:name": "Steam",
  "~:description": "Hot steam.",
  "~:level": 2,
  "~:unit": { "~:one": "puff", "~:many": "puffs" },
  "~:amount": {
    "~:kind": "~:table",
    "~:steps": [
      { "~:from": 2, "~:value": 3 },
      { "~:from": 5, "~:value": 6 },
    ],
  },
  "~:rest": [
    { "~:rest": "~:short", "~:amount": 1 },
    { "~:rest": "~:long", "~:amount": "~:all" },
  ],
  "~:die": [
    { "~:from": 5, "~:value": 8 },
    { "~:from": 1, "~:value": 6 },
  ],
  "~:facts": [{ "~:label": "Reach", "~:steps": [{ "~:from": 1, "~:value": "10 feet" }] }],
};

const TINKER = classPack(
  {
    [`${APP}/resources`]: [STEAM, { "~:key": "~:grit", "~:level": 1, "~:amount": number(2) }],
    [`${APP}/pick-costs`]: [{ "~:selection": "~:tricks", "~:resource": "~:steam", "~:amount": 1, "~:picks": [{ "~:name": "Roll", "~:amount": 2 }] }],
    "~:level-selections": [{ "~:type": "~:tricks", "~:level": 3, "~:num": 2 }],
    "~:traits": [
      { "~:name": "Hiss", [`${APP}/cost`]: { "~:resource": "~:steam", "~:amount": "~:choice" } },
      { "~:name": "Vent", [`${APP}/cost`]: { "~:resource": "~:steam", "~:amount": 2 } },
      { "~:name": "Look", [`${APP}/cost`]: { "~:resource": "~:steam" } },
      { "~:name": "Flash", [`${APP}/cost`]: { "~:slot": true } },
    ],
  },
  TRICKS,
);

function freeze<T>(value: T): T {
  if (typeof value === "object" && value !== null) Object.values(Object.freeze(value)).forEach(freeze);
  return value;
}

function sheetOf(homebrew: Homebrew, classKey: string, level: number, steps: readonly Step[] = []) {
  const options = { rules: "2014", packs: packsOf(freeze(homebrew)) } as const;
  let entity = setClassLevel(addClass(emptyCharacter("2014"), classKey, options), classKey, level, options);
  for (const [path, key] of steps) entity = select(entity, path, key, options);
  return evaluate(entity, options).built;
}

describe("the resources of a stored pack", () => {
  const tricks = ["class", "tester", "levels", "level-3", "tricks"];
  const before = JSON.stringify(TINKER);
  const { resources, features } = sheetOf(TINKER, "tester", 5, [
    [tricks, "roll"],
    [tricks, "hop"],
  ]);
  const steam = resources.find(({ name }) => name === "Steam");

  it("are on the sheet with the values of the level", () => {
    expect(steam).toMatchObject({ max: 6, recharge: "long-rest", unit: { one: "puff", many: "puffs" }, die: 8, text: "Hot steam." });
    expect(steam?.facts).toEqual([{ label: "Reach", value: "10 feet" }]);
    // Without a name, a unit and a rest rule.
    expect(resources.find(({ name }) => name === "grit")).toMatchObject({ max: 2, recharge: "none" });
    expect(sheetOf(TINKER, "tester", 1).resources.map(({ name }) => name)).toEqual(["grit"]);
  });

  it("have their options with the costs", () => {
    const costOf = Object.fromEntries((steam?.options ?? []).map(({ featureName, cost }) => [featureName, cost]));
    expect(costOf).toEqual({
      Hiss: { kind: "chosen" },
      Vent: { kind: "fixed", amount: 2 },
      Look: undefined,
      Roll: { kind: "fixed", amount: 2 },
      Hop: { kind: "fixed", amount: 1 },
    });
    expect(features.find(({ name }) => name === "Flash")).toMatchObject({ cost: { kind: "slot" } });
  });

  it("do not change the stored pack", () => expect(JSON.stringify(TINKER)).toBe(before));

  it("give an option to a resource of the SRD class", () => {
    const homebrew = subclassPack("monk", { "~:traits": [{ "~:name": "Still Palm", "~:level": 3, [`${APP}/cost`]: { "~:resource": "~:ki", "~:amount": 2 } }] });
    const path: Step = [["class", "monk", "levels", "level-3", "monastic-tradition"], "example"];
    const ki = sheetOf(homebrew, "monk", 3, [path]).resources.find(({ name }) => name === "Ki");
    expect(ki?.options).toContainEqual(expect.objectContaining({ featureName: "Still Palm", cost: { kind: "fixed", amount: 2 } }));
  });

  it("leave out a value that is not valid, with an issue", () => {
    const [plugin] = Object.values(TINKER);
    const classes = plugin["~:orcpub.dnd.e5/classes"];
    const tester = isStoredMap(classes) ? classes["~:tester"] : null;
    const bad: StoredMap = {
      ...(isStoredMap(tester) ? tester : {}),
      [`${APP}/resources`]: [
        { ...STEAM, "~:level": 1.5 },
        { ...STEAM, "~:key": "~:fog", "~:rest": [{ "~:rest": "~:nap", "~:amount": 1 }] },
      ],
      "~:traits": [{ "~:name": "Hiss", [`${APP}/cost`]: { "~:resource": "~:fog", "~:amount": 0 } }],
      [`${APP}/pick-costs`]: "none",
    };
    const { packs, issues } = convert({ Pack: { ...TRICKS, "~:orcpub.dnd.e5/classes": { "~:tester": bad } } });
    expect(packs[0].classes[0].resources).toMatchObject([{ key: "fog", rest: [], options: [{ feature: "Hiss" }] }]);
    expect(packs[0].classes[0].resources?.[0].options?.[0]).not.toHaveProperty("cost");
    expect(issues.map(({ kind }) => kind)).toEqual(["unreadable", "unreadable", "unreadable", "unreadable"]);
  });
});
