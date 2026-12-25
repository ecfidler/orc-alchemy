// Editable copies of 2014 records (ORC-139, docs/design/2014-engine.md
// § Custom Origin and editable built-in records).

import { describe, expect, it } from "vitest";
import {
  addClass,
  type EditableRecordType2014,
  type EvaluateOptions,
  editableRecord,
  emptyCharacter,
  evaluate,
  getRecord,
  listRecords,
  select,
} from "../facade.ts";
import { CURRENT_VERSION, FORMAT } from "../format/schema.ts";
import { loadPack2014 } from "../format/srd51-load.ts";
import type { Pack2014 } from "../format/srd51-schema.ts";
import type { Entity2014 } from "./built.ts";
import { pruneCharacterCustom2014 } from "./content.ts";
import type { Evaluation2014 } from "./evaluate.ts";

type Options2014 = Extract<EvaluateOptions, { rules: "2014" }>;
const OPTS: Options2014 = { rules: "2014" };
const TYPES: EditableRecordType2014[] = ["races", "subraces", "backgrounds", "feats"];

/** Loads the records as a pack, so that the schema checks each one. */
function customLayer(records: Partial<Record<EditableRecordType2014, unknown[]>>): Pack2014 {
  const { pack, issues } = loadPack2014({
    format: FORMAT,
    version: CURRENT_VERSION,
    rules: "2014",
    pack: { id: "custom", name: "Custom" },
    ...records,
  });
  expect(issues).toEqual([]);
  if (!pack) throw new Error("The pack does not load");
  return pack;
}

const withCustom = (records: Parameters<typeof customLayer>[0]): Options2014 => ({ rules: "2014", characterCustom: customLayer(records) });

/** Chooses the first available option of each required choice until none is open. */
function fill(entity: Entity2014, options: Options2014): Entity2014 {
  let next = entity;
  for (let i = 0; i < 40; i += 1) {
    const open = evaluate(next, options).selections.find((s) => s.remaining > 0 && ["race", "background", "feats", "languages"].includes(s.actualPath[0]));
    const option = open?.options.find((o) => o.available && !open.selected.includes(o.key));
    if (!open || !option) return next;
    next = select(next, open.actualPath, option.key, options);
  }
  throw new Error("The choices do not end");
}

/** A character with the record chosen and its required choices made. */
function characterWith(type: EditableRecordType2014, key: string, options: Options2014, raceKey?: string): Entity2014 {
  const start = addClass(emptyCharacter("2014"), "rogue", options);
  if (type === "races") return fill(select(start, ["race"], key, options), options);
  if (type === "backgrounds") return fill(select(start, ["background"], key, options), options);
  if (type === "subraces") {
    const race = raceKey ?? getRecord("subraces", key, options)?.raceKey ?? "";
    return fill(select(select(start, ["race"], race, options), ["race", race, "subrace"], key, options), options);
  }
  const path = ["race", "human", "variant", "variant-human", "feats"];
  let human = select(select(start, ["race"], "human", options), ["race", "human", "variant"], "variant-human", options);
  // Grappler needs Strength 13.
  human = { ...human, selections: [...human.selections, { key: "ability-scores", option: { key: "manual-entry", value: { str: 15 } } }] };
  return select(human, path, key, options);
}

/** The evaluation without the layer in its provenance, which is right to differ. */
const withoutLayer = (result: Evaluation2014): unknown => JSON.parse(JSON.stringify(result, (key, value) => (key === "layer" ? undefined : value)));

describe("editableRecord", () => {
  const records = TYPES.flatMap((type) => listRecords(type, OPTS).map(({ key }) => [type, key] as const));

  it.each(records)("gives a copy of %s/%s that evaluates the same in the custom layer", (type, key) => {
    const copy = editableRecord(type, key, OPTS);
    expect(copy).toEqual(getRecord(type, key, OPTS));
    const options = withCustom({ [type]: [copy] });
    const entity = characterWith(type, key, OPTS);
    expect(withoutLayer(evaluate(entity, options))).toEqual(withoutLayer(evaluate(entity, OPTS)));
    expect(JSON.stringify(evaluate(entity, options).contributions)).toContain('"layer":"characterCustom"');
    expect(pruneCharacterCustom2014(entity, options.characterCustom as never)).toBe(options.characterCustom);
  });

  it("keeps the Dragonborn's Breath Weapon with its recharge", () => {
    const options = withCustom({ races: [editableRecord("races", "dragonborn", OPTS)] });
    const { built } = evaluate(characterWith("races", "dragonborn", options), options);
    expect(built.features.find((f) => f.id === "race/dragonborn/breath-weapon")?.uses).toEqual({ amount: 1, recharge: "short-rest" });
  });

  it("never changes the built-in record", () => {
    const copy = editableRecord("races", "elf", OPTS);
    copy?.abilityIncreases?.push({ ability: "str", amount: 5 });
    if (copy?.features) copy.features[0].name = "Changed";
    expect(getRecord("races", "elf", OPTS)?.abilityIncreases).toEqual([{ ability: "dex", amount: 2 }]);
    expect(getRecord("races", "elf", OPTS)?.features?.[0].name).toBe("Keen Senses");
  });

  it("gives undefined for an unknown key, the record of a pack before the built-in one, and refuses 2024", () => {
    expect(editableRecord("races", "no-such-race", OPTS)).toBeUndefined();
    const pack = { ...customLayer({ races: [{ key: "elf", name: "Pack Elf" }] }), pack: { id: "own", name: "Own" } };
    expect(editableRecord("races", "elf", { rules: "2014", packs: [pack] })).toEqual({ key: "elf", name: "Pack Elf" });
    expect(() => editableRecord("races", "elf", { rules: "2024" } as never)).toThrow("2014");
  });
});

describe("a renamed copy", () => {
  it("of the Dwarf offers the Hill Dwarf and an own subrace, and leaves the Dwarf as it is", () => {
    const copy = editableRecord("races", "dwarf", OPTS, { key: "my-dwarf", name: "My Dwarf" });
    expect(copy).toMatchObject({ key: "my-dwarf", name: "My Dwarf", copyOf: "dwarf" });
    const options = withCustom({ races: [copy], subraces: [{ key: "own-dwarf", name: "Own Dwarf", raceKey: "my-dwarf" }] });
    const subracesOf = (race: string) =>
      evaluate(select(emptyCharacter("2014"), ["race"], race, options), options)
        .selections.find((s) => s.key === "subrace")
        ?.options.map((o) => o.key);
    expect(subracesOf("my-dwarf")).toEqual(["hill-dwarf", "own-dwarf"]);
    expect(subracesOf("dwarf")).toEqual(["hill-dwarf"]);
    const { built, problems } = evaluate(characterWith("subraces", "hill-dwarf", options, "my-dwarf"), options);
    expect(built).toMatchObject({ race: "my-dwarf", subrace: "hill-dwarf" });
    expect(built.abilityIncreases.map((i) => `${i.ability}+${i.amount}`)).toEqual(["con+2", "wis+1"]);
    expect(problems).toEqual([]);
  });

  it("of a race lets the player make the own choices of its subraces", () => {
    const gift = { selectionKey: "gift", name: "Gift", min: 1, max: 1, ref: ["race", "r", "subrace", "s", "gift"], optionPool: { kind: "skills" } };
    const pack = {
      ...customLayer({ races: [{ key: "r", name: "R" }], subraces: [{ key: "s", name: "S", raceKey: "r", choices: [gift] }] }),
      pack: { id: "own", name: "Own" },
    };
    const packs: Options2014 = { rules: "2014", packs: [pack] };
    const copy = editableRecord("races", "r", packs, { key: "r2", name: "R2" });
    const options: Options2014 = { ...packs, characterCustom: customLayer({ races: [copy] }) };
    for (const race of ["r", "r2"]) {
      const start = select(select(emptyCharacter("2014"), ["race"], race, options), ["race", race, "subrace"], "s", options);
      const { built, problems } = evaluate(select(start, ["race", race, "subrace", "s", "gift"], "arcana", options), options);
      expect(built.skillProficiencies).toEqual(["arcana"]);
      expect(problems).toEqual([]);
    }
  });

  it("of a renamed copy still names the first race", () => {
    const first = editableRecord("races", "dwarf", OPTS, { key: "my-dwarf", name: "My Dwarf" });
    expect(editableRecord("races", "my-dwarf", withCustom({ races: [first] }), { key: "other-dwarf", name: "Other" })?.copyOf).toBe("dwarf");
  });

  it("of the Half-Elf keeps its skill choice under the new key", () => {
    const options = withCustom({ races: [editableRecord("races", "half-elf", OPTS, { key: "my-half-elf", name: "My Half-Elf" })] });
    const entity = characterWith("races", "my-half-elf", options);
    const { built, problems, selections } = evaluate(entity, options);
    expect(selections.find((s) => s.key === "skill-proficiency" && s.actualPath[0] === "race")?.actualPath).toEqual([
      "race",
      "my-half-elf",
      "skill-proficiency",
    ]);
    expect(built.skillProficiencies).toHaveLength(2);
    expect(problems).toEqual([]);
  });

  it("of a subrace, a background and a feat is an option next to its original", () => {
    const options = withCustom({
      subraces: [editableRecord("subraces", "high-elf", OPTS, { key: "my-elf", name: "My Elf" })],
      backgrounds: [editableRecord("backgrounds", "acolyte", OPTS, { key: "my-acolyte", name: "My Acolyte" })],
      feats: [editableRecord("feats", "grappler", OPTS, { key: "my-grappler", name: "My Grappler" })],
    });
    expect(evaluate(characterWith("subraces", "my-elf", options), options).built.subrace).toBe("my-elf");
    expect(evaluate(characterWith("backgrounds", "my-acolyte", options), options).built.background).toBe("my-acolyte");
    const { built, problems } = evaluate(characterWith("feats", "my-grappler", options), options);
    expect(built.features.some((f) => f.id === "feat/my-grappler/grappler")).toBe(true);
    expect(problems).toEqual([]);
    const custom = options.characterCustom as Pack2014;
    for (const type of ["subraces", "backgrounds", "feats"] as const) expect(custom[type][0]).not.toHaveProperty("copyOf");
  });
});
