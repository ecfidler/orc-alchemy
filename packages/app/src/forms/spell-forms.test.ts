// The forms from a spell (ORC-665, docs/design/wild-shape.md "The creatures of each source", "Cast on yourself",
// "Transformed by a spell", "A new form in a form", "A True Polymorph that lasts" and "Undo of a form").
import { beforeAll, expect, test } from "vitest";
import { LANTERN_MOTH } from "../components/stat-block-gallery.tsx";
import { type CastAction, castChange } from "../engine/cast.ts";
import type { SavedCharacter } from "../engine/character-2014.ts";
import { conditionsChange } from "../engine/conditions.ts";
import { engine2014, type MonsterRecord2014 } from "../engine/engine-2014.ts";
import { hitPointsChange } from "../engine/hit-points.ts";
import { type Creature, creaturesOf, loadMonsters } from "../engine/monsters.ts";
import { undoChange } from "../engine/play-change.ts";
import { sheetOf } from "../engine/sheet.ts";
import { sheetInForm, turnBackChange } from "../engine/sheet-form.ts";
import { buildCharacter, withPrepared } from "../engine/test-characters.ts";
import { inForm } from "../engine/test-form.ts";
import { applied, withPlay } from "../engine/test-play.ts";
import { formGroups, NO_QUERY, rowsIn, startOfList, typeOptions } from "./form-groups.ts";
import type { FormSource } from "./source.ts";
import { castCost, changeCost, changeFormChange, type FormSpell, keepFormChange, NO_COST, spellFormChange, spellSource } from "./spell-forms.ts";
import { wildShapeChange } from "./wild-shape.ts";

let srd: Creature[];
beforeAll(async () => {
  await loadMonsters();
  srd = creaturesOf({ homebrew: undefined }, {});
});

const creature = (key: string) => engine2014().getRecord("monsters", key) as MonsterRecord2014;
const source = (spell: FormSpell, level = 9) => spellSource(spell, level, { title: "", line: "", cost: NO_COST });
/** The names of each creature that a source gives, within its limits or not. */
const given = ({ gives }: FormSource, creatures = srd) => creatures.filter(({ record }) => gives(record)).map(({ record }) => record.name);
const groupsOf = (spell: FormSpell, level: number, creatures = srd, checking = true) =>
  formGroups({ source: source(spell, level), creatures, seen: [], checking }, NO_QUERY);

const druid = (level = 7) => withPrepared(buildCharacter([["druid", level]]), "Druid", "polymorph", "shapechange");
/** A bard 17, who knows True Polymorph and Bane. */
const bard = () =>
  buildCharacter(
    [["bard", 17]],
    [
      [["class", "bard", "bard-spells-known"], "true-polymorph"],
      [["class", "bard", "bard-spells-known"], "bane"],
    ],
  );
const slot = (key: string, name: string, level: number): CastAction => ({ kind: "slot", key, name, level, group: level, concentration: true });
const POLYMORPH = slot("polymorph", "Polymorph", 4);
const SHAPECHANGE = slot("shapechange", "Shapechange", 9);
const TRUE_POLYMORPH = slot("true-polymorph", "True Polymorph", 9);
const start = (character: SavedCharacter, spell: FormSpell, cast: CastAction | null, key: string) =>
  applied(character, spellFormChange(spell, cast, { creature: creature(key), unmerged: [] }));
const undone = ({ character, undo }: ReturnType<typeof applied<SavedCharacter>>) => applied(character, undoChange(undo!));

// The creatures of each source.

test("Polymorph gives each beast and no swarm; a creature with no type is only in True Polymorph and Shapechange", () => {
  const { type: _, ...untyped } = LANTERN_MOTH;
  const strange: Creature = { record: { ...untyped, type: "humanoid", name: "Strange Moth", absent: ["type"] } };
  const all = [...srd, strange];
  expect(given(source("polymorph"), all)).toEqual(expect.arrayContaining(["Giant Ape", "Wolf"]));
  for (const name of ["Swarm of Bats", "Adult Red Dragon", "Strange Moth"]) expect(given(source("polymorph"), all)).not.toContain(name);
  expect(given(source("true-polymorph"), all)).toHaveLength(all.length);
  const shapechange = given(source("shapechange"), all);
  expect(shapechange).toEqual(expect.arrayContaining(["Swarm of Bats", "Adult Red Dragon", "Strange Moth"]));
  for (const name of ["Iron Golem", "Lich"]) expect(shapechange).not.toContain(name);
});

test("the list of Animal Shapes has no Huge beast, and nothing above challenge rating 4 at any level", () => {
  const names = groupsOf("animal-shapes", 20)
    .flatMap(rowsIn)
    .map(({ name }) => name);
  expect(names).toEqual(expect.arrayContaining(["Wolf", "Polar Bear"]));
  for (const name of ["Elephant", "Giant Constrictor Snake", "Giant Elk", "Killer Whale", "Giant Ape"]) expect(names).not.toContain(name);
  expect(source("animal-shapes", 15).boxes).toEqual([
    ["Max CR", "4"],
    ["Max size", "Large"],
    ["Duration", "24 hours"],
  ]);
});

test("the level of the character is the highest challenge rating, up to 20, and a higher form can still be picked", () => {
  const { unmet, allowedLater, boxes } = source("true-polymorph", 17);
  expect(boxes).toEqual([
    ["Max CR", "17"],
    ["Duration", "1 hour"],
  ]);
  expect(unmet(creature("adult-red-dragon"))).toEqual([]);
  expect(unmet(creature("balor"))).toEqual(["You do not meet the requirements for CR 19. Your highest is CR 17."]);
  expect(allowedLater(creature("balor"))).toBe(true);
  expect(allowedLater(creature("tarrasque"))).toBe(false);
});

test("a source of many types has closed headings with their counts, and nothing selected; the heading of the current form is open", () => {
  const groups = groupsOf("true-polymorph", 17, [...srd, { record: LANTERN_MOTH }]);
  expect(groups.every(({ closes }) => closes)).toBe(true);
  const [first] = groups;
  expect(first?.heading.text).toBe(`CR 17 (${rowsIn(first!).length})`);
  expect(groups.at(-1)?.heading).toEqual({ text: "-- (1)", name: "No challenge rating (1)" });
  const content = { source: source("true-polymorph", 17), creatures: srd, seen: [] };
  expect(startOfList(content, undefined)).toEqual({ checking: false, selected: undefined, opened: [] });
  expect(startOfList(content, "wolf")).toMatchObject({ selected: { key: "wolf" }, opened: ["cr-0.25"] });
  expect(startOfList({ ...content, source: source("polymorph") }, undefined)).toMatchObject({ checking: false, selected: { name: "Tyrannosaurus Rex" } });
});

test("the menu of the creature types has those of the source, and a type opens the list to its creatures", () => {
  const options = typeOptions(source("shapechange"), srd);
  expect(options[0]).toEqual([null, "All types"]);
  expect(options).toContainEqual(["swarm-of-tiny-beasts", "Swarm of Tiny beasts"]);
  expect(options.map(([, label]) => label)).not.toContain("Undead");
  const dragons = formGroups({ source: source("true-polymorph", 20), creatures: srd, seen: [], checking: false }, { ...NO_QUERY, type: "dragon" });
  expect(dragons.flatMap(rowsIn).every(({ creature }) => creature?.record.type === "dragon")).toBe(true);
});

test("Shapechange lists the seen forms, and its stat block has no Spellcasting and no legendary actions", () => {
  const { formOf, usesSeen } = source("shapechange", 20);
  expect(usesSeen).toBe(true);
  const seen = [
    { key: "wolf", name: "Wolf" },
    { key: "lich", name: "Lich" },
  ];
  const list = formGroups({ source: source("shapechange", 20), creatures: srd, seen, checking: false }, NO_QUERY);
  expect(list.flatMap(rowsIn).map(({ name }) => name)).toEqual(["Wolf"]);
  const dragon = formOf(creature("adult-red-dragon"));
  expect(dragon.traits?.map(({ name }) => name)).toContain("Legendary Resistance");
  expect(dragon.legendaryActions).toBeUndefined();
  expect(formOf(creature("archmage")).traits?.map(({ name }) => name)).not.toContain("Spellcasting");
});

// Cast on yourself.

test("a druid 7 becomes a Giant Ape: the slot is spent, the mark is on Polymorph, and Undo puts Bless back", () => {
  const character = withPlay(druid(), { concentration: "bless" });
  const done = start(character, "polymorph", POLYMORPH, "giant-ape");
  expect(done.status).toBe("Transformed: Giant Ape. 4th-level slots −1 (0 left).");
  expect(done.character.play).toMatchObject({
    concentration: "polymorph",
    slotsSpent: { regular: { 4: 1 } },
    form: { source: "polymorph", ownCast: true, creature: { key: "giant-ape" } },
  });
  const back = undone(done);
  expect(back.status).toBe("Polymorph undone.");
  expect(back.character.play).toEqual(character.play);
  // With no slot left, nothing changes.
  expect(start(done.character, "polymorph", POLYMORPH, "wolf")).toEqual({ character: done.character, status: "" });
});

test("the cost is the hint of Cast, which is the reason when nothing is left", () => {
  const slots = {
    kind: "slots" as const,
    main: { group: 4, level: 4, left: 0 },
    menu: [],
    none: true,
    hint: "Each slot that can cast this spell is spent.",
    menuText: null,
  };
  expect(castCost(slots)).toEqual({ line: slots.hint, refusal: slots.hint, slots });
  const low = { ...slots, none: false, hint: "No 4th-level slot left. Pick a higher level." };
  expect(castCost(low)).toMatchObject({ line: low.hint, refusal: null });
  const uses = { kind: "uses" as const, feature: "x", label: "Sculptor of Flesh", pact: true, disabled: false, hint: "Spends Sculptor of Flesh." };
  expect(castCost(uses)).toEqual({ line: uses.hint, refusal: null });
  expect(castCost({ ...uses, disabled: true, hint: "No pact slot left." }).refusal).toBe("No pact slot left.");
});

// A form that ends with its concentration.

test("a Giant Ape from an own Polymorph ends with Stunned and with the X of the mark, and Undo gives it back", () => {
  const ape = start(druid(), "polymorph", POLYMORPH, "giant-ape").character;
  const stunned = applied(ape, conditionsChange({ kind: "add", condition: "stunned" }));
  expect(stunned.status).toBe("Stunned added. Concentration on Polymorph ended. Turned back from Giant Ape.");
  expect(stunned.character.play.form).toBeUndefined();
  const ended = applied(ape, conditionsChange({ kind: "end-concentration", name: "Polymorph" }));
  expect(ended.status).toBe("Concentration on Polymorph ended. Turned back from Giant Ape.");
  expect(undone(ended)).toMatchObject({ status: "Transformed: Giant Ape.", character: { play: ape.play } });
});

test("a Giant Ape from a spell of somebody else costs nothing, and Unconscious does not end it", () => {
  const fighter = withPlay(buildCharacter([["fighter", 9]]), { concentration: "bless" });
  const done = start(fighter, "polymorph", null, "giant-ape");
  expect(done.status).toBe("Transformed: Giant Ape.");
  expect(done.character.play).toEqual({ ...fighter.play, form: done.character.play.form });
  expect(undone(done).status).toBe("Polymorph undone.");
  const { form } = applied(done.character, conditionsChange({ kind: "add", condition: "unconscious" })).character.play;
  expect(form).toEqual(done.character.play.form);
});

// A new form in a form.

test("a Polymorph of somebody else replaces Wild Shape, and at 0 hit points no form is left", () => {
  const wolf = applied(druid(), wildShapeChange({ creature: creature("wolf"), unmerged: [] })).character;
  const ape = start(wolf, "polymorph", null, "giant-ape").character;
  expect(ape.play.form?.creature.name).toBe("Giant Ape");
  expect(applied(ape, hitPointsChange({ kind: "damage", amount: 157 })).character.play.form).toBeUndefined();
});

test("a spell of a pack that needs no concentration leaves the mark of another spell, which does not carry the form", () => {
  const blessed = withPlay(druid(), { concentration: "bless" });
  const { character } = start(
    blessed,
    "polymorph",
    { kind: "slot", key: "polymorph", name: "Polymorph", level: 4, group: 4, concentration: false },
    "giant-ape",
  );
  expect(character.play).toMatchObject({ concentration: "bless", form: { source: "polymorph" } });
  expect(character.play.form).not.toHaveProperty("ownCast");
});

test("a new form says that the concentration of the own cast before it ended", () => {
  const dragon = inForm(druid(17), "adult-red-dragon", { source: "shapechange", ownCast: true });
  const shapechanged = withPlay(dragon, { concentration: "shapechange" });
  expect(start(shapechanged, "polymorph", null, "giant-ape").status).toBe("Transformed: Giant Ape. Concentration on Shapechange ended.");
  const own = start(shapechanged, "polymorph", POLYMORPH, "giant-ape");
  expect(own.status).toBe("Transformed: Giant Ape. 4th-level slots −1 (2 left). Concentration on Shapechange ended.");
  expect(start(shapechanged, "shapechange", SHAPECHANGE, "wolf").status).toBe("Transformed: Wolf. 9th-level slots −1 (0 left).");
});

test("Change form keeps the hit points of Shapechange, costs nothing, and has an Undo", () => {
  const dragon = { ...inForm(druid(17), "adult-red-dragon", { source: "shapechange", ownCast: true, currentHp: 100 }) };
  const character = withPlay(dragon, { concentration: "shapechange" });
  const changed = applied(character, changeFormChange({ creature: creature("adult-white-dragon"), unmerged: [] }));
  expect(changed.status).toBe("Transformed: Adult White Dragon.");
  const { form } = changed.character.play;
  expect(form).toMatchObject({ currentHp: 100, ownCast: true, creature: { key: "adult-white-dragon" } });
  expect(changed.character.play).toEqual({ ...character.play, form });
  expect(undone(changed)).toMatchObject({ status: "Change undone.", character: { play: character.play } });
  expect(changeCost(character.play.form!).line).toBe("Shapechange is on. You may change forms as an action with no additional cost.");
  expect(applied(druid(), changeFormChange({ creature: creature("wolf"), unmerged: [] })).status).toBe("");
});

test("the tab has Change form for Shapechange and Animal Shapes, and Keep the form for an own True Polymorph", () => {
  const controls = (form: Parameters<typeof inForm>[2]) => {
    const { canChange, canKeep } = sheetInForm(sheetOf(inForm(druid(), "wolf", form))).form!;
    return [canChange, canKeep];
  };
  expect(controls({ source: "shapechange", ownCast: true })).toEqual([true, false]);
  expect(controls({ source: "animal-shapes" })).toEqual([true, false]);
  expect(controls({ source: "wild-shape" })).toEqual([false, false]);
  expect(controls({ source: "true-polymorph", ownCast: true })).toEqual([false, true]);
  expect(controls({ source: "true-polymorph" })).toEqual([false, false]);
  expect(controls({ source: "true-polymorph", lasting: true })).toEqual([false, false]);
});

test("a True Polymorph that lasts: the mark goes, the form stays with a new concentration, and Undo puts the mark back", () => {
  const golem = start(bard(), "true-polymorph", TRUE_POLYMORPH, "iron-golem").character;
  const kept = applied(golem, keepFormChange);
  expect(kept.status).toBe("Concentration on True Polymorph ended.");
  expect(kept.character.play).toMatchObject({ concentration: null, form: { lasting: true } });
  expect(undone(kept)).toMatchObject({ status: "Concentrating on True Polymorph.", character: { play: golem.play } });
  const baned = applied(kept.character, castChange(slot("bane", "Bane", 1)));
  expect(baned.character.play).toMatchObject({ concentration: "bane", form: { creature: { key: "iron-golem" } } });
  expect(applied(kept.character, turnBackChange).status).toBe("Turned back from Iron Golem.");
  expect(applied(kept.character, keepFormChange)).toEqual({ character: kept.character, status: "" });
  // The menu "+ Add condition" uses the immunities of the form.
  expect(sheetInForm(sheetOf(golem)).conditionMenu.find(({ condition }) => condition === "poisoned")?.note).toBe("immune");
});

test("the spells in the text of a creature are plain text, because only the Compendium has the links", () => {
  const texts = (key: string) => srd.find(({ record }) => record.key === key)!.record.traits!.map(({ description }) => description);
  expect(texts("mage").join()).toContain("3rd level (3 slots): counterspell, fireball");
  expect(JSON.stringify(srd)).not.toContain("[[spells:");
});
