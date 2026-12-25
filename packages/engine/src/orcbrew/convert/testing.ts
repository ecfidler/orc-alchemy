// What the tests of the converter share: one character on two engines, the
// old one on the stored packs, as recorded, and this one on the converted
// packs, and one form of the facts that both give.
// Spec: docs/design/2014-engine.md ("`.orcbrew` pipeline, conflict
// settlement, and static validation").

import type { Path } from "../../core/entity.ts";
import type { Option, Selection } from "../../core/template.ts";
import { addClass, emptyCharacter, evaluate, select, setClassLevel } from "../../facade.ts";
import type { Pack2014 } from "../../format/srd51-schema.ts";
import { ABILITIES_2014, type AbilityScores2014, type Built2014, type Entity2014 } from "../../rules2014/built.ts";
import { getRecord2014 } from "../../rules2014/evaluate.ts";
import { templateFor2014 } from "../../rules2014/options.ts";
import { setAbilityScores } from "../../rules2014/template.ts";
import { parseOrcbrew } from "../parse.ts";
import { recordedOracle } from "../recorded-oracle.ts";
import type { Homebrew } from "../stored.ts";
import { read } from "../testing.ts";
import { convertHomebrew } from "./index.ts";

/** The packs of a stored library, as the converter takes them. */
export const packsOf = (homebrew: Homebrew) => Object.entries(homebrew).map(([name, plugin]) => ({ format: "orcbrew" as const, name, plugin }));

/** The converted packs of a stored library. */
export const convert = (homebrew: Homebrew) => convertHomebrew(packsOf(homebrew));

/** One choice: the path of the selection, and the key of the option. */
export type Step = readonly [path: Path, key: string];

/** The stored packs of a fixture. A file that is not a library gives no pack. */
export const load = (file: string): Homebrew => parseOrcbrew(read(file), { name: file.replace(/\.orcbrew$/, "") }).data ?? {};

/** The first picks that the selections of an option ask for, through each level of the tree, without the keys to avoid. */
export function firstPicks(packs: readonly Pack2014[], section: string, key: string, avoid: readonly string[] = []): Step[] {
  const find = (selections: readonly Selection<Built2014>[], name: string) => selections.find((selection) => selection.key === name);
  const steps: Step[] = [[[section], key]];
  const walk = (option: Option<Built2014> | undefined, path: Path) => {
    for (const selection of option?.selections ?? []) {
      if (selection.key.startsWith("custom-origin")) continue;
      const at = selection.ref ?? [...path, selection.key];
      // Common is a language that the race of the test can have.
      const free = selection.options.filter(
        (pick) => pick.key !== "common" && !avoid.includes(pick.key) && !steps.some(([to, taken]) => to.join() === at.join() && taken === pick.key),
      );
      for (const pick of free.slice(0, selection.min ?? 0)) {
        steps.push([at, pick.key]);
        walk(pick, [...at, pick.key]);
      }
    }
  };
  const option = find(templateFor2014({ packs }).selections, section)?.options.find((candidate) => candidate.key === key);
  walk(option, [section, key]);
  return steps;
}

/** The classes of the tests, with the average of the Hit Die. A wizard has few proficiencies that hide those of a pack. */
const HIT_DIE = { paladin: 6, wizard: 4 };
type TestClass = keyof typeof HIT_DIE;

// A paladin has a feat at level 4, casts spells, and wears each armor. With
// each score at 15 it satisfies the requirements of a feat.
const LEVELS = [2, 3, 4];
const SCORE = 15;
const featStep = (name: TestClass): Step => [["class", name, "levels", "level-4", "asi-or-feat"], "feat"];

function newCharacter(name: TestClass): Entity2014 {
  const options = { rules: "2014" } as const;
  const scores = Object.fromEntries(ABILITIES_2014.map((ability) => [ability, SCORE])) as unknown as AbilityScores2014;
  const leveled = setClassLevel(addClass(emptyCharacter("2014"), name, options), name, 4, options);
  const withHitPoints = LEVELS.reduce(
    (entity, level) => select(entity, ["class", name, "levels", `level-${level}`, "hit-points"], "average", options),
    leveled,
  );
  return setAbilityScores(withHitPoints, scores, "manual-entry");
}

const attempt = <T>(make: () => T): T | undefined => {
  try {
    return make();
  } catch {
    return undefined;
  }
};

/** The picks of a character for each origin and each feat of the packs. */
export function characters(packs: readonly Pack2014[]): [name: string, steps: Step[]][] {
  const human: Step = [["race"], "human"];
  return packs.flatMap(({ races, subraces, backgrounds, feats }) => [
    ...races.map(({ key }): [string, Step[]] => [key, firstPicks(packs, "race", key)]),
    ...subraces.map(({ raceKey, key }): [string, Step[]] => [
      key,
      [
        [["race"], raceKey],
        [["race", raceKey, "subrace"], key],
      ],
    ]),
    ...backgrounds.map(({ key }): [string, Step[]] => [key, [human, ...firstPicks(packs, "background", key)]]),
    ...feats.map(({ key }): [string, Step[]] => [key, [human, ...firstPicks(packs, "feats", key)]]),
  ]);
}

const answer = recordedOracle("converted-packs");

/**
 * One character of level 4 with the same picks on the two engines: the facts of the sheet of each one. `refused` has the
 * picks that an engine does not take, for example the replacement of a skill that no other source gives: the two engines
 * must refuse the same ones.
 */
export function onBothEngines(caseName: string, packs: readonly Pack2014[], steps: readonly Step[], name: TestClass = "paladin") {
  const ours = { rules: "2014", packs } as const;
  let entity = newCharacter(name);
  const refused: string[] = [];
  for (const [path, key] of [featStep(name), ...steps]) {
    const next = attempt(() => select(entity, path, key, ours));
    if (!next) refused.push([...path, key].join("/"));
    entity = next ?? entity;
  }
  const { built } = evaluate(entity, ours);
  const old = answer<{ facts: Facts; refused: string[] }>(caseName);
  return { built, facts: newFacts(built, packs), refused, old };
}

/** The name of a qualified key of the old engine. */
const bare = (key: string): string => key.slice(key.lastIndexOf("/") + 1);
/** The keys of a list, or of a map with true or a quantity as its values. */
const list = (value: unknown): string[] => [...new Set((Array.isArray(value) ? (value as string[]) : Object.keys(value ?? {})).map(bare))].sort();

/** The features that the character has from the SRD content. */
const OTHER_FEATURES = new Set([
  "Divine Sense",
  "Lay on Hands",
  "Divine Smite",
  "Divine Health",
  "Spellcasting",
  "Channel Divinity",
  "Ability Score Improvement",
  "Sacred Oath",
  "Fighting Style",
  "Arcane Recovery",
  "Arcane Tradition",
  "Keen Senses",
]);

const useText = (name: string, amount: number | undefined, recharge: string) => (amount && amount > 0 ? `${name}: ${amount} per ${recharge}` : name);

const newFeatures = ({ features }: Built2014): string[] =>
  features
    .filter(({ name }) => !OTHER_FEATURES.has(name))
    .map(({ name, uses, section }) => `${section}/${useText(name, uses?.amount as number | undefined, uses?.recharge ?? "none")}`)
    .sort();

export type Facts = ReturnType<typeof newFacts>;

/** The facts of a sheet that the two engines share. */
export function newFacts(built: Built2014, packs: readonly Pack2014[]) {
  const nameOf = (type: "races" | "subraces" | "backgrounds", key: string | null) => (key && getRecord2014(type, key, { packs })?.name) ?? null;
  // The old engine leaves out a weapon of a class of weapons that the character has.
  const weapons = list(built.weaponProficiencies);
  const all = weapons.includes("martial") && weapons.includes("simple");
  // The old engine gives the best formula of each armor, and this engine gives each one.
  const bestAc = new Map<string, number>();
  for (const { armor, shield, ac } of built.armorClassOptions) {
    if (shield === null) bestAc.set(armor ?? "none", Math.max(ac, bestAc.get(armor ?? "none") ?? 0));
  }
  return {
    race: nameOf("races", built.race),
    subrace: nameOf("subraces", built.subrace),
    background: nameOf("backgrounds", built.background),
    abilities: built.abilities,
    speed: built.speed,
    fly: built.speeds.fly ?? 0,
    swim: built.speeds.swim ?? 0,
    darkvision: built.darkvision,
    initiative: built.initiative,
    passivePerception: built.passivePerception,
    maxHitPoints: built.maxHitPoints,
    saves: list(built.savingThrowProficiencies),
    skills: list(built.skillProficiencies),
    expertise: list(built.expertise),
    tools: list(built.toolProficiencies),
    languages: list(built.languages),
    weapons: all ? ["martial", "simple"] : weapons,
    armor: list(built.armorProficiencies),
    resistances: list(built.resistances),
    immunities: list(built.immunities),
    armorClass: [...bestAc].map(([armor, ac]) => `${armor} ${ac}`).sort(),
    dualWield: built.weaponAttacks
      .filter(({ offHandDamage }) => offHandDamage !== undefined)
      .map(({ key }) => key)
      .sort(),
    features: newFeatures(built),
    spells: built.innateSpells.map(({ spell, ability }) => `${spell} ${ability}`).sort(),
  };
}

interface TreeOption {
  key: string;
  selections?: readonly TreeSelection[];
}
/** A selection of the template of either engine. */
export interface TreeSelection {
  key: string;
  min?: number | null;
  max?: number | null;
  ref?: readonly string[] | null;
  options?: readonly TreeOption[];
}

// The two engines give these selections and options differently for the SRD content too: the Custom Origin (ORC-139) is
// only here, and "custom" is only there. There, a selection of subclasses can have no other option.
const isShared = ({ key }: { key: string }): boolean => !key.startsWith("custom-origin") && key !== "custom";
const isSharedSelection = ({ key, options }: TreeSelection): boolean =>
  isShared({ key }) && (key === "levels" || !options?.some(({ key: pick }) => pick === "custom") || options.some(isShared));

/**
 * Each selection and each option below an option, as lines that hold its path, its counts and its store, and with
 * `places` its place too. The levels have no upper limit in the old engine.
 */
export function treeLines(option: TreeOption | undefined, path: readonly string[], { places }: { places: boolean }): string[] {
  return (option?.selections ?? []).filter(isSharedSelection).flatMap(({ key, min, max, ref, options = [] }, place) => {
    const at = [...path, key];
    const counts = `[${min}-${key === "levels" ? "any" : (max ?? "any")}]`;
    return [
      [at.join("/"), ...(places ? [place] : []), counts, (ref ?? at).join("/")].join(" "),
      ...options.filter(isShared).flatMap((pick) => {
        const to = [...at, bare(pick.key)];
        return [to.join("/"), ...(key === "asi-or-feat" ? [] : treeLines(pick, to, { places }))];
      }),
    ];
  });
}

type Section = "race" | "background" | "feats";

const sectionOf = (selections: readonly TreeSelection[], key: string) => selections.find((selection) => selection.key === key)?.options ?? [];

/** The trees of the packs in a section, on the old engine and on this one. `own` has the keys of the items of the packs that a class can have. */
export function trees(caseName: string, packs: readonly Pack2014[], keys: Readonly<Record<Section, readonly string[]>>, own: ReadonlySet<string> = new Set()) {
  const ours = templateFor2014({ packs }).selections as readonly TreeSelection[];
  const linesOf = (selections: readonly TreeSelection[]) =>
    Object.entries(keys)
      .flatMap(([section, wanted]) => {
        const options = sectionOf(selections, section);
        return wanted.flatMap((key) => {
          const option = options.findLast((candidate) => candidate.key === key);
          return [`${section}/${option?.key}`, ...treeLines(option, [section, key], { places: true })];
        });
      })
      .sort();
  /** Each option of a class that is an item of the packs, as the key of its selection and its own key. */
  const classOptions = (selections: readonly TreeSelection[], name: string): string[] => {
    const option = sectionOf(selections, "class").find(({ key }) => key === name);
    const lines = treeLines(option, [], { places: true }).map((line) => line.split("/").slice(-2).join("/"));
    return [...new Set(lines)].filter((line) => !line.includes(" ") && own.has(line.slice(line.lastIndexOf("/") + 1)));
  };
  const old = answer<{ lines: string[]; classes: Record<string, string[]> }>(`the trees of ${caseName}`);
  return {
    old: old.lines,
    here: linesOf(ours),
    /** The options of a class that the old engine has and this one does not. */
    missingFrom: (name: string) => {
      const known = new Set(classOptions(ours, name));
      return old.classes[name].filter((line) => !known.has(line));
    },
  };
}
