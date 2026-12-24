// 2014 character template: Contract C3 top-level selections, ability score
// methods, `setAbilityScores`, and pack adapters for classes, races,
// backgrounds, and feats (ORC-539).

import { shuffled } from "../core/autofill.ts";
import { optionsAt, type StrictSelection } from "../core/entity.ts";
import { MutationError } from "../core/mutations.ts";
import { option, type Prereq, type Selection, selection, type Template } from "../core/template.ts";
import { base2014, RULES_2014 } from "./base-rules.ts";
import {
  ABILITIES_2014,
  type Ability2014,
  type AbilityScores2014,
  type Built2014,
  clampAbilityScore,
  type Entity2014,
  forEachAbility2014,
  MAX_ABILITY_SCORE,
  MIN_ABILITY_SCORE,
  m2014,
  POINT_BUDGET_2014,
  pointCost2014,
  rollAbilityScoreSet2014,
  STANDARD_ARRAY_2014,
} from "./built.ts";
import { computeCantripAttacks2014 } from "./cantrip-attacks.ts";
import { buildClassOption2014 } from "./class-builder.ts";
import { type Content2014, grantFor2014, recordsOf2014 } from "./content.ts";
import { armorOptions2014, equipmentOptions2014, treasureOptions2014, weaponOptions2014 } from "./equipment.ts";
import { magicItemOptionsForList2014 } from "./magic-items.ts";
import { buildBackgroundOption2014, buildFeatOption2014, buildRaceOption2014 } from "./origin-builder.ts";

/** Supported ability score generation methods (Contract C3 keys). */
export type AbilityScoreMethod2014 = "standard-scores" | "point-buy" | "standard-roll" | "manual-entry";

function randomStandardArray2014(random: () => number): AbilityScores2014 {
  const scores = shuffled(STANDARD_ARRAY_2014, random);
  return Object.fromEntries(ABILITIES_2014.map((ability, i) => [ability, scores[i]])) as AbilityScores2014;
}

function readClampedScores(value: unknown): AbilityScores2014 {
  const scores = typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
  return forEachAbility2014((ability) => {
    const raw = scores[ability];
    return typeof raw === "number" && Number.isFinite(raw) ? clampAbilityScore(raw) : 10;
  });
}

function sameNumbers(a: readonly number[], b: readonly number[]): boolean {
  const sortedA = [...a].sort((x, y) => x - y);
  const sortedB = [...b].sort((x, y) => x - y);
  return sortedA.length === sortedB.length && sortedA.every((n, i) => n === sortedB[i]);
}

function scoresTest(label: string, test: (scores: AbilityScores2014) => boolean): Prereq<Built2014> {
  return { label, canChoose: () => true, stillValid: (built) => test(built.baseAbilities) };
}

const setScoresModifier = m2014.deferred((value) => m2014.set("baseAbilities", readClampedScores(value)));

const abilityScoresSelection = selection<Built2014>({
  key: "ability-scores",
  name: "Ability Scores",
  kind: "ability",
  tags: ["ability"],
  requireValue: true,
  options: [
    option<Built2014>({
      key: "standard-scores",
      name: "Standard Array",
      modifiers: [setScoresModifier],
      prereqs: [scoresTest("the Standard Array scores 15, 14, 13, 12, 10, and 8", (scores) => sameNumbers(Object.values(scores), STANDARD_ARRAY_2014))],
      autofillValue: randomStandardArray2014,
    }),
    option<Built2014>({
      key: "point-buy",
      name: "Point Buy",
      modifiers: [setScoresModifier],
      prereqs: [
        scoresTest(`scores from 8 to 15 costing at most ${POINT_BUDGET_2014} points`, (scores) => {
          const cost = pointCost2014(scores);
          return cost !== null && cost <= POINT_BUDGET_2014;
        }),
      ],
    }),
    option<Built2014>({
      key: "standard-roll",
      name: "4d6 Drop Lowest",
      modifiers: [setScoresModifier],
      autofillValue: rollAbilityScoreSet2014,
    }),
    option<Built2014>({
      key: "manual-entry",
      name: "Manual Entry",
      modifiers: [setScoresModifier],
    }),
  ],
});

/**
 * Sets ability scores on `entity` under `method` (defaulting to the entity's
 * current method or `"manual-entry"`). Throws `MutationError` if any score is
 * outside `1..30` or violates the chosen method's rules.
 */
export function setAbilityScores(entity: Entity2014, scores: AbilityScores2014, method?: AbilityScoreMethod2014): Entity2014 {
  const existing = optionsAt(entity, ["ability-scores"])[0]?.key as AbilityScoreMethod2014 | undefined;
  const resolvedMethod: AbilityScoreMethod2014 = method ?? existing ?? "manual-entry";
  const normalized: Record<Ability2014, number> = { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 };

  for (const ability of ABILITIES_2014) {
    const score = scores[ability];
    if (typeof score !== "number" || !Number.isInteger(score) || score < MIN_ABILITY_SCORE || score > MAX_ABILITY_SCORE) {
      throw new MutationError(`Ability score "${ability}" must be an integer from ${MIN_ABILITY_SCORE} to ${MAX_ABILITY_SCORE}, got ${String(score)}`);
    }
    normalized[ability] = score;
  }

  if (resolvedMethod === "standard-scores" && !sameNumbers(Object.values(normalized), STANDARD_ARRAY_2014)) {
    throw new MutationError("Standard Array requires the exact scores 15, 14, 13, 12, 10, and 8");
  }
  if (resolvedMethod === "point-buy") {
    const cost = pointCost2014(normalized);
    if (cost === null) {
      throw new MutationError("Point Buy requires every ability score to be between 8 and 15");
    }
    if (cost > POINT_BUDGET_2014) {
      throw new MutationError(`Point Buy costs ${cost} points, exceeding the ${POINT_BUDGET_2014}-point budget`);
    }
  }

  const nextSelection: StrictSelection = {
    key: "ability-scores",
    option: { key: resolvedMethod, value: normalized },
  };
  const index = entity.selections.findIndex((s) => s.key === "ability-scores");
  const selections = index >= 0 ? entity.selections.with(index, nextSelection) : [...entity.selections, nextSelection];
  return { ...entity, selections };
}

function alignmentSelection2014(content: Content2014): Selection<Built2014> {
  return selection<Built2014>({
    key: "alignment",
    name: "Alignment",
    kind: "alignment",
    tags: ["alignment"],
    min: 0,
    max: 1,
    options: recordsOf2014(content, "alignments")
      .filter(({ record }) => record.kind === "character")
      .map(({ key, record }) =>
        option<Built2014>({
          key,
          name: record.name,
          grant: grantFor2014(content, key, "alignments"),
          modifiers: [m2014.set("alignment", key, { name: record.name })],
        }),
      ),
  });
}

/** Builds the complete 2014 template for `content`. */
export function createTemplate2014(content: Content2014): Template<Built2014> {
  return {
    base: {
      ...base2014,
      cantripAttacks: m2014.derived(["spellcasting", "innateSpells", "totalLevel", "abilityModifiers", "cantripDamageBonuses"], (q) =>
        computeCantripAttacks2014(content, {
          spellcasting: q("spellcasting"),
          innateSpells: q("innateSpells"),
          totalLevel: q("totalLevel"),
          abilityModifiers: q("abilityModifiers"),
          cantripDamageBonuses: q("cantripDamageBonuses"),
        }),
      ),
    },
    modifiers: RULES_2014,
    selections: [
      abilityScoresSelection,
      alignmentSelection2014(content),
      selection<Built2014>({
        key: "class",
        name: "Class",
        kind: "class",
        tags: ["class"],
        min: 0,
        max: null,
        multiselect: true,
        options: recordsOf2014(content, "classes").map(({ record }) => buildClassOption2014(content, record, buildFeatOption2014)),
      }),
      selection<Built2014>({
        key: "race",
        name: "Race",
        kind: "race",
        tags: ["race"],
        min: 0,
        max: 1,
        options: recordsOf2014(content, "races").map(({ record }) => buildRaceOption2014(content, record, buildFeatOption2014)),
      }),
      selection<Built2014>({
        key: "background",
        name: "Background",
        kind: "background",
        tags: ["background"],
        min: 0,
        max: 1,
        options: recordsOf2014(content, "backgrounds").map(({ record }) => buildBackgroundOption2014(content, record, buildFeatOption2014)),
      }),
      selection<Built2014>({
        key: "feats",
        name: "Feats",
        kind: "feat",
        tags: ["feat", "feats"],
        min: 0,
        max: null,
        multiselect: true,
        options: recordsOf2014(content, "feats").map(({ record }) => buildFeatOption2014(content, record)),
      }),
      selection<Built2014>({
        key: "armor",
        name: "Armor",
        kind: "armor",
        tags: ["armor"],
        min: 0,
        max: null,
        multiselect: true,
        options: armorOptions2014(content),
      }),
      selection<Built2014>({
        key: "weapons",
        name: "Weapons",
        kind: "weapon",
        tags: ["weapon"],
        min: 0,
        max: null,
        multiselect: true,
        options: weaponOptions2014(content),
      }),
      selection<Built2014>({
        key: "equipment",
        name: "Equipment",
        kind: "equipment",
        tags: ["equipment"],
        min: 0,
        max: null,
        multiselect: true,
        options: equipmentOptions2014(content),
      }),
      selection<Built2014>({
        key: "treasure",
        name: "Treasure",
        kind: "treasure",
        tags: ["treasure"],
        min: 0,
        max: null,
        multiselect: true,
        options: treasureOptions2014(content),
      }),
      selection<Built2014>({
        key: "magic-weapons",
        name: "Magic Weapons",
        kind: "magic-item",
        tags: ["magic-item"],
        min: 0,
        max: null,
        multiselect: true,
        options: magicItemOptionsForList2014(content, "magic-weapons"),
      }),
      selection<Built2014>({
        key: "magic-armor",
        name: "Magic Armor",
        kind: "magic-item",
        tags: ["magic-item"],
        min: 0,
        max: null,
        multiselect: true,
        options: magicItemOptionsForList2014(content, "magic-armor"),
      }),
      selection<Built2014>({
        key: "other-magic-items",
        name: "Other Magic Items",
        kind: "magic-item",
        tags: ["magic-item"],
        min: 0,
        max: null,
        multiselect: true,
        options: magicItemOptionsForList2014(content, "other-magic-items"),
      }),
    ],
  };
}
