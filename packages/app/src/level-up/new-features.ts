// The new features of a level with their full texts (ORC-609, docs/design/level-up.md "New features"): the picks of the
// player, the new features of the sheet, and the gains of the class text that have no entry on the sheet. The texts come
// from compendium/option-text.ts.
import {
  classOptionText,
  featText,
  invocationText,
  isPackChoice,
  type LevelTexts,
  type OptionText,
  placeText,
  type SrdPlace,
  srdFeatures,
  srdOptionName,
  srdPlace,
  subclassText,
  type TextSources,
} from "../compendium/option-text.ts";
import { plainName, type SrdFeature } from "../compendium/srd-text.ts";
import { isFeatSelection } from "../components/FeatPick.tsx";
import { isInvocations } from "../components/InvocationPick.tsx";
import type { BuilderOption, BuilderSelection } from "../engine/builder.ts";
import { isSubclass } from "../engine/class-choices.ts";
import { subclassDescription } from "../engine/class-detail.ts";
import type { LevelUpChoice } from "../engine/level-up.ts";
import type { SheetFeature } from "../engine/sheet.ts";
import { isChoiceName } from "../engine/sheet-changes.ts";
import type { Replaced } from "../engine/sheet-changes-spells.ts";
import type { LevelUpFrame } from "./frame.ts";

/** A new feature of the Summary. It has no text only when neither the files, a pack nor the sheet has one. */
export interface NewFeature {
  name: string;
  text?: OptionText;
}

/** A new feature with its place in the class text, for the order of the list. A feature that is not in it comes last. */
type Placed = NewFeature & { at: number };

const LAST = Number.POSITIVE_INFINITY;

/** Features of the class text that are only a choice, with a name that is not that of the choice of the builder. */
const OTHER_CHOICES = ["additional fighting style", "bonus cantrip"];

export type NewFeaturesFrame = Pick<LevelUpFrame, "after" | "classKey" | "level" | "choices"> & {
  /** The replacements of the level: a new invocation that replaced one is in Spells and slots. */
  replaced: readonly Replaced[];
};

/** The new features, in the order of the class text. `sheet` has the new features of the sheet (sheetChanges). */
export function newFeatures(sheet: readonly SheetFeature[], frame: NewFeaturesFrame, texts: LevelTexts, packs: Omit<TextSources, "srd">): NewFeature[] {
  const { after, classKey, level, choices, replaced } = frame;
  const sources = { ...packs, srd: texts.srd };
  const srd = srdFeatures(sources, classKey, after.built.levels[classKey].subclass ?? undefined);
  const all = [...srd.ofClass, ...srd.ofSubclass];
  const nameAt = (name: string) => {
    const at = all.findIndex((feature) => plainName(feature.name) === plainName(name));
    return at < 0 ? LAST : at;
  };

  const found = levelPicks(choices, sources, texts);
  const came = replaced.filter(({ kind }) => kind === "invocation").map(({ now }) => now.name);
  const isReplacement = ({ name, source }: SheetFeature) => source.kind === "class" && came.some((picked) => isNameOf(name, picked));
  const left = sheet.filter((feature) => !isReplacement(feature) && !found.some((pick) => pick.text !== undefined && isFeatureOf(feature, pick)));
  // A pick shows one time: with its text, or else as its features with the text of the sheet, or else by its name alone.
  const picks = found.filter((pick) => pick.text !== undefined || !left.some((feature) => isFeatureOf(feature, pick)));
  const isOfClass = ({ source }: SheetFeature) => source.kind === "class" && source.key === classKey;
  const isOfSubclass = ({ source }: SheetFeature) => source.kind === "class" && source.subclass !== undefined;
  const placed = left.map((feature) => ({
    feature,
    // A subclass of a pack can have a feature with the name of a class feature.
    place: isOfClass(feature) ? srdPlace(isOfSubclass(feature) ? srd.ofSubclass : all, feature.name) : undefined,
  }));
  const shown = new Set(placed.flatMap(({ place }) => (place && !place.part ? [place.feature] : [])));
  const gains = all.filter((feature) => feature.level === level && !shown.has(feature) && !isOnlyChoice(feature, choices, texts.srd?.subclassTitle));
  const partsOf = (of: SrdFeature) => placed.flatMap(({ place }) => (place?.feature === of && place.part ? [place.part] : []));
  const atPlace = (place: SrdPlace): Placed => ({
    name: place.feature.name,
    text: placeText(place, partsOf(place.feature)),
    at: all.indexOf(place.feature),
  });

  const entries: Placed[] = [
    // First its feature, then the parts of it that have an entry of their own.
    ...picks.map(({ option, choice, srdName, text }) => ({ name: srdName ?? option.name, text, at: nameAt(choice.name) })),
    ...[...shown, ...gains].map((feature) => atPlace({ feature })),
    ...placed.flatMap(({ feature, place }) => {
      if (place === undefined) return [{ name: feature.name, text: sheetText(feature), at: LAST }];
      return place.part ? [{ ...atPlace(place), name: feature.name }] : [];
    }),
  ];
  return entries.sort((a, b) => (a.at === b.at ? 0 : a.at - b.at)).map(({ name, text }) => ({ name, text }));
}

const sheetText = ({ text }: SheetFeature): OptionText | undefined => (text === "" ? undefined : { from: "pack", text });

/** A pick of the level that shows as a feature. */
interface LevelPick {
  choice: BuilderSelection;
  option: BuilderOption;
  /** The name of the option in the SRD text, when it has its text there. */
  srdName?: string;
  text?: OptionText;
}

/** The picks that show as features: the feats, the subclass, the invocations, and the options of the other class choices. */
const levelPicks = (choices: readonly LevelUpChoice[], sources: TextSources, texts: LevelTexts): LevelPick[] =>
  choices.flatMap(({ selection: choice, page }) =>
    choice.options
      .filter((option) => option.selected)
      .flatMap((option): LevelPick[] => {
        if (isFeatSelection(choice)) return [{ choice, option, text: featText(sources, texts.feats, option.key) }];
        if (isInvocations(choice)) return [{ choice, option, text: invocationText(sources, texts.invocations, option.key)?.text }];
        return page === "class-choices" && choice.actualPath[0] === "class" ? classPick(choice, option, sources) : [];
      }),
  );

/** The pick of a class choice, or nothing for a pick that is not a feature. */
function classPick(choice: BuilderSelection, option: BuilderOption, sources: TextSources): LevelPick[] {
  if (isSubclass(choice)) {
    // The sentence of an SRD subclass is not in the class file.
    const description = subclassText(sources, option.key)?.description ?? subclassDescription(option.key);
    return [{ choice, option, text: description === "" ? undefined : { from: "pack", text: description } }];
  }
  const text = classOptionText(sources, choice, option);
  // An option of the engine with no text, such as a favored terrain, is in the text of a feature or in another group.
  if (text === undefined && !isPackChoice(sources, choice)) return [];
  const srdName = text?.from === "srd" && sources.srd ? srdOptionName(sources.srd, option.name) : undefined;
  return [{ choice, option, srdName, text }];
}

/**
 * True for a feature that the engine makes of the pick. The engine puts the name of the choice before or after some
 * names, or a part of it: "Pact Boon: Pact of the Tome", "Protection Fighting Style", "Great Weapon Fighting Style".
 */
function isFeatureOf({ name, source, group }: SheetFeature, { choice, option }: LevelPick): boolean {
  if (isFeatSelection(choice)) return source.kind === "feat" && source.key === option.key;
  if (source.kind !== "class" || source.key !== choice.actualPath[1]) return false;
  return isNameOf(name, option.name) || (group?.key === choice.key && plainName(name).startsWith(`${plainName(option.name)} `));
}

/** True for the name of a pick as the engine gives it to a feature, with or without the name of the choice before it. */
const isNameOf = (feature: string, picked: string) => plainName(feature) === plainName(picked) || plainName(feature).endsWith(`: ${plainName(picked)}`);

/** True for a feature of the class text that is only a choice: what the player picks shows in its place. */
function isOnlyChoice({ name }: SrdFeature, choices: readonly LevelUpChoice[], subclassTitle: string | undefined): boolean {
  const names = [...OTHER_CHOICES, ...choices.map(({ selection }) => selection.name), subclassTitle ?? ""].map(plainName);
  return isChoiceName(name) || names.includes(plainName(name));
}
