import { beforeAll, expect, test } from "vitest";
import { evaluationOf } from "./character-2014.ts";
import { loadEngine } from "./engine.ts";
import { engine2014 } from "./engine-2014.ts";
import { type KnownSpell, type Spellcasting, sheetOf } from "./sheet.ts";
import {
  isSpellSelection,
  levelHeading,
  optionSpellGroups,
  searchSpellGroups,
  sourceNumbers,
  spellClassLine,
  spellGroups,
  spellId,
  spellSources,
} from "./spell-list.ts";
import { spellLookup } from "./spell-records.ts";
import { loadSpellContent } from "./spells.ts";
import { strictCharacter } from "./test-characters.ts";

beforeAll(() => loadEngine());

/** The prepared spells of the Life cleric 9 of the e2e tests: under the limit of 12. */
const CLERIC_PREPARED = ["healing-word", "shield-of-faith", "aid", "prayer-of-healing", "dispel-magic", "spirit-guardians", "banishment", "flame-strike"];

/** A Life cleric 9 with WIS 16, four cantrips and eight prepared spells. */
const lifeCleric9 = () => strictCharacter("life-cleric-9");

test("the Life cleric 9 has these prepared spells", () => {
  expect([...engine2014().getPreparedSpells(lifeCleric9().entity, "cleric")].sort()).toEqual([...CLERIC_PREPARED].sort());
});

/** The names of each group, by level. */
const namesOf = (groups: ReturnType<typeof spellGroups>) => groups.map((group) => [group.level, group.spells.map((spell) => spell.name)]);
const srd = () => loadSpellContent().then((content) => spellLookup(content, undefined));

test("a Life cleric 9 shows its cantrips, its prepared spells and its domain spells, A to Z by the record name", async () => {
  const character = lifeCleric9();
  const sheet = sheetOf(character);
  const groups = spellGroups(sheet.spellcasting!, await srd());
  expect(namesOf(groups)).toEqual([
    [0, ["Guidance", "Light", "Sacred Flame", "Spare the Dying"]],
    [1, ["Bless", "Cure Wounds", "Healing Word", "Shield of Faith"]],
    [2, ["Aid", "Lesser Restoration", "Prayer of Healing", "Spiritual Weapon"]],
    [3, ["Beacon of Hope", "Dispel Magic", "Revivify", "Spirit Guardians"]],
    [4, ["Banishment", "Death Ward", "Guardian of Faith"]],
    [5, ["Flame Strike", "Mass Cure Wounds", "Raise Dead"]],
  ]);
  // The domain spells are always prepared; the others are the user's picks.
  expect(groups[1]!.spells.filter((spell) => spell.prepareKind === "always").map((spell) => spell.key)).toEqual(["bless", "cure-wounds"]);
  expect(spellClassLine(sheet.classes, sheet.spellcasting!)).toBe("Cleric 9");
  expect(spellSources(sheet.spellcasting!)).toEqual(["Cleric"]);
}, 20_000);

test("wizard-5 shows no unprepared spellbook spell, and its 3rd level, with slots and no prepared spell, keeps its group", async () => {
  const sheet = sheetOf(strictCharacter("wizard-5"));
  const groups = spellGroups(sheet.spellcasting!, await srd());
  expect(namesOf(groups)).toEqual([
    [0, ["Acid Splash", "Chill Touch", "Dancing Lights", "Fire Bolt"]],
    [1, ["Alarm", "Burning Hands", "Charm Person", "Color Spray", "Comprehend Languages", "Detect Magic", "Disguise Self", "Expeditious Retreat"]],
    [2, ["Alter Self"]],
    [3, []],
  ]);
});

/** A known spell of a source. */
const known = (key: string, name: string, source: string, prepared = false): KnownSpell => ({
  key,
  name,
  source,
  ability: "int",
  prepareKind: source === "Wizard" ? "can-change" : "known",
  ways: [],
  prepared,
  castNote: null,
});
const caster = (name: string, prepares: boolean) => ({ name, ability: "int" as const, saveDc: 13, attackBonus: 5, prepares, canPrepare: prepares ? 4 : null });

test("a spell that two sources give is two entries; a source that does not prepare shows all its spells; with no lookup the names come from the keys", () => {
  const spellcasting: Spellcasting = {
    slots: [{ level: 1, count: 2, spent: 0 }],
    pact: null,
    casters: [caster("Wizard", true), caster("Sorcerer", false)],
    byLevel: [{ level: 1, spells: [known("shield", "Shield", "Sorcerer"), known("shield", "Shield", "Wizard", true), known("sleep", "Sleep", "Wizard")] }],
    prepareCounts: [],
    knownModes: {},
  };
  const [first] = spellGroups(spellcasting, null);
  expect(first!.spells.map(spellId)).toEqual(["Sorcerer/shield", "Wizard/shield"]);
  // The SRD record name wins over the name from the key, as on the sheet.
  const lookup = (key: string) => (key === "shield" ? { record: { key, name: "Shield!", level: 1, school: "abjuration" }, from: "SRD" as const } : undefined);
  expect(spellGroups(spellcasting, lookup)[0]!.spells.map((spell) => spell.name)).toEqual(["Shield!", "Shield!"]);
  expect(spellSources(spellcasting)).toEqual(["Wizard", "Sorcerer"]);
  expect(spellClassLine([{ key: "wizard", name: "Wizard", level: 5, hitDie: 6, subclass: null }], spellcasting)).toBe("Wizard 5");
});

test("the class line has each class that gives spells, in the order taken, and no other class", () => {
  const character = strictCharacter("warlock-10-sorcerer-9");
  const sheet = sheetOf(character);
  expect(spellClassLine(sheet.classes, sheet.spellcasting!)).toBe("Warlock 10 / Sorcerer 9");
  // A fighter with a High Elf cantrip only: no class gives spells.
  const elf = { ...sheet.spellcasting!, casters: [caster("High Elf", false)], byLevel: [{ level: 0, spells: [known("light", "Light", "High Elf")] }] };
  expect(spellClassLine([{ key: "fighter", name: "Fighter", level: 3, hitDie: 10, subclass: null }], elf)).toBe("");
}, 20_000);

test("the numbers of each source: the classes in the order taken, then the other sources; a source with no caster has only its ability", () => {
  const spellcasting: Pick<Spellcasting, "casters" | "byLevel"> = {
    // The casters come in another order than the classes, as for a druid and a cleric.
    casters: [caster("High Elf", false), { ...caster("Druid", true), ability: "wis", saveDc: 12 }, { ...caster("Cleric", true), attackBonus: 6 }],
    byLevel: [{ level: 0, spells: [known("light", "Light", "High Elf"), { ...known("thorn-whip", "Thorn Whip", "Feat"), ability: "wis" }] }],
  };
  const classes = [
    { key: "cleric", name: "Cleric", level: 3, hitDie: 8, subclass: null },
    { key: "druid", name: "Druid", level: 1, hitDie: 8, subclass: null },
  ];
  expect(sourceNumbers(classes, spellcasting)).toEqual([
    { name: "Cleric", saveDc: 13, attackBonus: 6, ability: "int" },
    { name: "Druid", saveDc: 12, attackBonus: 5, ability: "wis" },
    { name: "High Elf", saveDc: 13, attackBonus: 5, ability: "int" },
    { name: "Feat", saveDc: null, attackBonus: null, ability: "wis" },
  ]);
});

test("the search keeps the spells whose shown name has the text, in any case, and leaves out a group with no match", async () => {
  const sheet = sheetOf(strictCharacter("wizard-5"));
  const groups = spellGroups(sheet.spellcasting!, await srd());
  expect(namesOf(searchSpellGroups(groups, "  CH "))).toEqual([
    [0, ["Chill Touch"]],
    [1, ["Charm Person"]],
  ]);
  expect(namesOf(searchSpellGroups(groups, "alter"))).toEqual([[2, ["Alter Self"]]]);
  expect(searchSpellGroups(groups, "tsunami")).toEqual([]);
  // Only spaces: no search, and the group with no spells stays.
  expect(searchSpellGroups(groups, "  ")).toBe(groups);
});

test("a level heading is Cantrips, or the ordinal and level", () => {
  expect([0, 1, 2, 3, 9].map(levelHeading)).toEqual(["Cantrips", "1st level", "2nd level", "3rd level", "9th level"]);
});

test("optionSpellGroups gives the options of a spell selection by level, A to Z, with the pick state (ORC-357)", () => {
  const option = (key: string, name: string, spellLevel: number, selected = false) => ({ key, name, spellLevel, selected, unmet: [], selections: [] });
  const selection = {
    name: "Wizard Spells Known",
    options: [
      option("sleep", "Sleep", 1),
      option("blur", "Blur", 2, true),
      option("alarm", "Alarm", 1),
      option("light", "Light", 0),
      option("tsunami", "Tsunami", 2),
    ],
  };
  const groups = optionSpellGroups(selection);
  expect(groups.map((g) => [g.level, g.spells.map((s) => s.name)])).toEqual([
    [0, ["Light"]],
    [1, ["Alarm", "Sleep"]],
    [2, ["Blur", "Tsunami"]],
  ]);
  expect(groups[2].spells[0]).toEqual({ key: "blur", source: "Wizard Spells Known", name: "Blur", castNote: null, level: 2, selected: true });
});

test("isSpellSelection: on the Spells step of warlock-10-drow, the spell selections are spell selections, and Eldritch Invocations is not (ORC-357)", () => {
  const selections = evaluationOf(strictCharacter("warlock-10-drow").entity).selections.filter(
    ({ tags, path }) => path[1] === "warlock" && tags.includes("spells"),
  );
  expect(Object.fromEntries(selections.map((selection) => [selection.name, isSpellSelection(selection)]))).toEqual({
    "Warlock Cantrips Known": true,
    "Warlock Spells Known": true,
    "Book of Shadows Cantrips": true,
    "Eldritch Invocations": false,
    "Book of Ancient Secrets Rituals": true,
  });
  // A selection with no options is not a spell selection.
  expect(isSpellSelection({ options: [] })).toBe(false);
}, 20_000);
