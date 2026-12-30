// PROTOTYPE, throwaway: the real character sheet of the app with sample characters. The play state stays on this page.
import { Button, type PixelIconName } from "@orc-alchemy/ui";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CharacterSheet } from "../../src/components/CharacterSheet.tsx";
import { slotCostChange } from "../../src/engine/cast.ts";
import { conditionsChange } from "../../src/engine/conditions.ts";
import { EngineGate } from "../../src/engine/EngineGate.tsx";
import type { StoredPlay } from "../../src/engine/engine-2014.ts";
import { hitDiceChange } from "../../src/engine/hit-dice.ts";
import { hitPointsChange } from "../../src/engine/hit-points.ts";
import { applyPlay, deathSavesChange, inspirationChange, type PlayAction, slotsChange, usesChange } from "../../src/engine/play-change.ts";
import { type Sheet, sheetOf } from "../../src/engine/sheet.ts";
import type { SheetPlay } from "../../src/engine/sheet-play.ts";
import type { SlotGroup } from "../../src/engine/spells.ts";
import { useProtoState } from "../kit/index.ts";
import { doodlesFor } from "./doodles.ts";
import { Mixer, useMix } from "./Mixer.tsx";
import { IconSticker, NotebookPage } from "./Page.tsx";
import { playedOf } from "./people.ts";
import { CLASSES } from "./stationery.ts";

const client = new QueryClient();
const NO_NOTE = () => {};

/** The sheet of a sample character, from the real engine, with its play state in the state of the prototype. */
function usePlay(who: string): { sheet: Sheet; play: SheetPlay; spend: (group: SlotGroup, spent: number) => void } {
  const [plays, setPlays] = useProtoState<Record<string, StoredPlay>>("play-2", {});
  const [closed, setClosed] = useProtoState<string[]>("closed", []);
  const now = plays[who];
  const sheet = useMemo(() => sheetOf(playedOf(who, now)), [who, now]);
  const change = (action: PlayAction) => setPlays((all) => ({ ...all, [who]: applyPlay(playedOf(who, all[who]), undefined, action).play }));
  const play: SheetPlay = {
    status: "",
    onRefusal: NO_NOTE,
    onHitPoints: (action) => change(hitPointsChange(action)),
    onHitDice: (action) => change(hitDiceChange(action)),
    onDeathSaves: (saves) => change(deathSavesChange(saves)),
    onUses: (id, spent) => change(usesChange(id, spent)),
    onCost: (cost) => {
      if ("slot" in cost) change(slotCostChange(cost));
      else if (cost.spent !== null) change(usesChange(cost.id, cost.spent));
    },
    onConditions: (action) => change(conditionsChange(action)),
    onInspiration: (on) => change(inspirationChange(on)),
    onDismissNote: NO_NOTE,
    closed,
    onClosed: (ids) => setClosed([...ids]),
  };
  return { sheet, play, spend: (group, spent) => change(slotsChange(group, spent)) };
}

export function SheetPage({ preset }: { preset: string }) {
  return (
    <EngineGate>
      <LoadedSheet preset={preset} />
    </EngineGate>
  );
}

function LoadedSheet({ preset }: { preset: string }) {
  const mixer = useMix(preset);
  const { mix } = mixer;
  const { sheet, play, spend } = usePlay(mix.who);
  const doodles = useMemo(() => doodlesFor(sheet, CLASSES[mix.who].icon), [sheet, mix.who]);
  const holder = useRef<HTMLDivElement>(null);
  const [nameBox, setNameBox] = useState<Element | null>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: another character draws a new header, so find it again
  useLayoutEffect(() => setNameBox(holder.current?.querySelector("header > div:first-child") ?? null), [mix.who]);
  const [inspiration, setInspiration] = useState<Element | null>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: a change of the sheet draws or removes the mark, so find it again
  useLayoutEffect(() => setInspiration(holder.current?.querySelector("[data-inspiration-mark]") ?? null), [sheet]);
  return (
    <QueryClientProvider client={client}>
      <Mixer {...mixer} />
      <NotebookPage mix={mix} current="Characters" doodles={doodles} image={sheet.portrait}>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <Button icon="left">Back to List</Button>
          <span className="flex flex-wrap items-center gap-3">
            <span className="text-[15px] text-ink-muted">Saved</span>
            <Button icon="moon">Rest</Button>
            <Button icon="up">Level up</Button>
            <Button icon="pencil">Edit</Button>
            <Button icon="download">Export</Button>
          </span>
        </div>
        <div ref={holder} className="nb-sheet">
          <CharacterSheet key={mix.who} sheet={sheet} play={play} onSpendSlots={spend} onOpenSpells={() => {}} />
        </div>
        {nameBox &&
          mix.on.includes("stickers") &&
          createPortal(<IconSticker icon={CLASSES[mix.who].icon as PixelIconName} ink={mix.color ?? mix.who} size={48} tilt={7} />, nameBox)}
        {inspiration && mix.on.includes("stickers") && createPortal(<IconSticker icon="star-card" ink="cleric" size={48} tilt={-8} />, inspiration)}
      </NotebookPage>
    </QueryClientProvider>
  );
}
