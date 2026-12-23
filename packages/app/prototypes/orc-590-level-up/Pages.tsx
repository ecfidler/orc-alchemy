// PROTOTYPE (ORC-590), throwaway: the pages of the popup, one for each kind of choice (ORC-586).
import { Button, ListPanel, type ListPanelItem, PixelIcon, SegmentedToggle } from "@orc-alchemy/ui";
import { Fragment, useId, useMemo, useState } from "react";
import { AbilityIncreases, BoundedNumberField } from "../../src/components/AbilityScores.tsx";
import { ClassCards, ClassName } from "../../src/components/ClassCards.tsx";
import { SubclassDetail } from "../../src/components/ClassDetail.tsx";
import { classIcon } from "../../src/components/class-icons.ts";
import { FeatPick, isFeatSelection } from "../../src/components/FeatPick.tsx";
import { ChooseAction } from "../../src/components/MainPick.tsx";
import { SelectionControl, usePick, useUnavailable } from "../../src/components/SelectionControl.tsx";
import { Heading } from "../../src/components/selection-heading.tsx";
import type { BuilderSelection } from "../../src/engine/builder.ts";
import { classLevel, needsReason, unavailableClasses } from "../../src/engine/class-block.ts";
import { averageHitPoints, classHitPoints, storedHitPoints, typeHitPoints } from "../../src/engine/classes.ts";
import { engine, type StrictEntity } from "../../src/engine/engine.ts";
import { shownOptions } from "../../src/engine/selection-control.ts";
import { bonusStr } from "../../src/engine/sheet-text.ts";
import { useCharacter, useCharacterContent } from "../../src/state/character.ts";
import { ChangesPage } from "./ChangesPage.tsx";
import { hitPointsPath, type NewPick, type PageId, pageOf, pathKey } from "./level.ts";
import { type Frame, useLevelUp } from "./run.tsx";
import { Replace, SpellPick } from "./SpellChoice.tsx";

export interface Look {
  /** The Spells page: "Add spells" opens the builder popup, or the list is in the page. */
  spells: "popup" | "page";
  /** The list of changes: one column, or two from 760 px. */
  changes: "one" | "two";
  /** The class page: the classes of the character with a way to the others, or all the class cards. */
  classes: "own" | "all";
}
export const LOOK: Look = { spells: "popup", changes: "one", classes: "own" };

export function Page({ id, frame, look }: { id: PageId; frame: Frame; look: Look }) {
  if (id === "class") return <ClassPage frame={frame} look={look} />;
  if (id === "hit-points") return <HitPointsPage frame={frame} />;
  if (id === "changes") return <ChangesPage frame={frame} columns={look.changes} />;
  if (id === "spells") return <SpellsPage frame={frame} look={look} />;
  const picks = frame.picks.filter((pick) => pageOf(pick) === id);
  return (
    <div className="space-y-5">
      {picks.map((pick) => (
        <Fragment key={pathKey(pick.selection.actualPath)}>
          {id === "improvement" ? <ImprovementPart pick={pick} /> : <PickPart pick={pick} classKey={frame.run.classKey} />}
        </Fragment>
      ))}
    </div>
  );
}

function PickPart({ pick: { selection }, classKey }: { pick: NewPick; classKey: string }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="space-y-2">
      <Heading id={id} selection={selection} />
      {selection.tags.includes("subclass") ? <Subclass selection={selection} classKey={classKey} /> : <SelectionControl selection={selection} />}
    </section>
  );
}

/** The list of subclasses with the text of each, as in the subclass dialog of the builder, but in the page. */
function Subclass({ selection, classKey }: { selection: BuilderSelection; classKey: string }) {
  const id = useId();
  const unavailable = useUnavailable(selection);
  const { replace, dialog, pending } = usePick(selection);
  const options = shownOptions(selection);
  const current = options.find((o) => o.selected);
  const items: ListPanelItem<string>[] = options.map((o) => {
    const reason = unavailable.get(o.key);
    return { value: o.key, label: o.name, ...(reason !== undefined && { unavailable: reason }) };
  });
  return (
    <>
      <ListPanel
        label={selection.name}
        items={items}
        defaultCurrent={current?.key ?? options[0]?.key ?? null}
        picked={current?.key ?? null}
        detail={(item, place) => <SubclassDetail classKey={classKey} optionKey={item.value} name={item.label} place={place} />}
        action={(item, place) => (
          <ChooseAction
            item={item}
            reasonId={`${id}-${place}`}
            pickedText={current?.key === item.value ? "Chosen" : null}
            onChoose={replace}
            busy={pending.has(item.value)}
          />
        )}
        emptyText="Select a subclass to read about it."
      />
      {dialog}
    </>
  );
}

function ImprovementPart({ pick: { selection } }: { pick: NewPick }) {
  const id = useId();
  if (isFeatSelection(selection))
    return (
      <FeatPick
        selection={selection}
        section={(child) => <PickPart key={pathKey(child.actualPath)} pick={{ selection: child, had: [], step: "Feats" }} classKey="" />}
      />
    );
  if (selection.tags.includes("asi") || selection.key === "asi") return <AbilityIncreases selection={selection} />;
  return (
    <section aria-labelledby={id} className="space-y-2">
      <Heading id={id} selection={selection} />
      <SelectionControl selection={selection} />
    </section>
  );
}

function SpellsPage({ frame, look }: { frame: Frame; look: Look }) {
  const picks = frame.picks.filter((pick) => pageOf(pick) === "spells");
  const paths = picks.map((pick) => pathKey(pick.selection.actualPath));
  const rest = frame.replace.filter((item) => !paths.includes(pathKey(item.path)));
  return (
    <div className="space-y-5">
      {picks.map((pick) => {
        const item = frame.replace.find((r) => pathKey(r.path) === pathKey(pick.selection.actualPath));
        return (
          <Fragment key={pathKey(pick.selection.actualPath)}>
            <SpellPick pick={pick} inPage={look.spells === "page"} />
            {item && <Replace item={item} />}
          </Fragment>
        );
      })}
      {rest.map((item) => (
        <Replace key={pathKey(item.path)} item={item} />
      ))}
    </div>
  );
}

// The hit points of the new level only (ORC-587).
function HitPointsPage({ frame }: { frame: Frame }) {
  const { saved } = useLevelUp();
  const { after, run, level } = frame;
  const totalId = useId();
  const path = hitPointsPath(run.classKey, level);
  const stored = storedHitPoints(after.entity, path);
  const [typed, setTyped] = useState(stored !== null && stored.method !== "average");
  const options = after.steps
    .flatMap((s) => s.selections)
    .find((s) => s.key === "class")!
    .options.filter((o) => o.selected);
  const hp = classHitPoints(after.entity, after.built, options).find((h) => h.classKey === run.classKey)!;
  const mode = stored === null ? (typed ? "roll" : null) : stored.method === "average" ? "average" : "roll";
  const update = useCharacter((state) => state.update);
  const write = (method: string, value: number) => update((entity) => engine().setField(entity, [...path, method], value) as StrictEntity);
  const value = stored === null ? null : stored.method === "average" ? averageHitPoints(hp.die) : stored.value;
  const from = saved.sheet.maxHitPoints;
  const to = after.sheet.maxHitPoints;
  const bonus = hp.constitution + hp.otherPerLevel;
  return (
    <div className="space-y-4">
      <div className="flex min-h-10 flex-wrap items-center gap-x-4 gap-y-2">
        <SegmentedToggle
          aria-label="Hit points of this level"
          value={mode}
          options={[
            ["average", "Average"],
            ["roll", "Roll or type"],
          ]}
          onValueChange={(next) => {
            setTyped(next === "roll");
            if (next === "average") write("average", averageHitPoints(hp.die));
            else update((entity) => typeHitPoints(engine(), entity, path, value ?? averageHitPoints(hp.die)));
          }}
        />
        <span className="flex min-h-10 items-center gap-2">
          <Button icon="dice" disabled={mode === "average"} onClick={() => write("roll", 1 + Math.floor(Math.random() * hp.die))}>
            Roll a d{hp.die}
          </Button>
          <BoundedNumberField
            label={`Hit points from the d${hp.die}`}
            min={1}
            max={hp.die}
            value={value}
            onCommit={(n) => mode !== "average" && write("manual-entry", n)}
            className="h-10 w-16 text-center text-[20px]"
          />
        </span>
      </div>
      <dl className="grid max-w-[420px] grid-cols-[1fr_auto] gap-y-1 border-y border-rule-strong py-2.5 text-[16px] tabular-nums">
        <dt>From the d{hp.die}</dt>
        <dd className="text-right">{value === null ? "None" : value}</dd>
        <dt>Constitution{hp.otherPerLevel === 0 ? "" : " and other bonuses"}</dt>
        <dd className="text-right">{bonusStr(bonus)}</dd>
      </dl>
      <p className="flex flex-wrap items-baseline gap-x-3" role="group" aria-labelledby={totalId}>
        <span id={totalId} className="font-sans text-[13px] tracking-[0.05em] text-ink-muted uppercase">
          Hit point maximum
        </span>
        <span className="text-[30px] leading-none font-semibold tabular-nums">
          <span className="text-ink-muted">{from}</span>
          <span aria-hidden="true" className="mx-2 text-ink-muted">
            →
          </span>
          <span className="sr-only"> to </span>
          {to}
        </span>
      </p>
    </div>
  );
}

function ClassPage({ frame, look }: { frame: Frame; look: Look }) {
  const { saved, setClass, run } = useLevelUp();
  const content = useCharacterContent();
  const [more, setMore] = useState(frame.isNew);
  const selection = saved.steps.flatMap((s) => s.selections).find((s) => s.key === "class")!;
  const options = shownOptions(selection);
  const own = selection.selected.map((key) => options.find((o) => o.key === key)!);
  const free = options.filter((o) => !o.selected);
  const needs = useMemo(() => unavailableClasses(engine(), saved.entity, content, free), [saved, content, free]);
  const cards = (list: typeof options) => (
    <ClassCards
      options={list}
      needs={needs}
      action={(option, close) => {
        const need = needs.get(option.key);
        return need ? (
          <span className="flex items-center gap-3">
            <span className="font-sans text-[13.5px] text-ink-muted">{needsReason(need)}</span>
            <Button disabled>
              Choose <ClassName option={option} />
            </Button>
          </span>
        ) : (
          <Button
            variant="solid"
            icon="check"
            onClick={() => {
              close();
              setClass(option.key);
            }}
          >
            Choose <ClassName option={option} />
          </Button>
        );
      }}
    />
  );
  const chosen = run!.classKey;
  const card = (key: string, name: string, line: string) => {
    const icon = classIcon(key);
    return (
      <Button
        key={key}
        variant="bare"
        aria-pressed={chosen === key}
        onClick={() => setClass(key)}
        className={`flex min-h-[64px] items-center gap-3 border px-3 py-2 text-left ${chosen === key ? "border-ink bg-ink text-paper" : "border-rule-strong bg-paper-raised hover:bg-panel"}`}
      >
        {icon && <PixelIcon name={icon} className="me-0 size-8" />}
        <span className="grid">
          <span className="font-sans text-[15px] font-semibold">{name}</span>
          <span className={`font-sans text-[13px] ${chosen === key ? "" : "text-ink-muted"}`}>{line}</span>
        </span>
      </Button>
    );
  };
  const newOption = frame.isNew ? free.find((o) => o.key === chosen) : undefined;
  return (
    <div className="space-y-4">
      <div role="group" aria-label="Class for this level" className="grid gap-2 min-[560px]:grid-cols-2">
        {own.map((o) => card(o.key, o.name, `Level ${classLevel(o)} to ${classLevel(o) + 1}`))}
        {newOption && card(newOption.key, newOption.name, "New class, level 1")}
      </div>
      {look.classes === "all" || more ? (
        <section aria-label="A new class" className="space-y-2">
          <h3 className="font-sans text-[15px] font-bold">Or start a new class</h3>
          {cards(free)}
        </section>
      ) : (
        <Button icon="plus" onClick={() => setMore(true)}>
          Start a new class
        </Button>
      )}
    </div>
  );
}
