// Test helpers: a pack with the resource keys of the app (features-and-traits.md, "A resource in a pack" and "The new
// amounts of a plain use"; ORC-476), in the Transit-JSON form of a stored pack, and the characters that use it. The
// class Tinker has the resource Steam from level 2, a selection whose picks cost 1 steam point, and features with the
// new amounts. The subclass Way of the Kettle of the monk spends ki points and has its own resource. Call loadEngine
// first.
import { engine, type Homebrew, type StrictEntity } from "../engine/engine.ts";
import { addFirstClass, newCharacter } from "../engine/new-character.ts";
import { type Sheet, toSheet } from "../engine/sheet.ts";
import { AMOUNT_KEY, COST_KEY, PICK_COSTS_KEY, RESOURCES_KEY } from "./pack-keys.ts";
import { readPackResources } from "./pack-resources.ts";

/** The name of the test pack. */
export const PACK = "Steamworks";

const kw = (name: string) => `~:${name}`;
type Rec = Record<string, unknown>;
const item = (key: string, name: string, more: Rec = {}): Rec => ({ "~:key": kw(key), "~:name": name, "~:option-pack": PACK, ...more });
const trait = (name: string, level: number, more: Rec = {}): Rec => ({ "~:name": name, "~:level": level, "~:description": `${name} text.`, ...more });
const longRest = (amount: unknown) => ({ "~:units": "~:orcpub.dnd.e5.units/long-rest", "~:amount": amount });

/** The Steam resource of the Tinker: 2 × the proficiency bonus from level 2, a short rest, a die and a fact. */
const STEAM = {
  "~:key": "~:steam",
  "~:name": "Steam",
  "~:description": "You build up steam in your pack.",
  "~:level": 2,
  "~:unit": { "~:one": "steam point", "~:many": "steam points" },
  "~:amount": { "~:kind": "~:proficiency", "~:times": 2 },
  "~:rest": [
    { "~:rest": "~:short", "~:amount": "~:all" },
    { "~:rest": "~:long", "~:amount": 1, "~:from": 10 },
  ],
  "~:die": [
    { "~:from": 2, "~:value": 6 },
    { "~:from": 11, "~:value": 8 },
  ],
  "~:facts": [
    {
      "~:label": "Pressure",
      "~:steps": [
        { "~:from": 2, "~:value": "Low" },
        { "~:from": 10, "~:value": "High" },
      ],
    },
  ],
};

/** The test pack, as the store holds it: the keys of the app on the class, the subclass and their features. */
export const resourcePack = (): Rec => ({
  [kw("orcpub.dnd.e5/selections")]: {
    [kw("gadgets")]: item("gadgets", "Gadgets", { "~:options": [{ "~:name": "Spring" }, { "~:name": "Lamp" }, { "~:name": "Hook" }] }),
  },
  [kw("orcpub.dnd.e5/classes")]: {
    [kw("tinker")]: item("tinker", "Tinker", {
      "~:hit-die": 8,
      "~:subclass-level": 3,
      "~:subclass-title": "Workshop",
      "~:profs": { "~:save": { "~:int": true, "~:con": true } },
      "~:level-selections": [{ "~:type": "~:gadgets", "~:level": 1, "~:num": 2 }],
      [RESOURCES_KEY]: [STEAM],
      // Each pick of Gadgets costs 1 steam point; the Hook costs 2.
      [PICK_COSTS_KEY]: [{ "~:selection": "~:gadgets", "~:resource": "~:steam", "~:amount": 1, "~:picks": [{ "~:name": "Hook", "~:amount": 2 }] }],
      "~:traits": [
        trait("Vent", 2, { "~:type": "~:b-action", [COST_KEY]: { "~:resource": "~:steam", "~:amount": "~:choice" } }),
        trait("Overdrive", 2, { [COST_KEY]: { "~:resource": "~:steam" } }),
        trait("Boiler Burst", 1, { "~:type": "~:action", [COST_KEY]: { "~:resource": "~:boiler", "~:amount": 1 } }),
        trait("Arc Weld", 1, { "~:type": "~:action", [COST_KEY]: { "~:slot": true } }),
        // The two new amounts of a plain use: a table by level with Unlimited, and 2 × the proficiency bonus.
        trait("Spark", 1, {
          "~:frequency": longRest(1),
          [AMOUNT_KEY]: {
            "~:kind": "~:table",
            "~:steps": [
              { "~:from": 1, "~:value": 1 },
              { "~:from": 3, "~:value": 3 },
              { "~:from": 5, "~:value": "~:unlimited" },
            ],
          },
        }),
        trait("Tool Sense", 1, { "~:frequency": longRest({ "~:prof-bonus": true }), [AMOUNT_KEY]: { "~:kind": "~:proficiency", "~:times": 2 } }),
      ],
    }),
  },
  [kw("orcpub.dnd.e5/subclasses")]: {
    [kw("way-of-the-kettle")]: item("way-of-the-kettle", "Way of the Kettle", {
      "~:class": "~:monk",
      [RESOURCES_KEY]: [
        {
          "~:key": "~:brew",
          "~:name": "Brew",
          "~:description": "You keep a hot brew.",
          "~:level": 3,
          "~:amount": { "~:kind": "~:ability", "~:ability": "~:orcpub.dnd.e5.character/wis", "~:min": 1 },
          "~:rest": [{ "~:rest": "~:long", "~:amount": "~:all" }],
        },
      ],
      "~:traits": [
        trait("Kettle Strike", 3, { "~:type": "~:action", [COST_KEY]: { "~:resource": "~:ki", "~:amount": 2 } }),
        trait("Steep", 3, { [COST_KEY]: { "~:resource": "~:brew", "~:amount": 1 } }),
      ],
    }),
  },
});

/** The loaded packs of the tests: the test pack only. */
export const resourceHomebrew = () => ({ [PACK]: resourcePack() });

/** The standard scores, 15 in each ability. */
const withScores = (entity: StrictEntity, options: object) => {
  const scores = Object.fromEntries(["str", "dex", "con", "int", "wis", "cha"].map((a) => [`~:orcpub.dnd.e5.character/${a}`, 15]));
  return engine().setField(entity, ["ability-scores", "standard-scores"], scores, options) as StrictEntity;
};

/**
 * A character of one class at a level with the test pack loaded: with the subclass of `subclass` at its level, and
 * the picks of `picks` (option keys, for example "hook") in a selection of level 1. `homebrew` gives other packs, such
 * as the packs that a form test saved.
 */
export function packCharacter(
  key: string,
  level: number,
  more: { subclass?: [level: number, key: string]; picks?: [selection: string, options: string[]] } = {},
  homebrew: Homebrew = resourceHomebrew(),
) {
  const e = engine();
  const options = { homebrew };
  let entity = addFirstClass(e, withScores(newCharacter(e), options), key, options);
  for (let n = 2; n <= level; n++) entity = e.addLevel(entity, key, options) as StrictEntity;
  if (more.subclass) {
    const [at, subclass] = more.subclass;
    const choice = key === "monk" ? "monastic-tradition" : "workshop";
    entity = e.select(entity, ["class", key, "levels", `level-${at}`, choice], subclass, options) as StrictEntity;
  }
  if (more.picks) {
    const [selection, picks] = more.picks;
    for (const pick of picks) entity = e.select(entity, ["class", key, "levels", "level-1", selection], pick, options) as StrictEntity;
  }
  return entity;
}

/** The sheet of a character with the test pack loaded (or `homebrew`), as the sheet page builds it with the sheet content of the packs. */
export function packSheetOf(entity: StrictEntity, homebrew: Homebrew = resourceHomebrew()): Sheet {
  const { built, selections } = engine().evaluate(entity, { homebrew });
  const content = { itemNames: new Map(), languageNames: new Map(), weaponDice: new Map(), packResources: readPackResources(homebrew) };
  return toSheet(built, entity, content, selections);
}
