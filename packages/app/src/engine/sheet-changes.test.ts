// The changes of the Summary (ORC-597, docs/design/level-up.md "The Summary"), on the real engine. Each character that
// levelOf builds is also checked for "Nothing is in it twice".
import { evaluate, listRecords } from "@orc-alchemy/engine";
import { GOLDEN_CHARACTERS } from "@orc-alchemy/engine/golden/characters";
import { beforeAll, expect, test } from "vitest";
import { packCharacter, resourceHomebrew } from "../resources/test-resource-pack.ts";
import { STANDARD_SCORES, setBaseScores } from "./abilities.ts";
import { optionsOf, type PlayedEntity } from "./character-2014.ts";
import { type Content, loadEngine } from "./engine.ts";
import { type Entity2014, engine2014 } from "./engine-2014.ts";
import { startLevelUp } from "./level-up.ts";
import { levelUpEnd } from "./level-up-end.ts";
import { type Sheet, sheetOf } from "./sheet.ts";
import { toSheet2024 } from "./sheet-2024.ts";
import { FACTS_IN_NUMBERS, SAVE_DC, type SheetChanges, sheetChanges } from "./sheet-changes.ts";
import type { ValueChange } from "./sheet-changes-numbers.ts";
import { type SpellLookup, spellLookup } from "./spell-records.ts";
import { loadSpellContent } from "./spells.ts";
import { character, type Picks, pick, SRD, stateOf, withClassAt } from "./test-level-up.ts";

let lookup: SpellLookup;
beforeAll(async () => {
  await loadEngine();
  lookup = spellLookup(await loadSpellContent(), undefined);
});

const SCORES = { ...STANDARD_SCORES, wis: 13, cha: 15 };

/** A human, or a character of another race, with 13 in Wisdom and 15 in Charisma. */
const hero = (classKey: string, level: number, picks: Picks = {}, race = "human") =>
  setBaseScores(character(classKey, level, { race: [race], ...picks }), "standard-scores", SCORES);

/** Each name is in one group only, and one time in its line. */
function expectNothingTwice({ newFeatures, scaledFeatures, spells, numbers: lines, proficiencies }: SheetChanges) {
  const groups = [
    newFeatures.map((feature) => feature.name),
    scaledFeatures.map(({ feature }) => feature.name),
    spells.flatMap((line) => (line.kind === "value" ? [line.label] : line.spells.map((spell) => spell.name))),
    lines.flatMap((line) => [line.label.replace(/^Uses of | (die|recharge)$/g, ""), ...line.changes.flatMap((change) => change.name ?? [])]),
    proficiencies.flatMap((line) => line.names),
  ].map((names) => [...new Set(names)]);
  const all = groups.flat();
  expect(all.filter((name, i) => all.indexOf(name) !== i)).toEqual([]);
  for (const line of lines) expect(new Set(line.changes.map((change) => change.name)).size, line.label).toBe(line.changes.length);
}

/** The sheets before and after a level of the class with its picks, and what changes. */
async function levelOf(start: Entity2014 | PlayedEntity, classKey: string, picks: Picks = {}, content: Content = SRD) {
  const before = stateOf(start, content);
  const after = stateOf(pick(startLevelUp(before, classKey), picks, content), content);
  const sheets: [Sheet, Sheet] = [sheetOf(before, content), sheetOf(levelUpEnd(before, after), content)];
  const changes = sheetChanges(...sheets, lookup);
  expectNothingTwice(changes);
  return { sheets, changes };
}

const shown = ({ name, old, new: now }: ValueChange) => [...(name === null ? [] : [name]), ...(old === null ? [] : [old, "→"]), now].join(" ");
/** The changes of a line of Numbers as text; undefined for a line that is not there. */
const numbers = (changes: SheetChanges, label: string) => changes.numbers.find((line) => line.label === label)?.changes.map(shown);
const newNames = (changes: SheetChanges) => changes.newFeatures.map((feature) => feature.name);
/** The features that scale: the facts of each that change, with the old and the new value. */
const scaled = (changes: SheetChanges) =>
  Object.fromEntries(changes.scaledFeatures.map(({ feature, facts }) => [feature.name, facts.map((fact) => [fact.label, fact.old, fact.new])]));
const spellLines = (changes: SheetChanges) =>
  changes.spells.map((line) => [
    line.label,
    line.kind === "value" ? shown(line.change) : line.kind === "count" ? line.spells.length : line.spells.map((s) => s.name),
  ]);

test("a Barbarian 5 has only New features and Numbers", async () => {
  const { changes } = await levelOf(hero("barbarian", 4), "barbarian");
  expect(Object.entries(changes).flatMap(([group, list]) => (list.length > 0 ? [group] : []))).toEqual(["newFeatures", "numbers"]);
  expect(newNames(changes)).toEqual(["Extra Attack", "Fast Movement"]);
  expect(changes.newFeatures[0]).toMatchObject({ id: "class/barbarian/extra-attack", level: 5, source: { kind: "class", key: "barbarian" } });
  expect(changes.numbers.map((line) => line.label)).toEqual([
    "Hit point maximum",
    "Hit dice",
    "Proficiency bonus",
    "Attacks with the Attack action",
    "Saving throws",
    "Speed (unarmored)",
    "Attack bonuses",
  ]);
  expect(numbers(changes, "Hit dice")).toEqual(["4d12 → 5d12"]);
  expect(numbers(changes, "Attacks with the Attack action")).toEqual(["1 → 2"]);
  expect(numbers(changes, "Saving throws")).toEqual(["Strength +4 → +5", "Constitution +3 → +4"]);
  expect(numbers(changes, "Speed (unarmored)")).toEqual(["30 ft. → 40 ft."]);
});

test("the damage of Rage is a value of its resource", async () => {
  const { changes } = await levelOf(hero("barbarian", 8), "barbarian");
  expect(numbers(changes, "Rage damage")).toEqual(["+2 → +3"]);
  expect(changes.scaledFeatures).toEqual([]);
});

test("Rogue 4 to 5: Sneak Attack has 2d6 out and 3d6 in", async () => {
  const { changes } = await levelOf(hero("rogue", 4), "rogue");
  expect(scaled(changes)).toEqual({ "Sneak Attack": [["Extra damage", "2d6", "3d6"]] });
});

test("Rogue 5 to 6: Expertise names a tool too, and the bonus of the tool is not also in Numbers", async () => {
  const { changes } = await levelOf(hero("rogue", 5), "rogue", {
    "class/rogue/levels/level-6/expertise": ["one-skill-thieves-tools"],
  });
  expect(changes.proficiencies).toEqual([{ label: "Expertise", names: ["Thieves' Tools"] }]);
  expect(numbers(changes, "Tools")).toBeUndefined();
});

test("Monk 4 to 5: Ki points and Martial Arts are in Numbers, and not in Features that scale", async () => {
  const { changes } = await levelOf(hero("monk", 4), "monk");
  expect(numbers(changes, "Ki points")).toEqual(["4 → 5"]);
  expect(numbers(changes, "Damage")).toEqual(["Unarmed Strike 1d4+2 Bludgeoning → 1d6+2 Bludgeoning"]);
  expect(Object.keys(scaled(changes))).toEqual(["Deflect Missiles", "Slow Fall"]);
});

test("Monk 1 to 2: the unarmored speed takes the place of the speed, and the armored speed did not change", async () => {
  const { changes } = await levelOf(hero("monk", 1), "monk");
  expect(changes.numbers.map((line) => line.label)).toEqual(["Hit point maximum", "Hit dice", "Speed (unarmored)"]);
  expect(newNames(changes)).toContain("Ki");
});

test("a Life Cleric 4 to 5: the domain spells, the new spells of the whole list, and the damage of a cantrip", async () => {
  const cleric = hero("cleric", 4, { "class/cleric/levels/level-1/divine-domain": ["life-domain"], "class/cleric/cleric-cantrips-known": ["sacred-flame"] });
  const { changes } = await levelOf(cleric, "cleric");
  expect(spellLines(changes)).toEqual([
    ["Always prepared", ["Beacon of Hope", "Revivify"]],
    ["3rd-level spells to prepare from", 17],
    ["Spells you can prepare", "5 → 6"],
    ["3rd-level slots", "2"],
  ]);
  const unlocked = changes.spells.find((line) => line.kind === "count");
  expect(unlocked?.kind === "count" && unlocked.spells.map((s) => s.name)).toContain("Speak with Dead");
  expect(numbers(changes, "Damage")).toEqual(["Sacred Flame 1d8 Radiant → 2d8 Radiant"]);
  expect(numbers(changes, "Spell save DC")).toEqual(["11 → 12"]);
  expect(newNames(changes)).toEqual(["Destroy Undead"]);
});

test("Bard 8 to 9: 18 skills rise, and two features scale", async () => {
  const { changes } = await levelOf(hero("bard", 8), "bard");
  const skills = changes.numbers.find((line) => line.label === "Skills");
  expect(skills?.counted).toBe("scores");
  expect(skills?.changes).toHaveLength(18);
  expect(skills?.changes.every((change) => change.direction === "up")).toBe(true);
  expect(numbers(changes, "Initiative")).toEqual(["+3 → +4"]);
  expect(scaled(changes)).toEqual({
    "Jack of All Trades": [["Ability check bonus", "+1", "+2"]],
    "Song of Rest": [["Extra healing", "1d6", "1d8"]],
  });
});

test("Bard 9 to 10: Expertise names its skills, and their bonus is not also in Numbers; the die is a value of the resource", async () => {
  const skill = "class/bard/skill-proficiency";
  const { changes } = await levelOf(hero("bard", 9, { [skill]: ["arcana", "stealth"] }), "bard", {
    "skill-expertise": ["arcana", "stealth"],
  });
  expect(changes.proficiencies).toEqual([{ label: "Expertise", names: ["Arcana", "Stealth"] }]);
  expect(numbers(changes, "Skills")).toBeUndefined();
  expect(numbers(changes, "Bardic Inspiration die")).toEqual(["d8 → d10"]);
});

test("Bard 4 to 5: Bardic Inspiration comes back on a short rest too", async () => {
  const { changes } = await levelOf(hero("bard", 4), "bard");
  expect(numbers(changes, "Bardic Inspiration recharge")).toEqual(["Long rest → Short rest, Long rest"]);
  expect(numbers(changes, "Bardic Inspiration die")).toEqual(["d6 → d8"]);
});

test("Druid 3 to 4: the other values of Wild Shape have its name", async () => {
  const { changes } = await levelOf(hero("druid", 3), "druid");
  expect(numbers(changes, "Wild Shape max CR")).toEqual(["1/4 → 1/2"]);
  expect(numbers(changes, "Wild Shape duration")).toEqual(["1 hour → 2 hours"]);
  expect(numbers(changes, "Wild Shape recharge")).toBeUndefined();
});

test("a dragonborn Fighter 5 to 6: only Charisma rises, and Breath Weapon is in Damage", async () => {
  const row = "class/fighter/levels/level-6/asi-or-feat";
  const { changes, sheets } = await levelOf(hero("fighter", 5, { "race/dragonborn/draconic-ancestry": ["red"] }, "dragonborn"), "fighter", {
    [row]: ["ability-score-improvement"],
    [`${row}/ability-score-improvement/asi`]: ["cha", "cha"],
  });
  expect(numbers(changes, "Ability scores")).toEqual(["Charisma 16 (+3) → 18 (+4)"]);
  expect(numbers(changes, "Saving throws")).toEqual(["Charisma +3 → +4"]);
  expect(numbers(changes, "Skills")).toHaveLength(4);
  expect(numbers(changes, "Damage")).toEqual(["Breath Weapon 2d6 Fire → 3d6 Fire"]);

  // Full hit points before and after say the same as the maximum. A wound has its own line.
  const [before, after] = sheets;
  expect(numbers(changes, "Hit point maximum")).toEqual([`${before.maxHitPoints} → ${after.maxHitPoints}`]);
  expect(numbers(changes, "Current hit points")).toBeUndefined();
  const wounded = sheetChanges({ ...before, currentHitPoints: 3 }, { ...after, currentHitPoints: 8 }, lookup);
  expect(numbers(wounded, "Current hit points")).toEqual(["3 → 8"]);
  // A value that falls says so, for "3 values changed".
  expect(sheetChanges(after, before, lookup).numbers.find((line) => line.label === "Skills")?.changes[0]?.direction).toBe("down");
});

test("a dragonborn Fighter 4 to 5: the save DC of Breath Weapon is in Attack bonuses", async () => {
  const { changes } = await levelOf(hero("fighter", 4, { "race/dragonborn/draconic-ancestry": ["red"] }, "dragonborn"), "fighter");
  expect(numbers(changes, "Attack bonuses")).toContain("Breath Weapon DEX DC 11 → DEX DC 12");
});

test("Fighter 10 to 11: the third attack is in Numbers, and Extra Attack is not in Features that scale", async () => {
  const { sheets, changes } = await levelOf(hero("fighter", 10), "fighter");
  expect(sheets.map(({ features }) => features.traits.find(({ name }) => name === "Extra Attack")?.facts)).toEqual([
    [{ label: "Attacks", value: "2" }],
    [{ label: "Attacks", value: "3" }],
  ]);
  expect(numbers(changes, "Attacks with the Attack action")).toEqual(["2 → 3"]);
  expect(scaled(changes)).not.toHaveProperty("Extra Attack");
});

test("the content has each label of a fact that the Summary finds by its label", () => {
  const records = JSON.stringify([...listRecords("classes", { rules: "2014" }), ...listRecords("subclasses", { rules: "2014" })]);
  for (const label of [...FACTS_IN_NUMBERS, SAVE_DC]) expect(records).toContain(`"label":"${label}","steps"`);
});

test("Fighter 12 to 13: the uses of Indomitable", async () => {
  const { changes } = await levelOf(hero("fighter", 12), "fighter");
  expect(numbers(changes, "Uses of Indomitable")).toEqual(["1 → 2"]);
  expect(scaled(changes)).toEqual({ "Second Wind": [["Healing", "1d10+12", "1d10+13"]] });
});

test("Paladin 5 to 6: the aura raises all six saves, and the pool of Lay on Hands is only a number", async () => {
  const { changes } = await levelOf(hero("paladin", 5), "paladin");
  expect(newNames(changes)).toEqual(["Aura of Protection"]);
  expect(numbers(changes, "Saving throws")).toHaveLength(6);
  expect(numbers(changes, "Lay on Hands")).toEqual(["25 → 30"]);
  expect(changes.scaledFeatures).toEqual([]);
});

test("Monk 13 to 14: the four new saves are proficiencies", async () => {
  const { changes } = await levelOf(hero("monk", 13), "monk");
  expect(changes.proficiencies).toEqual([{ label: "Saving throws", names: ["Constitution", "Intelligence", "Wisdom", "Charisma"] }]);
  expect(numbers(changes, "Saving throws")).toBeUndefined();
});

test("Warlock 4 to 5: pact slots, a new spell, a new invocation and the beams of Eldritch Blast", async () => {
  const warlock = hero("warlock", 4, { "class/warlock/warlock-cantrips-known": ["eldritch-blast"], "class/warlock/warlock-spells-known": ["invisibility"] });
  const { changes } = await levelOf(warlock, "warlock", {
    "class/warlock/warlock-spells-known": ["fly"],
    "class/warlock/eldritch-invocations": ["devils-sight"],
  });
  expect(spellLines(changes)).toEqual([
    ["New spell", ["Fly"]],
    ["Pact slots", "2 of 2nd level → 2 of 3rd level"],
  ]);
  expect(newNames(changes)).toEqual(["Devil's Sight"]);
  expect(numbers(changes, "Damage")).toEqual(["Eldritch Blast 1d10 Force → 1d10 Force (2 beams)"]);
});

const WIZARD: Picks = { "class/wizard/wizard-cantrips-known": ["light"], "class/wizard/wizard-spells-known": ["shield"] };

test("a Wizard who takes Fighter 1: weapons and armor of a second class, and no saving throws", async () => {
  const { changes } = await levelOf(setBaseScores(hero("wizard", 3, WIZARD), "standard-scores", { ...SCORES, int: 13 }), "fighter");
  expect(changes.proficiencies).toEqual([
    { label: "Weapons", names: ["Simple", "Martial"] },
    { label: "Armor", names: ["Light", "Medium", "Shields"] },
  ]);
  expect(newNames(changes)).toEqual(["Second Wind", "Fighting Style"]);
  expect(numbers(changes, "Hit dice")).toEqual(["3d6 → 1d10 and 3d6"]);
});

test("a second caster: its numbers are new, and have its name", async () => {
  const { changes } = await levelOf(setBaseScores(hero("wizard", 3, WIZARD), "standard-scores", { ...SCORES, int: 13 }), "cleric", {
    "class/cleric/cleric-cantrips-known": ["guidance", "mending"],
  });
  expect(numbers(changes, "Spell save DC")).toEqual(["Cleric 11"]);
  expect(numbers(changes, "Spell attack bonus")).toEqual(["Cleric +3"]);
  expect(spellLines(changes)).toEqual([
    ["New cantrips", ["Guidance", "Mending"]],
    ["1st-level spells to prepare from", 15],
    ["Spells you can prepare", "Cleric 2"],
    ["2nd-level slots", "2 → 3"],
  ]);
});

test("a homebrew class: its new resource, and a use that grows by a table", async () => {
  const content = { homebrew: resourceHomebrew() };
  const { changes } = await levelOf(packCharacter("tinker", 1), "tinker", {}, content);
  expect(newNames(changes)).toEqual(["Vent", "Overdrive"]);
  expect(changes.numbers.slice(-3).map((line) => [line.label, ...line.changes.map(shown)])).toEqual([
    ["Steam points", "4"],
    ["Steam die", "d6"],
    ["Steam pressure", "Low"],
  ]);
  const later = await levelOf(packCharacter("tinker", 4), "tinker", {}, content);
  expect(numbers(later.changes, "Uses of Spark")).toEqual(["3 → Unlimited"]);
});

test("a new homebrew resource shows its count beside a new feature with its name", async () => {
  const [before, after] = (await levelOf(packCharacter("tinker", 1), "tinker", {}, { homebrew: resourceHomebrew() })).sheets;
  const bonusActions = after.features.bonusActions.map((f) => ({ ...f, name: f.name.replace("Vent", "Steam") }));
  const changes = sheetChanges(before, { ...after, features: { ...after.features, bonusActions } }, lookup);
  expect(newNames(changes)).toContain("Steam");
  expect(numbers(changes, "Steam points")).toEqual(["4"]);
});

test("a value whose label has the letters of its resource inside a word still gets the name of the resource", async () => {
  const [before, after] = (await levelOf(hero("monk", 4), "monk")).sheets;
  const withFact = (sheet: Sheet, value: string): Sheet => ({
    ...sheet,
    resources: { ...sheet.resources!, resources: sheet.resources!.resources.map((r) => ({ ...r, facts: [{ label: "Skill bonus", value }] })) },
  });
  expect(numbers(sheetChanges(withFact(before, "+1"), withFact(after, "+2"), lookup), "Ki skill bonus")).toEqual(["+1 → +2"]);
});

test("Monk 4 / Barbarian 4 to 5 with armor: each armor speed is compared with the armored speed", async () => {
  let monk = hero("monk", 4);
  for (const armor of ["hide", "plate"]) monk = engine2014().select(monk, ["armor"], armor, optionsOf(), { quantity: 1, equipped: false });
  monk = withClassAt(monk, "barbarian", 4);
  const { changes } = await levelOf(monk, "barbarian");
  expect(changes.numbers.filter((line) => line.label.startsWith("Speed")).map((line) => [line.label, ...line.changes.map(shown)])).toEqual([
    ["Speed (unarmored)", "40 ft. → 50 ft."],
    ["Speed (Hide armor)", "30 ft. → 40 ft."],
  ]);
});

test("a 2024 character: two casters with the name of one class do not mix", () => {
  const paladin = GOLDEN_CHARACTERS.find(({ name }) => name.startsWith("Paladin (Orc"))!;
  const [before, after] = [5, 20].map((level) => sheet2024(paladin.checks.find((check) => check.level === level)!.entity)) as [Sheet, Sheet];
  const casters = before.spellcasting!.casters;
  expect(casters.map((c) => [c.name, c.canPrepare])).toEqual([
    ["Paladin", 6],
    ["Paladin", null],
    ["Oath of Devotion", null],
  ]);
  const changes = sheetChanges(before, after, null);
  expect(numbers(changes, "Spell save DC")).toEqual(["Paladin 14 → 19", "Oath of Devotion 14 → 19"]);
  // The order of the casters does not matter.
  const turned = { ...before, spellcasting: { ...before.spellcasting!, casters: [...casters].reverse() } };
  expect(sheetChanges(turned, after, null)).toEqual(changes);
  expect(spellLines(changes)).toContainEqual(["Spells you can prepare", "6 → 15"]);
  expect(newNames(changes)).not.toContain("Ability Score Improvement");
  expect(sheetChanges(after, after, null)).toEqual({ newFeatures: [], scaledFeatures: [], spells: [], numbers: [], proficiencies: [] });
});
const sheet2024 = (entity: Parameters<typeof evaluate>[0]) => toSheet2024(evaluate(entity, { rules: "2024" }).built);
