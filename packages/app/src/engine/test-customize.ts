// Shared helpers of the Customize tests of custom.ts: the parts of the build that a test compares, and the save of a copy.
import { evaluationOf, type UnbuiltCharacter } from "./character-2014.ts";
import { type CopiedType, characterContent, newCopy, saveCopy } from "./custom.ts";
import type { Content } from "./engine.ts";
import type { Entity2014 } from "./engine-2014.ts";
import { storedItems } from "./equipment.ts";

/** The content with no homebrew: the SRD only. */
export const SRD: Content = { homebrew: undefined };

export const buildWith = (entity: Entity2014, content: Content, custom?: object) => evaluationOf(entity, characterContent(content, custom));

/** The items of a background in the list, as "ink" or "gp ×10". The class of fighter-20 has no starting mark on its items. */
const startingItems = (entity: Entity2014, list: Parameters<typeof storedItems>[1]) =>
  storedItems(entity, list)
    .filter(({ starting }) => starting)
    .map(({ key, quantity }) => (quantity === 1 ? key : `${key} ×${quantity}`))
    .sort();

/** What the sheet shows of a background: the background, its skills, its tools, the count of the language picks, its starting equipment and its features. */
export function backgroundParts(entity: Entity2014, content: Content, custom?: object) {
  const { built, selections, contributions } = buildWith(entity, content, custom);
  const ofBackground = ({ grant }: { grant?: { recordType?: string } }) => grant?.recordType === "backgrounds";
  return {
    background: built.background,
    skills: (contributions.skillProficiencies ?? [])
      .filter(ofBackground)
      .flatMap(({ grant }) => grant?.grantKey?.replace("skill:", "") ?? [])
      .sort(),
    tools: [...built.toolProficiencies].sort(),
    languages: selections.find((s) => s.key === "languages")?.max ?? 0,
    equipment: startingItems(entity, "equipment"),
    gold: startingItems(entity, "treasure"),
    features: built.features.flatMap(({ id, name }) => (id.startsWith("background/") ? [name] : [])),
  };
}

/** What the sheet shows of a race: the race, the ability scores, the speed, darkvision, the proficiencies, the resistances and the features with their uses. */
export function raceParts(entity: Entity2014, content: Content, custom?: object) {
  const { built } = buildWith(entity, content, custom);
  return {
    race: built.race,
    subrace: built.subrace,
    abilities: built.abilities,
    speed: built.speed,
    darkvision: built.darkvision,
    hitPoints: built.maxHitPoints,
    languages: [...built.languages].sort(),
    skills: [...built.skillProficiencies].sort(),
    tools: [...built.toolProficiencies].sort(),
    weapons: [...built.weaponProficiencies].sort(),
    resistances: built.resistances,
    features: built.features.filter(({ id }) => /^(sub)?race\//.test(id)).map(({ name, uses }) => ({ name, uses: uses?.amount ?? null })),
  };
}

/** The save of a copy with no edits of the option at the path, as the dialog does it. */
export function noEditCopy({ entity }: Pick<UnbuiltCharacter, "entity">, contentType: CopiedType, path: string[], name: string, content = SRD) {
  const item = newCopy(content, contentType, path.at(-1) as string, name);
  if (item === undefined) throw new Error(`No content has ${path.at(-1)}`);
  return { item, saved: saveCopy(entity, undefined, content, { contentType, path, item }) };
}
