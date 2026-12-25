// What the parts of the builder page share: the status toast (docs/design/character-builder.md, "No layout shift"),
// and for the open step, the heading name of each section and where the character's picks come from (ORC-343). It
// is a module of its own, so that selection-heading.tsx and the control of a selection can read it without an import
// cycle with Builder.tsx.
import { Toast, type ToastAction, type ToastProps, type ToastTone } from "@orc-alchemy/ui";
import { createContext, type ReactNode, type RefObject, useCallback, useContext, useMemo, useState } from "react";
import { type BuilderSelection, type BuilderStep, FEATS_STEP, PROFICIENCIES_STEP, type StepName } from "../engine/builder.ts";
import { proficiencySectionNames } from "../engine/proficiencies.ts";
import { featSectionNames, fixedSources, type ProficiencySources, pickSources, sectionNames, type TopSource, topSources } from "../engine/selection-control.ts";
import { LEVEL_UP_NOTE, type LevelUpNoteState, levelUpToastNote, useLevelUpNote } from "../level-up/level-up-note.ts";
import { useBuilderEvaluation } from "../state/builder-character.tsx";

/**
 * Shows a text in the status toast of the builder page (spec, "No layout shift"): a text that comes and goes, for
 * example the result of an action or a refusal of the engine. Each call shows the text again, also the same text. ""
 * hides it. A refusal has the tone "error", which shows on a red note (ORC-372). `action` is the button of the text,
 * such as Undo of a removed item (ORC-565); the next text drops it.
 */
type Say = (text: string, tone?: ToastTone, action?: ToastAction) => void;
const BuilderStatus = createContext<Say>(() => {});

/** The function that shows a text in the status toast of the builder. Outside the builder it does nothing. */
export const useBuilderStatus = () => useContext(BuilderStatus);

/** The end of the Level up popup of a class block, and its cover of the note (useLevelUpNote). */
const BuilderLevelUp = createContext<Pick<LevelUpNoteState, "end" | "cover">>({ end: () => {}, cover: () => {} });

/** What a Level up button of the builder gives its popup (ORC-607). Outside the builder it does nothing. */
export const useBuilderLevelUp = () => useContext(BuilderLevelUp);

/** The text of a status toast as its props, and the function that shows a text in it. */
function useStatusText() {
  // Each text has a new key, so the toast shows a text that is the same as the last one again.
  const [status, setStatus] = useState<Pick<ToastProps, "status" | "statusKey" | "tone" | "action">>({ status: "", statusKey: 0 });
  const say = useCallback<Say>((text, tone, action) => setStatus((last) => ({ status: text, statusKey: last.statusKey + 1, tone, action })), []);
  return { status, say };
}

/**
 * A status toast (ui `Toast`) for the texts that `useBuilderStatus` gives in `children`. It is at the top of the screen
 * and takes no space in the page. Its text is a polite live region (role status).
 */
export function BuilderStatusToast({ children }: { children: ReactNode }) {
  const { status, say } = useStatusText();
  return (
    <BuilderStatus.Provider value={say}>
      {children}
      <Toast {...status} />
    </BuilderStatus.Provider>
  );
}

/**
 * The status toast of the builder page: BuilderStatusToast, with the note of a new level from `useBuilderLevelUp` above
 * the text (ORC-607). `heading` gets the focus after a click on a button of the toast when the element that had it is
 * gone, for example with the class that Undo removes.
 */
export function BuilderPageToast({ heading, children }: { heading: RefObject<HTMLElement | null>; children: ReactNode }) {
  const { status, say } = useStatusText();
  const { note, end, cover } = useLevelUpNote("updateWithCustom", say);
  const levelUp = useMemo(() => ({ end, cover }), [end, cover]);
  return (
    <BuilderStatus.Provider value={say}>
      <BuilderLevelUp.Provider value={levelUp}>{children}</BuilderLevelUp.Provider>
      <Toast {...status} note={note && levelUpToastNote(note)} noteName={LEVEL_UP_NOTE} fallbackFocus={heading} />
    </BuilderStatus.Provider>
  );
}

/** What the builder tells the sections of the open step. */
export interface StepFrame {
  /** The name of the open step. Its title is the h2 of the page. */
  step: StepName | undefined;
  /** All the steps of the builder, for a part that names the step of a pick, such as the other-steps list. */
  steps: BuilderStep[];
  /** The heading name of each section of the open step (sectionNames). A selection that is not in it has its own name. */
  names: Map<BuilderSelection, string>;
  /** The selected race, background and classes of the whole character, on all steps (topSources). */
  tops: TopSource[];
  /** Where the skills, the tools and the languages of the character come from: fixed sources, and picks on all steps. */
  sources: ProficiencySources;
}

const EMPTY_FRAME: StepFrame = { step: undefined, steps: [], names: new Map(), tops: [], sources: { fixed: new Map(), picks: new Map() } };

const StepFrameContext = createContext<StepFrame>(EMPTY_FRAME);

/**
 * The frame for the sections of `step`, the open step of `steps`, in `children`. The heading names come from the open
 * step, and the sources from all the steps.
 */
export function StepFrameProvider({ steps, step, children }: { steps: BuilderStep[]; step: BuilderStep | undefined; children: ReactNode }) {
  const tops = useMemo(() => topSources(steps), [steps]);
  const { contributions } = useBuilderEvaluation();
  const sources = useMemo(() => ({ fixed: fixedSources(contributions ?? {}, steps), picks: pickSources(steps) }), [contributions, steps]);
  // The sections of the Proficiencies step each name their source: "Skills: Fighter" (ORC-346).
  // The feat sections each name their source too: "Feats: Variant Human" (ORC-352).
  const names = useMemo(() => {
    const selections = step?.selections ?? [];
    if (step?.name === PROFICIENCIES_STEP) return proficiencySectionNames(selections);
    return step?.name === FEATS_STEP ? featSectionNames(selections) : sectionNames(selections);
  }, [step]);
  const stepName = step?.name;
  const frame = useMemo(() => ({ step: stepName, steps, names, tops, sources }), [stepName, steps, names, tops, sources]);
  return <StepFrameContext.Provider value={frame}>{children}</StepFrameContext.Provider>;
}

/** Opens a step of the builder, as Next and Back do: the focus goes to the step title. */
const OpenStep = createContext<(step: StepName) => void>(() => {});

/** Gives `open` to the parts in `children` that open a step, such as the line of an "Ability Score Improvement or Feat" row. */
export function OpenStepProvider({ open, children }: { open: (step: StepName) => void; children: ReactNode }) {
  return <OpenStep.Provider value={open}>{children}</OpenStep.Provider>;
}

/** The function that opens a step of the builder. Outside the builder it does nothing. */
export const useOpenStep = () => useContext(OpenStep);

/** The frame of the open step. Outside the builder, no section has another name and no pick has a source. */
export const useStepFrame = () => useContext(StepFrameContext);

/** The heading name of the selection on the open step: its name, with its sources when another section has the name. */
export function useSectionName(selection: BuilderSelection): string {
  const name = useStepFrame().names.get(selection) ?? selection.name;
  const prefix = useContext(SectionGroup)?.prefix ?? "";
  return prefix && name.startsWith(prefix) && name.length > prefix.length ? name.slice(prefix.length) : name;
}

/**
 * A group of sections under one heading, such as "Starting equipment" on the Equipment step (ORC-506): the start of the
 * section names that the group heading already says, which the section headings leave out ("Starting Equipment: Armor"
 * is "Armor"). Null outside a group. In a group, the option cards are compact: as wide as their names, in a line that
 * wraps. `removed` are the picks with the mark "Removed" (pickKey of items/removed-mark.ts, ORC-565).
 */
const SectionGroup = createContext<{ prefix: string; removed: ReadonlySet<string> } | null>(null);

/** The sections in `children` are a group under a heading: their headings are h4 and leave out `prefix`, and their cards are compact. */
export function SectionGroupProvider({ prefix, removed, children }: { prefix: string; removed: ReadonlySet<string>; children: ReactNode }) {
  const group = useMemo(() => ({ prefix, removed }), [prefix, removed]);
  return (
    <SectionLevelProvider level={4}>
      <SectionGroup.Provider value={group}>{children}</SectionGroup.Provider>
    </SectionLevelProvider>
  );
}

/** True for option cards as wide as their names, in a line that wraps (SectionGroupProvider). */
export const useCompactCards = () => useContext(SectionGroup) !== null;

/** The picks of the group whose items the Inventory does not have (SectionGroupProvider); null outside a group. */
export const useRemovedPicks = () => useContext(SectionGroup)?.removed ?? null;

/**
 * True when `name` is the name of the open step, for example the section "Race" on the Race step. The step title
 * already shows that name, so a section heading does not show it again (ORC-429): the name is for a screen reader only.
 */
export function useRepeatsStep(name: string): boolean {
  return useStepFrame().step === name;
}

/** The level of the section headings: 3 by default, under the step title, and 4 under a group heading. */
const SectionLevel = createContext<3 | 4>(3);

/** The section headings in `children` are at `level`: 4 under a group heading, as on the Proficiencies step. */
export function SectionLevelProvider({ level, children }: { level: 3 | 4; children: ReactNode }) {
  return <SectionLevel.Provider value={level}>{children}</SectionLevel.Provider>;
}

/** The level of the section headings here: 3 under the step title, or 4 under a group heading (SectionLevelProvider). */
export const useSectionLevel = () => useContext(SectionLevel);
