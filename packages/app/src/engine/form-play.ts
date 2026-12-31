// What a creature does in play, for the sheet of a character in its form (ORC-662, docs/design/wild-shape.md "The attacks",
// "Limited actions and traits" and "Merged items"): its attacks as rows, its other actions, the counts of its limits, and the
// play actions of the circles and of "Unmerged items".
import { engine2014, type MonsterRecord2014, type PlayForm, type StoredPlay } from "./engine-2014.ts";
import type { PlayAction } from "./play-change.ts";
import type { AttackDamage } from "./sheet.ts";
import { capitalized } from "./sheet-text.ts";
import type { StatBlockEntry } from "./stat-block.ts";

/** An attack of the creature as a row of the Attacks box, with its numbers as printed. */
export interface FormAttack {
  entry: StatBlockEntry;
  attackBonus: number;
  /** The damage, then the damage of "plus 7 (2d6) fire damage". */
  damage: AttackDamage[];
  /** The rest of the text: "Reach 5 ft., one target. If the target is a creature, it must succeed…". */
  rest: string;
}

/** A limited action, trait or reaction: the name of its entry, its circles and the spent ones. */
export interface FormLimitCount {
  name: string;
  amount: number;
  spent: number;
}

/** What the Attacks box and the tab of the form have of the creature. */
export interface FormActions {
  attacks: FormAttack[];
  /** Multiattack, each other action, and an attack that the engine cannot read. */
  others: StatBlockEntry[];
  limits: FormLimitCount[];
}

type CreatureAttack = NonNullable<ReturnType<ReturnType<typeof engine2014>["readCreatureAttack"]>>;

const damageOf = ({ average, dice, type }: CreatureAttack["damage"]): AttackDamage => ({
  dice: dice?.replace("-", "−") ?? String(average),
  type: capitalized(type),
});

function attackOf(entry: StatBlockEntry): FormAttack | null {
  const attack = engine2014().readCreatureAttack(entry.description);
  if (!attack) return null;
  const { attackBonus, reach, target, damage, extraDamage } = attack;
  // The text goes on from the damage: ", and the target must succeed…".
  const rest = capitalized(attack.rest.replace(/^and /, ""));
  return {
    entry,
    attackBonus,
    damage: [damageOf(damage), ...(extraDamage ? [damageOf(extraDamage)] : [])],
    rest: [`${capitalized(reach)}, ${target}.`, rest].filter(Boolean).join(" "),
  };
}

/** The attacks, the other actions and the limits of the creature of a form. */
export function formActions({ creature, spent }: Pick<PlayForm, "spent"> & { creature: MonsterRecord2014 }): FormActions {
  const read = (creature.actions ?? []).map((entry) => ({ entry, attack: attackOf(entry) }));
  return {
    attacks: read.flatMap(({ attack }) => attack ?? []),
    others: read.filter(({ attack }) => attack === null).map(({ entry }) => entry),
    limits: engine2014()
      .creatureLimits(creature)
      .map(({ name, amount }) => ({ name, amount, spent: spent[name] ?? 0 })),
  };
}

/** A click on the circles of a limited action, by the name of its entry. */
export const formSpentChange =
  (name: string, spent: number): PlayAction =>
  (play) => ({ play: engine2014().setFormSpent(play, name, spent), status: "" });

/** The play state with these items worn by the form. With no form, nothing changes. */
const withUnmerged = <T extends Pick<StoredPlay, "form">>(play: T, unmerged: readonly string[]): T =>
  play.form ? { ...play, form: { ...play.form, unmerged } } : play;

/** A checkbox of "Unmerged items": the identities of the items that the form wears. */
export const formItemsChange =
  (unmerged: readonly string[]): PlayAction =>
  (play) => ({ play: withUnmerged(play, unmerged), status: "" });

/** The play state in which an item is merged: an item that the player equips in a form starts so. */
export const withItemMerged = <T extends Pick<StoredPlay, "form">>(play: T, identity: string): T =>
  withUnmerged(
    play,
    (play.form?.unmerged ?? []).filter((other) => other !== identity),
  );
