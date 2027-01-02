// The sheet of a character in the form of a creature (docs/design/wild-shape.md "The sheet in a form"): the values of the
// form over the normal sheet, the normal value of each number that the form changes, and Turn back. The engine makes the
// numbers. Only the sheet page shows them: the builder, Level up and the Characters page have the normal values of toSheet.
import type { Character2014 } from "./character-2014.ts";
import { concentrationEnded, speedAt, statusOf } from "./conditions.ts";
import { engine2014, type MonsterRecord2014, type PlayForm } from "./engine-2014.ts";
import { transformedText, turnedBackText } from "./form-end.ts";
import { type FormActions, formActions } from "./form-play.ts";
import { dieName, hitDiceOf } from "./hit-dice.ts";
import type { AcPick } from "./play.ts";
import type { PlayAction } from "./play-change.ts";
import { type Ability, defensesOf, numbersOf, type Sheet, type Speed } from "./sheet.ts";
import { armorRowsInForm, cantripRows, SPECIAL_SPEEDS, weaponRows } from "./sheet-combat.ts";
import { toSpecialAttacks } from "./sheet-features-2014.ts";
import { bonusStr, capitalized, keyToName } from "./sheet-text.ts";

/** The form that a character is in, as the sheet shows it. */
export interface SheetForm {
  /** What gives the form: "Wild Shape". */
  source: string;
  /** The name of the creature: "Wolf". */
  creature: string;
  /** The name of the token and of the tab: "Wild Shape - Wolf". */
  name: string;
  /** Why the character cannot cast a spell in the form, as a sentence; null when it can. */
  noCasting: string | null;
  /** The speed as printed, when it has no numbers. A condition that takes the speed to 0 still shows as 0. */
  speedText: string | null;
  /** The special senses besides Darkvision, each with its values, or the text of the senses when it has no numbers. */
  senses: [label: string, values: string[]][];
  /** True for a form that keeps the class features, the race traits and the feats, such as Wild Shape. */
  keeps: boolean;
  /** True for a form that the button "Change form" can change: Animal Shapes, and an own Shapechange. */
  canChange: boolean;
  /** True for a form that "Keep the form without concentration" can keep: an own True Polymorph. */
  canKeep: boolean;
  /** The stat block of the creature. */
  monster: MonsterRecord2014;
  /** The stored name of the pack that has the creature now; undefined for a creature of the SRD. */
  packId?: string;
  /** The attacks, the other actions and the limits of the creature. */
  actions: FormActions;
  /** The identities of the equipped items that the form wears. Each other one is merged. */
  unmerged: readonly string[];
  /** The normal sheet: the values that wait until the character turns back. */
  normal: Sheet;
}

/** The identities of the equipped items that the form does not wear: they have no effect on it. None with no form. */
export const mergedItems = (form: SheetForm | undefined, equipped: readonly { identity: string }[]): ReadonlySet<string> =>
  new Set(form ? equipped.map(({ identity }) => identity).filter((identity) => !form.unmerged.includes(identity)) : []);

/** The druid level from which a druid casts in Wild Shape (Beast Spells). */
const BEAST_SPELLS_LEVEL = 18;

function noCastingIn({ source }: PlayForm, { built }: Character2014): string | null {
  if (source === "shapechange") return null;
  if (source !== "wild-shape") return "You cannot cast spells in this form.";
  return (built.classLevels.druid ?? 0) >= BEAST_SPELLS_LEVEL ? null : `You cannot cast spells in Wild Shape before druid level ${BEAST_SPELLS_LEVEL}.`;
}

/** The parts of the sheet that a play action changes: the hit points and the Hit Dice are those of the form. */
function playPartsOf(formed: Character2014, { creature }: PlayForm) {
  const { play } = formed;
  const { currentHitPoints } = engine2014().playValues(play, formed);
  const status = statusOf(play, formed);
  return {
    ...status,
    baseMaxHitPoints: Math.max(status.maxHitPoints, creature.hitPoints.mean),
    currentHitPoints: currentHitPoints >= status.maxHitPoints ? null : currentHitPoints,
    hitDice: hitDiceOf(play, formed),
  };
}

/** The numbers of the form. A replacing form has the proficiencies that the stat block names, and no expertise. */
function numbersInForm(formed: Character2014, form: PlayForm) {
  const numbers = numbersOf(formed);
  if (engine2014().isKeepingForm(form)) return numbers;
  const { savingThrows = {}, skills = {} } = form.creature;
  return {
    ...numbers,
    abilities: numbers.abilities.map((row) => ({ ...row, saveProficient: row.ability in savingThrows })),
    skills: numbers.skills.map((skill) => ({ ...skill, proficient: skill.key in skills, expertise: false })),
  };
}

/** The walking speed of the form, then its special speeds. The build has each bonus in them, so no speed depends on armor. */
function speedsInForm(formed: Character2014): Speed[] {
  const { speed, speeds, form } = formed.built;
  const special = SPECIAL_SPEEDS.flatMap((kind) => {
    const feet = speeds[kind];
    return feet ? [{ feet, label: kind === "fly" && form?.hover ? "fly (hover)" : kind }] : [];
  });
  return [{ feet: speed, label: null }, ...special].map((row) => ({ ...row, feet: speedAt(formed, row.feet) }));
}

const SENSES = ["blindsight", "tremorsense", "truesight"] as const;

function sensesInForm({ built }: Character2014): SheetForm["senses"] {
  const { senses = {}, sensesText } = built.form ?? {};
  if (sensesText !== undefined) return [["Senses", [capitalized(sensesText)]]];
  return SENSES.flatMap((kind) => {
    const sense = senses[kind];
    return sense ? [[capitalized(kind), [`${sense.range} ft.${sense.note ? ` (${sense.note})` : ""}`]]] : [];
  });
}

/** Any speed above 0, to see if a condition takes it away. */
const SOME_FEET = 30;

/** The sheet of the sheet page: the normal one of `toSheet`, and for a character in a form with the values of the form. */
export function sheetInForm(normal: Sheet): Sheet {
  const { character } = normal;
  const form = character?.play.form;
  if (!form || !character.inForm) return normal;
  const formed: Character2014 = { ...character, ...character.inForm };
  const { built } = formed;
  const source = keyToName(form.source);
  const noCasting = noCastingIn(form, character);
  const keeps = engine2014().isKeepingForm(form);
  const isMoving = speedAt(formed, SOME_FEET) > 0;
  return {
    ...normal,
    ...playPartsOf(formed, form),
    ...numbersInForm(formed, form),
    ...defensesOf(formed),
    ...armorRowsInForm(built),
    speeds: speedsInForm(formed),
    darkvision: built.darkvision,
    numberOfAttacks: built.attacksPerAction,
    criticalHitMinimum: built.criticalHitMinimum,
    weaponAttacks: weaponRows(built),
    cantripAttacks: noCasting === null ? cantripRows(built) : [],
    specialAttacks: toSpecialAttacks(formed),
    form: {
      source,
      creature: form.creature.name,
      name: `${source} - ${form.creature.name}`,
      noCasting,
      speedText: isMoving ? (built.form?.speedText ?? null) : null,
      senses: sensesInForm(formed),
      keeps,
      canChange: form.source === "animal-shapes" || (form.source === "shapechange" && form.ownCast === true),
      canKeep: engine2014().formMayLast(form),
      monster: form.creature,
      packId: engine2014().layerOf(character.content, form.creature.key, "monsters").packId,
      actions: formActions(form),
      unmerged: keeps ? form.unmerged : [],
      normal,
    },
  };
}

/** The mark of a number that the form changes: what changed it, and its normal value as the sheet shows it. */
export interface FormMark {
  source: string;
  normal: string;
}

/** The mark of a number. `textOf` gives the text of the number on a sheet. Null for a number that is the same with no form. */
export function formMark(sheet: Sheet, textOf: (sheet: Sheet) => string): FormMark | null {
  if (!sheet.form) return null;
  const { source, normal } = sheet.form;
  const text = textOf(normal);
  return text === textOf(sheet) ? null : { source, normal: text };
}

/** The two lines of the popup of a mark. */
export const formMarkLines = ({ source, normal }: FormMark) => [`Value modified by ${source}`, `Normal Value: ${normal}`] as const;

/** The Hit Dice as one text: "5 / 5 d8". */
export const hitDiceText = ({ hitDice }: Sheet) => hitDice.map(({ die, total, left }) => `${left} / ${total} ${dieName(die)}`).join(", ");

const abilityOf = ({ abilities }: Sheet, ability: Ability) => abilities.find((row) => row.ability === ability)!;

/** The bonus of a save as text. */
export const saveText = (ability: Ability) => (sheet: Sheet) => bonusStr(abilityOf(sheet, ability).save);

/** The mark of an ability box, with the normal value "+2 (14)". It is on the modifier, or on the score when only the score changes. */
export function abilityMark(sheet: Sheet, ability: Ability): { mark: FormMark | null; onScore: boolean } {
  const rowOf = (of: Sheet) => abilityOf(of, ability);
  const mark = formMark(sheet, (of) => `${bonusStr(rowOf(of).modifier)} (${rowOf(of).score})`);
  return { mark, onScore: mark !== null && sheet.form !== undefined && rowOf(sheet.form.normal).modifier === rowOf(sheet).modifier };
}

/** The speeds as one text: "40 ft., swim 30 ft." Only the first walking speed counts, and no speed of 0 after it. */
export function speedsText({ speeds, form }: Sheet): string {
  if (form?.speedText) return form.speedText;
  const [first, ...others] = speeds;
  const special = others.filter(({ feet, label }) => feet > 0 && SPECIAL_SPEEDS.some((kind) => label?.startsWith(kind)));
  return [`${first?.feet ?? 0} ft.`, ...special.map(({ feet, label }) => `${label} ${feet} ft.`)].join(", ");
}

/** Turn back (wild-shape.md "Turn back" and "Undo of a form"). It changes nothing for a character with no form. */
export const turnBackChange: PlayAction = (play, character) => {
  if (!play.form) return { play, status: "" };
  const next = engine2014().turnBack(play);
  return {
    play: next,
    status: `${turnedBackText(play.form)}${concentrationEnded(play, next, character)}`,
    undo: { text: transformedText(play.form), play },
  };
};

/** A pick of the menu "Show AC for" in a form: the row that shows for this form. It equips nothing. */
export const formAcChange =
  ({ armor, shield }: AcPick): PlayAction =>
  (play) => {
    const { form } = play;
    if (!form) return { play, status: "" };
    return { play: { ...play, form: { ...form, shownAc: armor === engine2014().FORM_AC_KEY ? "form" : { armor, shield } } }, status: "" };
  };
