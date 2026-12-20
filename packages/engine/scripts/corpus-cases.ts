// Deterministic character specifications for the 2014 differential corpus (ORC-98).

export type CorpusCategory = "srd" | "multiclass" | "orcbrew";

export type AbilityShortKey = "str" | "dex" | "con" | "int" | "wis" | "cha";

export type AbilityScoresSpec = Record<AbilityShortKey, number>;

export interface ClassLevelSpec {
  classKey: string;
  level: number;
}

export interface SelectionPin {
  path: (string | number)[];
  optionKey: string;
}

export interface CorpusCaseSpec {
  name: string;
  category: CorpusCategory;
  description: string;
  seedOffset: number;
  race: string;
  classes: ClassLevelSpec[];
  abilityScores?: AbilityScoresSpec;
  orcbrew?: string[];
  pins?: SelectionPin[];
}

export const DEFAULT_BASE_SEED = 20140501;
export const CI_CORPUS_SIZE = 60;
export const LARGE_CORPUS_SIZE = 200;

export const SRD_CLASSES = ["barbarian", "bard", "cleric", "druid", "fighter", "monk", "paladin", "ranger", "rogue", "sorcerer", "warlock", "wizard"] as const;

export const SRD_RACES = ["dragonborn", "dwarf", "elf", "gnome", "half-elf", "half-orc", "halfling", "human", "tiefling"] as const;

export const CORPUS_LEVELS = [1, 5, 11, 20] as const;

const ABILITY_ORDER: readonly AbilityShortKey[] = ["str", "dex", "con", "int", "wis", "cha"];

// Multiclass ability prerequisites (>= 13). Fighter requires STR or DEX and is handled separately in multiclassAbilityScores.
const CLASS_PREREQS: Record<string, readonly AbilityShortKey[]> = {
  barbarian: ["str"],
  bard: ["cha"],
  cleric: ["wis"],
  druid: ["wis"],
  monk: ["dex", "wis"],
  paladin: ["str", "cha"],
  ranger: ["dex", "wis"],
  rogue: ["dex"],
  sorcerer: ["cha"],
  warlock: ["cha"],
  wizard: ["int"],
};

const STANDARD_ARRAY = [15, 14, 13, 12, 10, 8] as const;

/**
 * Builds ability scores that satisfy every multiclass prerequisite (`>= 13`) for the given classes.
 * Uses the standard array when 3 or fewer prerequisite abilities are needed, and raises extra
 * required abilities to 13 when a triple-class requires 4 or more abilities.
 */
export function multiclassAbilityScores(classes: readonly ClassLevelSpec[]): AbilityScoresSpec {
  const required = new Set<AbilityShortKey>();
  for (const { classKey } of classes) {
    if (classKey === "fighter") continue;
    for (const ability of CLASS_PREREQS[classKey] ?? []) {
      required.add(ability);
    }
  }
  const hasFighter = classes.some((entry) => entry.classKey === "fighter");
  if (hasFighter && !required.has("str") && !required.has("dex")) {
    required.add("str");
  }

  const ordered = [...ABILITY_ORDER.filter((ability) => required.has(ability)), ...ABILITY_ORDER.filter((ability) => !required.has(ability))];

  const scores = {} as AbilityScoresSpec;
  for (let i = 0; i < ordered.length; i++) {
    const ability = ordered[i];
    const base = STANDARD_ARRAY[i];
    scores[ability] = required.has(ability) && base < 13 ? 13 : base;
  }
  return scores;
}

function buildSrdCases(): CorpusCaseSpec[] {
  const cases: CorpusCaseSpec[] = [];
  let seedOffset = 1;

  for (let classIndex = 0; classIndex < SRD_CLASSES.length; classIndex++) {
    const classKey = SRD_CLASSES[classIndex];
    for (let levelIndex = 0; levelIndex < CORPUS_LEVELS.length; levelIndex++) {
      const level = CORPUS_LEVELS[levelIndex];
      const race = SRD_RACES[(classIndex + levelIndex) % SRD_RACES.length];
      cases.push({
        name: `srd-${classKey}-${level}-${race}`,
        category: "srd",
        description: `Level ${level} ${race} ${classKey} (SRD autofill).`,
        seedOffset: seedOffset++,
        race,
        classes: [{ classKey, level }],
      });
    }
  }

  return cases;
}

function buildMulticlassCases(): CorpusCaseSpec[] {
  const defs: Array<{
    name: string;
    description: string;
    race: string;
    classes: ClassLevelSpec[];
  }> = [
    {
      name: "mc-fighter-3-wizard-2",
      description: "Half-elf fighter 3 / wizard 2 multiclass (martial and arcane spellcasting).",
      race: "half-elf",
      classes: [
        { classKey: "fighter", level: 3 },
        { classKey: "wizard", level: 2 },
      ],
    },
    {
      name: "mc-cleric-3-bard-2",
      description: "Dragonborn cleric 3 / bard 2 multiclass (combined full-caster slots, Channel Divinity, Bardic Inspiration).",
      race: "dragonborn",
      classes: [
        { classKey: "cleric", level: 3 },
        { classKey: "bard", level: 2 },
      ],
    },
    {
      name: "mc-warlock-2-sorcerer-3",
      description: "Tiefling warlock 2 / sorcerer 3 multiclass (Pact Magic, Spellcasting, Sorcery Points).",
      race: "tiefling",
      classes: [
        { classKey: "warlock", level: 2 },
        { classKey: "sorcerer", level: 3 },
      ],
    },
    {
      name: "mc-paladin-6-warlock-5",
      description: "Human paladin 6 / warlock 5 multiclass (half-caster, Pact Magic, Lay on Hands).",
      race: "human",
      classes: [
        { classKey: "paladin", level: 6 },
        { classKey: "warlock", level: 5 },
      ],
    },
    {
      name: "mc-rogue-4-ranger-4-fighter-3",
      description: "Elf rogue 4 / ranger 4 / fighter 3 triple-class build.",
      race: "elf",
      classes: [
        { classKey: "rogue", level: 4 },
        { classKey: "ranger", level: 4 },
        { classKey: "fighter", level: 3 },
      ],
    },
    {
      name: "mc-barbarian-10-druid-10",
      description: "Half-orc barbarian 10 / druid 10 level-20 multiclass (Rage, Fast Movement, Wild Shape).",
      race: "half-orc",
      classes: [
        { classKey: "barbarian", level: 10 },
        { classKey: "druid", level: 10 },
      ],
    },
  ];

  return defs.map((def, index) => ({
    ...def,
    category: "multiclass",
    seedOffset: 101 + index,
    abilityScores: multiclassAbilityScores(def.classes),
  }));
}

function buildOrcbrewCases(): CorpusCaseSpec[] {
  return [
    {
      name: "orcbrew-warlock-test-drow-5",
      category: "orcbrew",
      description: "Level 5 Drow warlock with Spy background and Keen Mind feat from warlock-test-content.orcbrew.",
      seedOffset: 201,
      race: "elf",
      classes: [{ classKey: "warlock", level: 5 }],
      orcbrew: ["warlock-test-content.orcbrew"],
      pins: [
        { path: ["race", "elf", "subrace"], optionKey: "dark-elf-drow-" },
        { path: ["background"], optionKey: "spy" },
        { path: ["class", "warlock", "levels", "level-4", "asi-or-feat"], optionKey: "feat" },
        { path: ["feats"], optionKey: "keen-mind" },
      ],
    },
    {
      name: "orcbrew-scaled-uses-tidecaller-7",
      category: "orcbrew",
      description: "Level 7 Tidecaller Wave Guard fighter with Stormcaller and Sea Legs feats from scaled-uses.orcbrew.",
      seedOffset: 202,
      race: "tidecaller",
      classes: [{ classKey: "fighter", level: 7 }],
      orcbrew: ["scaled-uses.orcbrew"],
      pins: [
        { path: ["class", "fighter", "levels", "level-3", "martial-archetype"], optionKey: "wave-guard" },
        { path: ["class", "fighter", "levels", "level-4", "asi-or-feat"], optionKey: "feat" },
        { path: ["feats"], optionKey: "stormcaller" },
        { path: ["class", "fighter", "levels", "level-6", "asi-or-feat"], optionKey: "feat" },
        { path: ["feats"], optionKey: "sea-legs" },
      ],
    },
    {
      name: "orcbrew-mezzoloth-warlock-5",
      category: "orcbrew",
      description: "Level 5 Mezzoloth warlock with racial spells and traits from community-mezzoloth-race.orcbrew.",
      seedOffset: 203,
      race: "mezzoloth",
      classes: [{ classKey: "warlock", level: 5 }],
      orcbrew: ["community-mezzoloth-race.orcbrew"],
    },
    {
      name: "orcbrew-star-elf-ranger-5",
      category: "orcbrew",
      description: "Level 5 Star Elf ranger with level-gated racial spells from community-dandwiki-star-elf.orcbrew.",
      seedOffset: 204,
      race: "elf",
      classes: [{ classKey: "ranger", level: 5 }],
      orcbrew: ["community-dandwiki-star-elf.orcbrew"],
      pins: [{ path: ["race", "elf", "subrace"], optionKey: "star-elf" }],
    },
    {
      name: "orcbrew-gmbinder-divergent-sorcerer-6",
      category: "orcbrew",
      description: "Level 6 human Divergent Soul sorcerer with plugin quirks and spells from community-gmbinder-homebrew.orcbrew.",
      seedOffset: 205,
      race: "human",
      classes: [{ classKey: "sorcerer", level: 6 }],
      orcbrew: ["community-gmbinder-homebrew.orcbrew"],
      pins: [{ path: ["class", "sorcerer", "levels", "level-1", "sorcerous-origin"], optionKey: "divergent-soul" }],
    },
    {
      name: "orcbrew-duplicate-external-b-artificer-5",
      category: "orcbrew",
      description: "Level 5 Ironwrought Envoy Alchemist artificer from duplicate-external-b.orcbrew.",
      seedOffset: 206,
      race: "ironwrought",
      classes: [{ classKey: "artificer", level: 5 }],
      orcbrew: ["duplicate-external-b.orcbrew"],
      pins: [
        { path: ["race", "ironwrought", "subrace"], optionKey: "envoy" },
        { path: ["class", "artificer", "levels", "level-3", "artificer-specialization"], optionKey: "alchemist" },
      ],
    },
  ];
}

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(rng: () => number, items: readonly T[]): T {
  return items[Math.floor(rng() * items.length)];
}

function randomInt(rng: () => number, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1));
}

interface ExtraOrcbrewTemplate {
  tag: string;
  orcbrew: string[];
  race: string;
  classKey: string;
  minLevel: number;
  pins: SelectionPin[];
}

const EXTRA_ORCBREW_TEMPLATES: readonly ExtraOrcbrewTemplate[] = [
  {
    tag: "gmbinder-waves",
    orcbrew: ["community-gmbinder-homebrew.orcbrew"],
    race: "dwarf",
    classKey: "cleric",
    minLevel: 3,
    pins: [{ path: ["class", "cleric", "levels", "level-1", "divine-domain"], optionKey: "waves-domain" }],
  },
  {
    tag: "gmbinder-ethereal",
    orcbrew: ["community-gmbinder-homebrew.orcbrew"],
    race: "tiefling",
    classKey: "sorcerer",
    minLevel: 3,
    pins: [{ path: ["class", "sorcerer", "levels", "level-1", "sorcerous-origin"], optionKey: "ethereal-soul" }],
  },
  {
    tag: "artillerist-juggernaut",
    orcbrew: ["duplicate-external-b.orcbrew"],
    race: "ironwrought",
    classKey: "artificer",
    minLevel: 3,
    pins: [
      { path: ["race", "ironwrought", "subrace"], optionKey: "juggernaut" },
      { path: ["class", "artificer", "levels", "level-3", "artificer-specialization"], optionKey: "artillerist" },
    ],
  },
  {
    tag: "tidecaller-wave-guard",
    orcbrew: ["scaled-uses.orcbrew"],
    race: "tidecaller",
    classKey: "fighter",
    minLevel: 3,
    pins: [{ path: ["class", "fighter", "levels", "level-3", "martial-archetype"], optionKey: "wave-guard" }],
  },
  {
    tag: "mezzoloth",
    orcbrew: ["community-mezzoloth-race.orcbrew"],
    race: "mezzoloth",
    classKey: "barbarian",
    minLevel: 1,
    pins: [],
  },
  {
    tag: "star-elf",
    orcbrew: ["community-dandwiki-star-elf.orcbrew"],
    race: "elf",
    classKey: "druid",
    minLevel: 3,
    pins: [{ path: ["race", "elf", "subrace"], optionKey: "star-elf" }],
  },
  {
    tag: "drow-spy",
    orcbrew: ["warlock-test-content.orcbrew"],
    race: "elf",
    classKey: "rogue",
    minLevel: 1,
    pins: [
      { path: ["race", "elf", "subrace"], optionKey: "dark-elf-drow-" },
      { path: ["background"], optionKey: "spy" },
    ],
  },
];

function buildExtraCase(index: number, rng: () => number): CorpusCaseSpec {
  const tag = String(index + 1).padStart(3, "0");
  const seedOffset = 1001 + index;
  const bucket = index % 10;

  if (bucket < 6) {
    const classKey = pick(rng, SRD_CLASSES);
    const race = pick(rng, SRD_RACES);
    const level = randomInt(rng, 1, 20);
    return {
      name: `local-${tag}-srd-${classKey}-${level}-${race}`,
      category: "srd",
      description: `Local extra SRD case: level ${level} ${race} ${classKey}.`,
      seedOffset,
      race,
      classes: [{ classKey, level }],
    };
  }

  if (bucket < 9) {
    const race = pick(rng, SRD_RACES);
    const classCount = bucket === 8 ? 3 : 2;
    const chosen: string[] = [];
    while (chosen.length < classCount) {
      const candidate = pick(rng, SRD_CLASSES);
      if (!chosen.includes(candidate)) chosen.push(candidate);
    }
    const totalLevel = randomInt(rng, classCount + 1, 20);
    let remaining = totalLevel - classCount;
    const classes: ClassLevelSpec[] = chosen.map((classKey, i) => {
      const extra = i === chosen.length - 1 ? remaining : randomInt(rng, 0, remaining);
      remaining -= extra;
      return { classKey, level: 1 + extra };
    });
    const label = classes.map((entry) => `${entry.classKey}-${entry.level}`).join("-");
    return {
      name: `local-${tag}-mc-${label}`,
      category: "multiclass",
      description: `Local extra multiclass case: ${race} ${classes.map((entry) => `${entry.classKey} ${entry.level}`).join(" / ")}.`,
      seedOffset,
      race,
      classes,
      abilityScores: multiclassAbilityScores(classes),
    };
  }

  const template = pick(rng, EXTRA_ORCBREW_TEMPLATES);
  const level = randomInt(rng, template.minLevel, 20);
  return {
    name: `local-${tag}-orcbrew-${template.tag}-${level}`,
    category: "orcbrew",
    description: `Local extra .orcbrew case: level ${level} ${template.race} ${template.classKey} (${template.orcbrew.join(", ")}).`,
    seedOffset,
    race: template.race,
    classes: [{ classKey: template.classKey, level }],
    orcbrew: template.orcbrew,
    pins: template.pins,
  };
}

/** Returns the 60 curated CI corpus case specifications. */
export function curatedCorpusCases(): CorpusCaseSpec[] {
  return [...buildSrdCases(), ...buildMulticlassCases(), ...buildOrcbrewCases()];
}

/**
 * Returns `size` deterministic corpus cases.
 * Sizes up to 60 are a prefix of the curated CI corpus; larger sizes append deterministic extra cases.
 */
export function buildCorpusCases(size: number): CorpusCaseSpec[] {
  if (!Number.isInteger(size) || size <= 0) {
    throw new Error(`Corpus size must be a positive integer, got ${String(size)}.`);
  }
  const curated = curatedCorpusCases();
  if (size <= curated.length) {
    return curated.slice(0, size);
  }
  const extraCount = size - curated.length;
  const rng = mulberry32(0x2014c0de);
  const extras: CorpusCaseSpec[] = [];
  for (let i = 0; i < extraCount; i++) {
    extras.push(buildExtraCase(i, rng));
  }
  return [...curated, ...extras];
}
