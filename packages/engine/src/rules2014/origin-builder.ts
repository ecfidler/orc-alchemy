// 2014 (SRD 5.1) race, subrace, background, and feat template builders
// (ORC-541, ORC-495, docs/design/2014-engine.md). Preserves exact Contract C3
// selection keys, nested choices, Dragonborn Breath Weapon scaling, Hill Dwarf
// racial HP per level, Standard/Variant Human, Acolyte equipment/replacement
// skills, and structured feat prerequisites.

import type { Modifier, ModifierOptions } from "../core/modifiers.ts";
import { nameToKey, type Option, option, type Prereq, type Selection, selection } from "../core/template.ts";
import type { BackgroundRecord2014, CoinsGrant2014, FeatPrereq2014, FeatRecord2014, RaceRecord2014, SubraceRecord2014 } from "../format/srd51-schema.ts";
import { normalizeCoins } from "./base-rules.ts";
import { type Ability2014, type Built2014, COIN_KEYS, m2014, type Skill2014 } from "./built.ts";
import { ABILITY_NAMES_2014, buildStartingEquipmentChoice2014, equipmentGrantModifiers2014, type FeatOptionBuilder2014 } from "./class-selections.ts";
import { type Content2014, grantFor2014, recordsOf2014 } from "./content.ts";
import { nestedOriginContext2014, type OriginSlotScope2014, originSlotSelections2014 } from "./custom-origin.ts";
import { proseBlocksToText2014 } from "./invocation-builder.ts";
import { applyOriginMechanics2014, buildBreathWeaponModifiers2014, buildOriginChoiceSelection2014, type OriginContext2014 } from "./origin-choices.ts";
import { gated2014, orderSelectionsByKeys2014, skillPoolOptions2014, titleFromKey2014 } from "./pool-helpers.ts";
import { moveRefs2014 } from "./record-refs.ts";
import type { PendingFeature2014 } from "./resources.ts";

export { buildBreathWeaponModifiers2014 };

/** The subrace as it is under the race `raceKey`. Under a renamed copy of its race, its `ref` paths start at the copy. */
function subraceUnder(raceKey: string, record: SubraceRecord2014): SubraceRecord2014 {
  if (record.raceKey === raceKey) return record;
  const copy = structuredClone(record);
  moveRefs2014(copy, ["race", record.raceKey], ["race", raceKey]);
  return copy;
}

function buildSubraceOption(
  content: Content2014,
  raceKey: string,
  record: SubraceRecord2014,
  slots: OriginSlotScope2014 | undefined,
  buildFeatOption: FeatOptionBuilder2014,
): Option<Built2014> {
  const ctx: OriginContext2014 = {
    content,
    recordKey: record.key,
    recordType: "subraces",
    parentKey: record.raceKey,
    sourceKey: record.key,
    sourceName: record.name,
    idPrefix: `subrace/${raceKey}/${record.key}`,
    choicePath: ["race", raceKey, "subrace", record.key],
    slots,
  };
  const desc = record.description ?? proseBlocksToText2014(record.blocks);
  const choiceCtx = nestedOriginContext2014(ctx, record);
  const selections = (record.choices ?? []).map((choice) => buildOriginChoiceSelection2014(choiceCtx, choice, buildFeatOption));
  return option<Built2014>({
    key: record.key,
    name: record.name,
    ...(desc ? { help: desc } : {}),
    grant: grantFor2014(content, record.key, "subraces", undefined, { parentKey: record.raceKey }),
    modifiers: [m2014.set("subrace", record.key, { name: record.name }), ...applyOriginMechanics2014(ctx, record)],
    selections: [...orderSelectionsByKeys2014(selections, record.selectionOrder), ...originSlotSelections2014(ctx, record)],
  });
}

/** The modifiers of a race. The darkvision of a subrace replaces the one of its race, also when its range is shorter. */
function raceModifiers(ctx: OriginContext2014, race: RaceRecord2014, subraces: readonly SubraceRecord2014[]): Modifier<Built2014>[] {
  const range = race.darkvision ?? 0;
  const shorter = new Set(subraces.filter(({ darkvision = range }) => darkvision < range).map(({ key }) => key));
  const gate: ModifierOptions<Built2014> = shorter.size === 0 ? {} : { deps: ["subrace"], when: (q) => !shorter.has(q("subrace") ?? "") };
  return applyOriginMechanics2014(ctx, race).map((modifier) => (modifier.key === "darkvision" ? gated2014(modifier, gate) : modifier));
}

/** Builds a Contract C3 `Option<Built2014>` for a 2014 race record and its matching subraces. */
export function buildRaceOption2014(content: Content2014, record: RaceRecord2014, buildFeatOption: FeatOptionBuilder2014): Option<Built2014> {
  const ctx: OriginContext2014 = {
    content,
    recordKey: record.key,
    recordType: "races",
    sourceKey: record.key,
    sourceName: record.name,
    idPrefix: `race/${record.key}`,
    choicePath: ["race", record.key],
    slots: { heldAbilities: [] },
  };
  const desc = record.description ?? proseBlocksToText2014(record.blocks);
  const subraces = recordsOf2014(content, "subraces").filter(({ record: sub }) => sub.raceKey === record.key || sub.raceKey === record.copyOf);
  const nestedCtx = nestedOriginContext2014(ctx, record);
  const selections: Selection<Built2014>[] = [];
  if (subraces.length > 0) {
    selections.push(
      selection<Built2014>({
        key: "subrace",
        name: "Subrace",
        kind: "subrace",
        tags: ["subrace"],
        min: record.subraceOptional ? 0 : 1,
        max: 1,
        options: subraces.map(({ record: sub }) => buildSubraceOption(content, record.key, subraceUnder(record.key, sub), nestedCtx.slots, buildFeatOption)),
      }),
    );
  }
  for (const choice of record.choices ?? []) selections.push(buildOriginChoiceSelection2014(nestedCtx, choice, buildFeatOption));

  return option<Built2014>({
    key: record.key,
    name: record.name,
    ...(desc ? { help: desc } : {}),
    grant: grantFor2014(content, record.key, "races"),
    modifiers: [
      m2014.set("race", record.key, { name: record.name }),
      ...raceModifiers(
        ctx,
        record,
        subraces.map((sub) => sub.record),
      ),
    ],
    selections: [...orderSelectionsByKeys2014(selections, record.selectionOrder), ...originSlotSelections2014(ctx, record)],
  });
}

function addCoinsModifier(coins: CoinsGrant2014, name: string): Modifier<Built2014> {
  return m2014.update(
    "coins",
    (cur) => {
      const next = normalizeCoins(cur);
      for (const coin of COIN_KEYS) {
        const delta = coins[coin];
        if (delta) next[coin] += delta;
      }
      return next;
    },
    { name },
  );
}

function replacementSkillSelection(ctx: OriginContext2014, duplicateSkill: Skill2014): Selection<Built2014> {
  const options = skillPoolOptions2014({
    content: ctx.content,
    recordKey: ctx.recordKey,
    recordType: "backgrounds",
    featureName: "Skill Proficiency",
    modName: ctx.sourceName,
  });
  return selection<Built2014>({
    key: "skill-proficiency",
    name: "Skill Proficiency",
    kind: "skill",
    tags: ["profs", "skill-profs", "skill", "proficiency"],
    min: 1,
    max: 1,
    multiselect: true,
    ref: ["background", ctx.recordKey, "skill-proficiency"],
    prereq: (b) => b.skillGrants.filter((s) => s === duplicateSkill).length >= 2,
    options,
  });
}

/** Builds a Contract C3 `Option<Built2014>` for a 2014 background record (including Acolyte equipment choices and duplicate-skill replacement). */
export function buildBackgroundOption2014(content: Content2014, record: BackgroundRecord2014, buildFeatOption: FeatOptionBuilder2014): Option<Built2014> {
  const ctx: OriginContext2014 = {
    content,
    recordKey: record.key,
    recordType: "backgrounds",
    sourceKey: record.key,
    sourceName: record.name,
    idPrefix: `background/${record.key}`,
    choicePath: ["background", record.key],
  };
  const desc = record.description ?? proseBlocksToText2014(record.blocks);
  const mods: Modifier<Built2014>[] = [
    m2014.set("background", record.key, { name: record.name }),
    ...applyOriginMechanics2014(ctx, {
      skillProficiencies: record.skillProficiencies,
      toolProficiencies: record.toolProficiencies,
      weaponProficiencies: record.weaponProficiencies,
      armorProficiencies: record.armorProficiencies,
      languages: record.languages,
      features: record.features,
    }),
  ];
  if (!record.features?.length && record.feature) {
    mods.push(
      m2014.push(
        "pendingFeatures",
        {
          id: `background/${record.key}/${nameToKey(record.feature.name)}`,
          name: record.feature.name,
          text: proseBlocksToText2014(record.feature.text),
          source: record.key,
          section: "trait",
        } satisfies PendingFeature2014,
        { name: record.feature.name },
      ),
    );
  }
  if (record.fixedStartingEquipment?.length) mods.push(...equipmentGrantModifiers2014(content, record.fixedStartingEquipment));
  if (record.coins) mods.push(addCoinsModifier(record.coins, record.name));

  const selections: Selection<Built2014>[] = [
    ...(record.skillProficiencies ?? []).map((skill) => replacementSkillSelection(ctx, skill)),
    ...(record.startingEquipmentChoices ?? []).map((choice) =>
      buildStartingEquipmentChoice2014(content, record.key, choice, false, ["equipment", "starting-equipment"]),
    ),
    ...(record.choices ?? []).map((choice) => buildOriginChoiceSelection2014(ctx, choice, buildFeatOption)),
  ];

  return option<Built2014>({
    key: record.key,
    name: record.name,
    ...(desc ? { help: desc } : {}),
    grant: grantFor2014(content, record.key, "backgrounds"),
    modifiers: mods,
    selections: orderSelectionsByKeys2014(selections, record.selectionOrder),
  });
}

function buildFeatPrereqs(record: FeatRecord2014, sentinelId: string, featId: string): Prereq<Built2014>[] {
  const prereqs: Prereq<Built2014>[] = [];
  if (!record.repeatable) {
    prereqs.push({
      label: "Not taken already",
      canChoose: (built) => !built.features.some((f) => f.id === sentinelId || f.id === featId),
      stillValid: (built) => built.features.filter((f) => f.id === sentinelId).length <= 1,
      failure: { code: "already-taken", label: `"${record.name}" is already taken`, required: record.key },
    });
  }
  const req: FeatPrereq2014 | undefined = record.prerequisites;
  if (!req) return prereqs;

  for (const [ability, min] of Object.entries(req.minAbility ?? {}) as [Ability2014, number | undefined][]) {
    if (min === undefined) continue;
    const label = `${ABILITY_NAMES_2014[ability]} ${min} or higher`;
    prereqs.push({
      label,
      canChoose: (b) => b.abilities[ability] >= min,
      failure: { code: "ability-minimum", label, ability, minimum: min },
    });
  }
  if (req.anyAbility) {
    const { abilities, min } = req.anyAbility;
    const label = `${abilities.map((a) => `${ABILITY_NAMES_2014[a]} ${min}`).join(" or ")}`;
    prereqs.push({
      label,
      canChoose: (b) => abilities.some((a) => b.abilities[a] >= min),
      failure: { code: "ability-minimum", label, ability: abilities[0], minimum: min, required: abilities },
    });
  }
  if (req.spellcasting) {
    const label = "The ability to cast at least one spell";
    prereqs.push({
      label,
      canChoose: (b) => b.spellcasterSources.length > 0,
      failure: { code: "spellcaster", label },
    });
  }
  if (req.armorProficiency) {
    for (const armor of [req.armorProficiency].flat()) {
      const label = `Proficiency with ${titleFromKey2014(armor)} armor`;
      prereqs.push({
        label,
        canChoose: (b) => b.armorProficiencies.includes(armor),
        failure: { code: "proficiency", label, required: armor },
      });
    }
  }
  if (req.race?.length) {
    const races = req.race;
    const label = `Race: ${races.map(titleFromKey2014).join(" or ")}`;
    prereqs.push({
      label,
      canChoose: (b) => b.race !== null && races.includes(b.race),
      failure: { code: "race", label, required: races },
    });
  }
  if (req.class?.length) {
    const classes = req.class;
    const label = `Class: ${classes.map(titleFromKey2014).join(" or ")}`;
    prereqs.push({
      label,
      canChoose: (b) => classes.some((c) => b.classes.includes(c)),
      failure: { code: "class", label, required: classes },
    });
  }
  if (req.minLevel !== undefined) {
    const minLevel = req.minLevel;
    const label = `Character level ${minLevel}`;
    prereqs.push({
      label,
      canChoose: (b) => b.totalLevel >= minLevel,
      failure: { code: "level", label, minimum: minLevel },
    });
  }
  return prereqs;
}

/** Builds a Contract C3 `Option<Built2014>` for a 2014 feat record with structured prerequisites. */
export function buildFeatOption2014(content: Content2014, record: FeatRecord2014, choicePathPrefix: readonly string[] = ["feats"]): Option<Built2014> {
  const featId = `feat/${record.key}`;
  const ctx: OriginContext2014 = {
    content,
    recordKey: record.key,
    recordType: "feats",
    sourceKey: record.key,
    sourceName: record.name,
    idPrefix: featId,
    choicePath: [...choicePathPrefix, record.key],
  };
  const desc = record.description ?? proseBlocksToText2014(record.blocks);
  const firstFeature = record.features?.[0];
  const sentinelId = firstFeature ? (firstFeature.id ?? `${featId}/${firstFeature.key ?? nameToKey(firstFeature.name)}`) : featId;
  const mods = applyOriginMechanics2014(ctx, record);
  if (!record.features?.length) {
    mods.push(
      m2014.push(
        "pendingFeatures",
        {
          id: featId,
          name: record.name,
          text: desc,
          source: record.key,
          section: "trait",
        } satisfies PendingFeature2014,
        { name: record.name },
      ),
    );
  }
  return option<Built2014>({
    key: record.key,
    name: record.name,
    ...(desc ? { help: desc } : {}),
    grant: grantFor2014(content, record.key, "feats"),
    modifiers: mods,
    selections: (record.choices ?? []).map((choice) => buildOriginChoiceSelection2014(ctx, choice, buildFeatOption2014)),
    prereqs: buildFeatPrereqs(record, sentinelId, featId),
  });
}
