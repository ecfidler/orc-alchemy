// The page Class of the Level up popup (ORC-601, docs/design/level-up.md, "Class"): a card for each class of the character,
// and Multiclass, which opens the other classes. Each card comes from the character before the level, and not from the
// draft.
import { Button, PixelIcon, Toggle, ToggleGroup } from "@orc-alchemy/ui";
import { type RefObject, useEffect, useId, useMemo, useRef, useState } from "react";
import { OtherClassCards, useSplitClassName } from "../components/ClassCards.tsx";
import { classIcon } from "../components/class-icons.ts";
import { classLevel } from "../engine/class-block.ts";
import { shownOptions } from "../engine/selection-control.ts";
import type { LevelUpOpening } from "./run.ts";

export interface ClassPageProps {
  opening: LevelUpOpening;
  /** The class that gets the level. */
  classKey: string;
  /** Picks another class. `finalFocus` gets the focus after the question about picks to lose; without it, the card that asked. */
  onPick: (classKey: string, finalFocus?: RefObject<HTMLElement | null>) => void;
}

const PICKED = '[aria-pressed="true"]';

export function ClassPage({ opening, classKey, onPick }: ClassPageProps) {
  const { before, content } = opening;
  const splitClass = useSplitClassName();
  const { own, others } = useMemo(() => {
    const selection = before.steps.flatMap((step) => step.selections).find(({ key }) => key === "class")!;
    return {
      // In the order of the character. A class of a pack that is not loaded has no option: the app cannot raise it.
      own: selection.selected.flatMap((key) => selection.options.find((option) => option.key === key) ?? []),
      others: shownOptions(selection).filter(({ selected }) => !selected),
    };
  }, [before]);
  const page = useRef<HTMLDivElement>(null);
  /** The picked card, for the focus after the modal of a new class and its question. */
  const picked: RefObject<HTMLElement | null> = {
    get current() {
      return page.current?.querySelector<HTMLElement>(PICKED) ?? null;
    },
  };
  // The question gives the focus to the picked card before the class changes, so the new picked card takes it after that.
  const last = useRef(classKey);
  useEffect(() => {
    if (last.current === classKey) return;
    last.current = classKey;
    page.current?.querySelector<HTMLElement>(PICKED)?.focus();
  }, [classKey]);
  const started = others.find(({ key }) => key === classKey);
  const [multiclass, setMulticlass] = useState(started !== undefined);

  // The button Multiclass goes away with its click, so the focus goes to the heading that takes its place.
  const headingId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const clicked = useRef(false);
  useEffect(() => {
    if (multiclass && clicked.current) heading.current?.focus();
  }, [multiclass]);

  const cards = [
    ...own.map((option) => ({ option, line: `Level ${classLevel(option)} to ${classLevel(option) + 1}` })),
    ...(started === undefined ? [] : [{ option: started, line: "New class, level 1" }]),
  ];
  return (
    <div ref={page} className="space-y-4">
      <ToggleGroup aria-label="Class for this level" value={[classKey]} className="grid gap-2 min-[560px]:grid-cols-2">
        {cards.map(({ option: { key, name: fullName }, line }) => {
          const icon = classIcon(key);
          const { name, pack } = splitClass(fullName, key);
          // The muted ink is hard to read on the ink fill of the picked card, whose text is paper.
          const muted = key === classKey ? "" : "text-ink-muted";
          return (
            <Toggle
              key={key}
              value={key}
              onPressedChange={() => onPick(key)}
              className="flex min-h-[64px] items-center justify-start gap-3 px-3 py-2 text-left"
            >
              {icon && <PixelIcon name={icon} className="me-0 size-8" />}
              <span className="grid min-w-0 [overflow-wrap:anywhere]">
                <span className="text-[15px] font-semibold">{name}</span>
                {pack && <small className={`text-[12px] leading-tight ${muted}`}>{pack}</small>}
                <span className={`text-[13px] font-normal ${muted}`}>{line}</span>
              </span>
            </Toggle>
          );
        })}
      </ToggleGroup>
      {multiclass ? (
        <section aria-labelledby={headingId} className="space-y-2">
          <h3 ref={heading} id={headingId} tabIndex={-1} className="font-sans text-[15px] font-bold outline-none">
            Or start a new class
          </h3>
          <OtherClassCards
            options={others}
            entity={before.entity}
            content={content}
            verb="Choose"
            focusAfterAction={picked}
            onChoose={(key) => onPick(key, picked)}
          />
        </section>
      ) : (
        others.length > 0 && (
          <Button
            icon="plus"
            onClick={() => {
              clicked.current = true;
              setMulticlass(true);
            }}
            className="max-[719px]:min-h-10"
          >
            Multiclass
          </Button>
        )
      )}
    </div>
  );
}
