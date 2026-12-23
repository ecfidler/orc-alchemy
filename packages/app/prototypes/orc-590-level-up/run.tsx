// PROTOTYPE (ORC-590), throwaway: the state of one variant. The draft of the popup is the open character of the app's
// store (with no id, so nothing saves), so the real builder controls change it. The page keeps the saved character.
import { useConfirm } from "@orc-alchemy/ui";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useState } from "react";
import { type BuilderStep, builderSteps, templateShape } from "../../src/engine/builder.ts";
import { type Built2014, engine, type StrictEntity, useEvaluation } from "../../src/engine/engine.ts";
import { type Sheet, toSheet } from "../../src/engine/sheet.ts";
import { useSheetContent } from "../../src/engine/sheet-content.ts";
import { classesOf } from "../../src/engine/strict.ts";
import { useCharacter, useCharacterContent } from "../../src/state/character.ts";
import { useProtoState } from "../kit/index.ts";
import characters from "./characters.json";
import { draftFor, levelOf, type NewPick, newPicks, type PageId, pageOf, pagesOf, pathKey, type Replaceable, type Replacement, replaceables } from "./level.ts";

export type CharacterId = keyof typeof characters;
export const characterOf = (id: CharacterId) => characters[id] as unknown as StrictEntity;

export interface Build {
  entity: StrictEntity;
  built: Built2014;
  sheet: Sheet;
  steps: BuilderStep[];
}

/** The character built, as useOpenCharacter does it for the open one. */
export function useBuild(entity: StrictEntity): Build {
  const content = useCharacterContent();
  const evaluation = useEvaluation(entity, content)!;
  const sheetContent = useSheetContent(evaluation.built, content);
  const sheet = useMemo(() => toSheet(evaluation.built, entity, sheetContent, evaluation.selections), [evaluation, entity, sheetContent]);
  const steps = useMemo(() => builderSteps(evaluation.selections, templateShape(content)), [evaluation, content]);
  return { entity, built: evaluation.built, sheet, steps };
}

/** One open popup. */
interface Run {
  draft: StrictEntity;
  /** The draft before any pick, to know if there is something to lose. */
  start: StrictEntity;
  classKey: string;
  page: PageId;
  /** From the sheet the class page shows first; from a class block of the builder it shows only after Back. */
  fromBlock: boolean;
  classPage: boolean;
  swaps: Record<string, Replacement>;
}

export interface LevelUp {
  saved: Build;
  run: Run | null;
  /** Opens the popup for a class. */
  open: (classKey: string, fromBlock?: boolean) => void;
  /** Asks first when picks go. */
  close: () => void;
  finish: (after: StrictEntity) => void;
  setPage: (page: PageId) => void;
  setClass: (key: string) => void;
  setSwap: (path: string[], swap: Replacement) => void;
  undo: StrictEntity | null;
  onUndo: () => void;
  dropUndo: () => void;
  /** A change on the sheet, such as inspiration: it ends the Undo note. */
  change: (mutate: (entity: StrictEntity) => StrictEntity) => void;
}

const Context = createContext<LevelUp | null>(null);
export const useLevelUp = () => useContext(Context)!;

const freshRun = (saved: StrictEntity, built: Built2014, classKey: string, fromBlock: boolean): Run => {
  const draft = draftFor(engine(), saved, built, classKey);
  return { draft, start: draft, classKey, page: fromBlock ? "hit-points" : "class", fromBlock, classPage: !fromBlock, swaps: {} };
};

export interface Start {
  /** The class that the popup opens with; none keeps it closed. */
  open?: string;
  page?: PageId;
  fromBlock?: boolean;
}

export function LevelUpProvider({ character, start = {}, children }: { character: CharacterId; start?: Start; children: ReactNode }) {
  const [savedEntity, setSaved] = useProtoState<StrictEntity>("saved", characterOf(character));
  const saved = useBuild(savedEntity);
  const [first] = useState<Run | null>(() =>
    start.open === undefined ? null : { ...freshRun(savedEntity, saved.built, start.open, start.fromBlock ?? false), page: start.page ?? "class" },
  );
  const [run, setRun] = useProtoState<Run | null>("run", first);
  const [undo, setUndo] = useProtoState<StrictEntity | null>("undo", null);
  const [confirm, question] = useConfirm();
  const draft = run?.draft ?? savedEntity;

  // The store of the app follows the state of the prototype, and a pick of a control comes back into it.
  const [ready, setReady] = useState(false);
  useLayoutEffect(() => {
    if (useCharacter.getState().entity !== draft) useCharacter.setState({ id: null, entity: draft, custom: undefined, dirty: false, unsaved: false });
    setReady(true);
  }, [draft]);
  useEffect(
    () =>
      useCharacter.subscribe((state, previous) => {
        if (!state.dirty || state.entity === null || state.entity === previous.entity) return;
        setRun((now) => (now === null || now.draft === state.entity ? now : { ...now, draft: state.entity! }));
      }),
    [setRun],
  );

  const update = (part: Partial<Run>) => setRun((now) => (now === null ? now : { ...now, ...part }));
  const lost = useCallback(() => {
    if (run === null) return [];
    const build = engine().evaluate(run.draft);
    const steps = builderSteps(build.selections, templateShape({ homebrew: undefined }));
    return picksText(newPicks(saved.steps, steps, run.swaps), run.swaps, steps);
  }, [run, saved]);

  const value: LevelUp = {
    saved,
    run,
    open: (classKey, fromBlock = false) => {
      setUndo(null);
      setRun(freshRun(savedEntity, saved.built, classKey, fromBlock));
    },
    close: async () => {
      if (run === null) return;
      const picks = lost();
      const name = saved.sheet.name ?? "The character";
      if (run.draft !== run.start && picks.length > 0) {
        const yes = await confirm(`Stop leveling up? ${name} stays at level ${saved.sheet.totalLevel}.`, "Stop leveling up", "Continue", {
          strong: "cancel",
          body: <Lost rows={picks} />,
        });
        if (!yes) return;
      }
      setRun(null);
    },
    finish: (after) => {
      setUndo(savedEntity);
      setSaved(after);
      setRun(null);
    },
    setPage: (page) => update(page === "class" ? { page, classPage: true } : { page }),
    setClass: async (key) => {
      if (run === null || run.classKey === key) return;
      const picks = lost();
      if (run.draft !== run.start && picks.length > 0) {
        const yes = await confirm("Change the class? This removes the choices you made for this level.", "Change the class", "Cancel", {
          strong: "cancel",
          body: <Lost rows={picks} />,
        });
        if (!yes) return;
      }
      setRun({ ...freshRun(savedEntity, saved.built, key, run.fromBlock), page: "class", classPage: true });
    },
    setSwap: (path, swap) =>
      setRun((now) => {
        if (now === null) return now;
        const e = engine();
        const was = now.swaps[pathKey(path)];
        let next = now.draft;
        if (was?.old && was.next) next = e.select(e.deselect(next, path, was.next), path, was.old) as StrictEntity;
        if (swap.old && swap.next) next = e.select(e.deselect(next, path, swap.old), path, swap.next) as StrictEntity;
        return { ...now, draft: next, swaps: { ...now.swaps, [pathKey(path)]: swap } };
      }),
    undo,
    onUndo: () => {
      if (undo !== null) setSaved(undo);
      setUndo(null);
    },
    dropUndo: () => setUndo(null),
    change: (mutate) => {
      setSaved((now) => mutate(now));
      setUndo(null);
    },
  };

  if (!ready) return null;
  return (
    <Context.Provider value={value}>
      {children}
      {question}
    </Context.Provider>
  );
}

/** The picks as "Skill Expertise: Performance, Stealth", for a question that drops them. */
function picksText(picks: NewPick[], swaps: Record<string, Replacement>, steps: BuilderStep[]): { name: string; text: string }[] {
  const rows = picks.flatMap(({ selection }) => {
    const names = selection.selected.map((key) => selection.options.find((o) => o.key === key)?.name.replace(/^\d - /, "") ?? key);
    return names.length === 0 ? [] : [{ name: selection.name, text: names.join(", ") }];
  });
  const nodes = steps.flatMap((step) => step.selections);
  for (const [path, swap] of Object.entries(swaps))
    if (swap.old && swap.next) {
      const node = nodes.find((n) => pathKey(n.actualPath) === path);
      const nameOf = (key: string) => node?.options.find((o) => o.key === key)?.name.replace(/^\d - /, "") ?? key;
      rows.push({ name: "Replaced", text: `${nameOf(swap.old)} with ${nameOf(swap.next)}` });
    }
  return rows;
}

const Lost = ({ rows }: { rows: { name: string; text: string }[] }) => (
  <div className="space-y-1.5 text-[15px]">
    <p>These picks will not be saved:</p>
    <ul className="list-disc space-y-0.5 pl-5">
      {rows.map((row) => (
        <li key={row.name + row.text}>
          <b className="font-semibold">{row.name}:</b> {row.text}
        </li>
      ))}
    </ul>
  </div>
);

/** What the open popup shows, from the saved character and the draft. */
export interface Frame {
  run: Run;
  after: Build;
  className: string;
  isNew: boolean;
  level: number;
  pages: PageId[];
  picks: NewPick[];
  replace: Replaceable[];
  leftOn: (page: PageId) => number;
}

export function useFrame(run: Run): Frame {
  const { saved } = useLevelUp();
  const after = useBuild(run.draft);
  const level = levelOf(after.built, run.classKey);
  return useMemo(() => {
    const picks = newPicks(saved.steps, after.steps, run.swaps);
    const replace = replaceables(saved.steps, after.steps, run.classKey, level);
    const leftOn = (page: PageId) => {
      if (page === "hit-points") return after.built && needsHitPoints(after, run.classKey, level) ? 1 : 0;
      return picks.filter((pick) => pageOf(pick) === page).reduce((sum, pick) => sum + Math.max(0, pick.selection.remaining), 0);
    };
    return {
      run,
      after,
      level,
      picks,
      replace,
      leftOn,
      isNew: !classesOf(saved.entity).includes(run.classKey),
      className: after.sheet.classes.find((c) => c.key === run.classKey)?.name ?? run.classKey,
      pages: pagesOf(picks, replace, run.classPage, true),
    };
  }, [saved, after, run, level]);
}

function needsHitPoints(after: Build, classKey: string, level: number): boolean {
  const option = after.steps
    .flatMap((s) => s.selections)
    .find((s) => s.key === "class")
    ?.options.find((o) => o.key === classKey);
  const levels = option?.selections.find((s) => s.key === "levels");
  const node = levels?.options.find((o) => o.key === `level-${level}`)?.selections.find((s) => s.key === "hit-points");
  return (node?.selected.length ?? 1) === 0;
}
