// The forms from a spell (ORC-665, docs/design/wild-shape.md "Cast on yourself", "Transformed by a spell", "A new form in a
// form" and "A True Polymorph that lasts"): what each spell gives and limits, and the play changes that start, change and
// keep such a form.

import { type CastAction, type CastControlChoices, makeCast } from "../engine/cast.ts";
import type { Character2014 } from "../engine/character-2014.ts";
import { concentrationEnded, concentrationEndedText } from "../engine/conditions.ts";
import { engine2014, type PlayForm, type PlayState } from "../engine/engine-2014.ts";
import { sentences, transformedText } from "../engine/form-end.ts";
import type { PlayAction } from "../engine/play-change.ts";
import { spellNameOf } from "../engine/sheet-records.ts";
import { keyToName, ordinal } from "../engine/sheet-text.ts";
import { challengeLabel, isGiven } from "../engine/stat-block.ts";
import { MAX_LEVEL } from "../resources/amount.ts";
import { challengeLine, type FormCost, type FormSource, isBeast, isPastChallenge, type Transform } from "./source.ts";

/** The spells that give a character a form, by the key of the spell. */
export type FormSpell = Exclude<PlayForm["source"], "wild-shape">;

/** The spells of the menu "Which spell". Shapechange works only on its caster. */
export const RECEIVED_SPELLS = ["polymorph", "true-polymorph", "animal-shapes"] as const satisfies readonly FormSpell[];
export type ReceivedSpell = (typeof RECEIVED_SPELLS)[number];

const ANIMAL_SHAPES_CHALLENGE = 4;
const TOO_LARGE: readonly string[] = ["huge", "gargantuan"];
const NOT_SHAPECHANGE: readonly string[] = ["construct", "undead"];

interface SpellRule {
  gives: FormSource["gives"];
  /** The highest challenge rating at each level; without it, the level of the character. */
  challenge?: number;
  /** The boxes of the header after "Max CR". */
  boxes: FormSource["boxes"];
  manyTypes: boolean;
}

const ONE_HOUR: FormSource["boxes"] = [["Duration", "1 hour"]];

const RULES: Readonly<Record<FormSpell, SpellRule>> = {
  polymorph: { gives: isBeast, boxes: ONE_HOUR, manyTypes: false },
  "true-polymorph": { gives: () => true, boxes: ONE_HOUR, manyTypes: true },
  shapechange: {
    gives: (creature) => !isGiven(creature, "type") || !NOT_SHAPECHANGE.includes(creature.type),
    boxes: ONE_HOUR,
    manyTypes: true,
  },
  "animal-shapes": {
    gives: (creature) => isBeast(creature) && !(isGiven(creature, "size") && TOO_LARGE.includes(creature.size)),
    challenge: ANIMAL_SHAPES_CHALLENGE,
    boxes: [
      ["Max size", "Large"],
      ["Duration", "24 hours"],
    ],
    manyTypes: false,
  },
};

export const isFormSpell = (key: string): key is FormSpell => Object.hasOwn(RULES, key);

/** The button that opens the popup of a spell. Null for Shapechange: its Cast does, because the spell works only on the caster. */
export const selfCastLabel = (spell: FormSpell): string | null =>
  spell === "shapechange" ? null : spell === "animal-shapes" ? "Cast on yourself too" : "Cast on yourself";

/** What a spell needs besides its rules to be a source of the popup. */
export interface SpellSourceParts {
  title: string;
  line: string;
  cost: FormCost;
}

/** A spell as the popup takes it, for a character of this level. */
export function spellSource(spell: FormSpell, characterLevel: number, { title, line, cost }: SpellSourceParts): FormSource {
  const { gives, challenge, boxes, manyTypes } = RULES[spell];
  const maxAt = (level: number) => challenge ?? level;
  const max = maxAt(characterLevel);
  const isShapechange = spell === "shapechange";
  return {
    title,
    line,
    boxes: [["Max CR", challengeLabel(max)], ...boxes],
    gives,
    unmet: (creature) => (isPastChallenge(creature, max) ? [challengeLine(creature, max)] : []),
    allowedLater: (creature) => !isPastChallenge(creature, maxAt(MAX_LEVEL)),
    cost: () => cost,
    usesSeen: isShapechange,
    manyTypes,
    keepsItems: engine2014().isKeepingForm({ source: spell }),
    formOf: (creature) => engine2014().creatureOfForm(creature, spell),
  };
}

/** The line of a cast on yourself: "4th-level spell, on yourself". */
export const selfCastLine = (spellLevel: number) => `${ordinal(spellLevel)}-level spell, on yourself`;

/** The cost of a cast on yourself: the hint of Cast, which is also the reason when nothing is left to cast with. */
export function castCost(choices: CastControlChoices): FormCost {
  const spent = (choices.kind === "slots" && choices.none) || (choices.kind === "uses" && choices.disabled);
  return { line: choices.hint, refusal: spent ? choices.hint : null, ...(choices.kind === "slots" && { slots: choices }) };
}

/** The cost of a form from a spell of somebody else. */
export const NO_COST: FormCost = { line: "This does not use a spell slot.", refusal: null };

/** The cost of "Change form". */
export const changeCost = ({ source }: Pick<PlayForm, "source">): FormCost => ({
  line: `${keyToName(source)} is on. You may change forms as an action with no additional cost.`,
  refusal: null,
});

/** "Concentration on Polymorph ended." when a new form replaced the one of an own cast of another spell; else "". */
export function oldFormEnded(before: PlayState, after: PlayState, character: Character2014): string {
  const { form, concentration } = before;
  if (!form?.ownCast || concentration === null || concentration === after.concentration) return "";
  return concentrationEndedText(spellNameOf(character, concentration));
}

/**
 * A Transform with a spell: the cast on yourself, with its slot and its concentration, or with no `cast` the spell of
 * somebody else, which costs nothing. The form has full hit points, also in place of a form that is on. A cast that the
 * engine refuses changes nothing.
 */
export const spellFormChange =
  (spell: FormSpell, cast: CastAction | null, { creature, unmerged }: Transform): PlayAction =>
  (play, character) => {
    const done = cast && makeCast(cast, play, character);
    if (cast && !done) return { play, status: "" };
    const spent = done?.play ?? play;
    // A pack can have the spell without concentration: the mark then stays on another spell, which does not carry the form.
    const ownCast = done !== null && spent.concentration === spell;
    const next = engine2014().startForm(spent, { source: spell, creature, ownCast, unmerged });
    return {
      play: next,
      status: sentences(transformedText({ creature }), done?.spent ?? "", oldFormEnded(play, next, character)),
      undo: { text: `${cast?.name ?? keyToName(spell)} undone.`, play },
    };
  };

/** "Change form" of Shapechange and of Animal Shapes. It costs nothing. */
export const changeFormChange =
  ({ creature, unmerged }: Transform): PlayAction =>
  (play) =>
    play.form
      ? { play: engine2014().changeForm(play, { creature, unmerged }), status: transformedText({ creature }), undo: { text: "Change undone.", play } }
      : { play, status: "" };

/** "Keep the form without concentration" of an own True Polymorph. */
export const keepFormChange: PlayAction = (play, character) => {
  const next = engine2014().keepForm(play);
  if (next === play || play.concentration === null) return { play, status: "" };
  const name = spellNameOf(character, play.concentration);
  return { play: next, status: concentrationEnded(play, next, character).trim(), undo: { text: `Concentrating on ${name}.`, play } };
};
