import { describe, expect, test } from "vitest";
import type { StrictSelection } from "../core/entity.ts";
import type { Pack2014 } from "../format/srd51-schema.ts";
import type { Entity2014 } from "../rules2014/built.ts";
import { getBuiltIn2014 } from "../rules2014/built-in.ts";
import { evaluate2014, getRecord2014, type MutationOptions2014 } from "../rules2014/evaluate.ts";
import { emptyCharacter2014, optionsAt, pickCopy2014, select2014 } from "../rules2014/index.ts";
import { COPY_OF, COPY_OF_PACK } from "./convert/context.ts";
import { convertHomebrew } from "./convert/index.ts";
import type { StoredMap, StoredPlugin } from "./stored.ts";
import { type StoredRecordTypes, storedRecordOf } from "./stored-record.ts";

type Type = keyof StoredRecordTypes;
const srd = getBuiltIn2014().packs[0];
const plugin = (type: Type, key: string, item: StoredMap): StoredPlugin => ({
  [`~:orcpub.dnd.e5/${type}`]: { [`~:${key}`]: { ...item, "~:key": `~:${key}` } },
});
const orcbrew = (name: string, items: StoredPlugin) => ({ format: "orcbrew" as const, name, plugin: items });

/** The record that the converter makes from the stored form of an SRD record. */
function roundTrip<T extends Type>(type: T, key: string): { before: StoredRecordTypes[T]; after: StoredRecordTypes[T] } {
  const before = (srd[type] as StoredRecordTypes[T][]).find((record) => record.key === key) as StoredRecordTypes[T];
  const { packs, issues } = convertHomebrew([orcbrew("Pack", plugin(type, key, storedRecordOf(type, before)))]);
  expect(issues).toEqual([]);
  const [after] = (packs[0] as Pack2014)[type] as StoredRecordTypes[T][];
  return { before, after };
}

const pick = (record: object, fields: string[]) =>
  Object.fromEntries(fields.flatMap((key) => (key in record ? [[key, (record as Record<string, unknown>)[key]]] : [])));
const featureOf = ({ name, text, section, uses }: { name: string; text: string; section?: string; uses?: { amount: unknown; recharge: string } }) => ({
  name,
  text,
  section,
  ...(uses ? { amount: typeof uses.amount === "number" ? { kind: "number", value: uses.amount } : uses.amount, recharge: uses.recharge } : {}),
});

describe("storedRecordOf", () => {
  test.each(srd.races.map(({ key }) => key))("the race %s converts back to the same values", (key) => {
    const { before, after } = roundTrip("races", key);
    const fields = ["name", "size", "speed", "darkvision", "abilityIncreases", "languages", "weaponProficiencies", "skillProficiencies", "resistances"];
    expect(pick(after, fields)).toEqual(pick(before, fields));
    expect(after.description).not.toBe("");
    expect(after.features?.map(featureOf) ?? []).toEqual(before.features?.map(featureOf) ?? []);
    const spells = (record: typeof before) => record.innateSpells?.map(({ spell, ability, minLevel, castLevel }) => ({ spell, ability, minLevel, castLevel }));
    expect(spells(after)).toEqual(spells(before));
    const choices = (record: typeof before) =>
      (record.choices ?? [])
        .filter(({ selectionKey }) => ["languages", "skill-proficiency"].includes(selectionKey))
        .map(({ selectionKey, min, max }) => ({ selectionKey, min, max }))
        .sort((a, b) => a.selectionKey.localeCompare(b.selectionKey));
    expect(choices(after)).toEqual(choices(before));
  });

  test.each(srd.backgrounds.map(({ key }) => key))("the background %s converts back to the same values", (key) => {
    const { before, after } = roundTrip("backgrounds", key);
    const fields = ["name", "skillProficiencies", "toolProficiencies", "fixedStartingEquipment", "coins", "choices"];
    expect(pick(after, fields)).toEqual(pick(before, fields));
    expect(after.features?.map(({ name }) => name)).toEqual([before.feature?.name]);
    expect(after.startingEquipmentChoices?.map(({ selectionKey }) => selectionKey)).toEqual(
      before.startingEquipmentChoices?.map(({ selectionKey }) => selectionKey),
    );
    expect(after.startingEquipmentChoices?.[0].options?.map((option) => option.key)).toEqual(["none", "amulet", "emblem", "reliquary"]);
  });

  test.each(srd.feats.map(({ key }) => key))("the feat %s converts back to the same values", (key) => {
    const { before, after } = roundTrip("feats", key);
    expect(after.prerequisites).toEqual(before.prerequisites);
    expect(after.features?.map(featureOf)).toEqual(before.features?.map(featureOf));
  });
});

/** The content with a stored copy of an SRD record, changed by `edit`. */
function withCopy(
  type: Type,
  key: string,
  copyKey: string,
  edit: (item: StoredMap) => StoredMap = (item) => item,
  packs: StoredPlugin[] = [],
): MutationOptions2014 {
  const record = (srd[type] as StoredRecordTypes[Type][]).find((other) => other.key === key) as StoredRecordTypes[Type];
  const item = edit({ ...storedRecordOf(type, record as never), [COPY_OF]: `~:${key}`, "~:name": copyKey });
  return { rules: "2014", packs: packs.map((pack, i) => orcbrew(`Pack ${i}`, pack)), characterCustom: orcbrew("Custom", plugin(type, copyKey, item)) };
}

describe("a stored copy", () => {
  test("a race copy takes from its original what the form cannot hold", () => {
    expect(getRecord2014("races", "dwarf-copy", withCopy("races", "dwarf", "dwarf-copy"))).toMatchObject({
      copyOf: "dwarf",
      saveAdvantages: [{ against: "poison", source: "Dwarven Resilience" }],
      choices: [{ selectionKey: "tool-proficiency" }],
    });
    expect(getRecord2014("races", "elf-copy", withCopy("races", "elf", "elf-copy"))?.immunities).toEqual(["magical-sleep"]);
    const halfElf = getRecord2014("races", "copy", withCopy("races", "half-elf", "copy"));
    expect(halfElf?.choices?.map(({ selectionKey }) => selectionKey).sort()).toEqual(["asi", "languages", "skill-proficiency"]);
    const tiefling = getRecord2014("races", "copy", withCopy("races", "tiefling", "copy"));
    expect(tiefling?.innateSpells).toMatchObject([{}, { castNote: "Cast as a 2nd-level spell", uses: { amount: 1 } }, { uses: { amount: 1 } }]);
  });

  test("a value that the player removes from the form is not in the copy", () => {
    const edit = ({ "~:darkvision": _, "~:props": _props, "~:profs": _profs, ...rest }: StoredMap): StoredMap => rest as StoredMap;
    const dwarf = getRecord2014("races", "copy", withCopy("races", "dwarf", "copy", edit));
    expect(dwarf).not.toHaveProperty("darkvision");
    expect(dwarf).not.toHaveProperty("resistances");
    expect(dwarf).not.toHaveProperty("weaponProficiencies");
    const halfElf = getRecord2014("races", "copy", withCopy("races", "half-elf", "copy", edit));
    expect(halfElf?.choices?.map(({ selectionKey }) => selectionKey)).toEqual(["asi"]);
  });

  test("a copy of a copy names the first original, and a copy with no original stays as it is", () => {
    const first = { ...storedRecordOf("races", srd.races.find(({ key }) => key === "dwarf") as never), [COPY_OF]: "~:dwarf" };
    const pack = plugin("races", "stone-dwarf", first);
    const options = withCopy("races", "elf", "copy", (item) => ({ ...item, [COPY_OF]: "~:stone-dwarf" }), [pack]);
    expect(getRecord2014("races", "copy", options)).toMatchObject({ copyOf: "dwarf", choices: [{ selectionKey: "tool-proficiency" }] });
    const lost = getRecord2014(
      "races",
      "copy",
      withCopy("races", "elf", "copy", (item) => ({ ...item, [COPY_OF]: "~:gone" })),
    );
    expect(lost).not.toHaveProperty("saveAdvantages");
    expect(lost?.features).toHaveLength(3);
  });

  test("a copy of a pack race takes nothing from the SRD race with the key when its pack is off", () => {
    const edit = (): StoredMap => ({ "~:name": "Copy", "~:speed": 40, [COPY_OF]: "~:elf", [COPY_OF_PACK]: "Pack 0" });
    const record = getRecord2014("races", "copy", withCopy("races", "elf", "copy", edit));
    expect(record).toMatchObject({ copyOf: "elf", speed: 40 });
    expect(record).not.toHaveProperty("saveAdvantages");
    expect(record).not.toHaveProperty("immunities");
  });

  test("a copy of a pack race offers the subraces of the race, and takes no SRD values", () => {
    const pack = {
      ...plugin("races", "elf", { "~:name": "Elf", "~:speed": 40 }),
      "~:orcpub.dnd.e5/subraces": { "~:moon-elf": { "~:name": "Moon Elf", "~:race": "~:elf" } },
    };
    const options = withCopy("races", "elf", "copy", () => ({ "~:name": "Copy", "~:speed": 40, [COPY_OF]: "~:elf" }), [pack]);
    expect(getRecord2014("races", "copy", options)).not.toHaveProperty("saveAdvantages");
    const { selections } = evaluate2014(select2014(emptyCharacter2014(), ["race"], "copy", options), options);
    expect(selections.find(({ key }) => key === "subrace")?.options.map(({ key }) => key)).toContain("moon-elf");
  });
});

describe("pickCopy2014", () => {
  const choose = (picks: [path: string[], key: string][], options?: MutationOptions2014) =>
    picks.reduce((entity, [path, key]) => select2014(entity, path, key, options), emptyCharacter2014());
  const plain: MutationOptions2014 = { rules: "2014" };
  const remapped = (selection: StrictSelection, key: string): StrictSelection => ({ ...selection, option: { ...selection.option, key } });

  test("the picks under the original stay, also a swap of Custom Origin, and the sheet is the same", () => {
    const entity = choose([
      [["race"], "dwarf"],
      [["race", "dwarf", "tool-proficiency"], "smiths-tools"],
      [["race", "dwarf", "subrace"], "hill-dwarf"],
      [["race", "dwarf", "custom-origin-ability-con"], "str"],
    ]);
    const options = withCopy("races", "dwarf", "copy");
    const { entity: next, removed } = pickCopy2014(entity, ["race", "dwarf"], "copy", plain, options);
    expect(removed).toEqual([]);
    const [before, after] = [evaluate2014(entity).built, evaluate2014(next, options).built];
    expect(after).toMatchObject({ race: "copy", subrace: "hill-dwarf", toolProficiencies: ["smiths-tools"] });
    expect(after.abilities).toEqual(before.abilities);
    expect(after.saveAdvantages).toEqual(before.saveAdvantages);
  });

  test("a pick that the copy does not offer goes, also one in a shared pool", () => {
    const entity = choose([
      [["race"], "half-elf"],
      [["race", "half-elf", "skill-proficiency"], "stealth"],
      [["race", "half-elf", "asi"], "str"],
      [["languages"], "draconic"],
    ]);
    const options = withCopy("races", "half-elf", "copy", ({ "~:profs": _, ...item }) => item as StoredMap);
    const { entity: next, removed } = pickCopy2014(entity, ["race", "half-elf"], "copy", plain, options);
    expect(removed.map((path) => path.join("/")).sort()).toEqual(["languages/draconic", "race/half-elf/skill-proficiency/stealth"]);
    expect(optionsAt(next, ["race", "copy", "asi"]).map(({ key }) => key)).toEqual(["str"]);
  });

  const skills = ["race", "half-elf", "skill-proficiency"];
  const skilled = () =>
    choose([
      [["race"], "half-elf"],
      [skills, "stealth"],
      [skills, "perception"],
    ]);

  test("a copy of the Half-Elf with no edits keeps the two skills", () => {
    const { entity: next, removed } = pickCopy2014(skilled(), ["race", "half-elf"], "copy", plain, withCopy("races", "half-elf", "copy"));
    expect(removed).toEqual([]);
    expect(optionsAt(next, ["race", "copy", "skill-proficiency"]).map(({ key }) => key)).toEqual(["stealth", "perception"]);
  });

  test("a copy of the Half-Elf with one skill less keeps the first skill", () => {
    const options = withCopy("races", "half-elf", "copy", (item) => {
      const profs = item["~:profs"] as StoredMap;
      return { ...item, "~:profs": { ...profs, "~:skill-options": { ...(profs["~:skill-options"] as StoredMap), "~:choose": 1 } } };
    });
    expect(pickCopy2014(skilled(), ["race", "half-elf"], "copy", plain, options).removed).toEqual([[...skills, "perception"]]);
  });

  /** The entity with each choice that is open filled, except the class and the origins that it does not have. */
  function filled(start: Entity2014): Entity2014 {
    const origins = ["race", "class", "background", "alignment"];
    const next = (entity: Entity2014): Entity2014 | null => {
      for (const { path, key, actualPath, min, options } of evaluate2014(entity).selections) {
        if (path.length === 1 && origins.includes(key)) continue;
        const chosen = optionsAt(entity, actualPath).map((option) => option.key);
        const open = options.find((option) => option.available && !chosen.includes(option.key));
        if (open && chosen.length < min) return select2014(entity, actualPath, open.key);
      }
      return null;
    };
    let entity = start;
    for (let more = next(entity); more; more = next(entity)) entity = more;
    return entity;
  }

  const races = srd.races.flatMap(({ key }) => {
    const subraces = (srd.subraces ?? []).filter(({ raceKey }) => raceKey === key);
    return subraces.length > 0 ? subraces.map((subrace) => [key, subrace.key]) : [[key, null]];
  });
  const origins = [...races.map(([key, subrace]) => ["race", key, subrace]), ...srd.backgrounds.map(({ key }) => ["background", key, null])];
  test.each(origins as [string, string, string | null][])("a copy with no edits keeps every pick: %s %s %s", (list, key, subrace) => {
    const entity = filled(choose([[[list], key], ...(subrace ? [[[list, key, "subrace"], subrace] as [string[], string]] : [])]));
    const { entity: next, removed } = pickCopy2014(entity, [list, key], "copy", plain, withCopy(list === "race" ? "races" : "backgrounds", key, "copy"));
    expect(removed).toEqual([]);
    expect(next.selections).toEqual(entity.selections.map((selection) => (selection.key === list ? remapped(selection, "copy") : selection)));
  });

  test("a pick that was invalid before the copy, or over the maximum, stays", () => {
    const race = {
      key: "race",
      option: {
        key: "half-elf",
        selections: [
          { key: "asi", options: [{ key: "str" }] },
          { key: "lost-choice", option: { key: "lost" } },
        ],
      },
    };
    const languages = { key: "languages", options: [{ key: "draconic" }, { key: "lost-tongue" }] };
    const copied = pickCopy2014({ selections: [race, languages] }, ["race", "half-elf"], "copy", plain, withCopy("races", "half-elf", "copy"));
    expect(copied).toEqual({ entity: { selections: [{ ...race, option: { ...race.option, key: "copy" } }, languages] }, removed: [] });
  });

  test("the starting equipment of a background changes only with the items or the coins of its copy", () => {
    const entity = choose([[["background"], "acolyte"]]);
    const edited = { ...entity, selections: entity.selections.map((list) => (list.key === "equipment" ? { ...list, options: list.options?.slice(1) } : list)) };
    const same = pickCopy2014(edited, ["background", "acolyte"], "copy", plain, withCopy("backgrounds", "acolyte", "copy"));
    expect(optionsAt(same.entity, ["equipment"])).toEqual(optionsAt(edited, ["equipment"]));
    const rich = withCopy("backgrounds", "acolyte", "copy", (item) => ({ ...item, "~:treasure": { "~:gp": 50 } }));
    const { entity: next } = pickCopy2014(edited, ["background", "acolyte"], "copy", plain, rich);
    expect(optionsAt(next, ["treasure"])[0]).toMatchObject({ key: "gp", value: { quantity: 50, starting: "background" } });
    expect(optionsAt(next, ["equipment"])).toHaveLength(4);
  });
});
