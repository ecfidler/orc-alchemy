// Test helpers: the characters of the resource tests (ORC-469), built with the engine. Call loadEngine2014 first. A monk 20
// has Ki with 20 points and the options with a cost; a cleric 6 / paladin 4 has the shared Channel Divinity count; a
// paladin 5 and a paladin 5 / warlock 5 have Divine Smite, with a slot cost (ORC-470).
import { evaluationOf, type SavedCharacter } from "../engine/character-2014.ts";
import { buildCharacter } from "../engine/test-characters.ts";

/** A character of these SRD classes, each with its level and its SRD subclass, from the level of its choice. */
function characterOfClasses(...classes: [key: string, level: number, subclass: string][]): SavedCharacter {
  const levels = classes.map(([key, level]): [string, number] => [key, level]);
  const { selections } = evaluationOf(buildCharacter(levels).entity);
  return buildCharacter(
    levels,
    classes.flatMap(([, , subclass]): [string[], string][] => {
      const choice = selections.find(({ options }) => options.some((option) => option.key === subclass));
      return choice ? [[choice.path, subclass]] : [];
    }),
  );
}

/** A character of one SRD class at a level, with the SRD subclass given, from the level of its choice. */
export const singleClass = (key: string, level: number, subclass: string) => characterOfClasses([key, level, subclass]);

/** A monk 20, Way of the Open Hand. */
export const monk20 = () => singleClass("monk", 20, "way-of-the-open-hand");

/** A cleric 6, Life Domain, and paladin 4, Oath of Devotion: one shared Channel Divinity count of 2 uses. */
export const clericPaladin = () => characterOfClasses(["cleric", 6, "life-domain"], ["paladin", 4, "oath-of-devotion"]);

/** A paladin 5, Oath of Devotion: Divine Smite with a slot cost, 4 1st-level and 2 2nd-level slots (ORC-470). */
export const paladin5 = () => singleClass("paladin", 5, "oath-of-devotion");

/** A paladin 5, Oath of Devotion, and warlock 5, the Fiend: the slots of the paladin, and 2 pact slots of the 3rd level. */
export const paladinWarlock = () => characterOfClasses(["paladin", 5, "oath-of-devotion"], ["warlock", 5, "the-fiend"]);

/** A wizard 1 and druid 2, Circle of the Land: both slot recoveries of a Short Rest (ORC-543). */
export const wizardDruid = () => characterOfClasses(["wizard", 1, "school-of-evocation"], ["druid", 2, "circle-of-the-land"]);
