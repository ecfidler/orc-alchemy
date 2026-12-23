// The Level up popup (ORC-600, docs/design/level-up.md, "The popup"): the frame with its rail and buttons, the question
// before it closes, and the end. Its pages work on a draft, and the open character changes only at the end.
import { Button, Dialog, StepRail, useConfirm } from "@orc-alchemy/ui";
import { type RefObject, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { BuilderStatusToast, StepFrameProvider } from "../components/builder-context.tsx";
import { UNNAMED } from "../components/CharacterList.tsx";
import { engine, type StrictEntity } from "../engine/engine.ts";
import type { LevelUpPageId } from "../engine/level-up.ts";
import { levelUpEnd } from "../engine/level-up-end.ts";
import { BuilderCharacterProvider, useBuilderCharacter } from "../state/builder-character.tsx";
import { useLevelUpFrame } from "./frame.ts";
import { HitPointsPage } from "./HitPointsPage.tsx";
import { LostPicks, lostPicks } from "./lost-picks.tsx";
import { BUILT_PAGES, type LevelUpOpening, startRun } from "./run.ts";
import { SummaryPage } from "./SummaryPage.tsx";

export interface LevelUpPopupProps {
  opening: LevelUpOpening;
  /** The id of the open character, for the link to its builder. */
  characterId: string;
  /** Closes the popup: the owner takes it away. */
  onClose: () => void;
  /** Gets the character with the level and its custom content, to save as one change. The popup then closes. */
  onEnd: (entity: StrictEntity, custom: object | undefined) => void;
  /** The Level up button that opened the popup: it gets the focus back. */
  button: RefObject<HTMLElement | null>;
}

/** The popup is open while it is mounted. Each opening is a new popup, with a new draft. */
export function LevelUpPopup(props: LevelUpPopupProps) {
  // A change of the class puts a new run here, and the popup keeps its page (ORC-601).
  const [run] = useState(() => startRun(props.opening, props.opening.classKey));
  return (
    <BuilderStatusToast>
      <BuilderCharacterProvider store={run.draft}>
        <PopupFrame {...props} run={run} />
      </BuilderCharacterProvider>
    </BuilderStatusToast>
  );
}

function PopupFrame({ opening, characterId, onClose, onEnd, button, run }: LevelUpPopupProps & { run: ReturnType<typeof startRun> }) {
  const { before } = opening;
  const frame = useLevelUpFrame(before, run);
  const custom = useBuilderCharacter((character) => character.custom);
  const [confirm, question] = useConfirm();
  const navigate = useNavigate();
  const heading = useRef<HTMLHeadingElement>(null);
  // Each visit of a page is a new object, so a click on the step of the open page goes to its top too.
  const [visit, setVisit] = useState({ page: opening.page });
  const goTo = (page: LevelUpPageId) => setVisit({ page });
  const firstVisit = useRef(visit);
  useEffect(() => {
    // At the open, the dialog gives the focus to the heading.
    if (visit === firstVisit.current) return;
    heading.current?.scrollIntoView?.({ block: "start" });
    heading.current?.focus({ preventScroll: true });
  }, [visit]);

  const pages = frame.pages.filter(({ id }) => BUILT_PAGES.includes(id));
  // A page goes away with the pick that gave it.
  const at = Math.max(
    0,
    pages.findIndex(({ id }) => id === visit.page),
  );
  const page = pages[at];
  const next = pages[at + 1];
  const back = pages[at - 1];

  /** True when the draft can go: it has no picks, or the player says so. */
  const canStop = async () => {
    const picks = lostPicks(frame.choices, run.replacements, frame.after.steps);
    if (picks.length === 0) return true;
    const name = before.built["character-name"]?.trim() || UNNAMED;
    return confirm(`Stop leveling up? ${name} stays at level ${before.built["total-levels"]}.`, "Stop leveling up", "Continue", {
      strong: "cancel",
      body: <LostPicks picks={picks} />,
    });
  };
  const close = async () => {
    if (await canStop()) onClose();
  };
  const leave = async (path: string) => {
    if (!(await canStop())) return;
    onClose();
    navigate(path);
  };
  const end = () => {
    onEnd(levelUpEnd(engine(), before, frame.after), custom);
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
          <Button disabled={back === undefined} onClick={() => goTo(back.id)} className="max-[719px]:min-h-10">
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
        {page.id === "hit-points" && <HitPointsPage hitPoints={frame.hitPoints} />}
        {page.id === "summary" && <SummaryPage frame={frame} characterId={characterId} onPage={goTo} onLeave={leave} />}
      </StepFrameProvider>
      {question}
    </Dialog>
  );
}
