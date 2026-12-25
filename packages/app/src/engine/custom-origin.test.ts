// Custom Origin (ORC-138): the slots of the race of a character, the swaps, the name of a race with a swap, and the picks
// that a new race loses. packages/engine/src/rules2014/custom-origin.test.ts holds the rules of the slots.
import "fake-indexeddb/auto";
import { beforeAll, expect, test } from "vitest";
import { addCharacter } from "../state/character.ts";
import { getCharacter } from "../storage/characters.ts";
import {
  hasCustomOrigin,
  lostPicks,
  type OriginSlot,
  originSlots,
  raceNames,
  raceOf,
  raceTitle,
  raisesEachAbility,
  subraceOf,
  withRace,
  withSlotChoice,
  withSubrace,
} from "./custom-origin.ts";
import { type Content, loadEngine } from "./engine.ts";
import { type Entity2014, engine2014 } from "./engine-2014.ts";
import { characterFile, readCharacterFile } from "./import.ts";
import { withPicks } from "./test-characters.ts";
import { buildWith, noEditCopy, SRD } from "./test-customize.ts";
import { fighter20 } from "./test-feats.ts";
import { RACE_PACKS, RACE_TYPE, withHillDwarf, withSylvar, wizard1 } from "./test-races.ts";

beforeAll(() => loadEngine());

const optionsOf = (content: Content) => buildWith(fighter20(), content).options;

/** The slots as "ability str +2" or "language orc: elvish" for a swap. */
const texts = (slots: OriginSlot[]) =>
  slots.map(({ kind, race, amount, now }) => {
    const slot = `${kind} ${race.value}${amount === undefined ? "" : ` +${amount}`}`;
    return now === race ? slot : `${slot}: ${now.kind === kind ? "" : `${now.kind} `}${now.value}`;
  });

const slotsOf = (entity: Entity2014, content = SRD) => originSlots(buildWith(entity, content));

const slotOf = (entity: Entity2014, slot: string, content = SRD) => {
  const slots = slotsOf(entity, content);
  const found = slots[texts(slots).findIndex((text) => text.split(":")[0] === slot)];
  if (found === undefined) throw new Error(`No slot ${slot} in ${texts(slots).join(", ")}`);
  return found;
};

const swap = (entity: Entity2014, slot: string, key: string, content = SRD) => withSlotChoice(entity, slotOf(entity, slot, content), key, optionsOf(content));

/** The keys that the slot can take, without the value of the race. */
const offered = (entity: Entity2014, slot: string) => {
  const { options, race } = slotOf(entity, slot);
  return options.flatMap((option) => (option === race ? [] : [option.key]));
};

const halfOrc = () => withRace(fighter20(), "half-orc", optionsOf(SRD));

/** The Half-Orc with +2 Strength moved to Dexterity, +1 Constitution to Wisdom, Orc to Dwarvish and Intimidation to Stealth. */
const movedHalfOrc = () =>
  [
    ["ability str +2", "dex"],
    ["ability con +1", "wis"],
    ["language orc", "dwarvish"],
    ["skill intimidation", "stealth"],
  ].reduce((entity, [slot, key]) => swap(entity, slot, key), halfOrc());

test("the slots of a race: its increases, its languages, and its skill, tool and weapon proficiencies, then those of its subrace", () => {
  expect(texts(slotsOf(halfOrc())).sort()).toEqual(["ability con +1", "ability str +2", "language common", "language orc", "skill intimidation"]);
  const dwarf = texts(slotsOf(withHillDwarf()));
  expect(dwarf.at(-1)).toBe("ability wis +1");
  expect([...dwarf].sort()).toEqual([
    "ability con +2",
    "ability wis +1",
    "language common",
    "language dwarvish",
    "weapon battleaxe",
    "weapon handaxe",
    "weapon light-hammer",
    "weapon warhammer",
  ]);
  const content = { homebrew: RACE_PACKS };
  expect(texts(slotsOf(withSylvar(true), content)).sort()).toEqual([
    "ability dex +1",
    "ability int +1",
    "ability wis +2",
    "language common",
    "language sylvan",
    "weapon longbow",
  ]);
  expect(slotOf(halfOrc(), "ability str +2").race.name).toBe("Strength");
  expect(slotOf(halfOrc(), "language orc").race.name).toBe("Orc");
});

test("a swap is on the build and in its slot, the race keeps its key, and the name of the race says Custom Origin", () => {
  const plain = buildWith(halfOrc(), SRD).built;
  expect(hasCustomOrigin(plain)).toBe(false);
  expect(raceTitle("Half-Orc", plain)).toBe("Half-Orc");
  const entity = movedHalfOrc();
  expect(texts(slotsOf(entity)).sort()).toEqual([
    "ability con +1: wis",
    "ability str +2: dex",
    "language common",
    "language orc: dwarvish",
    "skill intimidation: stealth",
  ]);
  const { built } = buildWith(entity, SRD);
  expect([built.race, hasCustomOrigin(built), raceTitle("Half-Orc", built)]).toEqual(["half-orc", true, "Half-Orc (Custom Origin)"]);
  expect(raceNames("Half-Orc", null, built)).toEqual({ race: "Half-Orc (Custom Origin)", subrace: null });
  expect(raceNames("Dwarf", "Hill Dwarf", built)).toEqual({ race: "Hill Dwarf (Custom Origin)", subrace: null });
  expect(raceNames("Dwarf", "Hill Dwarf", plain)).toEqual({ race: "Dwarf", subrace: "Hill Dwarf" });
  // Not the scores of Strength, at its maximum of 20, and Constitution, which the Amulet of Health sets.
  expect([built.abilities.dex, built.abilities.wis]).toEqual([plain.abilities.dex + 2, plain.abilities.wis + 1]);
  const raised = built.abilityIncreases.flatMap(({ ability, amount, grant }) => (grant?.recordType === "races" ? [`${ability} +${amount}`] : []));
  expect(raised.sort()).toEqual(["dex +2", "wis +1"]);
  expect(built.languages).toContain("dwarvish");
  expect(built.languages).not.toContain("orc");
  expect(built.skillProficiencies).toContain("stealth");
  expect(built.skillProficiencies).not.toContain("intimidation");
});

test("a slot offers its own value and the values that the character does not have, and the value of the race puts it back", () => {
  const entity = movedHalfOrc();
  // Wisdom has the other increase. Elvish, Athletics and Perception are other picks of fighter-20.
  expect(offered(entity, "ability str +2").sort()).toEqual(["cha", "con", "dex", "int"]);
  expect(offered(entity, "language orc")).toContain("dwarvish");
  for (const key of ["common", "elvish"]) expect(offered(entity, "language orc")).not.toContain(key);
  expect(offered(entity, "skill intimidation")).toContain("stealth");
  for (const key of ["athletics", "perception"]) expect(offered(entity, "skill intimidation")).not.toContain(key);

  expect(slotOf(entity, "language orc").options[0].key).toBe("orc");
  const back = swap(entity, "language orc", "orc");
  expect(texts(slotsOf(back))).toContain("language orc");
  expect(swap(back, "language orc", "orc")).toBe(back);
});

test("the value of the race is not offered while another slot holds it", () => {
  const moved = swap(halfOrc(), "ability str +2", "dex");
  const held = swap(moved, "ability con +1", "str");
  expect(slotOf(held, "ability str +2").options.map(({ key }) => key)).not.toContain("str");
  expect(slotOf(moved, "ability str +2").options.map(({ key }) => key)).toContain("str");
});

test("a weapon can become a tool, by its key and its name", () => {
  const options = slotOf(withHillDwarf(), "weapon battleaxe").options;
  const smith = options.find(({ kind, value }) => kind === "tool" && value === "thieves-tools");
  expect(smith).toEqual({ key: "tool:thieves-tools", name: "Thieves' Tools", kind: "tool", value: "thieves-tools" });
  const entity = swap(withHillDwarf(), "weapon battleaxe", "tool:thieves-tools");
  expect(texts(slotsOf(entity))).toContain("weapon battleaxe: tool thieves-tools");
  expect(buildWith(entity, SRD).built.toolProficiencies).toContain("thieves-tools");
});

test("the Human raises each ability, so he has no ability slot; another race does not", () => {
  expect(raisesEachAbility(buildWith(fighter20(), SRD).built)).toBe(true);
  expect(slotsOf(fighter20()).some(({ kind }) => kind === "ability")).toBe(false);
  expect(raisesEachAbility(buildWith(halfOrc(), SRD).built)).toBe(false);
});

test("a new race takes its one subrace, and the lost picks are those of the old race, without the race and the swaps", () => {
  const before = fighter20();
  const entity = movedHalfOrc();
  expect([raceOf(entity), subraceOf(entity)]).toEqual(["half-orc", null]);
  expect(lostPicks(before, entity)).toEqual(
    expect.arrayContaining([
      ["race", "human", "subrace", "illuskan"],
      ["race", "human", "variant", "standard-human"],
    ]),
  );
  const dwarf = withRace(entity, "dwarf", optionsOf(SRD));
  expect([raceOf(dwarf), subraceOf(dwarf)]).toEqual(["dwarf", "hill-dwarf"]);
  expect(hasCustomOrigin(buildWith(dwarf, SRD).built)).toBe(false);
  expect(lostPicks(entity, dwarf)).toEqual([]);
  // The race that the character has stays, with its picks.
  expect(withRace(entity, "half-orc", optionsOf(SRD))).toBe(entity);
  // A Human has nine subraces, so a new Human has none.
  expect(subraceOf(withRace(dwarf, "human", optionsOf(SRD)))).toBeNull();
});

test("a new subrace keeps the swaps of the race, and loses the picks under the old subrace", () => {
  const options = optionsOf(SRD);
  const moved = swap(withHillDwarf(), "ability con +2", "cha");
  const none = withSubrace(moved, null, options);
  expect([subraceOf(none), texts(slotsOf(none))]).toEqual([null, expect.arrayContaining(["ability con +2: cha"])]);
  expect(texts(slotsOf(none)).join()).not.toContain("wis");
  expect(withSubrace(moved, "hill-dwarf", options)).toBe(moved);

  const elf = wizard1();
  expect(lostPicks(elf, withSubrace(elf, null, options))).toEqual([
    ["race", "elf", "subrace", "high-elf"],
    ["languages", "gnomish"], // The last language, because the High Elf gives one more.
  ]);
});

test("without a race, the character gets the race and loses no pick", () => {
  const none = engine2014().removeOption(fighter20(), ["race"], "human");
  expect([raceOf(none), subraceOf(none), slotsOf(none)]).toEqual([null, null, []]);
  const elf = withRace(none, "elf", optionsOf(SRD));
  expect([raceOf(elf), subraceOf(elf)]).toEqual(["elf", "high-elf"]);
});

test("the picks of the race stay with a swap: the tool of a Dwarf", () => {
  const { entity } = withPicks({ entity: withHillDwarf() }, [[["race", "dwarf", "tool-proficiency"], "smiths-tools"]]);
  const moved = swap(entity, "ability wis +1", "cha");
  expect(lostPicks(entity, moved)).toEqual([]);
  const [before, after] = [buildWith(entity, SRD).built, buildWith(moved, SRD).built];
  expect(after.maxHitPoints).toBe(before.maxHitPoints);
  expect(after.toolProficiencies).toEqual(before.toolProficiencies);
  expect(after.abilities).toEqual({ ...before.abilities, wis: before.abilities.wis - 1, cha: before.abilities.cha + 1 });
});

test("a customized race has slots too", () => {
  const { saved } = noEditCopy({ entity: withHillDwarf() }, RACE_TYPE, ["race", "dwarf"], "Dwarf (Custom)");
  const { selections, built } = buildWith(saved.entity, SRD, saved.custom);
  expect(texts(originSlots({ selections, built })).sort()).toEqual(texts(slotsOf(withHillDwarf())).sort());
});

test("the swaps survive the export and the import of the character file", async () => {
  const entity = movedHalfOrc();
  const record = (await getCharacter(await addCharacter({ entity })))!;
  const { characters, failures } = readCharacterFile(JSON.stringify(characterFile(record)));
  expect(failures).toEqual([]);
  expect(texts(slotsOf(characters[0].entity))).toEqual(texts(slotsOf(entity)));
});
