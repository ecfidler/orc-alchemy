// The rests of a character in a form (ORC-663, docs/design/wild-shape.md "A short rest in a form" and "A long rest in a
// form"): the rows of the two dialogs, and what Finish makes of the form.
import { beforeAll, expect, test } from "vitest";
import type { SavedCharacter } from "./character-2014.ts";
import type { PlayForm } from "./engine-2014.ts";
import { loadMonsters } from "./monsters.ts";
import {
  canSpendDie,
  diceLeft,
  healingOf,
  longRest,
  longRestChangesNothing,
  longRestPicks,
  longRestReserve,
  longRestRows,
  restChange,
  shortRest,
  shortRestRows,
} from "./rest.ts";
import { sheetOf } from "./sheet.ts";
import { sheetInForm } from "./sheet-form.ts";
import { buildCharacter } from "./test-characters.ts";
import { inForm } from "./test-form.ts";
import { applied, withPlay, withSpent } from "./test-play.ts";

beforeAll(() => loadMonsters());

const druid = (level = 5) => buildCharacter([["druid", level]]);
const sheet = (character: SavedCharacter) => sheetInForm(sheetOf(character));
const texts = (rows: { label: string; change: string | null }[]) => rows.map(({ label, change }) => `${label}: ${change ?? "No change"}`);
const NO_BACK = new Map<string, number>();
const long = (stay: boolean) => ({ ate: true, dawn: true, stay, back: NO_BACK });
const rows = (character: SavedCharacter, stay = false) => texts(longRestRows(longRest(sheet(character)), long(stay)));

test("a short rest spends the dice of the form, and gives back its limited actions and the uses of Wild Shape", () => {
  const wolf = withSpent(withPlay(inForm(druid(), "wolf", { currentHp: 4 }), { currentHp: 20, hitDiceSpent: { d8: 1 } }), ["resource/druid/wild-shape", 1]);
  const rest = shortRest(sheet(wolf));
  expect(diceLeft(rest, [])).toEqual([{ die: 8, total: 2, left: 2 }]);
  const dice = [{ die: 8, roll: 5 }];
  expect(healingOf(rest, dice[0]!)).toBe(6);
  expect(canSpendDie(rest, dice, 8)).toBe(true);
  expect(canSpendDie(rest, [...dice, ...dice], 8)).toBe(false);
  expect(texts(shortRestRows(rest, { dice, recovered: new Map() }))).toEqual(["Hit points: 4 → 10 / 11", "Hit dice (d8): −1", "Wild Shape: +1"]);
  const { play } = applied(wolf, restChange({ kind: "short", dice, recovered: new Map() })).character;
  expect(play).toMatchObject({ currentHp: 20, hitDiceSpent: { d8: 1 }, spent: {}, form: { currentHp: 10, hitDiceSpent: 1 } });
});

test("each limited action that a short rest gives back has a row", () => {
  const spider = inForm(druid(), "giant-spider", { spent: { Web: 1 } });
  expect(texts(shortRestRows(shortRest(sheet(spider)), { dice: [], recovered: new Map() }))).toEqual(["Web: +1"]);
  const daily = inForm(druid(), "wolf", { spent: { Howl: 1 }, of: { actions: [{ name: "Howl", description: "It howls.", notes: "3/Day" }] } });
  expect(shortRestRows(shortRest(sheet(daily)), { dice: [], recovered: new Map() })).toEqual([]);
});

test("a long rest turns back, with the normal hit points and hit dice in its rows, and no checkbox before druid level 16", () => {
  const wolf = withPlay(inForm(druid(8), "wolf", { currentHp: 5 }), { currentHp: 20, hitDiceSpent: { d8: 2 } });
  const rest = longRest(sheet(wolf));
  expect(rest.form).toMatchObject({ mayStay: false, lasts: false });
  expect(longRestPicks(rest)).toBe(false);
  const { maxHitPoints } = sheetOf(wolf);
  expect(rows(wolf)).toEqual(["Wild Shape - Wolf: turn back", `Normal HP: 20 → ${maxHitPoints} / ${maxHitPoints}`, "Normal hit dice (d8): +2"]);
  const { play } = applied(wolf, restChange({ kind: "long", ...long(false) })).character;
  expect(play.form).toBeUndefined();
  expect(play).toMatchObject({ currentHp: null, hitDiceSpent: {} });
});

test("a druid 16 can stay in the form: the form and the normal hit points go to full", () => {
  const wolf = withPlay(inForm(druid(16), "wolf", { currentHp: 5, hitDiceSpent: 2, spent: {} }), { currentHp: 20 });
  expect(longRest(sheet(wolf)).form).toMatchObject({ creature: "Wolf", mayStay: true, lasts: false });
  expect(rows(wolf, true)[0]).toBe("Wild Shape - Wolf: 5 → 11 / 11");
  expect(rows(wolf, true).slice(1)).toEqual(rows(wolf).slice(1));
  const { play } = applied(wolf, restChange({ kind: "long", ...long(true) })).character;
  expect(play).toMatchObject({ currentHp: null, form: { currentHp: null, hitDiceSpent: 1 } });
});

test("staying at full hit points says No change, and the dialog keeps the space of its line", () => {
  const full = longRest(sheet(inForm(druid(16), "wolf")));
  expect(texts(longRestRows(full, long(true)))).toEqual(["Wild Shape - Wolf: No change"]);
  expect([longRestChangesNothing(full, long(true)), longRestChangesNothing(full, long(false)), longRestReserve(full)]).toEqual([true, false, true]);
  const spent = longRest(sheet(inForm(druid(16), "wolf", { hitDiceSpent: 1 })));
  expect(longRestChangesNothing(spent, long(true))).toBe(false);
});

test("a True Polymorph can stay from any level, and staying makes the form of an own cast a lasting one", () => {
  const source: PlayForm["source"] = "true-polymorph";
  const own = withPlay(inForm(druid(), "giant-ape", { source, ownCast: true }), { concentration: "true-polymorph" });
  expect(longRest(sheet(own)).form).toMatchObject({ mayStay: true, lasts: false });
  expect(longRest(sheet(inForm(druid(), "giant-ape", { source, lasting: true }))).form).toMatchObject({ mayStay: true, lasts: true });
  const { play } = applied(own, restChange({ kind: "long", ...long(true) })).character;
  expect(play).toMatchObject({ concentration: null, form: { lasting: true } });
  expect(play.form?.ownCast).toBeUndefined();
});
