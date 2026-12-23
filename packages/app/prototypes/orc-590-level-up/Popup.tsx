// PROTOTYPE (ORC-590), throwaway: the popup in three frames: a row of steps, a list of pages beside the page, or a panel.
import { Button, Dialog, NoteCount, SidePanel, StepRail } from "@orc-alchemy/ui";
import { type ReactNode, useEffect, useRef } from "react";
import { BuilderStatusToast, StepFrameProvider } from "../../src/components/builder-context.tsx";
import { storedHitPoints } from "../../src/engine/classes.ts";
import { useAfter } from "./ChangesPage.tsx";
import { hitPointsPath, PAGE_NAMES, type PageId, pageOf } from "./level.ts";
import { type Look, Page } from "./Pages.tsx";
import { type Frame, useFrame, useLevelUp } from "./run.tsx";

export type FrameKind = "steps" | "list" | "panel";

export function LevelUpPopup({ frame, look }: { frame: FrameKind; look: Look }) {
  const { run } = useLevelUp();
  if (run === null) return null;
  return <OpenPopup kind={frame} look={look} run={run} />;
}

function OpenPopup({ kind, look, run }: { kind: FrameKind; look: Look; run: NonNullable<ReturnType<typeof useLevelUp>["run"]> }) {
  const { close, setPage } = useLevelUp();
  const frame = useFrame(run);
  const { pages, className, level, isNew } = frame;
  const at = Math.max(0, pages.indexOf(run.page));
  const page = pages[at];
  const title = `Level up: ${className} ${level}${isNew ? ", a new class" : ""}`;
  // The page starts at its top, and its heading gets the focus after Next, Back or a step.
  const heading = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new page is the trigger.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    heading.current?.closest("[data-scroll]")?.scrollTo?.({ top: 0 });
    heading.current?.focus({ preventScroll: true });
  }, [page]);
  const back = at > 0 ? pages[at - 1] : run.fromBlock && !run.classPage ? ("class" as const) : null;
  const body = (
    <StepFrameProvider steps={frame.after.steps} step={undefined}>
      <h2 ref={heading} tabIndex={-1} className="mb-3 text-[24px] leading-tight font-semibold outline-none">
        {PAGE_NAMES[page]}
      </h2>
      <Page key={page + run.classKey} id={page} frame={frame} look={look} />
    </StepFrameProvider>
  );
  const buttons = (
    <>
      <Button disabled={back === null} onClick={() => back && setPage(back)}>
        Back
      </Button>
      {page === "changes" ? (
        <Finish frame={frame} />
      ) : (
        <Button variant="solid" onClick={() => setPage(pages[at + 1])}>
          Next<span className="max-[600px]:hidden">: {PAGE_NAMES[pages[at + 1]]}</span>
        </Button>
      )}
    </>
  );
  const props = { frame, page, onPage: setPage };
  return (
    <BuilderStatusToast>
      {kind === "steps" && (
        <Dialog open onOpenChange={(open) => !open && close()} title={title} actions={buttons} initialFocus={heading}>
          <div className="-mx-5 -my-4 flex h-[min(540px,calc(100dvh-var(--bar,0px)-150px))] flex-col max-[600px]:h-[calc(100%+32px)]">
            <div className="flex-none px-5">
              <PageRail {...props} />
            </div>
            <div data-scroll="" className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
              {body}
            </div>
          </div>
        </Dialog>
      )}
      {kind === "list" && (
        <Dialog open onOpenChange={(open) => !open && close()} size="wide" title={title} actions={buttons} initialFocus={heading}>
          <div className="-mx-5 -my-4 flex h-[min(600px,calc(100dvh-var(--bar,0px)-150px))] max-[719px]:h-[calc(100%+32px)] max-[719px]:flex-col">
            <div className="flex-none px-5 min-[720px]:hidden">
              <PageRail {...props} />
            </div>
            <PageList {...props} />
            <div data-scroll="" className="min-h-0 min-w-0 flex-1 overflow-y-auto px-6 py-4 max-[719px]:px-5">
              {body}
            </div>
          </div>
        </Dialog>
      )}
      {kind === "panel" && (
        <SidePanel open onOpenChange={(open) => !open && close()} title={title}>
          <div className="flex min-h-full flex-col">
            <p className="mb-1 font-sans text-[13px] text-ink-muted">
              Page {at + 1} of {pages.length}
            </p>
            <div className="flex-1 pb-4">{body}</div>
            <div className="sticky -bottom-4 -mx-5 -mb-4 flex justify-end gap-2 border-t-[1.5px] border-ink bg-paper px-5 py-2.5">{buttons}</div>
          </div>
        </SidePanel>
      )}
    </BuilderStatusToast>
  );
}

function Finish({ frame }: { frame: Frame }) {
  const { finish } = useLevelUp();
  const after = useAfter(frame);
  return (
    <Button variant="solid" icon="check" onClick={() => finish(after.entity)}>
      Level up
    </Button>
  );
}

interface NavProps {
  frame: Frame;
  page: PageId;
  onPage: (page: PageId) => void;
}

function PageRail({ frame, page, onPage }: NavProps) {
  return (
    <StepRail
      label="Pages"
      steps={frame.pages.map((id) => ({ value: id, label: PAGE_NAMES[id], left: frame.leftOn(id) }))}
      current={page}
      onStepChange={(id) => onPage(id as PageId)}
    />
  );
}

/** The pages in a column, each with what the player picked on it. */
function PageList({ frame, page, onPage }: NavProps) {
  const said = (id: PageId): ReactNode => {
    if (id === "class") return `${frame.className}, level ${frame.level}`;
    if (id === "hit-points") {
      const stored = storedHitPoints(frame.after.entity, hitPointsPath(frame.run.classKey, frame.level));
      return stored === null ? "" : `${stored.value} from the die`;
    }
    const names = frame.picks
      .filter((pick) => pageOf(pick) === id)
      .flatMap(({ selection }) => selection.selected.map((key) => selection.options.find((o) => o.key === key)?.name.replace(/^\d - /, "") ?? ""));
    return names.join(", ");
  };
  return (
    <nav aria-label="Pages" className="w-[230px] flex-none overflow-y-auto border-r border-rule-strong bg-paper-raised max-[719px]:hidden">
      <ol>
        {frame.pages.map((id) => (
          <li key={id} className="border-b border-rule">
            <Button
              variant="bare"
              aria-current={id === page ? "step" : undefined}
              onClick={() => onPage(id)}
              className={`grid min-h-[58px] w-full content-center px-4 py-2 text-left hover:bg-panel ${id === page ? "bg-panel shadow-[inset_4px_0_0_var(--ink)]" : ""}`}
            >
              <span className="flex items-center justify-between gap-2 font-sans text-[14.5px] font-semibold">
                {PAGE_NAMES[id]}
                {frame.leftOn(id) > 0 && <NoteCount>{frame.leftOn(id)}</NoteCount>}
              </span>
              <span className="line-clamp-2 min-h-[18px] font-sans text-[12.5px] leading-[1.35] text-ink-muted">{said(id)}</span>
            </Button>
          </li>
        ))}
      </ol>
    </nav>
  );
}
