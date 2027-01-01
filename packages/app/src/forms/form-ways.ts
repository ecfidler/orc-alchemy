// The ways to a form that the sheet page has (ORC-665, docs/design/wild-shape.md "Where a form starts"): Wild Shape, a
// spell cast on yourself, a spell of somebody else, and "Change form". Each gives the popup its source, and Transform its
// change of the play state.
import { type CastAction, type CastControlChoices, type CastSpell, castActionOf } from "../engine/cast.ts";
import type { Character2014 } from "../engine/character-2014.ts";
import type { PlayAction } from "../engine/play-change.ts";
import { spellLevelOf } from "../engine/sheet-records.ts";
import { classLevels, keyToName } from "../engine/sheet-text.ts";
import type { SlotGroup } from "../engine/spells.ts";
import type { FormSource, Transform } from "./source.ts";
import {
  castCost,
  changeCost,
  changeFormChange,
  type FormSpell,
  NO_COST,
  type ReceivedSpell,
  selfCastLine,
  spellFormChange,
  spellSource,
} from "./spell-forms.ts";
import { wildShapeChange, wildShapeOf, wildShapeSource } from "./wild-shape.ts";

/** The cast of a spell on yourself, as the Cast control knew it when the popup opened: nothing changes it while the popup is open. */
export interface SelfCast {
  source: FormSpell;
  spell: CastSpell;
  /** The name of the spell that shows. */
  name: string;
  concentration: boolean;
  choices: CastControlChoices;
}

export type FormWay =
  /** With a creature, the popup opens at it: the cost button of a feature of a druid circle (ORC-660). */
  | { kind: "wild-shape"; creature?: string }
  | { kind: "cast"; cast: SelfCast }
  /** "Transformed by a spell". */
  | { kind: "received" }
  /** "Change form". */
  | { kind: "change" };

export interface OpenWay {
  source: FormSource;
  /** The cast of a Transform, which can ask first; null for a way with no cast. `slot` is a pick of the menu of Transform. */
  castWith: (slot?: SlotGroup) => CastAction | null;
  /** The change of a Transform. */
  change: (transform: Transform, cast: CastAction | null) => PlayAction;
}

const NO_CAST = () => null;

export interface WayContext {
  character: Character2014;
  /** The classes of the sheet, with their levels. */
  classes: Parameters<typeof classLevels>[0];
  /** The pick of the menu "Which spell". */
  received: ReceivedSpell;
}

/** What the popup needs for a way; null for a character that does not have it, such as Wild Shape without a druid level. */
export function openWay(way: FormWay, { character, classes, received }: WayContext): OpenWay | null {
  const level = character.built.totalLevel;
  switch (way.kind) {
    case "wild-shape": {
      const wildShape = wildShapeOf(character);
      return wildShape && { source: wildShapeSource(wildShape), castWith: NO_CAST, change: wildShapeChange };
    }
    case "cast": {
      const { source, spell, name, concentration, choices } = way.cast;
      return {
        source: spellSource(source, level, { title: name, line: selfCastLine(spell.level), cost: castCost(choices) }),
        castWith: (slot) => castActionOf(spell, name, concentration, choices, slot),
        change: (transform, cast) => spellFormChange(source, cast, transform),
      };
    }
    case "received":
      return {
        source: spellSource(received, level, { title: "Transformed by a spell", line: classLevels(classes), cost: NO_COST }),
        castWith: NO_CAST,
        change: (transform) => spellFormChange(received, null, transform),
      };
    default: {
      const { form } = character.play;
      if (!form || form.source === "wild-shape") return null;
      const line = form.ownCast ? selfCastLine(spellLevelOf(character, form.source)) : classLevels(classes);
      return {
        source: spellSource(form.source, level, { title: keyToName(form.source), line, cost: changeCost(form) }),
        castWith: NO_CAST,
        change: changeFormChange,
      };
    }
  }
}
