// The 2024 template: the selections at the top of a character (ORC-225).
// The classes, the species (ORC-226), the backgrounds and the feats
// (ORC-227), the languages, and the equipment (ORC-228) come from the
// content.

import { shuffled } from "../core/autofill.ts";
import { option, type Prereq, selection, type Template } from "../core/template.ts";
import { referenceTo, SRD_PACK } from "../format/keys.ts";
import { base, RULES } from "./base-rules.ts";
import { ABILITIES, type AbilityScores, type Built2024, forEachAbility, m } from "./built.ts";
import { BUILT_IN } from "./built-in.ts";
import { languageOption } from "./choices.ts";
import { type Content, grantFor, recordsOf } from "./content.ts";
import { armorOptions, carriedItemOptions, shieldOptions, weaponOptions } from "./equipment.ts";
import { magicItemOptions } from "./magic-items.ts";
import { backgroundOption, classOption, speciesOption } from "./records.ts";

/** The Standard Array (SRD 5.2.1 p21). */
export const STANDARD_ARRAY = [15, 14, 13, 12, 10, 8] as const;

/** The Ability Score Point Costs table: the cost of each score from 8 to 15 (SRD 5.2.1 p21). */
export const POINT_COSTS: Readonly<Record<number, number>> = { 8: 0, 9: 1, 10: 2, 11: 3, 12: 4, 13: 5, 14: 7, 15: 9 };

/** The points to spend with Point Cost. */
export const POINT_BUDGET = 27;

/** The Standard Array in a random order, for autofill. */
function randomStandardArray(random: () => number): AbilityScores {
  const scores = shuffled(STANDARD_ARRAY, random);
  return Object.fromEntries(ABILITIES.map((ability, i) => [ability, scores[i]])) as AbilityScores;
}

function readScores(value: unknown): AbilityScores {
  const scores = typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
  return forEachAbility((ability) => (typeof scores[ability] === "number" ? scores[ability] : 10));
}

/** The cost of the scores with Point Cost, or null when a score is not from 8 to 15. */
export function pointCost(scores: AbilityScores): number | null {
  let total = 0;
  for (const score of Object.values(scores)) {
    const cost = POINT_COSTS[score];
    if (cost === undefined) return null;
    total += cost;
  }
  return total;
}

/** A test of the scores that the option gave. It is a "still valid" test: the scores exist only with the option. */
function scoresTest(label: string, test: (scores: AbilityScores) => boolean): Prereq<Built2024> {
  return { label, canChoose: () => true, stillValid: (built) => test(built.baseAbilities) };
}

const sameNumbers = (a: readonly number[], b: readonly number[]) => [...a].sort().join() === [...b].sort().join();

/** Sets the scores before any increase from the value of the option. */
const setScores = m.deferred((value) => m.set("baseAbilities", readScores(value)));

/**
 * The three ways to get the scores (SRD 5.2.1 p21). The value of the option
 * is the six scores before any increase. Random Generation is manual entry
 * of the six rolled numbers.
 */
const abilityScoreMethods = selection<Built2024>({
  name: "Ability Scores",
  kind: "ability",
  tags: ["ability"],
  requireValue: true,
  options: [
    option({
      name: "Standard Array",
      modifiers: [setScores],
      prereqs: [scoresTest("the scores 15, 14, 13, 12, 10 and 8", (scores) => sameNumbers(Object.values(scores), STANDARD_ARRAY))],
      autofillValue: randomStandardArray,
    }),
    option({
      name: "Point Cost",
      modifiers: [setScores],
      prereqs: [
        scoresTest(`scores from 8 to 15 that cost ${POINT_BUDGET} points or less`, (scores) => {
          const cost = pointCost(scores);
          return cost !== null && cost <= POINT_BUDGET;
        }),
      ],
    }),
    option({ name: "Manual", modifiers: [setScores] }),
  ],
});

/** The template of a character that can use `content`. */
export function createTemplate(content: Content): Template<Built2024> {
  const classes = recordsOf(content, "classes").map(({ reference, record }) => classOption(content, reference, record));
  // Every character knows Common and two languages from the Standard Languages table (SRD 5.2.1 p20).
  const languages = recordsOf(content, "languages")
    .filter(({ reference, record }) => !record.rare && reference !== referenceTo(SRD_PACK, "common"))
    .map(({ reference, record }) =>
      languageOption(
        reference,
        record.name,
        [],
        grantFor(content, reference, "languages", "Standard Languages", { grantKey: `language:${reference}`, grantMode: "picked" }),
      ),
    );

  return {
    base,
    modifiers: RULES,
    selections: [
      abilityScoreMethods,
      selection({ name: "Class", kind: "class", tags: ["class"], min: 1, max: null, multiselect: true, options: classes }),
      selection({
        name: "Species",
        kind: "species",
        tags: ["species"],
        options: recordsOf(content, "species").map(({ reference, record }) => speciesOption(content, reference, record)),
      }),
      selection({
        name: "Background",
        kind: "background",
        tags: ["background"],
        options: recordsOf(content, "backgrounds").map(({ reference, record }) => backgroundOption(content, reference, record)),
      }),
      selection({ name: "Languages", kind: "language", tags: ["language"], min: 2, max: 2, options: languages }),
      selection({ name: "Armor", kind: "armor", tags: ["armor"], min: 0, options: armorOptions(content) }),
      selection({ name: "Shield", kind: "shield", tags: ["shield"], min: 0, options: shieldOptions(content) }),
      selection({ name: "Weapons", kind: "weapon", tags: ["weapon"], min: 0, max: null, multiselect: true, options: weaponOptions(content) }),
      selection({ name: "Equipment", kind: "equipment", tags: ["equipment"], min: 0, max: null, multiselect: true, options: carriedItemOptions(content) }),
      selection({ name: "Magic Items", kind: "magic-item", tags: ["magic-item"], min: 0, max: null, multiselect: true, options: magicItemOptions(content) }),
    ],
  };
}

/** The template of the built-in content. */
export const template2024: Template<Built2024> = createTemplate(BUILT_IN);
