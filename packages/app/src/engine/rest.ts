// The rests (ORC-318, ORC-319, docs/design/sheet-interactivity.md "Rests"): what the dialogs of a Short rest, a Long rest
// and Dawn show, and the change that Finish makes. The engine has the rules: a dialog asks it for the play state after the
// rest with the picks of the user, and the list "This rest will change" shows the difference from the play state before.
import { resourceEntries } from "../resources/sheet-resources.ts";
import type { Character2014 } from "./character-2014.ts";
import { engine2014, type PlayForm, type PlayState, type RestKind } from "./engine-2014.ts";
import { dieName, type HitDie, hitDiceOf } from "./hit-dice.ts";
import type { PlayAction } from "./play-change.ts";
import { sameJson } from "./same-json.ts";
import type { Sheet } from "./sheet.ts";
import { allFeatures } from "./sheet-features.ts";
import type { SheetForm } from "./sheet-form.ts";
import { ordinal } from "./sheet-text.ts";

/** The name of each entry of the Rest menu, and the title of its dialog. */
export const REST_NAMES: Record<RestKind, string> = { short: "Short rest", long: "Long rest", dawn: "Dawn recharge" };

/** The parts of a sheet that a rest reads: the character, and the rows that give the uses their names and their order. */
type RestSheet = Pick<Sheet, "character" | "features" | "classes" | "resources" | "items" | "spellcasting" | "form">;

/** The character of a 2014 sheet. The 2024 sheet has no rests. */
function characterIn({ character }: Pick<Sheet, "character">): Character2014 {
  if (!character) throw new Error("A rest needs a sheet with its character");
  return character;
}

/** The entries of the Rest menu for a sheet, in their order: Dawn only with a use that comes back at dawn, spent or not. */
export const restKinds = (sheet: RestSheet): RestKind[] => (dawnRest(sheet).uses.length > 0 ? ["short", "long", "dawn"] : ["short", "long"]);

/** A hit die that the user spends in the Short rest dialog: its size and the number on the die. */
export interface SpentDie {
  die: number;
  roll: number;
}

/** The uses that come back at dawn, as the id of a RestUse to the number that comes back. */
type DawnBack = ReadonlyMap<string, number>;

/**
 * The picks of a rest dialog, which Finish writes as one sheet change.
 *
 * - Short rest: the hit dice that the user spent, in their order, and the
 *   slots that each slot recovery gives back.
 * - Long rest: the checkboxes "Ate and drank", "Dawn came during the
 *   rest" and "Stay in the form of the Wolf", and the numbers of the Dawn
 *   list. A checkbox that does not show changes nothing.
 * - Dawn: the numbers of the Dawn list.
 */
export type RestAction =
  | { kind: "short"; dice: readonly SpentDie[]; recovered: RecoveredSlots }
  | { kind: "long"; ate: boolean; dawn: boolean; stay?: boolean; back: DawnBack }
  | { kind: "dawn"; back: DawnBack };

/** The slots that a slot recovery gives back, as slot level to the number of slots. */
export type SlotPicks = ReadonlyMap<number, number>;
/** The slots that each slot recovery gives back, by the id of its feature. */
export type RecoveredSlots = ReadonlyMap<string, SlotPicks>;

/** A slot recovery in a Short rest, as Arcane Recovery: the id and the name of its feature, its limit, and each slot level that it can give back. */
export type SlotRecovery = ReturnType<ReturnType<typeof engine2014>["slotRecoveries"]>[number] & { name: string };

/** A use that a rest gives back: of a resource, a feature, a spell or an item. */
export interface RestUse {
  /** The id of the count. No other use of the rest has it. */
  id: string;
  /** The name that the sheet shows. */
  name: string;
  /** The spent uses, from 0 to the amount. */
  spent: number;
  /** What the rest gives back, from 0 to `spent`: for a roll its highest result. The field of the Dawn list starts at it. */
  back: number;
  /** The highest number that the field of the Dawn list takes: `back`, and the spent count for a roll. At 0 the row has no field. */
  most: number;
  /** The roll of an item, as its data has it: "1d6 + 4". The Dawn list shows it. */
  roll?: string;
}

/** The counts that show on the sheet, by id with their names, in the order of the lists of a rest: resources, features, spells, items. */
function shownCounts(sheet: RestSheet): Map<string, string> {
  const spells = sheet.spellcasting?.byLevel.flatMap((level) => level.spells) ?? [];
  const rows = [
    ...resourceEntries(sheet).map(({ count, resource }) => [count.id, resource.name] as const),
    ...allFeatures(sheet.features).map(({ id, name }) => [id, name] as const),
    ...spells.flatMap(({ name, uses }) => (uses ? [[uses.id, `${uses.name}: ${name}`] as const] : [])),
    ...(sheet.items ?? []).flatMap(({ name, count, options = [] }) => [
      ...(count ? [[count.id, name] as const] : []),
      ...options.flatMap((option) => (option.count ? [[option.count.id, `${name}: ${option.name}`] as const] : [])),
    ]),
  ];
  // The use of an invocation has the name of its feature, and not the one of its spell: the first row wins.
  const shown = new Map<string, string>();
  for (const [id, name] of rows) if (!shown.has(id)) shown.set(id, name);
  return shown;
}

/** The uses that a rest gives back, in the order of the sheet. Without `all`, only the ones with a spent use. */
function restUses(sheet: RestSheet, rest: RestKind, all = false): RestUse[] {
  const character = characterIn(sheet);
  const shown = shownCounts(sheet);
  const order = [...shown.keys()];
  const rank = (id: string) => (shown.has(id) ? order.indexOf(id) : order.length);
  return engine2014()
    .restUses(character.play, character, rest)
    .filter(({ spent }) => all || spent > 0)
    .map(({ count: { id, name }, spent, back, most, roll }) => ({ id, name: shown.get(id) ?? name, spent, back, most, ...(roll !== undefined && { roll }) }))
    .sort((a, b) => rank(a.id) - rank(b.id));
}

/** What a rest starts from: the character when its dialog opens, and the uses that come back. */
interface Rest {
  character: Character2014;
  uses: RestUse[];
}

/** What a Short rest can change, read from the sheet when the dialog opens. */
export interface ShortRest extends Rest {
  /** The slot recoveries with a use left: Arcane Recovery of the wizard, Natural Recovery of the druid. */
  recoveries: SlotRecovery[];
}

/** The picks of the Short rest dialog. */
type ShortRestPicks = Pick<Extract<RestAction, { kind: "short" }>, "dice" | "recovered">;

/** What a Short rest can change for a sheet. */
export function shortRest(sheet: RestSheet): ShortRest {
  const character = characterIn(sheet);
  const nameOf = (id: string) => character.built.features.find((feature) => feature.id === id)?.name ?? "";
  const recoveries = engine2014()
    .slotRecoveries(character.play, character)
    .map((recovery) => ({ ...recovery, name: nameOf(recovery.featureId) }));
  return { character, uses: restUses(sheet, "short"), recoveries };
}

/** The play state after a Short rest with the picks. A pick that the rules do not allow is left out. */
function afterShortRest(play: PlayState, character: Character2014, { dice, recovered }: ShortRestPicks): PlayState {
  return engine2014().shortRest(play, character, {
    hitDice: dice.map(({ die, roll }) => ({ die: dieName(die), roll })),
    slotRecovery: Object.fromEntries([...recovered].map(([id, picks]) => [id, Object.fromEntries(picks)])),
  });
}

const NO_PICKS: ShortRestPicks = { dice: [], recovered: new Map() };
/** The play state after the spent dice, with no other pick. */
const afterDice = ({ character }: ShortRest, dice: readonly SpentDie[]) => afterShortRest(character.play, character, { ...NO_PICKS, dice });
/** The hit points that the sheet shows, those of the form in one. */
const hitPointsOf = (play: PlayState, character: Character2014) => engine2014().playValues(play, character);
/** "20 → 24 / 30", or null when the current number stays. */
function hitPointsChange(before: PlayState, after: PlayState, character: Character2014): string | null {
  const [from, to] = [hitPointsOf(before, character), hitPointsOf(after, character)];
  return from.currentHitPoints === to.currentHitPoints ? null : `${arrow(from.currentHitPoints, to.currentHitPoints)} / ${to.maxHitPoints}`;
}

/** The hit points that a die heals in the rest. */
export const healingOf = ({ character }: ShortRest, { roll }: SpentDie): number => engine2014().hitDieHealing(roll, character, character.play.form);

/** The dice of each size that are left after the spent dice of the dialog. */
export const diceLeft = (rest: ShortRest, dice: readonly SpentDie[]): HitDie[] => hitDiceOf(afterDice(rest, dice), rest.character);

/** True when the user can spend one more die of a size: one is left, and the hit points after the spent dice are below the maximum. */
export function canSpendDie(rest: ShortRest, dice: readonly SpentDie[], die: number): boolean {
  const after = afterDice(rest, dice);
  const { currentHitPoints, maxHitPoints } = hitPointsOf(after, rest.character);
  return currentHitPoints < maxHitPoints && hitDiceOf(after, rest.character).some((d) => d.die === die && d.left > 0);
}

/** True when the dice can heal: the user can spend a die. The rows of hit points and hit dice show only then. */
const canHeal = (rest: ShortRest) => hitDiceOf(rest.character.play, rest.character).some(({ die }) => canSpendDie(rest, [], die));

/** The sum of the slot levels of the picks of a slot recovery. */
export const slotLevelSum = (picks: SlotPicks) => [...picks].reduce((sum, [level, n]) => sum + level * n, 0);

/** The recovery without the slots that the other recoveries of the rest give back. */
export function withoutOtherPicks(recovery: SlotRecovery, recovered: RecoveredSlots): SlotRecovery {
  const others = [...recovered].filter(([id]) => id !== recovery.featureId).map(([, picks]) => picks);
  const slots = recovery.slots.map(({ level, spent }) => ({ level, spent: others.reduce((left, picks) => left - (picks.get(level) ?? 0), spent) }));
  return { ...recovery, slots };
}

/** True when a slot recovery can give back one more slot of a level, with its other picks. */
export function canPickSlot(recovery: SlotRecovery, picks: SlotPicks, level: number): boolean {
  const more = new Map(picks).set(level, (picks.get(level) ?? 0) + 1);
  const allowed = engine2014().allowedSlotPicks(recovery, Object.fromEntries(more));
  return [...more].every(([l, n]) => (allowed[l] ?? 0) === n);
}

/** A count that changes, with its sign: "+2", "−1" with the minus sign U+2212. */
export const signed = (n: number) => (n < 0 ? `−${-n}` : `+${n}`);

/** A value that changes, with an arrow: "20 → 24". */
const arrow = (from: number, to: number) => `${from} → ${to}`;

/** A row of the list "This rest will change": a key that no other row of the list has, its name, and its change, or null for "No change". */
export interface RestRow {
  key: string;
  label: string;
  change: string | null;
  /** The change of the row with the other state of its checkbox. The row keeps the space of it, so its name wraps the same. */
  other?: string | null;
}

/** True when no row of the list changes a value. */
export const nothingChanges = (rows: readonly RestRow[]) => rows.every((row) => row.change === null);

/** The row of a use that comes back: its key holds the id, so two features with the same name have two keys. An item can give back 0: no change. */
const useRow = (use: RestUse): RestRow => ({ key: `use ${use.id}`, label: use.name, change: use.back > 0 ? signed(use.back) : null });

/** The name of the slots of a level in the list: "1st-level slots". */
export const slotsName = (level: number) => `${ordinal(level)}-level slots`;

const signedOrNone = (n: number) => (n === 0 ? null : signed(n));
const hitDiceRow = (die: number, change: number, name = "Hit dice"): RestRow => ({
  key: `hit dice ${die}`,
  label: `${name} (${dieName(die)})`,
  change: signedOrNone(change),
});
const slotsRow = (level: number, change: number): RestRow => ({ key: `slots ${level}`, label: slotsName(level), change: signedOrNone(change) });
const pactRows = ({ slotsSpent: { pact } }: PlayState): RestRow[] => (pact > 0 ? [{ key: "pact slots", label: "Pact Magic slots", change: signed(pact) }] : []);

/** A row for each limited action of the form with spent circles that the rest gives back. */
const formLimitRows = ({ form }: PlayState, after: PlayState): RestRow[] =>
  Object.entries(form?.spent ?? {}).flatMap(([name, spent]) => {
    const back = spent - (after.form?.spent[name] ?? 0);
    return back > 0 ? [{ key: `form ${name}`, label: name, change: signed(back) }] : [];
  });

/** The change of the dice left of a size, and of the slots left of a level. */
function diceBack(before: PlayState, after: PlayState, character: Character2014, die: number): number {
  const [from, to] = [before, after].map((play) => hitDiceOf(play, character).find((dice) => dice.die === die)?.left ?? 0) as [number, number];
  return to - from;
}
const slotsBack = (before: PlayState, after: PlayState, level: number) => (before.slotsSpent.regular[level] ?? 0) - (after.slotsSpent.regular[level] ?? 0);

/**
 * The rows of the list "This rest will change" of a Short rest. The set of
 * rows comes from the rest alone, so it does not change while the user
 * spends dice and picks slots: hit points and one row for each die size
 * with a die left, when the dice can heal; the Pact Magic slots when one is
 * spent; each limited action of the form and each spent use that comes back; and with a slot recovery, one row
 * for each slot level that can come back and one for the use of each recovery.
 */
export function shortRestRows(rest: ShortRest, picks: ShortRestPicks): RestRow[] {
  const { character, recoveries } = rest;
  const { play } = character;
  const after = afterShortRest(play, character, picks);
  const isSpent = ({ featureId }: SlotRecovery) => (after.spent[featureId] ?? 0) > (play.spent[featureId] ?? 0);
  const levels = [...new Set(recoveries.flatMap(({ slots }) => slots.map(({ level }) => level)))].sort((a, b) => a - b);
  return [
    ...(canHeal(rest)
      ? [
          { key: "hit points", label: "Hit points", change: hitPointsChange(play, after, character) },
          ...hitDiceOf(play, character).flatMap(({ die, left }) => (left > 0 ? [hitDiceRow(die, diceBack(play, after, character, die))] : [])),
        ]
      : []),
    ...pactRows(play),
    ...formLimitRows(play, after),
    ...rest.uses.map(useRow),
    ...levels.map((level) => slotsRow(level, slotsBack(play, after, level))),
    ...recoveries.map((recovery) => ({ key: `recovery ${recovery.featureId}`, label: recovery.name, change: isSpent(recovery) ? signed(-1) : null })),
  ];
}

/**
 * True when the picks of a Short rest dialog can change whether the rest
 * changes nothing: with no picks it changes nothing, and the dice can heal or
 * a slot recovery has a slot to give back. The dialog then keeps the space of
 * the line "Nothing will change." while the user picks.
 */
export const shortRestPicks = (rest: ShortRest) =>
  nothingChanges(shortRestRows(rest, NO_PICKS)) && (canHeal(rest) || rest.recoveries.some(({ slots }) => slots.length > 0));

// Long rest and Dawn.

/** The form of a character at a Long rest. */
interface RestForm {
  /** The name of the creature, for the checkbox "Stay in the form of the Wolf". */
  creature: string;
  /** The name of its row: "Wild Shape - Wolf". */
  name: string;
  /** True for a form that can last through the rest: the checkbox shows. */
  mayStay: boolean;
  /** True for a form that lasts: the checkbox is on at the start. */
  lasts: boolean;
}

/** What a Long rest can change, read from the sheet when the dialog opens. */
export interface LongRest extends Rest {
  form: RestForm | null;
  /** The exhaustion level: "Ate and drank" shows when it is above 0. */
  exhaustion: number;
  /** Each use that comes back at dawn, spent or not: "Dawn came during the rest" shows when there is one. */
  dawn: RestUse[];
}

/** The picks of the Long rest dialog. */
type LongRestPicks = Omit<Extract<RestAction, { kind: "long" }>, "kind">;

/** What a Long rest can change for a sheet. */
export function longRest(sheet: RestSheet): LongRest {
  const character = characterIn(sheet);
  const { form, exhaustion } = character.play;
  return {
    character,
    uses: restUses(sheet, "long"),
    exhaustion,
    dawn: dawnRest(sheet).uses,
    form: form && sheet.form ? restForm(form, sheet.form, character) : null,
  };
}

const restForm = (form: PlayForm, { creature, name }: SheetForm, character: Character2014): RestForm => ({
  creature,
  name,
  mayStay: engine2014().formMayStay(form, character),
  lasts: form.lasting === true,
});

/** What Dawn can change for a sheet: each use that comes back at dawn, spent or not. */
export const dawnRest = (sheet: RestSheet): Rest => ({ character: characterIn(sheet), uses: restUses(sheet, "dawn", true) });

/** The play state after a Long rest with the picks. */
const afterLongRest = (play: PlayState, character: Character2014, { ate, dawn, stay, back }: LongRestPicks) =>
  engine2014().longRest(play, character, { ateAndDrank: ate, dawn, dawnBack: Object.fromEntries(back), stayInForm: stay });
const afterDawn = (play: PlayState, character: Character2014, back: DawnBack) => engine2014().dawn(play, character, Object.fromEntries(back));

/** The fields of the Dawn list at the open: each starts at what comes back (RestUse.back), so all uses of a plain use come back. */
export const dawnStart = (uses: readonly RestUse[]): Map<string, number> => new Map(uses.map((u) => [u.id, u.back]));

/** The numbers of the Dawn list, as the id of a use to its field: null for an empty field. */
export type DawnFields = ReadonlyMap<string, number | null>;

/** The fields of the Dawn list as the picks of a rest: an empty field gives back 0. */
export const dawnBack = (fields: DawnFields): Map<string, number> => new Map([...fields].map(([key, n]) => [key, n ?? 0]));

/** True when Dawn with these numbers changes nothing: no use comes back. */
export function dawnChangesNothing({ character, uses }: Pick<Rest, "character" | "uses">, back: DawnBack): boolean {
  const after = afterDawn(character.play, character, back);
  return uses.every(({ id }) => (after.spent[id] ?? 0) === (character.play.spent[id] ?? 0));
}

/**
 * True when the numbers of the Dawn dialog can change whether it changes
 * nothing: a row has a field. The dialog then keeps the space of the line
 * "Nothing will change." while the user picks.
 */
export const dawnReserve = (uses: readonly RestUse[]) => uses.some((u) => u.most > 0);

/** The play state after a Long rest in the form. */
const formAfter = ({ character }: LongRest, ate: boolean) => afterLongRest(character.play, character, { ate, dawn: false, stay: true, back: new Map() });

/** The row of the form: "turn back", or the hit points of the form that the character stays in. */
function formRow(rest: LongRest, { name, mayStay }: RestForm, { ate, stay }: Pick<LongRestPicks, "ate" | "stay">): RestRow {
  const [ends, stays] = ["turn back", hitPointsChange(rest.character.play, formAfter(rest, ate), rest.character)];
  return { key: "form", label: name, change: stay ? stays : ends, ...(mayStay && { other: stay ? ends : stays }) };
}

/**
 * The rows of the list "This rest will change" of a Long rest, in the order
 * of the spec. The set of rows comes from the rest alone. The row "Hit
 * points" shows when one of the two states of "Ate and drank" heals, and
 * says "No change" in the other. With an exhaustion level above 0, the row
 * "Exhaustion" shows; it says "No change" when the checkbox is off. The Dawn
 * list has its own fields, so it has no rows here. In a form, the first row is that of the form, and the rows of the hit
 * points and of the hit dice have the normal numbers.
 */
export function longRestRows(rest: LongRest, { ate, stay = false }: Pick<LongRestPicks, "ate" | "stay">): RestRow[] {
  const { character, form } = rest;
  const { withoutForm } = engine2014();
  const play = withoutForm(character.play);
  const restWith = (withFood: boolean) => afterLongRest(play, character, { ate: withFood, dawn: false, back: new Map() });
  const after = restWith(ate);
  const heals = hitPointsChange(play, restWith(true), character) !== null;
  const { successes, failures } = play.deathSaves;
  return [
    ...(form ? [formRow(rest, form, { ate, stay })] : []),
    ...(heals ? [{ key: "hit points", label: form ? "Normal HP" : "Hit points", change: hitPointsChange(play, after, character) }] : []),
    ...(play.tempHp > 0 ? [{ key: "temp hit points", label: "Temporary hit points", change: arrow(play.tempHp, after.tempHp) }] : []),
    ...character.built.spellSlots.map((_, i) => slotsRow(i + 1, slotsBack(play, after, i + 1))).filter(({ change }) => change !== null),
    ...pactRows(play),
    ...rest.uses.map(useRow),
    ...hitDiceOf(play, character)
      .map(({ die }) => hitDiceRow(die, diceBack(play, after, character, die), form ? "Normal hit dice" : undefined))
      .filter(({ change }) => change !== null),
    ...(successes > 0 || failures > 0 ? [{ key: "death saves", label: "Death saves", change: "cleared" }] : []),
    ...(play.concentration !== null ? [{ key: "concentration", label: "Concentration", change: "cleared" }] : []),
    ...(play.exhaustion > 0
      ? [{ key: "exhaustion", label: "Exhaustion", change: after.exhaustion === play.exhaustion ? null : arrow(play.exhaustion, after.exhaustion) }]
      : []),
  ];
}

/** True when the rest gives back Hit Dice or limited actions of the form that the character stays in. They have no row. */
function restoresForm(rest: LongRest, { ate, stay }: LongRestPicks): boolean {
  const { form } = rest.character.play;
  const after = stay ? formAfter(rest, ate).form : undefined;
  return form !== undefined && after !== undefined && (form.hitDiceSpent !== after.hitDiceSpent || !sameJson(form.spent, after.spent));
}

/** True when a Long rest with these picks changes nothing: no row changes, nothing of the form comes back, and no Dawn use does. */
export const longRestChangesNothing = (rest: LongRest, picks: LongRestPicks) =>
  nothingChanges(longRestRows(rest, picks)) &&
  !restoresForm(rest, picks) &&
  (!picks.dawn || dawnChangesNothing({ character: rest.character, uses: rest.dawn }, picks.back));

/** True when the Long rest dialog has a checkbox: "Ate and drank", "Dawn came during the rest" or "Stay in the form of the Wolf". */
export const longRestPicks = (rest: LongRest) => rest.exhaustion > 0 || rest.dawn.length > 0 || rest.form?.mayStay === true;

/**
 * True when the picks of a Long rest dialog can change whether the rest
 * changes nothing: with both checkboxes off it changes nothing, and with
 * them on, and the highest numbers in the Dawn list, it changes something. The end of a form is a change, so the first case
 * stays in the form.
 * The dialog then keeps the space of the line "Nothing will change." while
 * the user picks.
 */
export const longRestReserve = (rest: LongRest) =>
  longRestChangesNothing(rest, { ate: false, dawn: false, stay: rest.form?.mayStay, back: new Map() }) &&
  !longRestChangesNothing(rest, { ate: true, dawn: true, back: new Map(rest.dawn.map((use) => [use.id, use.most])) });

/** The play state after a rest with the picks of its dialog. */
function afterRest(play: PlayState, character: Character2014, action: RestAction): PlayState {
  if (action.kind === "short") return afterShortRest(play, character, action);
  return action.kind === "long" ? afterLongRest(play, character, action) : afterDawn(play, character, action.back);
}

/** A rest that the user finished, with all its changes together. */
export const restChange =
  (action: RestAction): PlayAction =>
  (play, character) => ({
    play: afterRest(play, character, action),
    status: `${REST_NAMES[action.kind]} finished.`,
    clearsSlots: action.kind === "long",
    setsHitPoints: action.kind === "long" && character.hasLimits,
  });
