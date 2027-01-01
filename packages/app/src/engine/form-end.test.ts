// The end of a form (ORC-663, docs/design/wild-shape.md "At 0 hit points", "A form that ends by itself", "Undo of a form" and
// "Level up and the builder in a form"): the play state after it, the text that stays, and its Undo.
import { beforeAll, expect, test } from "vitest";
import { castChange } from "./cast.ts";
import { characterOf, type SavedCharacter } from "./character-2014.ts";
import { type ConditionAction, conditionsChange } from "./conditions.ts";
import type { PlayForm } from "./engine-2014.ts";
import { type HitPointAction, hitPointsChange } from "./hit-points.ts";
import { levelUpEnd } from "./level-up-end.ts";
import { loadMonsters } from "./monsters.ts";
import { deathSavesChange, type PlayAction, undoChange } from "./play-change.ts";
import { sheetOf } from "./sheet.ts";
import { sheetInForm } from "./sheet-form.ts";
import { buildCharacter, strictCharacter } from "./test-characters.ts";
import { inForm } from "./test-form.ts";
import { levelUp, stateOf } from "./test-level-up.ts";
import { applied, withPlay } from "./test-play.ts";

beforeAll(() => loadMonsters());

const druid = (level = 5) => buildCharacter([["druid", level]]);
/** A druid 5 as a Wolf by Wild Shape, with 20 normal hit points. */
const wolf = (form: Partial<PlayForm> = {}, currentHp = 20) => withPlay(inForm(druid(), "wolf", form), { currentHp });
/** A druid 5 as a Giant Ape by a spell of its own. */
const ownForm = (source: PlayForm["source"] = "polymorph", form: Partial<PlayForm> = {}) =>
  withPlay(inForm(druid(), "giant-ape", { source, ownCast: true, ...form }), { concentration: source });

/** The change of an action, and that its Undo gives the whole play state from before back. */
function ends(character: SavedCharacter, action: PlayAction) {
  const change = applied(character, action);
  expect(change.character.play.form).toBeUndefined();
  expect(change.stays).toBe(true);
  const undone = applied(change.character, undoChange(change.undo!));
  expect(undone.character.play).toEqual(character.play);
  return { status: change.status, undone: undone.status, play: change.character.play, note: change.note };
}
const hit = (amount: number, kind: Extract<HitPointAction, { amount: number }>["kind"] = "damage") => hitPointsChange({ kind, amount });
const add = (condition: Extract<ConditionAction, { condition: unknown }>["condition"]) => conditionsChange({ kind: "add", condition });

test("at 0 hit points the damage that is left goes to the normal hit points", () => {
  expect(ends(wolf({ currentHp: 1 }), hit(10))).toMatchObject({
    status: "10 damage. Wolf at 0 hit points: turned back, and 9 damage to your normal hit points.",
    undone: "10 damage undone. Transformed: Wolf.",
    play: { currentHp: 11 },
  });
  expect(ends(wolf(), hit(11))).toMatchObject({ status: "11 damage. Wolf at 0 hit points: turned back.", play: { currentHp: 20 } });
});

test("the leftover damage can take the normal hit points to 0, or kill at once", () => {
  const down = ends(wolf({ currentHp: 1 }, 9), hit(10));
  expect(down.status).toBe(
    "10 damage. Wolf at 0 hit points: turned back, and 9 damage to your normal hit points. 0 hit points: unconscious, make a death save.",
  );
  expect(down.play.currentHp).toBe(0);
  const dead = ends(wolf({ currentHp: 1 }, 9), hit(100));
  expect(dead.status).toBe("100 damage. Wolf at 0 hit points: turned back, and 99 damage to your normal hit points: instant death.");
  expect(dead.play.deathSaves.failures).toBe(3);
});

test("temporary hit points take the damage first, and Set HP with 0 leaves the normal hit points", () => {
  expect(ends(withPlay(wolf({ currentHp: 1 }), { tempHp: 5 }), hit(6)).status).toBe(
    "6 damage (5 from the temporary hit points). Wolf at 0 hit points: turned back.",
  );
  expect(ends(wolf(), hit(0, "set"))).toMatchObject({
    status: "Hit points set to 0. Wolf at 0 hit points: turned back.",
    undone: "Transformed: Wolf.",
    play: { currentHp: 20 },
  });
});

test("at 0 hit points a concentration on another spell stays with its save, and the one on the spell of the form ends", () => {
  const moonbeam = withPlay(wolf({ currentHp: 1 }), { concentration: "moonbeam" });
  expect(ends(moonbeam, hit(15))).toMatchObject({ note: { spell: "moonbeam", dc: 10 }, play: { concentration: "moonbeam" } });
  const ape = ends(ownForm("polymorph", { currentHp: 1 }), hit(1));
  expect(ape.status).toBe("1 damage. Giant Ape at 0 hit points: turned back. Concentration on Polymorph ended.");
  expect(ape.note).toBeUndefined();
  expect(ends(ownForm("animal-shapes", { currentHp: 1 }), hit(1)).play.concentration).toBe("animal-shapes");
});

test("a condition ends a form: Unconscious ends Wild Shape, and an incapacitating one ends a form from an own cast", () => {
  expect(ends(wolf(), add("unconscious"))).toMatchObject({
    status: "Unconscious added. Turned back from Wolf.",
    undone: "Unconscious removed. Transformed: Wolf.",
  });
  expect(ends(ownForm(), add("stunned"))).toMatchObject({
    status: "Stunned added. Concentration on Polymorph ended. Turned back from Giant Ape.",
    undone: "Stunned removed. Transformed: Giant Ape.",
  });
  const others = inForm(druid(), "giant-ape", { source: "polymorph" });
  expect(applied(others, add("unconscious"))).toMatchObject({ status: "Unconscious added.", character: { play: { form: { source: "polymorph" } } } });
  expect(applied(others, add("unconscious")).stays).toBeUndefined();
});

test("death ends a form: exhaustion level 6 and the third failed death save", () => {
  const tired = withPlay(wolf(), { exhaustion: 5 });
  expect(ends(tired, conditionsChange({ kind: "exhaustion", level: 6 }))).toMatchObject({
    status: "Exhaustion 5 → 6. Turned back from Wolf.",
    undone: "Exhaustion 6 → 5. Transformed: Wolf.",
  });
  const dead = ends(ownForm(), deathSavesChange({ successes: 0, failures: 3 }));
  expect(dead).toMatchObject({ status: "Concentration on Polymorph ended. Turned back from Giant Ape.", undone: "Transformed: Giant Ape." });
  expect(applied(druid(), deathSavesChange({ successes: 0, failures: 3 }))).toMatchObject({ status: "" });
});

test("the end of the concentration ends a form from an own cast, but not a lasting True Polymorph", () => {
  const stop = conditionsChange({ kind: "end-concentration", name: "Polymorph" });
  expect(ends(ownForm(), stop)).toMatchObject({
    status: "Concentration on Polymorph ended. Turned back from Giant Ape.",
    undone: "Transformed: Giant Ape.",
  });
  const lasting = withPlay(inForm(druid(), "giant-ape", { source: "true-polymorph", lasting: true }), { concentration: "bless" });
  expect(applied(lasting, stop).character.play.form?.lasting).toBe(true);
});

test("a cast that needs concentration ends a form from an own cast, and its Undo gives the slot and the form back", () => {
  const caster = withPlay(inForm(strictCharacter("wizard-3-warlock-2"), "giant-ape", { source: "shapechange", ownCast: true }), {
    concentration: "shapechange",
  });
  const web = castChange({ kind: "slot", key: "web", name: "Web", level: 2, group: 2, concentration: true });
  expect(ends(caster, web)).toMatchObject({
    status: "Cast Web. 2nd-level slots −1 (1 left). Turned back from Giant Ape.",
    undone: "Cast of Web undone. Transformed: Giant Ape.",
    play: { concentration: "web" },
  });
});

test("the conditions stay at the start and at the end of a form, and the menu has the immunities of the form", () => {
  const prone = withPlay(wolf(), { conditions: ["prone"] });
  expect(ends(prone, hit(11)).play.conditions).toEqual(["prone"]);
  const golem = inForm(druid(), "iron-golem", { source: "true-polymorph" });
  const menu = sheetInForm(sheetOf(golem)).conditionMenu;
  expect(menu.find(({ condition }) => condition === "poisoned")?.note).toBe("immune");
  expect(sheetOf(golem).conditionMenu.find(({ condition }) => condition === "poisoned")?.note).toBe("");
});

test("a new druid level leaves the hit points of the form, and the normal ones rise with the level", () => {
  const start = withPlay(inForm(druid(7), "wolf", { currentHp: 5 }), { currentHp: 20 });
  const { before, start: entity } = levelUp(start, "druid");
  const state = stateOf({ entity, play: before.play });
  const after = levelUpEnd(before, state);
  expect(after.play.form).toEqual(start.play.form);
  const [was, now] = [characterOf(start), characterOf(after)].map(({ built }) => built.maxHitPoints) as [number, number];
  expect(after.play.currentHp).toBe(20 + now - was);
});
