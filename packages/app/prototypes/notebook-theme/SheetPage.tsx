// PROTOTYPE, throwaway: the real character sheet of the app with sample characters, and local play state in place of the engine.
import { Button, type PixelIconName } from "@orc-alchemy/ui";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CharacterSheet } from "../../src/components/CharacterSheet.tsx";
import type { HitPointAction } from "../../src/engine/hit-points.ts";
import type { Sheet } from "../../src/engine/sheet.ts";
import type { SheetPlay } from "../../src/engine/sheet-play.ts";
import { useProtoState } from "../kit/index.ts";
import { Mixer, useMix } from "./Mixer.tsx";
import { IconSticker, NotebookPage } from "./Page.tsx";
import sheets from "./sheets.json";
import { CLASSES } from "./stationery.ts";

const SHEETS = sheets as unknown as Record<string, Sheet>;
const client = new QueryClient();

type Play = {
  inspiration: boolean;
  conditions: Sheet["conditions"];
  concentration: string | null;
  exhaustion: number;
  hp: number | null;
  temp: number;
  saves: Sheet["deathSaves"];
  slots: Record<string, number>;
  uses: Record<string, number>;
  closed: string[];
};
/** The sheets open in the middle of a fight, so that the marks and the stickers show. */
const START: Record<string, Play> = {
  wizard: {
    inspiration: true,
    conditions: ["charmed"],
    concentration: "haste",
    exhaustion: 0,
    hp: 21,
    temp: 5,
    saves: { successes: 0, failures: 0 },
    slots: { 1: 2, 2: 1, 3: 1 },
    uses: {},
    closed: [],
  },
  barbarian: {
    inspiration: false,
    conditions: ["grappled", "deafened"],
    concentration: null,
    exhaustion: 0,
    hp: 34,
    temp: 0,
    saves: { successes: 0, failures: 0 },
    slots: {},
    uses: { "resource/barbarian/rage": 1 },
    closed: [],
  },
  cleric: {
    inspiration: true,
    conditions: ["blinded"],
    concentration: "bless",
    exhaustion: 0,
    hp: 18,
    temp: 0,
    saves: { successes: 1, failures: 2 },
    slots: { 1: 3, 2: 1, 3: 1 },
    uses: { "shared/channel-divinity": 1 },
    closed: [],
  },
};

function withSpent<T>(value: T, uses: Record<string, number>): T {
  if (Array.isArray(value)) return value.map((item) => withSpent(item, uses)) as T;
  if (value && typeof value === "object") {
    const next = Object.fromEntries(Object.entries(value).map(([key, item]) => [key, withSpent(item, uses)])) as Record<string, unknown>;
    if (typeof next.id === "string" && next.id in uses) next.spent = uses[next.id];
    return next as T;
  }
  return value;
}

function usePlay(who: string): { sheet: Sheet; play: SheetPlay; spend: (group: number | "pact", spent: number) => void } {
  const [all, setAll] = useProtoState("play", START);
  const now = all[who];
  const change = (next: Partial<Play>) => setAll((states) => ({ ...states, [who]: { ...states[who], ...next } }));
  const base = SHEETS[who];
  const max = base.maxHitPoints;
  const hitPoints = (action: HitPointAction) => {
    const hp = now.hp ?? max;
    if (action.kind === "remove-temp") return change({ temp: 0 });
    if (action.kind === "set-temp") return change({ temp: action.amount });
    if (action.kind === "set") return change({ hp: Math.max(0, Math.min(max, action.amount)) });
    if (action.kind === "heal") return change({ hp: Math.min(max, hp + action.amount) });
    const left = Math.max(0, action.amount - now.temp);
    change({ temp: Math.max(0, now.temp - action.amount), hp: Math.max(0, hp - left) });
  };
  const sheet: Sheet = {
    ...withSpent(base, now.uses),
    inspiration: now.inspiration,
    conditions: now.conditions,
    concentration: now.concentration,
    exhaustion: now.exhaustion,
    currentHitPoints: now.hp,
    tempHitPoints: now.temp,
    deathSaves: now.saves,
    spellcasting: base.spellcasting && { ...base.spellcasting, slots: base.spellcasting.slots.map((slot) => ({ ...slot, spent: now.slots[slot.level] ?? 0 })) },
  };
  const none = () => {};
  const play: SheetPlay = {
    status: "",
    onRefusal: none,
    onHitPoints: hitPoints,
    onHitDice: none,
    onDeathSaves: (saves) => change({ saves }),
    onUses: (id, spent) => change({ uses: { ...now.uses, [id]: spent } }),
    onCost: (cost) => "id" in cost && cost.spent !== null && change({ uses: { ...now.uses, [cost.id]: cost.spent } }),
    onConditions: (action) => {
      if (action.kind === "add") change({ conditions: [...now.conditions, action.condition] });
      else if (action.kind === "remove") change({ conditions: now.conditions.filter((c) => c !== action.condition) });
      else if (action.kind === "exhaustion") change({ exhaustion: action.level });
      else change({ concentration: null });
    },
    onInspiration: (inspiration) => change({ inspiration }),
    onDismissNote: none,
    closed: now.closed,
    onClosed: (ids) => change({ closed: [...ids] }),
  };
  return { sheet, play, spend: (group, spent) => change({ slots: { ...now.slots, [group]: spent } }) };
}

export function SheetPage({ preset }: { preset: string }) {
  const mixer = useMix(preset);
  const { mix } = mixer;
  const { sheet, play, spend } = usePlay(mix.who);
  const holder = useRef<HTMLDivElement>(null);
  const [nameBox, setNameBox] = useState<Element | null>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: another character draws a new header, so find it again
  useLayoutEffect(() => setNameBox(holder.current?.querySelector("header > div:first-child") ?? null), [mix.who]);
  return (
    <QueryClientProvider client={client}>
      <Mixer {...mixer} />
      <NotebookPage mix={mix} current="Characters">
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
          createPortal(<IconSticker icon={CLASSES[mix.who].icon as PixelIconName} ink={mix.color ?? mix.who} size={46} tilt={7} />, nameBox)}
      </NotebookPage>
    </QueryClientProvider>
  );
}
