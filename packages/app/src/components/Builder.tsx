// The builder (ORC-55): the open character's selections as steps, each selection
// with the control of its rule (ORC-343). Each pick is an engine mutation through useCharacter's update, so it
// autosaves. The step rail, the step title, Back and Next, and the left marks
// are ORC-340 (docs/design/character-builder.md, "The step rail"). The summary
// card beside the step and the full sheet panel are ORC-341 ("The summary card").
import { Button, ButtonLink, NoteCount, SidePanel, SkipButton, StepRail } from "@orc-alchemy/ui";
import { cloneElement, Fragment, type ReactElement, type ReactNode, type RefObject, useEffect, useId, useRef, useState } from "react";
import {
  type BuilderSelection,
  type BuilderStep,
  CLASS_STEP,
  DESCRIPTION_STEP,
  EQUIPMENT_STEP,
  isAlignment,
  NAME_STEP,
  openingStep,
  PROFICIENCIES_STEP,
  remainingByStep,
  type StepName,
  useBuilderSteps,
} from "../engine/builder.ts";
import { choiceSelections, isSubraceChoice } from "../engine/race-step.ts";
import { CUSTOM_KEY } from "../engine/selection-control.ts";
import { useOpenCharacter } from "../state/character.ts";
import { AbilityIncreases, AbilityScores } from "./AbilityScores.tsx";
import { BuilderStatusToast, OpenStepProvider, SectionLevelProvider, StepFrameProvider } from "./builder-context.tsx";
import { CharacterSheet } from "./CharacterSheet.tsx";
import { ClassStep } from "./ClassStep.tsx";
import { customizableFor } from "./CustomizeDialog.tsx";
import { useCustomOrigin } from "./CustomOriginDialog.tsx";
import { Description } from "./Description.tsx";
import { AddItems, Hands, Inventory, StartingEquipment } from "./Equipment.tsx";
import { FeatPick, isFeatSelection } from "./FeatPick.tsx";
import { MainPick, mainPickParts } from "./MainPick.tsx";
import { NameStep } from "./NameStep.tsx";
import { SubraceText } from "./OptionDetail.tsx";
import { ProficienciesStep } from "./ProficienciesStep.tsx";
import { usePhoneTaps } from "./phone-taps.ts";
import { SelectionControl } from "./SelectionControl.tsx";
import { NoSpellsLines, PreparedSpells, SpellStepSelection } from "./Spells.tsx";
import { SummaryCard, SummaryLine } from "./SummaryCard.tsx";
import { Heading } from "./selection-heading.tsx";

/** The name of the builder's Spells step, for example for a link to it (`/build/{id}#spells`, stepHash). */
export const SPELLS_STEP: StepName = "Spells";

/** The one line of a step that has nothing to pick for this character (spec, "The step rail"). */
const EMPTY_LINE: Partial<Record<StepName, string>> = {
  Class: "This character has no class to pick.",
  Background: "This character has no background to pick.",
  Race: "This character has no race to pick.",
  "Ability scores": "This character has no ability score to pick.",
  Proficiencies: "This character has no proficiency to pick.",
  Feats: "This character has no feat to pick.",
  Spells: "This character has no spell to pick.",
  Equipment: "This character has no equipment to pick.",
};

interface BuilderProps {
  /**
   * The name of the step that shows, for example `SPELLS_STEP`. Without it, the first step with picks to make or to
   * remove shows, or Class when no step has one (spec, "The step that opens"): the Edit button of a sheet. A new
   * character opens with `step` NAME_STEP, and then the name field has the focus. A name that is not a step gives the
   * first step.
   */
  step?: string;
  /**
   * With it, the URL holds the step (ORC-434, spec "The step rail"): the builder shows `step`, and gives each change of
   * step to this function, which adds it to the browser history. The browser Back and Forward buttons then move
   * between the steps. `replace` is true for the step that opens when `step` is not given: it takes the place of the
   * URL without a step, so Back does not come back to it. Without it, the builder keeps the step itself, and `step` is
   * only the first one.
   */
  onStepChange?: (step: StepName, replace: boolean) => void;
  /**
   * The link element of "Go to the sheet" on the Description step, for example the router's link to the sheet of the
   * character. Without it, the step has no "Go to the sheet".
   */
  sheetLink?: ReactElement;
}

export function Builder({ step: urlStep, onStepChange, sheetLink }: BuilderProps) {
  const { selections, sheet, content } = useOpenCharacter();
  // The ten steps, with Name and Description. Before the character loads there are no steps at all.
  const steps = useBuilderSteps(selections, content, sheet);
  // Without a step, the step that opens is set when the steps are there, in the same render, so nothing shows before
  // it. The builder keeps it, so a pick that completes the open step does not move to another step.
  const [ownStep, setOwnStep] = useState<string | null>(urlStep ?? null);
  if (!onStepChange && ownStep === null && steps.length > 0) setOwnStep(openingStep(steps));
  // With onStepChange, the URL holds the step. Until the URL has the step that opens, each render reads it again.
  const stepName = onStepChange ? (urlStep ?? (steps.length > 0 ? openingStep(steps) : null)) : ownStep;
  // The URL gets the step that opens, in the place of the URL without a step.
  useEffect(() => {
    if (onStepChange && urlStep === undefined && stepName !== null) onStepChange(stepName as StepName, true);
  }, [onStepChange, urlStep, stepName]);
  const index = Math.max(
    steps.findIndex((s) => s.name === stepName),
    0,
  );
  const step = steps[index];
  // The spells to prepare are picks left in the rail and on the last step, but not for the step that opens (ORC-504).
  const counts = remainingByStep(steps, sheet);
  const rail = steps.map((s, i) => ({ value: s.name, label: s.name, left: counts[i].toDo, over: counts[i].tooMany, dimmed: s.empty }));

  // The phone taps of the builder (ORC-488, index.css).
  usePhoneTaps("builder");

  // After Next, Back, or the browser's Back and Forward, the focus goes to the step title (spec, "Keyboard and screen
  // reader"). After a click on the rail, the focus stays on the rail. The step that opens does not take the focus.
  const title = useRef<HTMLHeadingElement>(null);
  const builder = useRef<HTMLElement>(null);
  const forward = useRef<HTMLButtonElement & HTMLAnchorElement>(null);
  const shown = useRef(stepName);
  const fromRail = useRef(false);
  // The name field gets the focus only when the builder opens on Name, as a new character does.
  const focusName = useRef(urlStep === NAME_STEP);
  useEffect(() => {
    if (stepName !== NAME_STEP) focusName.current = false;
    const before = shown.current;
    shown.current = stepName;
    const rail = fromRail.current;
    fromRail.current = false;
    if (before === null || before === stepName || rail) return;
    title.current?.focus();
  }, [stepName]);
  const go = (to: StepName) => {
    if (to === stepName) return;
    if (onStepChange) onStepChange(to, false);
    else setOwnStep(to);
  };
  const pickOnRail = (to: string) => {
    if (to === stepName) return;
    fromRail.current = true;
    go(to as StepName);
  };

  // The full sheet panel. Its two openers are the button below the summary card and, under 860px, the Sheet button.
  const [sheetOpen, setSheetOpen] = useState(false);

  const back = steps[index - 1];
  // Next skips a step with nothing to pick, which still opens from the rail (ORC-488).
  const next = steps.slice(index + 1).find((s, i, after) => !s.empty || i === after.length - 1);
  // On the last step, the steps that still have picks, as buttons with their marks (ORC-488).
  const open = next ? [] : steps.flatMap((s, i) => (counts[i].toDo > 0 || counts[i].tooMany > 0 ? [{ name: s.name, ...counts[i] }] : []));
  return (
    <BuilderStatusToast>
      <div className="space-y-5">
        {step && <StepRail steps={rail} current={step.name} onStepChange={pickOnRail} />}
        {/* Under 860px, where the summary card does not show, a one-line summary under the rail (ORC-508). */}
        {step && sheet && <SummaryLine sheet={sheet} />}
        {/* The step at the left, and the summary card at the right. At 860px, beside the app rail and the card, the step
        is 338px wide, a little more than the 323px that its controls need. Under 860px the card does not show, so the
        step does not get narrower than its controls (ORC-353). */}
        <div className="grid items-start gap-7 min-[860px]:grid-cols-[minmax(0,1fr)_250px]">
          <section ref={builder} aria-label="Builder" className="min-w-0 space-y-4">
            {/* The heading names of the open step's sections, and where the character's picks come from (ORC-343). */}
            <StepFrameProvider steps={steps} step={step}>
              <OpenStepProvider open={go}>
                {step && (
                  <>
                    <div className="relative flex items-baseline justify-between gap-3 border-b border-rule-strong pb-1.5">
                      <h2 ref={title} tabIndex={-1} className="text-[26px] leading-tight font-semibold">
                        {step.name}
                      </h2>
                      <SkipForward kind={forwardKind(next, sheetLink)} onSkip={() => forward.current?.focus()} />
                      <span className="font-sans text-[12.5px] whitespace-nowrap text-ink-muted">
                        Step {index + 1} of {steps.length}
                      </span>
                    </div>
                    {step.empty && <p className="font-sans text-[13.5px] text-ink-muted">{EMPTY_LINE[step.name]}</p>}
                    {/* A class with a Spellcasting feature and no spells: after the empty line, or at the start of the step (ORC-504). */}
                    {step.name === SPELLS_STEP && <NoSpellsLines selections={step.selections} />}
                    {/* The Proficiencies step has its selections in groups (ORC-346). */}
                    {!step.empty && step.name === PROFICIENCIES_STEP && (
                      <ProficienciesStep step={step} section={(selection) => <Selection selection={selection} />} />
                    )}
                    {/* Alignment is the first field of the Description step (ORC-352). */}
                    {step.name === DESCRIPTION_STEP && <Description alignment={step.selections.find(isAlignment)} />}
                    {!step.empty && step.name !== PROFICIENCIES_STEP && step.selections.map((selection) => stepSection(step, selection))}
                    {step.name === NAME_STEP && <NameStep autoFocus={focusName.current} onEnter={() => go(CLASS_STEP)} />}
                    {/* A class that prepares from its whole list can have no spell to pick, and still spells to prepare. */}
                    {step.name === SPELLS_STEP && <PreparedSpells />}
                    {step.name === EQUIPMENT_STEP && <Hands lists={step.selections.filter(isList)} />}
                    <StepFoot
                      open={open}
                      back={back}
                      next={next}
                      go={go}
                      sheetLink={sheetLink}
                      onOpenSheet={sheet ? () => setSheetOpen(true) : undefined}
                      forward={forward}
                    />
                  </>
                )}
              </OpenStepProvider>
            </StepFrameProvider>
          </section>
          <div className="sticky top-4 max-[860px]:hidden">{sheet && <SummaryCard sheet={sheet} onOpenSheet={() => setSheetOpen(true)} />}</div>
        </div>
      </div>
      {/* The sheet as the preview: the play controls cannot change. */}
      <SidePanel open={sheetOpen && sheet !== null} onOpenChange={setSheetOpen} title="Sheet">
        {sheet && <CharacterSheet sheet={sheet} preview />}
      </SidePanel>
    </BuilderStatusToast>
  );
}

interface StepFootProps {
  open: { name: StepName; toDo: number; tooMany: number }[];
  back: BuilderStep | undefined;
  next: BuilderStep | undefined;
  go: (to: StepName) => void;
  sheetLink: BuilderProps["sheetLink"];
  /** Opens the sheet panel; undefined before the character has a sheet. */
  onOpenSheet: (() => void) | undefined;
  /** Gets the forward control, Next or "Go to the sheet", for "Skip to Next". */
  forward: RefObject<HTMLButtonElement & HTMLAnchorElement>;
}

/** The foot of the open step: the steps with picks left on the last step, then Back, Sheet and Next. */
function StepFoot({ open, back, next, go, sheetLink, onOpenSheet, forward }: StepFootProps) {
  // On the last step, a button for each step with picks left, with its mark, above Back and "Go to the sheet". Nothing
  // shows when no pick is left (ORC-488).
  const kind = forwardKind(next, sheetLink);
  return (
    <div className="space-y-3 border-t border-rule pt-3 max-[720px]:border-t-0 max-[720px]:pt-0">
      {open.length > 0 && (
        <ul aria-label="Steps with picks left" className="flex flex-wrap gap-2">
          {open.map((s) => (
            <li key={s.name}>
              <Button aria-label={pickWords(s.name, s.toDo, s.tooMany)} onClick={() => go(s.name)}>
                {s.name}
                {s.toDo > 0 && <NoteCount>{s.toDo}</NoteCount>}
                {s.tooMany > 0 && <NoteCount tone="failed">Remove {s.tooMany}</NoteCount>}
              </Button>
            </li>
          ))}
        </ul>
      )}
      {/* Back and Next. The Name step has no Back, and Next stays at the right. Under 860px the Sheet button is
      between them. Under 720px they are a bar fixed at the foot of the window, above the safe area, and a
      place of the bar's height after the step keeps the last content above it (ORC-508). */}
      <div
        data-builder-bar=""
        className="flex flex-wrap justify-between gap-2 max-[720px]:fixed max-[720px]:inset-x-0 max-[720px]:my-0 max-[720px]:bottom-0 max-[720px]:z-10 max-[720px]:flex-nowrap max-[720px]:border-t max-[720px]:border-rule-strong max-[720px]:bg-paper"
      >
        {back ? <Button onClick={() => go(back.name)}>Back</Button> : <span />}
        {onOpenSheet && (
          <Button className="min-[860px]:hidden" onClick={onOpenSheet}>
            Sheet
          </Button>
        )}
        {kind === "next" && next && (
          <Button ref={forward} variant="solid" onClick={() => go(next.name)}>
            Next: {next.name}
          </Button>
        )}
        {kind === "sheet" && sheetLink && (
          <ButtonLink variant="solid" render={cloneElement(sheetLink, { ref: forward })}>
            Go to the sheet
          </ButtonLink>
        )}
      </div>
      <div aria-hidden="true" className="hidden h-[calc(var(--builder-bar-height)+env(safe-area-inset-bottom,0px))] max-[720px]:block" />
    </div>
  );
}

/**
 * The first Tab stop after the step title (ORC-504): "Skip to Next", or "Skip to Go to the sheet" on the last step. It
 * shows only with the focus, out of the flow, with the look of the skip link of the shell. Nothing when the step foot
 * has neither control.
 */
function SkipForward({ kind, onSkip }: { kind: ForwardKind; onSkip: () => void }) {
  if (kind === undefined) return null;
  return (
    <SkipButton local onSkip={onSkip}>
      {kind === "next" ? "Skip to Next" : "Skip to Go to the sheet"}
    </SkipButton>
  );
}

type ForwardKind = "next" | "sheet" | undefined;

/**
 * The forward control of the step foot (ORC-504): Next, or "Go to the sheet" on the last step, or none. StepFoot shows
 * it, and SkipForward names it, from this one choice.
 */
const forwardKind = (next: BuilderStep | undefined, sheetLink: ReactElement | undefined): ForwardKind => (next ? "next" : sheetLink ? "sheet" : undefined);

/** The name of a step button with its marks in words, as the rail gives it: "Equipment, 7 picks left". */
const pickWords = (name: string, toDo: number, tooMany: number) => {
  const picks = (n: number) => (n === 1 ? "1 pick" : `${n} picks`);
  return [name, toDo > 0 && `${picks(toDo)} left`, tooMany > 0 && `remove ${picks(tooMany)}`].filter(Boolean).join(", ");
};

/**
 * The part of the open step for one of its selections: the ability score control, the starting equipment group (for
 * the first starting equipment selection, ORC-506), an inventory list, a spell selection, or the control of the
 * selection. Null for a selection that another part shows.
 */
function stepSection(step: BuilderStep, selection: BuilderSelection): ReactNode {
  // A class and a background can have starting equipment with the same key.
  const key = JSON.stringify(selection.actualPath);
  if (selection.key === "ability-scores") return <AbilityScores key={key} selection={selection} />;
  // The starting equipment picks are one group under one heading, above the tables (ORC-506).
  if (step.name === EQUIPMENT_STEP && !isList(selection)) {
    const starting = step.selections.filter((s) => !isList(s));
    if (selection !== starting[0]) return null;
    return <StartingEquipment key="starting-equipment" picks={starting} section={(pick) => <Selection selection={pick} />} />;
  }
  if (isList(selection))
    return (
      <Fragment key={key}>
        {/* One "Add items" button for all the inventory lists, above the first (ORC-373). */}
        {selection === step.selections.find(isList) && <AddItems lists={step.selections.filter(isList)} />}
        <Inventory selection={selection} />
      </Fragment>
    );
  if (step.name === SPELLS_STEP) return <SpellStepSelection key={key} selection={selection} />;
  if (step.name === DESCRIPTION_STEP && isAlignment(selection)) return null;
  return <Selection key={key} selection={selection} />;
}

/** An inventory list, such as Armor: top-level equipment, not a starting equipment choice. */
const isList = (selection: BuilderSelection) => selection.actualPath.length === 1 && selection.tags.includes("equipment");

/**
 * A selection's control, then the selections its selected options open, as flat sections after it, each with its own
 * heading and mark (docs/design/character-builder.md, "The control for each kind of selection"). A sequential one,
 * such as levels, shows only the latter. The classes, with their hit points, and the ability score improvements have
 * their own controls.
 */
export function Selection({ selection }: { selection: BuilderSelection }) {
  if (selection.key === "asi") return <AbilityIncreases selection={selection} />;
  return <Options selection={selection} />;
}

function Options({ selection }: { selection: BuilderSelection }) {
  const id = useId();
  const { actualPath } = selection;
  // The classes are the class cards and the class blocks (ORC-349).
  const isClass = actualPath.length === 1 && actualPath[0] === "class";
  // A background and a race have the Customize button in their block (ORC-347, ORC-348), and a feat in its block (ORC-435).
  const customizable = customizableFor(selection);
  // The race has the Custom Origin row at the end of its list (ORC-138, ORC-348).
  const origin = useCustomOrigin(selection);
  const mainPick = mainPickParts(selection);

  const opened = selection.options.filter((o) => o.selected && o.selections.length > 0);
  const section = (child: BuilderSelection) => <Selection key={JSON.stringify(child.actualPath)} selection={child} />;
  // The class blocks have Choices (ORC-350), Hit points and the other-steps list (ORC-351).
  if (isClass) return <ClassStep selection={selection} />;
  // The background and the race are a list with a detail panel, and then a block with their choices in it (ORC-347,
  // ORC-348). The one subrace of a race is a fact of its panel, not a row of Choices (choiceSelections).
  if (mainPick) {
    const choices = opened.flatMap(choiceSelections).map(section);
    return (
      <>
        <MainPick
          selection={selection}
          {...mainPick}
          customizable={customizable}
          guided={origin?.guided}
          fixedRow={origin?.row}
          choices={choices.length > 0 ? <SectionLevelProvider level={4}>{choices}</SectionLevelProvider> : undefined}
        />
        {origin?.dialog}
      </>
    );
  }
  // The feats are blocks with the feat's choices in them, and the list with a detail panel below them (ORC-435).
  if (isFeatSelection(selection)) return <FeatPick selection={selection} section={section} />;
  const sections = opened.flatMap((option) => option.selections.map(section));
  // Below the Subrace cards of a race, the full text of the picked subrace (ORC-435).
  const subrace = isSubraceChoice(selection) ? selection.options.find((o) => o.selected && o.key !== CUSTOM_KEY) : undefined;
  return (
    <>
      <section aria-labelledby={id} className="space-y-2">
        <Heading id={id} selection={selection} />
        {!selection.sequential && <SelectionControl selection={selection} />}
        {subrace && <SubraceText raceKey={actualPath[1]} subraceKey={subrace.key} />}
      </section>
      {sections}
    </>
  );
}
