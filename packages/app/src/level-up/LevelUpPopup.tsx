// The Level up popup (ORC-600, docs/design/level-up.md, "The popup"): the frame with its rail and buttons, the question
// before it closes, and the end. Its pages work on a draft, and the open character changes only at the end.
import { Button, Dialog, StepRail, useConfirm } from "@orc-alchemy/ui";
import { type RefObject, useEffect, useRef, useState } from "react";
import { createPath, useLocation, useNavigate } from "react-router";
import { loadClassText } from "../compendium/option-text.ts";
import { BuilderStatusToast, StepFrameProvider, useBuilderStatus } from "../components/builder-context.tsx";
import { UNNAMED } from "../components/CharacterList.tsx";
import { usePhoneTaps } from "../components/phone-taps.ts";
import { usePendingMutation } from "../components/use-mutation.ts";
import { engine } from "../engine/engine.ts";
import type { LevelUpPageId } from "../engine/level-up.ts";
import { levelUpEnd } from "../engine/level-up-end.ts";
import { keptReplacements, type LevelUpDraft } from "../engine/level-up-replacement.ts";
import { BuilderCharacterProvider, useBuilderCharacter, useBuilderContent } from "../state/builder-character.tsx";
import { ClassChoicesPage } from "./ClassChoicesPage.tsx";
import { ClassPage } from "./ClassPage.tsx";
import { useLevelUpFrame } from "./frame.ts";
import { HitPointsPage } from "./HitPointsPage.tsx";
import { ImprovementPage } from "./ImprovementPage.tsx";
import type { LevelUpEnd } from "./level-up-note.ts";
import { LostPicks, lostPicks } from "./lost-picks.tsx";
import { ProficienciesPage } from "./ProficienciesPage.tsx";
import { type LevelUpOpening, type LevelUpRun, startRun } from "./run.ts";
import { SpellsPage } from "./SpellsPage.tsx";
import { SummaryPage } from "./SummaryPage.tsx";

export interface LevelUpPopupProps {
  opening: LevelUpOpening;
  /** Closes the popup: the owner takes it away. */
  onClose: () => void;
  /** Gets the character with the level, to save as one change (useLevelUpNote). The popup then closes. */
  onEnd: (end: LevelUpEnd) => void;
  /** The Level up button that opened the popup: it gets the focus back. */
  button: RefObject<HTMLElement | null>;
}

/** The popup is open while it is mounted. Each opening is a new popup, with a new draft. */
export function LevelUpPopup(props: LevelUpPopupProps) {
  usePhoneTaps("level-up");
  // A change of the class puts a new run here, and the popup keeps its page.
  const [run, setRun] = useState(() => startRun(props.opening, props.opening.classKey));
  const replace = ({ entity, replacements }: LevelUpDraft) => {
    run.draft.getState().update(() => entity);
    setRun((now) => ({ ...now, replacements }));
  };
  return (
    <BuilderStatusToast>
      <BuilderCharacterProvider store={run.draft}>
        <PopupFrame {...props} run={run} onClassChange={(classKey) => setRun(startRun(props.opening, classKey))} onReplace={replace} />
      </BuilderCharacterProvider>
    </BuilderStatusToast>
  );
}

interface PopupFrameProps extends LevelUpPopupProps {
  run: LevelUpRun;
  /** Starts the level again with another class. */
  onClassChange: (classKey: string) => void;
  /** Changes the draft and its replacements in one step. */
  onReplace: (draft: LevelUpDraft) => void;
}

function PopupFrame({ opening, onClose, onEnd, button, run, onClassChange, onReplace }: PopupFrameProps) {
  const { before } = opening;
  // From a class block, the page Class is in the rail once Back on Hit points opened it.
  const [classPage, setClassPage] = useState(opening.page === "class");
  const frame = useLevelUpFrame(before, run, classPage);
  useEffect(() => {
    const kept = keptReplacements(frame.replacementLists, frame.replacements);
    if (kept !== frame.replacements) onReplace({ entity: frame.after.entity, replacements: kept });
  }, [frame, onReplace]);
  const custom = useBuilderCharacter((character) => character.custom);
  const content = useBuilderContent();
  const [confirm, question] = useConfirm();
  const say = useBuilderStatus();
  const { pending, whileBusy } = usePendingMutation();
  const navigate = useNavigate();
  const here = createPath(useLocation());
  const heading = useRef<HTMLHeadingElement>(null);
  // Each visit of a page is a new object, so a click on the step of the open page goes to its top too.
  const [visit, setVisit] = useState({ page: opening.page });
  const goTo = (page: LevelUpPageId) => {
    if (page === "class") setClassPage(true);
    setVisit({ page });
  };
  const firstVisit = useRef(visit);
  useEffect(() => {
    // At the open, the dialog gives the focus to the heading.
    if (visit === firstVisit.current) return;
    heading.current?.scrollIntoView?.({ block: "start" });
    heading.current?.focus({ preventScroll: true });
  }, [visit]);

  // The page Class choices then has the texts of its options when it opens. It shows a load that fails itself.
  useEffect(() => void loadClassText(run.classKey).catch(() => {}), [run.classKey]);

  const { pages } = frame;
  // A page goes away with the pick that gave it.
  const at = Math.max(
    0,
    pages.findIndex(({ id }) => id === visit.page),
  );
  const page = pages[at];
  const next = pages[at + 1];
  // Without the page Class, Back on the first page opens it.
  const back = pages[at - 1]?.id ?? (page.id === "class" ? undefined : "class");

  const name = before.built["character-name"]?.trim() || UNNAMED;
  const picksToLose = () => lostPicks(frame.choices, run.replacements, frame.after.steps);
  /** True when the draft can go: it has no picks, or the player says so. */
  const canStop = async () => {
    const picks = picksToLose();
    if (picks.length === 0) return true;
    return confirm(`Stop leveling up? ${name} stays at level ${before.built["total-levels"]}.`, "Stop leveling up", "Continue", {
      strong: "cancel",
      body: (
        <div className="space-y-1.5 text-[15px]">
          <p>These picks will not be saved:</p>
          <LostPicks picks={picks} />
        </div>
      ),
    });
  };
  /**
   * Changes the class. With picks it asks first, and then the focus goes to `finalFocus`, or back to where it was. The
   * card of the class is busy until the level starts again with it.
   */
  const changeClass = async (classKey: string, finalFocus?: RefObject<HTMLElement | null>) => {
    if (classKey === run.classKey || pending.size > 0) return;
    const picks = picksToLose();
    const title = "Change the class? This removes the choices you made for this level.";
    const options = { strong: "cancel", body: <LostPicks picks={picks} />, finalFocus } as const;
    if (picks.length > 0 && !(await confirm(title, "Change the class", undefined, options))) return;
    whileBusy(classKey, () => {
      try {
        onClassChange(classKey);
      } catch (error) {
        // The engine can refuse a class for a reason that its card does not show, as with "Add a class".
        say(error instanceof Error ? error.message : String(error), "error");
      }
    });
  };
  const close = async () => {
    if (await canStop()) onClose();
  };
  const leave = async (path: string) => {
    if (!(await canStop())) return;
    onClose();
    // In the builder, the step can be the open one: then the browser history gets no second entry.
    navigate(path, { replace: path === here });
  };
  const end = () => {
    const text = `${name} is now level ${frame.after.built["total-levels"]}.`;
    onEnd({ entity: levelUpEnd(engine(), before, frame.after, content), custom, text });
    onClose();
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => !open && close()}
      footer={false}
      fixedHeight
      title={`Level up: ${frame.className} ${frame.level}${frame.isNew ? ", a new class" : ""}`}
      rail={
        <StepRail
          label="Pages"
          steps={pages.map(({ id, name, left }) => ({ value: id, label: name, left: Math.max(0, left), over: Math.max(0, -left) }))}
          current={page.id}
          onStepChange={(id) => goTo(id as LevelUpPageId)}
        />
      }
      actions={
        <>
          <Button disabled={back === undefined} onClick={() => back && goTo(back)} className="max-[719px]:min-h-10">
            Back
          </Button>
          {next === undefined ? (
            <Button variant="solid" icon="check" onClick={end} className="max-[719px]:min-h-10">
              Level up
            </Button>
          ) : (
            <Button variant="solid" aria-label={`Next: ${next.name}`} onClick={() => goTo(next.id)} className="max-[719px]:min-h-10">
              Next<span className="max-[600px]:hidden">: {next.name}</span>
            </Button>
          )}
        </>
      }
      initialFocus={heading}
      finalFocus={button}
    >
      <StepFrameProvider steps={frame.after.steps} step={undefined}>
        <h2 ref={heading} tabIndex={-1} className="mb-3 scroll-mt-4 text-[24px] leading-tight font-semibold outline-none">
          {page.name}
        </h2>
        {page.id === "class" && <ClassPage opening={opening} classKey={run.classKey} pending={pending} onPick={changeClass} />}
        {page.id === "hit-points" && <HitPointsPage hitPoints={frame.hitPoints} />}
        {page.id === "class-choices" && <ClassChoicesPage frame={frame} />}
        {page.id === "improvement" && <ImprovementPage frame={frame} />}
        {page.id === "proficiencies" && <ProficienciesPage frame={frame} />}
        {page.id === "spells" && <SpellsPage frame={frame} onReplace={onReplace} />}
        {page.id === "summary" && <SummaryPage frame={frame} onPage={goTo} onLeave={leave} />}
      </StepFrameProvider>
      {question}
    </Dialog>
  );
}
