// PROTOTYPE (ORC-590), throwaway: the sheet with its row of buttons, and the class block of the builder.
import { Button, ButtonLink, PixelIcon, Toast } from "@orc-alchemy/ui";
import { type ComponentProps, useId, useState } from "react";
import { Link } from "react-router";
import { CharacterSheet } from "../../src/components/CharacterSheet.tsx";
import { classIcon } from "../../src/components/class-icons.ts";
import { LevelControl } from "../../src/components/LevelControl.tsx";
import { BlockFrame, BlockSection } from "../../src/components/MainPick.tsx";
import { RestButton } from "../../src/components/RestButton.tsx";
import { classLevel, raiseLevel } from "../../src/engine/class-block.ts";
import { choiceLevels, rowPicks } from "../../src/engine/class-choices.ts";
import { EngineGate } from "../../src/engine/EngineGate.tsx";
import { engine, type StrictEntity } from "../../src/engine/engine.ts";
import { applyHitPoints } from "../../src/engine/hit-points-apply.ts";
import { setInspiration } from "../../src/engine/play.ts";
import type { SheetPlay } from "../../src/engine/sheet-play.ts";
import { LOOK, type Look } from "./Pages.tsx";
import { type FrameKind, LevelUpPopup } from "./Popup.tsx";
import { type CharacterId, LevelUpProvider, type Start, useLevelUp } from "./run.tsx";

const MAX_REASON = "You cannot level up: level 20 is the highest level.";
const NO_CLASS_REASON = "You cannot level up: choose a class in the character builder first.";

interface ScreenProps {
  character: CharacterId;
  start?: Start;
  frame?: FrameKind;
  look?: Partial<Look>;
}

export function SheetScreen({ character, start, frame = "steps", look }: ScreenProps) {
  return (
    <EngineGate>
      <LevelUpProvider character={character} start={start}>
        <SheetView />
        <LevelUpPopup frame={frame} look={{ ...LOOK, ...look }} />
        <UndoNote />
      </LevelUpProvider>
    </EngineGate>
  );
}

const nothing = () => {};

function SheetView() {
  const { saved, open, change } = useLevelUp();
  const { sheet } = saved;
  const reason = sheet.classes.length === 0 ? NO_CLASS_REASON : sheet.totalLevel >= 20 ? MAX_REASON : null;
  // The class with the highest level is picked at the open.
  const first = [...sheet.classes].sort((a, b) => b.level - a.level)[0];
  const play: SheetPlay = {
    status: "",
    onRefusal: nothing,
    onHitPoints: (action) => change((entity) => applyHitPoints(engine(), entity, sheet.baseMaxHitPoints, action).entity),
    onHitDice: nothing,
    onDeathSaves: nothing,
    onUses: nothing,
    onCost: nothing,
    onConditions: nothing,
    onInspiration: (on) => change((entity) => setInspiration(engine(), entity, on) as StrictEntity),
    onDismissNote: nothing,
    closed: [],
    onClosed: nothing,
    organization: {},
    onOrganization: nothing,
  };
  return (
    <main className="mx-auto max-w-[992px] px-4 py-5">
      <div className="@container mb-4">
        <div className="flex flex-wrap items-center justify-between gap-3 @max-[719px]:[&_.ui-button]:min-h-10 @max-[719px]:[&_.ui-button]:leading-[27px]">
          <ButtonLink icon="left" render={<Link to="/" aria-label="Back to List" />}>
            Back<span className="@max-[719px]:hidden"> to List</span>
          </ButtonLink>
          <div className="ml-auto flex flex-wrap items-center justify-end gap-3 @max-[719px]:[&_.ui-button>.ui-icon]:hidden">
            <span className="text-sm text-ink-muted">Saved</span>
            <RestButton sheet={sheet} onRest={nothing} />
            <LevelUpButton icon="up" reason={reason} onClick={() => first && open(first.key)} />
            <ButtonLink icon="pencil" render={<Link to="/" />}>
              Edit
            </ButtonLink>
            <Button icon="external">Export</Button>
          </div>
        </div>
      </div>
      <CharacterSheet sheet={sheet} play={play} characterId={`orc-590-${sheet.name}`} />
    </main>
  );
}

/**
 * The Level up button. When the character cannot level up, the button is disabled and keeps its place in the Tab order,
 * and the reason is a tooltip: under the mouse, with the keyboard focus, and after a tap on a phone.
 */
function LevelUpButton({
  reason,
  onClick,
  ...props
}: { reason: string | null; onClick: () => void } & Omit<ComponentProps<typeof Button>, "children" | "onClick">) {
  const id = useId();
  const [shows, setShows] = useState(false);
  if (reason === null)
    return (
      <Button {...props} onClick={onClick}>
        Level up
      </Button>
    );
  return (
    <span
      className="relative inline-flex"
      onPointerEnter={() => setShows(true)}
      onPointerLeave={(event) => event.pointerType === "mouse" && setShows(false)}
      onFocus={() => setShows(true)}
      onBlur={() => setShows(false)}
      onKeyDown={(event) => event.key === "Escape" && setShows(false)}
    >
      <Button {...props} disabled focusableWhenDisabled aria-describedby={id}>
        Level up
      </Button>
      <span
        id={id}
        role="tooltip"
        className={`absolute top-full right-0 z-10 mt-1.5 w-max max-w-[260px] bg-ink px-2.5 py-1.5 font-sans text-[13px] leading-snug text-paper ${shows ? "" : "sr-only"}`}
      >
        {reason}
      </span>
    </span>
  );
}

/** The note after the level: it stays until the next change, its X, or Undo (ORC-587). */
function UndoNote() {
  const { saved, undo, onUndo, dropUndo } = useLevelUp();
  return (
    <Toast
      status=""
      statusKey={0}
      noteName="Level up"
      note={
        undo === null
          ? null
          : {
              text: `${saved.sheet.name} is now level ${saved.sheet.totalLevel}.`,
              action: { label: "Undo", name: "Undo the level", onClick: onUndo },
              dismiss: { name: "Dismiss the level up note", onClick: dropUndo },
            }
      }
    />
  );
}

const HEAD_BUTTON = "h-[34px]";

/** The Class step of the builder, with a drawn class block: its head has the parts of the real one and the new button. */
export function BuilderScreen({ character, start, frame = "steps", look }: ScreenProps) {
  return (
    <EngineGate>
      <LevelUpProvider character={character} start={start}>
        <BuilderView />
        <LevelUpPopup frame={frame} look={{ ...LOOK, ...look }} />
        <UndoNote />
      </LevelUpProvider>
    </EngineGate>
  );
}

function BuilderView() {
  const { saved, open, change } = useLevelUp();
  const selection = saved.steps.flatMap((s) => s.selections).find((s) => s.key === "class")!;
  const full = saved.sheet.totalLevel >= 20;
  return (
    <main className="mx-auto max-w-[860px] space-y-3.5 px-4 py-5">
      <h1 className="text-[30px] font-semibold">Class</h1>
      {selection.selected.map((key) => {
        const option = selection.options.find((o) => o.key === key)!;
        const icon = classIcon(key);
        const level = classLevel(option);
        return (
          <BlockFrame
            key={key}
            header={
              <>
                <h3 className="flex min-w-0 flex-[1_1_9rem] items-center gap-2.5 text-[24px] leading-tight font-semibold">
                  {icon && <PixelIcon name={icon} className="me-0 size-8" />}
                  {option.name}
                </h3>
                <span className="ml-auto inline-flex flex-wrap items-center gap-x-3 gap-y-1">
                  <LevelControl
                    name={option.name}
                    level={level}
                    canRaise={!full}
                    onLevel={(to) => to > level && change((entity) => raiseLevel(engine(), entity, key, level, to, "average"))}
                  />
                  <LevelUpButton
                    aria-label={`Level up ${option.name}`}
                    reason={full ? MAX_REASON : null}
                    onClick={() => open(key, true)}
                    className={HEAD_BUTTON}
                  />
                  <span className="inline-flex items-center gap-2">
                    <Button className={HEAD_BUTTON}>About</Button>
                    <Button className={HEAD_BUTTON}>Change</Button>
                  </span>
                </span>
              </>
            }
          >
            <BlockSection title="Choices">
              <ul className="divide-y divide-rule">
                {choiceLevels(option)
                  .flatMap((l) => l.rows)
                  .map(({ id, selection: row }) => (
                    <li key={id} className="flex min-h-[42px] items-center justify-between gap-3 text-[16px]">
                      <span className="font-sans text-[14px] font-semibold">{row.name}</span>
                      <span>{rowPicks(row)?.join(", ")}</span>
                    </li>
                  ))}
              </ul>
            </BlockSection>
          </BlockFrame>
        );
      })}
    </main>
  );
}
