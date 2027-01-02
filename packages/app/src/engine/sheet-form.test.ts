// The sheet of a character in the form of a creature (ORC-659, docs/design/wild-shape.md "The table of the values", "Armor
// Class", "Hit points in a form", "Turn back", "Casting" and "The mark"). The rules of the numbers have their tests in the
// engine (form.test.ts, form-armor.test.ts); these are what the sheet makes of them.
import { beforeAll, expect, test } from "vitest";
import { characterOf, type SavedCharacter } from "./character-2014.ts";
import { conditionsChange } from "./conditions.ts";
import type { PlayForm } from "./engine-2014.ts";
import { hitDiceChange } from "./hit-dice.ts";
import { hitPointsChange } from "./hit-points.ts";
import { loadMonsters } from "./monsters.ts";
import { undoChange } from "./play-change.ts";
import { sheetOf } from "./sheet.ts";
import { formAcChange, formMark, sheetInForm, speedsText, turnBackChange } from "./sheet-form.ts";
import { bonusStr } from "./sheet-text.ts";
import { buildCharacter, strictCharacter } from "./test-characters.ts";
import { inForm } from "./test-form.ts";
import { applied, playOf, withPlay } from "./test-play.ts";

beforeAll(() => loadMonsters());

const played = (character: SavedCharacter) => sheetInForm(sheetOf(character));
const druid = (level = 5) => buildCharacter([["druid", level]]);
const skill = (key: string) => (sheet: ReturnType<typeof sheetOf>) => bonusStr(sheet.skills.find((row) => row.key === key)!.bonus);

test("only the sheet in the form has the values of the form: the normal sheet of the same character has the normal ones", () => {
  const normal = sheetOf(druid());
  const wolf = inForm(druid(), "wolf");
  const { character: _, ...values } = sheetOf(wolf);
  const { character: _same, ...before } = normal;
  expect(values).toEqual(before);
  const sheet = played(wolf);
  expect(sheet.form).toMatchObject({ source: "Wild Shape", creature: "Wolf", name: "Wild Shape - Wolf" });
  expect(sheet).toMatchObject({ maxHitPoints: 11, currentHitPoints: null, hitDice: [{ die: 8, total: 2, left: 2 }], armorClass: 13 });
  expect(speedsText(sheet)).toBe("40 ft.");
  expect(sheet.form!.normal.maxHitPoints).toBe(normal.maxHitPoints);
  expect(sheetInForm(normal)).toBe(normal);
});

test("a number that the form changes has a mark with its normal value, and a number that is the same has none", () => {
  const sheet = played(inForm(druid(), "wolf"));
  const normal = sheet.form!.normal;
  const stealth = skill("stealth");
  expect(stealth(sheet)).toBe("+4");
  expect(formMark(sheet, stealth)).toEqual({ source: "Wild Shape", normal: stealth(normal) });
  expect(formMark(sheet, skill("arcana"))).toBeNull();
  expect(formMark(sheet, ({ proficiencyBonus }) => bonusStr(proficiencyBonus))).toBeNull();
  expect(formMark(normal, stealth)).toBeNull();
});

test("a Champion keeps the critical hits in Wild Shape, and has them on a 20 only in Polymorph (ORC-593)", () => {
  const champion = strictCharacter("fighter-5");
  expect(played(inForm(champion, "wolf")).criticalHitMinimum).toBe(19);
  expect(played(inForm(champion, "wolf", { source: "polymorph" })).criticalHitMinimum).toBe(20);
});

test("a condition that takes the speed to 0 leaves no mark on the speed", () => {
  const { character } = applied(inForm(druid(), "wolf"), conditionsChange({ kind: "add", condition: "restrained" }));
  const sheet = played(character);
  expect(sheet).toMatchObject({ speeds: [{ feet: 0 }], speedCause: "Restrained" });
  expect(formMark(sheet, speedsText)).toBeNull();
});

test("the speeds, the senses and the defenses are those of the form, and a text with no numbers shows as printed", () => {
  const bat = played(inForm(druid(8), "giant-bat"));
  expect(speedsText(bat)).toBe("10 ft., fly 60 ft.");
  expect(bat).toMatchObject({ darkvision: 0, form: { senses: [["Blindsight", ["60 ft."]]], speedText: null } });
  const text = "bludgeoning, piercing, and slashing from nonmagical attacks";
  const odd = { speed: "as fast as the wind", senses: "sees all", damageResistances: `cold; ${text}` };
  const strange = played(inForm(druid(), "wolf", { of: odd }));
  expect(strange.form).toMatchObject({ speedText: "as fast as the wind", senses: [["Senses", ["Sees all"]]] });
  expect(strange.resistances).toEqual(["Cold", "Bludgeoning, piercing, and slashing from nonmagical attacks"]);
  const held = applied(inForm(druid(), "wolf", { of: odd }), conditionsChange({ kind: "add", condition: "grappled" })).character;
  expect(played(held)).toMatchObject({ speeds: [{ feet: 0 }], form: { speedText: null } });
});

test("a replacing form has the proficiencies of the stat block and the normal tools and spells", () => {
  const ape = played(inForm(druid(), "giant-ape", { source: "polymorph" }));
  expect(ape.abilities.map(({ saveProficient }) => saveProficient)).toEqual([false, false, false, false, false, false]);
  expect(ape.skills.filter(({ proficient }) => proficient).map(({ name }) => name)).toEqual(["Athletics", "Perception"]);
  expect(ape.proficiencyBonus).toBe(3);
  const { normal } = ape.form!;
  expect([ape.tools, ape.spellcasting, ape.features]).toEqual([normal.tools, normal.spellcasting, normal.features]);
});

test("the rows of the Armor Class have the stat block, and a pick changes only which one shows", () => {
  const barbarian = buildCharacter([
    ["barbarian", 1],
    ["druid", 4],
  ]);
  const bear = inForm(barbarian, "brown-bear");
  const rows = (character: SavedCharacter) =>
    played(character).armorClassOptions.map(
      ({ armor, shield, shown }) => `${armor?.name ?? "Unarmored"}${shield ? ` + ${shield.name}` : ""}${shown ? " *" : ""}`,
    );
  expect(rows(bear)[0]).toMatch(/^Brown Bear \(natural armor\)/);
  const pick = applied(bear, formAcChange({ armor: "form", shield: null }));
  expect(pick.status).toBe("");
  expect(rows(pick.character)[0]).toBe("Brown Bear (natural armor) *");
  expect(played(pick.character).armorClass).toBe(11);
  expect(pick.character.entity).toBe(bear.entity);
  const other = applied(pick.character, formAcChange({ armor: null, shield: null })).character;
  expect(other.play.form?.shownAc).toEqual({ armor: null, shield: null });
  expect(rows(other)).toContain("Unarmored *");
  expect(applied(barbarian, formAcChange({ armor: "form", shield: null })).character).toEqual(barbarian);
});

test("the row of the stat block has the name of the shield that the form wears", () => {
  const shield = "armor/shield";
  const wearer = druid();
  const entity = {
    ...wearer.entity,
    selections: [
      ...wearer.entity.selections.filter(({ key }) => key !== "armor"),
      { key: "armor", options: [{ key: "shield", value: { quantity: 1, equipped: true } }] },
    ],
    values: { ...wearer.entity.values, wornArmor: null, wieldedShield: "shield" },
  };
  const wolf = played(inForm({ ...wearer, entity }, "wolf", { unmerged: [shield] }));
  expect(wolf.armorClassOptions).toMatchObject([{ armor: { key: "form", name: "Wolf (natural armor)" }, shield: { key: "shield" }, ac: 15, shown: true }]);
});

test("Damage, Heal and Set HP work on the hit points of the form, and the normal ones wait", () => {
  const wolf = withPlay(inForm(druid(), "wolf"), { currentHp: 20, tempHp: 5 });
  const hurt = applied(wolf, hitPointsChange({ kind: "damage", amount: 8 })).character;
  expect(played(hurt)).toMatchObject({ currentHitPoints: 8, tempHitPoints: 0, form: { normal: { currentHitPoints: 20 } } });
  const healed = applied(hurt, hitPointsChange({ kind: "heal", amount: 10 })).character;
  const before = playOf(wolf);
  expect(healed.play).toEqual({ ...before, tempHp: 0, form: { ...before.form, currentHp: 11 } });
  const set = applied(healed, hitPointsChange({ kind: "set", amount: 7 }));
  expect(set.status).toBe("Hit points set to 7.");
  expect(set.character.play).toEqual({ ...before, tempHp: 0, form: { ...before.form, currentHp: 7 } });
});

test("exhaustion level 4 halves the maximum of the form and the normal one", () => {
  const bear = inForm(druid(), "brown-bear");
  const { character } = applied(bear, conditionsChange({ kind: "exhaustion", level: 4 }));
  const sheet = played(character);
  expect(sheet).toMatchObject({ maxHitPoints: 17, baseMaxHitPoints: 34, currentHitPoints: null });
  expect(sheet.form!.normal.maxHitPoints).toBe(Math.floor(sheet.form!.normal.baseMaxHitPoints / 2));
});

test("a hit die of the form heals with the Constitution of the form", () => {
  const wolf = inForm(druid(), "wolf", { currentHp: 3 });
  const spent = applied(wolf, hitDiceChange({ kind: "spend", die: 8, roll: 4 }));
  expect(spent.status).toBe("Hit die d8: 4 + 1 = 5 healed.");
  expect(played(spent.character)).toMatchObject({ currentHitPoints: 8, hitDice: [{ left: 1, total: 2 }] });
  expect(spent.character.play.hitDiceSpent).toEqual({});
});

test("Turn back gives the normal hit points, and its Undo gives the form back", () => {
  const wolf = withPlay(inForm(druid(), "wolf", { currentHp: 4, hitDiceSpent: 1, unmerged: ["armor/shield"], spent: { Howl: 1 } }), { currentHp: 20 });
  const back = applied(wolf, turnBackChange);
  expect(back.status).toBe("Turned back from Wolf.");
  expect(played(back.character)).toMatchObject({ currentHitPoints: 20 });
  expect(back.character.play.form).toBeUndefined();
  const undone = applied(back.character, undoChange(back.undo!));
  expect(undone.status).toBe("Transformed: Wolf.");
  expect(undone.character.play).toEqual(playOf(wolf));
  expect(applied(druid(), turnBackChange)).toMatchObject({ status: "" });
});

test("Turn back ends the concentration of an own Polymorph, and it stays for Animal Shapes", () => {
  const own = (source: PlayForm["source"], concentration: string) => withPlay(inForm(druid(), "wolf", { source, ownCast: true }), { concentration });
  const back = applied(own("polymorph", "polymorph"), turnBackChange);
  expect(back.status).toBe("Turned back from Wolf. Concentration on Polymorph ended.");
  const stays = applied(own("animal-shapes", "animal-shapes"), turnBackChange);
  expect(stays.status).toBe("Turned back from Wolf.");
  expect(stays.character.play.concentration).toBe("animal-shapes");
});

test("the character casts in Wild Shape from druid level 18 and in Shapechange, and in no other form", () => {
  const reason = (level: number, source: PlayForm["source"]) => played(inForm(druid(level), "wolf", { source })).form!.noCasting;
  expect(reason(5, "wild-shape")).toBe("You cannot cast spells in Wild Shape before druid level 18.");
  expect(reason(18, "wild-shape")).toBeNull();
  expect(reason(5, "shapechange")).toBeNull();
  for (const source of ["polymorph", "true-polymorph", "animal-shapes"] as const) expect(reason(20, source)).toBe("You cannot cast spells in this form.");
});

test("the character of the normal sheet keeps its form for the rest dialogs", () => {
  const wolf = inForm(druid(), "wolf");
  expect(sheetOf(wolf).character!.play.form).toEqual(characterOf(wolf).play.form);
});
