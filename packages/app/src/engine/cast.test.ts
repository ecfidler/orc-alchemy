import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, expect, test } from "vitest";
import { asksFirst, type CastAction, type CastSpell, castChoices, castStatus, concentrationQuestion } from "./cast.ts";
import { loadEngine, type StrictEntity } from "./engine.ts";
import { type Built2014, type CastWay, engine2014, type PlayState } from "./engine-2014.ts";
import { type SpellUses, sheetOf } from "./sheet.ts";
import type { SpellRecord } from "./spell-records.ts";
import { loadSpellContent, type SpellContent } from "./spells.ts";
import { testCharacter } from "./test-play.ts";

let srd: SpellContent;
beforeAll(async () => {
  await loadEngine();
  srd = await loadSpellContent();
});
const record = (key: string): SpellRecord => srd.get(key)!;

/** The slots of a character, and the ones that are spent. */
interface Slots {
  regular?: readonly number[];
  pact?: Built2014["pactSlots"];
  spent?: PlayState["slotsSpent"];
}

/** The ways to cast a known spell of this level with these slots. */
function slotWays(level: number, { regular = [], pact = null, spent = { regular: {}, pact: 0 } }: Slots): CastWay[] {
  const character = testCharacter({ slotsSpent: spent }, { spellSlots: [...regular], pactSlots: pact });
  return engine2014()
    .slotPools(character.play, character, level)
    .map(({ kind, level: slot, left }) => ({ kind: "slot", pool: kind, level: slot, left }));
}

/** A known spell that a slot can cast. */
const known = (key: string, level: number, slots: Slots, more: Partial<CastSpell> = {}): CastSpell => ({
  key,
  level,
  castNote: null,
  ways: slotWays(level, slots),
  ...more,
});

/** Slots of a sorcerer 5: 4 1st, 3 2nd and 2 3rd. `spent` gives the spent slots of each level. */
const sorcerer = (spent: readonly [number, number, number] = [1, 1, 0]): Slots => ({
  regular: [4, 3, 2],
  spent: { regular: { 1: spent[0], 2: spent[1], 3: spent[2] }, pact: 0 },
});
/** A wizard 5 / warlock 3: other slots 1st to 3rd, and 2 pact slots of the 2nd level. */
const wizardWarlock = (pactSpent = 0): Slots => ({ ...sorcerer(), pact: { level: 2, count: 2 }, spent: { regular: { 1: 1, 2: 1 }, pact: pactSpent } });
/** A warlock 11: only pact slots, 3 of the 5th level. */
const warlock = (spent = 1): Slots => ({ pact: { level: 5, count: 3 }, spent: { regular: {}, pact: spent } });

test("Cast spends a slot of the spell level; the menu lists each higher level with its calculated amount and the slots left", () => {
  expect(castChoices(known("burning-hands", 1, sorcerer()), record("burning-hands"), null)).toEqual({
    kind: "slots",
    main: { group: 1, level: 1, left: 3 },
    menu: [
      { group: 2, level: 2, left: 2, label: "2nd level", amount: "+1d6", leftText: "2 left" },
      { group: 3, level: 3, left: 2, label: "3rd level", amount: "+2d6", leftText: "2 left" },
    ],
    none: false,
    hint: "1st-level slot · 3 left",
    menuText: null,
  });
});

test("a level with no slot left is disabled and says 'none left'; a level with no slots is not in the menu", () => {
  const control = castChoices(known("magic-missile", 1, sorcerer([1, 3, 0])), record("magic-missile"), null);
  expect(control.kind === "slots" && control.menu?.map((entry) => [entry.label, entry.amount, entry.leftText, entry.left])).toEqual([
    ["2nd level", "+1 dart", "none left", 0],
    ["3rd level", "+2 darts", "2 left", 2],
  ]);
  // A 2nd-level spell lists no 1st level.
  const hold = castChoices(known("hold-person", 2, sorcerer()), record("hold-person"), null);
  expect(hold.kind === "slots" && [hold.main?.level, hold.menu?.map((entry) => entry.label)]).toEqual([2, ["3rd level"]]);
});

test("with no slot of the spell level left, Cast is disabled and the menu works; with none of the spell level or higher, both are disabled", () => {
  const low = castChoices(known("burning-hands", 1, sorcerer([4, 1, 0])), record("burning-hands"), null);
  expect(low.kind === "slots" && [low.main?.left, low.none, low.hint]).toEqual([0, false, "No 1st-level slot left. Pick a higher level."]);
  const none = castChoices(known("burning-hands", 1, sorcerer([4, 3, 2])), record("burning-hands"), null);
  expect(none.kind === "slots" && [none.none, none.hint]).toEqual([true, "Each slot that can cast this spell is spent."]);
});

test("the app never spends a slot of a higher level without a choice: Cast spends only the spell level", () => {
  for (const spent of [
    [0, 0, 0],
    [4, 0, 0],
    [4, 3, 0],
  ] as const) {
    const control = castChoices(known("burning-hands", 1, sorcerer([...spent])), record("burning-hands"), null);
    expect(control.kind === "slots" && control.main?.level).toBe(1);
  }
});

test("with only one slot level that can cast the spell, the control is a plain Cast button with no menu", () => {
  expect(castChoices(known("fireball", 3, sorcerer()), record("fireball"), null)).toEqual({
    kind: "slots",
    main: { group: 3, level: 3, left: 2 },
    menu: null,
    none: false,
    hint: "3rd-level slot · 2 left",
    menuText: null,
  });
  const spent = castChoices(known("fireball", 3, sorcerer([0, 0, 2])), record("fireball"), null);
  expect(spent.kind === "slots" && [spent.none, spent.hint]).toEqual([true, "3rd-level slot · none left"]);
});

test("pact slots and other slots: Cast spends an other slot, and the menu has 'Pact (2nd)' when the pact level is the spell level or higher", () => {
  const missile = castChoices(known("magic-missile", 1, wizardWarlock()), record("magic-missile"), null);
  expect(missile.kind === "slots" && [missile.main?.group, missile.menu?.map((entry) => [entry.label, entry.amount, entry.leftText])]).toEqual([
    1,
    [
      ["2nd level", "+1 dart", "2 left"],
      ["3rd level", "+2 darts", "2 left"],
      ["Pact (2nd)", "+1 dart", "2 left"],
    ],
  ]);
  const hold = castChoices(known("hold-person", 2, wizardWarlock(1)), record("hold-person"), null);
  expect(hold.kind === "slots" && hold.menu?.map((entry) => [entry.label, entry.amount, entry.leftText])).toEqual([
    ["3rd level", "+1 humanoid", "2 left"],
    ["Pact (2nd)", "", "1 left"],
  ]);
  // A 3rd-level spell: the pact slots are of a lower level, so they are not in the menu.
  const fireball = castChoices(known("fireball", 3, wizardWarlock()), record("fireball"), null);
  expect(fireball.kind === "slots" && fireball.menu).toBeNull();
});

test("a warlock with no other slots: Cast spends a pact slot, with no menu, and the hint has the amount at the pact level", () => {
  expect(castChoices(known("hellish-rebuke", 1, warlock()), record("hellish-rebuke"), null)).toEqual({
    kind: "slots",
    main: { group: "pact", level: 5, left: 2 },
    menu: null,
    none: false,
    hint: "Pact slot (5th) · 2 left · +4d10 at 5th level",
    menuText: null,
  });
  const bare = castChoices(known("misty-step", 2, warlock(3)), record("misty-step"), null);
  expect(bare.kind === "slots" && [bare.none, bare.hint]).toEqual([true, "Pact slot (5th) · none left"]);
});

test("a spell with other words shows its text at the bottom of the menu, and its entries have no amount", () => {
  const control = castChoices(known("magic-weapon", 2, sorcerer()), record("magic-weapon"), null);
  expect(control.kind === "slots" && [control.menu?.map((entry) => entry.amount), control.menuText?.slice(0, 40)]).toEqual([
    [""],
    "When you cast this spell using a spell s",
  ]);
  // A spell with no "At Higher Levels" text: entries with no amount, and no text.
  const step = castChoices(known("misty-step", 2, sorcerer()), record("misty-step"), null);
  expect(step.kind === "slots" && [step.menu?.map((entry) => entry.amount), step.menuText]).toEqual([[""], null]);
});

test("the amount counts the levels above the base level of the text, not above the spell level", () => {
  // A made-up pack spell of the 1st level whose text counts from the 2nd level.
  const surge: SpellRecord = {
    key: "pack-surge",
    name: "Pack Surge",
    level: 1,
    school: "evocation",
    description:
      "A surge of force.\nAt Higher Levels. When you cast this spell using a spell slot of 3rd level or higher, the damage increases by 1d6 for each slot level above 2nd.",
  };
  const control = castChoices(known("pack-surge", 1, sorcerer()), surge, null);
  expect(control.kind === "slots" && control.menu?.map((entry) => [entry.label, entry.amount])).toEqual([
    ["2nd level", ""],
    ["3rd level", "+1d6"],
  ]);
  // With no ordinal after "above", the levels count from the spell level.
  const plain = castChoices(
    known("pack-surge", 1, sorcerer()),
    { ...surge, description: "A surge of force.\nAt Higher Levels. The damage increases by 1d6 for each slot level above." },
    null,
  );
  expect(plain.kind === "slots" && plain.menu?.map((entry) => entry.amount)).toEqual(["+1d6", "+2d6"]);
});

/** A spell that spends nothing, with this reason. */
const free = (key: string, level: number, reason: Extract<CastWay, { kind: "free" }>["reason"]) =>
  known(key, level, {}, { ways: [{ kind: "free", reason }], castNote: reason === "at-will" ? "at will" : null });

test("a cantrip, an at-will spell, a ritual cast and a spell that the character cannot cast have no Cast button", () => {
  expect(castChoices(free("fire-bolt", 0, "cantrip"), record("fire-bolt"), null)).toEqual({ kind: "none" });
  expect(castChoices(free("mage-armor", 1, "at-will"), record("mage-armor"), null)).toEqual({ kind: "none" });
  expect(castChoices(free("alarm", 1, "ritual"), record("alarm"), null)).toEqual({ kind: "none" });
  // An unprepared spell, or a spell with no slot of its level or higher, has no way.
  expect(castChoices(known("shield", 1, {}), record("shield"), null)).toEqual({ kind: "none" });
  expect(castChoices(known("cone-of-cold", 5, sorcerer()), record("cone-of-cold"), null)).toEqual({ kind: "none" });
});

test("a cantrip or an at-will spell that needs concentration has the Concentrate button", () => {
  const guidance = free("guidance", 0, "cantrip");
  expect(castChoices(guidance, record("guidance"), null)).toEqual({
    kind: "concentrate",
    active: false,
    hint: "Marks you as concentrating. It spends no spell slot.",
  });
  expect(castChoices(guidance, record("guidance"), "guidance")).toEqual({
    kind: "concentrate",
    active: true,
    hint: "You are concentrating on this spell.",
  });
  expect(castChoices(free("levitate", 2, "at-will"), record("levitate"), null).kind).toBe("concentrate");
});

const bless: CastAction = { kind: "slot", key: "bless", name: "Bless", level: 1, group: 1, concentration: true };

test("a second concentration spell asks first; the same spell, a spell without concentration and no mark do not", () => {
  expect(asksFirst(bless, "hold-person")).toBe(true);
  expect(asksFirst(bless, "bless")).toBe(false);
  expect(asksFirst(bless, null)).toBe(false);
  expect(asksFirst({ ...bless, concentration: false }, "hold-person")).toBe(false);
  expect(asksFirst({ kind: "concentrate", key: "guidance", name: "Guidance" }, "bless")).toBe(true);
  expect(concentrationQuestion({ ...bless, key: "invisibility", name: "Invisibility", level: 2, group: 2 }, "Hold Person")).toEqual({
    title: "Cast Invisibility?",
    text: "You concentrate on Hold Person. Invisibility also needs concentration, so Hold Person ends.",
    action: "Cast and end Hold Person",
  });
  expect(concentrationQuestion({ kind: "concentrate", key: "guidance", name: "Guidance" }, "Bless").action).toBe("Concentrate and end Bless");
});

test("the status says what the cast did, with the level only for a higher level", () => {
  const missile: CastAction = { kind: "slot", key: "magic-missile", name: "Magic Missile", level: 1, group: 2, concentration: false };
  expect(castStatus(missile, { level: 2, left: 1 })).toBe("Cast Magic Missile at 2nd level. 2nd-level slots −1 (1 left).");
  expect(castStatus({ ...missile, group: 1 }, { level: 1, left: 3 })).toBe("Cast Magic Missile. 1st-level slots −1 (3 left).");
  expect(castStatus({ ...missile, group: "pact" }, { level: 5, left: 0 })).toBe("Cast Magic Missile at 5th level. Pact slots −1 (0 left).");
  expect(castStatus({ kind: "concentrate", key: "guidance", name: "Guidance" })).toBe("Concentrating on Guidance.");
});

// A spell with its own uses (ORC-321).

const ARCANUM_KEY = "class/warlock/mystic-arcanum-spell-level-6/circle-of-death";
const FATES_KEY = "class/warlock/invocation/thief-of-five-fates";
const perLongRest = { recharge: "Long rest", units: "orcpub.dnd.e5.units/long-rest" };

/** A spell with uses of its own, with a pact slot or not. */
const own = (key: string, uses: Pick<SpellUses, "id" | "name"> & { amount?: number; left: number }, pact: { level: number; left: number } | null = null) => {
  const { id, name, left, amount = 1 } = uses;
  const way: CastWay = { kind: "uses", id, level: pact?.level ?? 6, left, pactSlotsLeft: pact?.left ?? null };
  return known(key, pact ? 1 : 6, {}, { castNote: "once per long rest", uses: { ...perLongRest, id, name, amount, spent: amount - left }, ways: [way] });
};
const arcanum = (left: number, amount = 1) => own("circle-of-death", { id: ARCANUM_KEY, name: "Mystic Arcanum", left, amount });
const fates = (left: number, slotsLeft: number) => own("bane", { id: FATES_KEY, name: "Thief of Five Fates", left }, { level: 5, left: slotsLeft });

const KEY = "~:orcpub.entity.strict/key";
type Node = Record<string, unknown>;
/** The options of the first selection with the key `key` in the strict entity, found at any depth, or null. */
function selectionOptions(node: unknown, key: string): Node[] | null {
  if (!node || typeof node !== "object") return null;
  const n = node as Node;
  if (n[KEY] === key && Array.isArray(n["~:orcpub.entity.strict/options"])) return n["~:orcpub.entity.strict/options"] as Node[];
  for (const value of Object.values(n)) {
    const found = selectionOptions(value, key);
    if (found) return found;
  }
  return null;
}

/** Warlock 20 (e2e/warlock-20.strict.json): a tiefling with pact slots of the 5th level. */
const warlock20 = (): StrictEntity => JSON.parse(readFileSync(join(import.meta.dirname, "../../e2e/warlock-20.strict.json"), "utf8"));

/** The spells with their levels that a pact slot and a use cast, or a use alone. */
const useSpells = (entity: StrictEntity, pact: boolean) =>
  sheetOf(entity).spellcasting!.byLevel.flatMap(({ level, spells }) =>
    spells.flatMap((spell) => {
      const choices = castChoices({ ...spell, level }, record(spell.key), null);
      return choices.kind === "uses" && choices.pact === pact ? [{ spell, choices }] : [];
    }),
  );

/** The spell of each invocation that a cast spends with a pact slot, by the key of the invocation. */
const INVOCATION_SPELLS = {
  "bewitching-whispers": "compulsion",
  "dreadful-word": "confusion",
  "mire-the-mind": "slow",
  "minions-of-chaos": "conjure-elemental",
  "sculptor-of-flesh": "polymorph",
  "sign-of-ill-omen": "bestow-curse",
  "thief-of-five-fates": "bane",
};

test.each(Object.entries(INVOCATION_SPELLS))("with only the invocation %s, only its spell spends a use and a pact slot", (invocation, key) => {
  const entity = warlock20();
  const options = selectionOptions(entity, "~:eldritch-invocations")!;
  options.splice(0, options.length, { [KEY]: `~:${invocation}` });
  const [found, ...others] = useSpells(entity, true);
  expect([found?.spell.key, others]).toEqual([key, []]);
  expect(found?.spell.uses).toMatchObject({ amount: 1, spent: 0, recharge: "Long rest" });
  expect(found?.choices).toMatchObject({ feature: found?.spell.uses?.id, disabled: false });
});

// The SRD: "Once you cast the spell, you can't cast it again until you finish a long rest", with no slot (ORC-494). A
// Mystic Arcanum is one spell of each level, and each one has its own use (ORC-542).
test("the tiefling race spells and each Mystic Arcanum spell cast with their own use, and no slot", () => {
  const own = useSpells(warlock20(), false);
  expect(own.map(({ spell, choices }) => [spell.key, choices.kind === "uses" && choices.hint])).toEqual([
    ["hellish-rebuke", "Spends Tiefling (1 of 1 left)."],
    ["darkness", "Spends Tiefling (1 of 1 left)."],
    ["mass-suggestion", "Spends Mystic Arcanum (1 of 1 left)."],
    ["etherealness", "Spends Mystic Arcanum (1 of 1 left)."],
    ["glibness", "Spends Mystic Arcanum (1 of 1 left)."],
    ["imprisonment", "Spends Mystic Arcanum (1 of 1 left)."],
  ]);
  expect(new Set(own.map(({ spell }) => spell.uses?.id)).size).toBe(own.length);
});

test("a spell with its own use spends it, a pack spell too; with no use left Cast is disabled", () => {
  expect(castChoices(arcanum(1), record("circle-of-death"), null)).toEqual({
    kind: "uses",
    feature: ARCANUM_KEY,
    label: "Mystic Arcanum",
    pact: false,
    disabled: false,
    hint: "Spends Mystic Arcanum (1 of 1 left).",
  });
  // A pack spell with no record.
  expect(castChoices(arcanum(3, 4), undefined, null)).toMatchObject({ kind: "uses", disabled: false, hint: "Spends Mystic Arcanum (3 of 4 left)." });
  expect(castChoices(arcanum(0), record("circle-of-death"), null)).toMatchObject({
    kind: "uses",
    disabled: true,
    hint: "Mystic Arcanum has no use left.",
  });
});

test("an invocation spell spends a use of its invocation and a pact slot; Cast is disabled when the use or the slot is not there", () => {
  expect(castChoices(fates(1, 2), record("bane"), null)).toEqual({
    kind: "uses",
    feature: FATES_KEY,
    label: "Thief of Five Fates",
    pact: true,
    disabled: false,
    hint: "Spends Thief of Five Fates (1 left) and a pact slot (5th, 2 left).",
  });
  expect(castChoices(fates(0, 2), record("bane"), null)).toMatchObject({ disabled: true, hint: "Thief of Five Fates has no use left." });
  expect(castChoices(fates(1, 0), record("bane"), null)).toMatchObject({ disabled: true, hint: "No pact slot left." });
});

test("a cast note of uses with no count on the sheet has no Cast button, only the line", () => {
  const line = (name: string) => ({ kind: "unlinked", text: `This spell has its own uses (${name}). Spend the use on the sheet.` });
  const choices = (castNote: string) => castChoices(known("misty-step", 2, warlock(), { castNote }), record("misty-step"), null);
  expect(choices("uses Fey Step")).toEqual(line("Fey Step"));
  expect(choices("once per long rest")).toEqual(line("once per long rest"));
});

test("a cast note that is not 'at will', a ritual cast, 'uses …' or 'once per …' gives no control, as before ORC-321", () => {
  for (const castNote of ["Tiefling", "3/day", "self only", "once"]) {
    expect([castNote, castChoices(known("misty-step", 2, warlock(), { castNote }), record("misty-step"), null)]).toEqual([castNote, { kind: "none" }]);
  }
});

test("the status of a cast with a use names the feature, and the pact slot of an invocation spell", () => {
  const use: CastAction = {
    kind: "uses",
    key: "bane",
    name: "Bane",
    level: 1,
    feature: FATES_KEY,
    label: "Thief of Five Fates",
    pact: true,
    concentration: true,
  };
  expect(castStatus(use, { level: 5, left: 3 }, 0)).toBe("Cast Bane at 5th level. Thief of Five Fates −1 (0 left), Pact slots −1 (3 left).");
  const arcane: CastAction = { ...use, key: "circle-of-death", name: "Circle of Death", level: 6, feature: ARCANUM_KEY, label: "Mystic Arcanum", pact: false };
  expect(castStatus(arcane, undefined, 3)).toBe("Cast Circle of Death. Mystic Arcanum −1 (3 left).");
});
