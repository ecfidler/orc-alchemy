// The Conditions and statuses box (ORC-322, ORC-323, docs/design/sheet-interactivity.md "Conditions and statuses",
// "Exhaustion" and "Marks on the sheet"): the names, the tokens and the menu of the box, the marks of the sheet with their
// causes, the texts, and the actions of the box. The engine has the rules, and its content has the rule texts.

import { srdCatalogs } from "./catalogs.ts";
import type { Character2014 } from "./character-2014.ts";
import { type ActiveCondition, type ConditionKey, engine2014, type PlayCause, type PlayState } from "./engine-2014.ts";
import { withFormEnd } from "./form-end.ts";
import { EXHAUSTION_LIMIT } from "./play.ts";
import type { PlayAction } from "./play-change.ts";
import type { Ability, Sheet } from "./sheet.ts";
import { spellNameOf } from "./sheet-records.ts";
import { capitalized } from "./sheet-text.ts";

/** The name of a condition on the sheet: "Poisoned". */
export const conditionName = (condition: ConditionKey) => capitalized(condition);

/** The rule points of a condition, one sentence each: what it does in play. */
export const conditionRules = (condition: ConditionKey): readonly string[] => srdCatalogs().conditions.find(({ key }) => key === condition)?.rules ?? [];

/** The rules of the death saves, one sentence each. */
export const deathSaveRules = (): readonly string[] => srdCatalogs().deathSaveRules;

/** True for a character that is dead of exhaustion, whatever its death saves are. */
export const isDeadOfExhaustion = ({ exhaustion }: Pick<Sheet, "exhaustion">): boolean => exhaustion >= EXHAUSTION_LIMIT;

/** True for a condition that makes a character incapacitated. Its token has a 2px border (ORC-486). */
export const isIncapacitating = (condition: ConditionKey): boolean => engine2014().INCAPACITATING.has(condition);

/** A token of the box, in the order of the box. */
export type StatusToken =
  /** The form that the character is in, with its name: "Wild Shape - Wolf". */
  | { kind: "form"; name: string }
  /** The concentration mark, with the spell key. */
  | { kind: "concentration"; spell: string }
  /** A condition. The automatic one is the Unconscious of 0 hit points: it has no X, and it is not in the record. */
  | ({ kind: "condition" } & ActiveCondition)
  /** The Exhaustion token, with its level from 1 to 6. */
  | { kind: "exhaustion"; level: number };

/**
 * The tokens of the box: the form, the concentration mark, the conditions in the order of the menu, then the Unconscious token of
 * 0 hit points, then the Exhaustion token above level 0. The button "+ Add condition" comes after them.
 */
export const statusTokens = ({
  form,
  concentration,
  conditions,
  exhaustion,
}: Pick<Sheet, "form" | "concentration" | "conditions" | "exhaustion">): StatusToken[] => [
  ...(form ? [{ kind: "form" as const, name: form.name }] : []),
  ...(concentration === null ? [] : [{ kind: "concentration" as const, spell: concentration }]),
  ...conditions.map((condition) => ({ kind: "condition" as const, ...condition })),
  ...(exhaustion > 0 ? [{ kind: "exhaustion" as const, level: exhaustion }] : []),
];

/** The key of the menu entry and of the token of exhaustion. */
export const EXHAUSTION = "exhaustion";

/** The name of exhaustion on the sheet. */
export const EXHAUSTION_NAME = "Exhaustion";

/** An entry of the Add condition menu: a condition that is not set, or exhaustion, with its notes. */
export interface ConditionMenuEntry {
  condition: ConditionKey | typeof EXHAUSTION;
  name: string;
  /** "immune" when the character is immune to it, and "speed 0" when it sets the speed to 0. "" for none. */
  note: string;
}

const MENU_NOTES = { immune: "immune", "speed-0": "speed 0" } as const;

/** The entries of the Add condition menu. Exhaustion is the last one at level 0: it adds the Exhaustion token at level 1. */
const conditionMenu = (play: PlayState, character: Character2014): ConditionMenuEntry[] =>
  engine2014()
    .conditionMenu(play, character)
    .map(({ condition, notes }) => ({
      condition,
      name: causeName(condition),
      note: notes.map((note) => MENU_NOTES[note]).join(", "),
    }));

/** The cause of the speed of a dead character, for the caption under the speed. The speed then shows "—". */
export const DEAD_CAUSE = "Dead";

/** The name of what changes a speed or gives disadvantage, as a caption and a mark show it. */
const causeName = (cause: PlayCause) => capitalized(cause);

/** The causes of disadvantage on each kind of roll, by name ("Poisoned", "Exhaustion"). An empty list is no mark. */
export interface RollDisadvantage {
  /** Ability checks: each skill. */
  checks: string[];
  /** Attack rolls: each row of Attacks. */
  attacks: string[];
  /** Saving throws, by ability. */
  saves: Record<Ability, string[]>;
}

/** A sheet with no disadvantage. */
export const NO_DISADVANTAGE: RollDisadvantage = { checks: [], attacks: [], saves: { str: [], dex: [], con: [], int: [], wis: [], cha: [] } };

/** The parts of the sheet that the conditions, the exhaustion and the death saves change, with the names of their causes. */
export function statusOf(
  play: PlayState,
  character: Character2014,
): Pick<Sheet, "concentration" | "conditions" | "conditionMenu" | "exhaustion" | "disadvantage" | "speedCause" | "maxHitPoints"> {
  const { conditions, speedCause, disadvantage, maxHitPoints } = engine2014().playValues(play, character);
  const { str, dex, con, int, wis, cha } = disadvantage.saves;
  const names = (causes: readonly PlayCause[]) => causes.map(causeName);
  return {
    concentration: play.concentration,
    conditions,
    conditionMenu: conditionMenu(play, character),
    exhaustion: play.exhaustion,
    disadvantage: {
      checks: names(disadvantage.checks),
      attacks: names(disadvantage.attacks),
      saves: { str: names(str), dex: names(dex), con: names(con), int: names(int), wis: names(wis), cha: names(cha) },
    },
    speedCause: speedCause && causeName(speedCause),
    maxHitPoints,
  };
}

/** What a speed of the character is now: the conditions, the exhaustion and death can lower it. */
export const speedAt = ({ play, built }: Character2014, feet: number): number =>
  engine2014().playValues(play, { rules: "2014", built: { ...built, speed: feet } }).speed;

/**
 * The caption under the Hit points box when exhaustion halves the maximum, or null. The sheet shows it in caps. A
 * no-break space keeps the dot on the first line when the caption needs two.
 */
export const maxCaption = ({ maxHitPoints, baseMaxHitPoints }: Pick<Sheet, "maxHitPoints" | "baseMaxHitPoints">) =>
  maxHitPoints < baseMaxHitPoints ? `Maximum halved\u00a0· ${EXHAUSTION_NAME}` : null;

/** The state of the circles of the Exhaustion token for a screen reader, after the name: "level 2 of 6". */
export const exhaustionValueText = (level: number, limit: number) => `level ${level} of ${limit}`;

/** The effects of the six levels for the popup of the token: the level, its rule text, and true for a level that applies. */
export function exhaustionEffects(level: number): { level: number; text: string; applies: boolean }[] {
  return srdCatalogs().exhaustionLevels.map((effect) => ({ ...effect, applies: effect.level <= level }));
}

// The concentration mark.

/** The concentration note after Damage: the spell key of the mark and the DC of the save. */
export interface ConcentrationNote {
  spell: string;
  dc: number;
}

/** The text of the note: "Concentration on Bless: Constitution save, DC 10." `name` is the name of the spell that shows. */
export const concentrationNoteText = (name: string, dc: number) => `Concentration on ${name}: Constitution save, DC ${dc}.`;

/** The name of the token of the mark: "Concentrating on Bless". */
export const concentrationLabel = (name: string) => `Concentrating on ${name}`;

/** The text of a mark that ended: "Concentration on Bless ended." */
export const concentrationEndedText = (name: string) => `Concentration on ${name} ended.`;

/** " Concentration on Bless ended." when an action ended the mark by a rule, for the end of its status text; else "". */
export const concentrationEnded = (before: PlayState, after: PlayState, character: Character2014, name?: string): string =>
  before.concentration !== null && after.concentration === null ? ` ${concentrationEndedText(name ?? spellNameOf(character, before.concentration))}` : "";

/** The name of a disadvantage mark for a screen reader: "Disadvantage: Poisoned, Exhaustion". */
export const disadvantageName = (causes: readonly string[]) => `Disadvantage: ${causes.join(", ")}`;

// Actions of the box.

/**
 * An action of the box. The name of the spell is the name that the token
 * shows. "exhaustion" sets the level: 1 from the menu, one more or one less
 * from the circles, and 0 from the X.
 */
export type ConditionAction =
  | { kind: "add" | "remove"; condition: ConditionKey }
  | { kind: "end-concentration"; name: string }
  | { kind: "exhaustion"; level: number };

/**
 * The status text after a change of the exhaustion level: "Exhaustion added.", "Exhaustion removed.", "Exhaustion 1 → 2."
 * With the hit points that level 4 took down: "Exhaustion 3 → 4, hit points 30 → 22." They are those of the form, or the
 * normal ones when the form is not there before and after.
 */
function exhaustionStatus(before: PlayState, after: PlayState, character: Character2014): string {
  const [from, to] = [before.exhaustion, after.exhaustion];
  const { playValues, withoutForm } = engine2014();
  const isInForm = Boolean(before.form && after.form);
  const [hpFrom, hpTo] = [before, after].map((play) => playValues(isInForm ? play : withoutForm(play), character).currentHitPoints) as [number, number];
  if (from === 0) return `${EXHAUSTION_NAME} added.`;
  if (to === 0) return `${EXHAUSTION_NAME} removed.`;
  return `${EXHAUSTION_NAME} ${from} → ${to}${hpTo < hpFrom ? `, hit points ${hpFrom} → ${hpTo}` : ""}.`;
}

/**
 * An action of the box, with its text: "Poisoned added.", "Poisoned removed." An action that changes nothing gives "". One
 * that ends a form says so.
 */
export const conditionsChange =
  (action: ConditionAction): PlayAction =>
  (play, character) => {
    const engine = engine2014();
    const changed = (next: PlayState, status: string, undone?: string) =>
      next === play ? { play, status: "" } : withFormEnd(play, { play: next, status }, undone);
    switch (action.kind) {
      case "end-concentration":
        return changed(engine.endConcentration(play), concentrationEndedText(action.name));
      case "exhaustion": {
        const next = engine.setExhaustion(play, action.level, character);
        return changed(next, exhaustionStatus(play, next, character) + concentrationEnded(play, next, character), exhaustionStatus(next, play, character));
      }
      case "add": {
        const next = engine.addCondition(play, action.condition);
        const name = conditionName(action.condition);
        return changed(next, `${name} added.${concentrationEnded(play, next, character)}`, `${name} removed.`);
      }
      default:
        return changed(engine.removeCondition(play, action.condition), `${conditionName(action.condition)} removed.`);
    }
  };
