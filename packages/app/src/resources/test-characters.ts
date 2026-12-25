// Test helpers: the characters of the resource tests (ORC-469), built with the engine. Call loadEngine first. A monk 20
// has Ki with 20 points and the options with a cost; a cleric 6 / paladin 4 has the shared Channel Divinity count; a
// paladin 5 and a paladin 5 / warlock 5 have Divine Smite, with a slot cost (ORC-470).
import { subclassChoice } from "../engine/class-detail.ts";
import { engine, type StrictEntity } from "../engine/engine.ts";
import { addFirstClass, newCharacter } from "../engine/new-character.ts";

/** The standard scores, 15 in each ability, so that a class has its usual modifiers. */
const withScores = (entity: StrictEntity) => {
  const q = (key: string) => `~:orcpub.dnd.e5.character/${key}`;
  const scores = Object.fromEntries(["str", "dex", "con", "int", "wis", "cha"].map((a) => [q(a), 15]));
  return engine().setField(entity, ["ability-scores", "standard-scores"], scores) as StrictEntity;
};

/** Adds levels of a class up to `level`, and picks the subclass at the level of its choice. */
function levelUp(entity: StrictEntity, key: string, from: number, level: number, subclass: string) {
  const e = engine();
  const choice = subclassChoice(key, { homebrew: undefined });
  let next = entity;
  for (let n = from + 1; n <= level; n++) next = e.addLevel(next, key) as StrictEntity;
  if (choice && choice.level <= level) next = e.select(next, ["class", key, "levels", `level-${choice.level}`, choice.key], subclass) as StrictEntity;
  return next;
}

/** A character of one SRD class at a level, with the SRD subclass given, from the level of its choice. */
export function singleClass(key: string, level: number, subclass: string): StrictEntity {
  const e = engine();
  return levelUp(addFirstClass(e, withScores(newCharacter(e)), key), key, 1, level, subclass);
}

/** A monk 20, Way of the Open Hand. */
export const monk20 = () => singleClass("monk", 20, "way-of-the-open-hand");

/** A cleric 6, Life Domain, and paladin 4, Oath of Devotion: one shared Channel Divinity count of 2 uses. */
export function clericPaladin(): StrictEntity {
  const e = engine();
  const cleric = singleClass("cleric", 6, "life-domain");
  return levelUp(e.addClass(cleric, "paladin") as StrictEntity, "paladin", 1, 4, "oath-of-devotion");
}

/** A paladin 5, Oath of Devotion: Divine Smite with a slot cost, 4 1st-level and 2 2nd-level slots (ORC-470). */
export const paladin5 = () => singleClass("paladin", 5, "oath-of-devotion");

/** A paladin 5, Oath of Devotion, and warlock 5, the Fiend: the slots of the paladin, and 2 pact slots of the 3rd level. */
export function paladinWarlock(): StrictEntity {
  return levelUp(engine().addClass(paladin5(), "warlock") as StrictEntity, "warlock", 1, 5, "the-fiend");
}

/** A wizard 1 and druid 2, Circle of the Land: both slot recoveries of a Short Rest (ORC-543). */
export function wizardDruid(): StrictEntity {
  return levelUp(engine().addClass(singleClass("wizard", 1, "school-of-evocation"), "druid") as StrictEntity, "druid", 1, 2, "circle-of-the-land");
}
